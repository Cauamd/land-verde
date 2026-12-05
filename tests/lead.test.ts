import { describe, expect, it, vi } from 'vitest'
import { createHandler, LIMITS, type Deps } from '../server/handler'
import { buildLeadEmail, sendLeadEmail, waReplyLink } from '../server/email'
import { formatWhatsapp, normalizeWhatsapp, parseLead } from '../server/schema'
import { BlobsStore, MemoryStore, type Store } from '../server/store'
import { contact } from '../src/content/contact'

const T0 = 1_780_000_000_000
const valid = () => ({
  name: 'Maria Souza',
  whatsapp: '(14) 99112-1573',
  businessType: 'Alimentação',
  modules: ['clientes', 'estoque'],
  message: 'Quero organizar o estoque.',
  consent: true,
  hp: '',
  startedAt: T0 - 10_000,
  sentAt: T0,
})

const post = (body: unknown, headers: Record<string, string> = {}) =>
  new Request('https://evo-sistemas.netlify.app/api/lead', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-real-ip': '203.0.113.7', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })

function setup(over: Partial<Deps> = {}) {
  const store = new MemoryStore(() => T0)
  const sendEmail = vi.fn(async () => 'email-id')
  const log = vi.fn()
  const handle = createHandler({ env: { LEAD_IP_SALT: 'test-salt' }, store, sendEmail, log, now: () => T0, ...over })
  return { handle, store, sendEmail, log }
}

describe('schema', () => {
  it.each([
    ['(14) 99112-1573', '5514991121573'],
    ['14991121573', '5514991121573'],
    ['+55 14 99112-1573', '5514991121573'],
    ['014 99112-1573', '5514991121573'],
    ['(11) 3456-7890', '551134567890'],
  ])('normaliza %s', (raw, e164) => expect(normalizeWhatsapp(raw)).toBe(e164))

  it.each(['1234', '(10) 99112-1573', '(14) 89112-1573', '(14) 1456-7890', '149911215731234'])('recusa %s', (raw) =>
    expect(normalizeWhatsapp(raw)).toBeNull(),
  )

  it('formata para exibição', () => expect(formatWhatsapp('5514991121573')).toBe('(14) 99112-1573'))

  it('recusa HTML e links na mensagem, e consent diferente de true', () => {
    for (const message of ['<b>oi</b>', 'veja https://x.com', 'acesse www.site.com', 'promo em loja.com.br']) {
      const r = parseLead({ ...valid(), message })
      expect(r.ok).toBe(false)
      if (!r.ok) expect(r.fields.message).toBeTruthy()
    }
    const r = parseLead({ ...valid(), consent: 'true' })
    expect(!r.ok && r.fields.consent).toBeTruthy()
  })

  it('aceita mensagem com valores e pontuação', () => {
    expect(parseLead({ ...valid(), message: 'Vendo uns R$ 1.500,00 por mês. Tudo bem?' }).ok).toBe(true)
  })

  it('erros por campo', () => {
    const r = parseLead({ name: 'A', whatsapp: '123', businessType: 'Foguete', modules: ['nada'], message: 'x'.repeat(501), consent: false })
    expect(r.ok).toBe(false)
    if (!r.ok) expect(Object.keys(r.fields).sort()).toEqual(['businessType', 'consent', 'message', 'modules', 'name', 'whatsapp'])
  })
})

describe('e-mail', () => {
  const lead = {
    id: 'abc',
    name: 'Ana <script>alert(1)</script> & Cia',
    whatsappE164: '5514991121573',
    businessType: 'Outro',
    modules: [],
    message: '',
    createdAt: new Date(T0),
  }

  it('escapa dados do usuário e traz os campos', () => {
    const { subject, html, text } = buildLeadEmail(lead)
    expect(subject).toBe('Novo lead Evo: Ana <script>alert(1)</script> & Cia (Outro)')
    expect(html).not.toContain('<script>')
    expect(html).toContain('Ana &lt;script&gt;alert(1)&lt;/script&gt; &amp; Cia')
    expect(html).toContain('(14) 99112-1573')
    expect(html).toContain('não informado')
    expect(html).toContain('—')
    expect(html).toContain('Chamar no WhatsApp')
    expect(html).not.toMatch(/<img|src=/)
    expect(text).toContain(`Chamar no WhatsApp: ${waReplyLink(lead)}`)
  })

  it('link do WhatsApp com o primeiro nome', () => {
    expect(waReplyLink({ name: 'Maria Souza', whatsappE164: '5514991121573' })).toBe(
      'https://wa.me/5514991121573?text=' + encodeURIComponent('Olá Maria! Aqui é da Evo. Vi que você deixou seu contato no site.'),
    )
  })

  it('envia para contact.email, sem reply-to, com 1 retry', async () => {
    const fetchFn = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(JSON.stringify({ name: 'internal_server_error', message: 'x' }), { status: 500 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: 'e1' }), { status: 200 }))
    await expect(sendLeadEmail(lead, { RESEND_API_KEY: 're_test' }, fetchFn)).resolves.toBe('e1')
    expect(fetchFn).toHaveBeenCalledTimes(2)
    const sent = JSON.parse(fetchFn.mock.calls[0][1]!.body as string)
    expect(sent.to).toEqual([contact.email])
    expect(sent.from).toBe('Evo Leads <onboarding@resend.dev>')
    expect(sent).not.toHaveProperty('reply_to')
    expect(sent.text).toBeTruthy()
  })

  it('NOTIFY_EMAIL_TO sobrescreve o destino; erro não expõe a chave', async () => {
    const fetchFn = vi.fn<typeof fetch>(async () => new Response(JSON.stringify({ name: 'validation_error', message: 'API key is invalid' }), { status: 401 }))
    const err = await sendLeadEmail(lead, { RESEND_API_KEY: 're_secret_value', NOTIFY_EMAIL_TO: 'x@y.com' }, fetchFn).catch((e: Error) => e)
    expect(String(err)).toContain('resend 401')
    expect(String(err)).not.toContain('re_secret_value')
    expect(JSON.parse(fetchFn.mock.calls[0][1]!.body as string).to).toEqual(['x@y.com'])
  })
})

