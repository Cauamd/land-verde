/**
 * Envio do lead do formulário final (#lead-form) para POST /api/lead (netlify/functions/lead.ts, função da Netlify).
 * O servidor valida de novo, salva o lead e avisa a Evo por e-mail. Sem segredo nenhum aqui:
 * chaves (Resend, Redis, Turnstile secret) só existem nas envs do servidor.
 */
export type LeadPayload = {
  name: string
  whatsapp: string
  businessType: string
  modules: string[]
  message: string
  consent: boolean
  /** Honeypot: sempre vazio para pessoas. */
  hp: string
  /** Quando o formulário montou e quando foi enviado (relógio do navegador; time-trap do servidor). */
  startedAt: number
  sentAt: number
  turnstileToken?: string
}

/** Campos do servidor -> mensagem (erros de validação por campo). */
export type FieldErrors = Partial<Record<'name' | 'whatsapp' | 'businessType' | 'modules' | 'message' | 'consent', string>>

export type SubmitResult =
  | { ok: true }
  | { ok: false; kind: 'fields'; fields: FieldErrors }
  | { ok: false; kind: 'too_fast' | 'rate_limited' | 'error' }

export function leadFromForm(form: HTMLFormElement, startedAt: number): LeadPayload {
  const data = new FormData(form)
  const str = (k: string) => String(data.get(k) ?? '').trim()
  return {
    name: str('name'),
    whatsapp: str('phone'),
    businessType: str('type'),
    modules: data.getAll('modules').map(String),
    message: str('message'),
    consent: data.get('consent') === 'on',
    hp: String(data.get('hp') ?? ''),
    startedAt,
    sentAt: Date.now(),
    turnstileToken: str('cf-turnstile-response') || undefined,
  }
}

export async function submitLead(lead: LeadPayload): Promise<SubmitResult> {
  try {
    const res = await fetch('/api/lead', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(lead),
      signal: AbortSignal.timeout(15000),
    })
    const body = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; fields?: FieldErrors }
    if (res.ok && body.ok) return { ok: true }
    if (res.status === 400 && body.error === 'validation' && body.fields) return { ok: false, kind: 'fields', fields: body.fields }
    if (res.status === 400 && body.error === 'too_fast') return { ok: false, kind: 'too_fast' }
    if (res.status === 429) return { ok: false, kind: 'rate_limited' }
    return { ok: false, kind: 'error' }
  } catch {
    return { ok: false, kind: 'error' }
  }
}