describe('POST /api/lead', () => {
  it('válido: 200, salva e envia o e-mail', async () => {
    const { handle, store, sendEmail } = setup()
    const res = await handle(post(valid()))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ok: true })
    expect(sendEmail).toHaveBeenCalledOnce()
    const [rec] = [...store.leads.values()]
    expect(rec).toMatchObject({
      name: 'Maria Souza',
      whatsapp_e164: '5514991121573',
      business_type: 'Alimentação',
      modules: ['Clientes', 'Estoque'],
      status: 'novo',
      source: 'site',
      email_status: 'enviado',
    })
    expect(rec.ip_hash).toMatch(/^[0-9a-f]{32}$/)
    expect(JSON.stringify(rec)).not.toContain('203.0.113.7')
  })

  it('inválido: 400 com erros por campo, sem e-mail', async () => {
    const { handle, sendEmail } = setup()
    const res = await handle(post({ ...valid(), whatsapp: '123', consent: false }))
    expect(res.status).toBe(400)
    const body = await res.json()
    expect(body.error).toBe('validation')
    expect(Object.keys(body.fields).sort()).toEqual(['consent', 'whatsapp'])
    expect(sendEmail).not.toHaveBeenCalled()
  })

  it('honeypot preenchido: 200 falso, sem salvar nem enviar', async () => {
    const { handle, store, sendEmail } = setup()
    const res = await handle(post({ ...valid(), hp: 'http://spam' }))
    expect(res.status).toBe(200)
    expect(sendEmail).not.toHaveBeenCalled()
    expect(store.leads.size).toBe(0)
  })

  it('time-trap: < 3 s é recusado', async () => {
    const { handle, sendEmail } = setup()
    const res = await handle(post({ ...valid(), startedAt: T0 - 1000 }))
    expect(res.status).toBe(400)
    expect((await res.json()).error).toBe('too_fast')
    expect(sendEmail).not.toHaveBeenCalled()
  })

  it('rate limit: o 6º envio do mesmo IP em 10 min recebe 429', async () => {
    const { handle } = setup()
    const codes = []
    for (let i = 0; i < 6; i++) codes.push((await handle(post({ ...valid(), whatsapp: `(14) 99112-15${10 + i}` }))).status)
    expect(codes).toEqual([200, 200, 200, 200, 200, 429])
  })

  it('dedupe: mesmo WhatsApp em < 10 min atualiza e não manda outro e-mail', async () => {
    const { handle, store, sendEmail } = setup()
    await handle(post(valid()))
    const res = await handle(post({ ...valid(), message: 'Mudei a mensagem.' }))
    expect(res.status).toBe(200)
    expect(sendEmail).toHaveBeenCalledOnce()
    expect(store.leads.size).toBe(1)
    expect([...store.leads.values()][0].message).toBe('Mudei a mensagem.')
  })

  it('e-mail falha, lead salvo: 200 e erro registrado para reenvio', async () => {
    const { handle, store, log } = setup({ sendEmail: vi.fn(async () => Promise.reject(new Error('resend 401: invalid key'))) })
    const res = await handle(post(valid()))
    expect(res.status).toBe(200)
    expect([...store.leads.values()][0]).toMatchObject({ email_status: 'falhou', email_error: 'resend 401: invalid key' })
    expect(log).toHaveBeenCalledWith('lead_email_failed', expect.objectContaining({ saved: true }))
  })

  it('e-mail e salvamento falham: 502', async () => {
    const broken: Store = Object.assign(new MemoryStore(), {
      save: async () => Promise.reject(new Error('redis down')),
    })
    const { handle } = setup({ store: broken, sendEmail: vi.fn(async () => Promise.reject(new Error('resend 500'))) })
    const res = await handle(post(valid()))
    expect(res.status).toBe(502)
    expect(await res.json()).toEqual({ ok: false, error: 'unavailable' })
  })

  it('só o e-mail funciona (sem banco): 200', async () => {
    const { handle, sendEmail } = setup({ store: null })
    expect((await handle(post(valid()))).status).toBe(200)
    expect(sendEmail).toHaveBeenCalledOnce()
  })

  it('CORS: origem do site aceita, outra recusada', async () => {
    const { handle } = setup()
    const ok = await handle(post(valid(), { origin: 'https://evo-sistemas.netlify.app' }))
    expect(ok.headers.get('access-control-allow-origin')).toBe('https://evo-sistemas.netlify.app')
    const bad = await handle(post(valid(), { origin: 'https://evil.example' }))
    expect(bad.status).toBe(403)
    expect(bad.headers.get('access-control-allow-origin')).toBeNull()
  })

  it('corpo > 10 KB: 413; não-JSON: 400; GET: 405', async () => {
    const { handle } = setup()
    expect((await handle(post({ ...valid(), message: 'x'.repeat(LIMITS.bodyBytes) }))).status).toBe(413)
    expect((await handle(post('{nope'))).status).toBe(400)
    expect((await handle(new Request('https://x/api/lead'))).status).toBe(405)
  })

  it('Turnstile: com TURNSTILE_SECRET, exige token válido', async () => {
    const fetchFn = vi.fn<typeof fetch>(async () => new Response(JSON.stringify({ success: false })))
    const { handle, sendEmail } = setup({ env: { TURNSTILE_SECRET: 's' }, fetchFn })
    const res = await handle(post({ ...valid(), turnstileToken: 'tok' }))
    expect(res.status).toBe(400)
    expect((await res.json()).error).toBe('turnstile')
    expect(sendEmail).not.toHaveBeenCalled()
  })
})

describe('Netlify', () => {
  /** Netlify Blobs falso (Map), com a parte da API que o BlobsStore usa. */
  const fakeBlobs = () => {
    const m = new Map<string, string>()
    return {
      m,
      get: async (k: string) => (m.has(k) ? JSON.parse(m.get(k)!) : null),
      setJSON: async (k: string, v: unknown) => void m.set(k, JSON.stringify(v)),
      set: async (k: string, v: string) => void m.set(k, JSON.stringify(v)),
      delete: async (k: string) => void m.delete(k),
    }
  }

  it('BlobsStore: salva, marca e-mail pendente, rate limit e dedupe', async () => {
    const b = fakeBlobs()
    const store = new BlobsStore(b as never, () => T0)
    const fail = setup({ store, sendEmail: vi.fn(async () => Promise.reject(new Error('resend 500'))) })
    expect((await fail.handle(post(valid()))).status).toBe(200)
    const key = [...b.m.keys()].find((k) => k.startsWith('lead/'))!
    expect(JSON.parse(b.m.get(key)!)).toMatchObject({ whatsapp_e164: '5514991121573', email_status: 'falhou' })
    expect([...b.m.keys()].some((k) => k.startsWith('email_pending/'))).toBe(true)
    expect((await fail.handle(post(valid()))).status).toBe(200) // dedupe
    expect([...b.m.keys()].filter((k) => k.startsWith('lead/'))).toHaveLength(1)
    const codes = []
    for (let i = 0; i < 4; i++) codes.push((await fail.handle(post({ ...valid(), whatsapp: `(14) 99112-17${10 + i}` }))).status)
    expect(codes).toEqual([200, 200, 200, 429])
  })

  it('CORS: mesma origem é aceita em qualquer domínio', async () => {
    const { handle } = setup()
    const req = new Request('https://outro-nome.netlify.app/api/lead', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'https://outro-nome.netlify.app' },
      body: JSON.stringify(valid()),
    })
    const res = await handle(req)
    expect(res.status).toBe(200)
    expect(res.headers.get('access-control-allow-origin')).toBe('https://outro-nome.netlify.app')
  })
})
