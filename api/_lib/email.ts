/**
 * E-mail de aviso de lead novo (Resend, API HTTP). Destino: contact.email (src/content/contact.ts),
 * sobrescrito por NOTIFY_EMAIL_TO. Todo dado do usuário passa por esc() no HTML.
 */
import { contact } from '../../src/content/contact.js'
import { formatWhatsapp } from './schema.js'

export type LeadEmail = {
  id: string
  name: string
  whatsappE164: string
  businessType: string
  modules: string[]
  message: string
  createdAt: Date
}

export const DEFAULT_FROM = 'Evo Leads <onboarding@resend.dev>'

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')

const firstName = (name: string) => name.split(' ')[0]

export const waReplyLink = (lead: Pick<LeadEmail, 'name' | 'whatsappE164'>) =>
  `https://wa.me/${lead.whatsappE164}?text=${encodeURIComponent(`Olá ${firstName(lead.name)}! Aqui é da Evo. Vi que você deixou seu contato no site.`)}`

const when = (d: Date) =>
  new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' }).format(d)

/** Linhas da tabela: [rótulo, valor]. Mesmos dados no HTML e no texto. */
function rows(lead: LeadEmail): [string, string][] {
  return [
    ['Nome', lead.name],
    ['WhatsApp', formatWhatsapp(lead.whatsappE164)],
    ['Negócio', lead.businessType],
    ['Módulos de interesse', lead.modules.length ? lead.modules.join(', ') : 'não informado'],
    ['Mensagem', lead.message || '—'],
    ['Data e hora', `${when(lead.createdAt)} (horário de Brasília)`],
  ]
}

export function buildLeadEmail(lead: LeadEmail) {
  const subject = `Novo lead Evo: ${lead.name} (${lead.businessType})`
  const wa = waReplyLink(lead)
  const font = `-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif`
  const tr = rows(lead)
    .map(
      ([k, v]) =>
        `<tr><td style="padding:10px 12px 10px 0;border-bottom:1px solid #e5e5e5;color:#555555;font-size:14px;vertical-align:top;white-space:nowrap">${esc(k)}</td>` +
        `<td style="padding:10px 0;border-bottom:1px solid #e5e5e5;color:#111111;font-size:16px;vertical-align:top;word-break:break-word">${esc(v).replace(/\n/g, '<br>')}</td></tr>`,
    )
    .join('')
  const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:#ffffff;color:#111111;font-family:${font}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff"><tr><td align="center" style="padding:24px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;font-family:${font}">
<tr><td style="padding-bottom:16px;font-size:20px;font-weight:700;color:#111111">Novo lead pelo site</td></tr>
<tr><td><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${tr}</table></td></tr>
<tr><td style="padding:24px 0 8px"><a href="${esc(wa)}" style="display:block;background:#128c3a;color:#ffffff;text-decoration:none;text-align:center;font-size:18px;font-weight:700;padding:16px 20px;border-radius:8px">Chamar no WhatsApp</a></td></tr>
<tr><td style="padding-top:16px;font-size:12px;color:#555555">Lead ${esc(lead.id)}. Enviado automaticamente pelo formulário do site da Evo.</td></tr>
</table></td></tr></table></body></html>`
  const text = [
    'Novo lead pelo site',
    '',
    ...rows(lead).map(([k, v]) => `${k}: ${v}`),
    '',
    `Chamar no WhatsApp: ${wa}`,
    '',
    `Lead ${lead.id}`,
  ].join('\n')
  return { subject, html, text }
}

export type EmailEnv = { RESEND_API_KEY?: string; NOTIFY_EMAIL_FROM?: string; NOTIFY_EMAIL_TO?: string }

/** Envia pelo Resend. Lança erro (sem a chave na mensagem) se a API não aceitar. 1 retry após 300 ms. */
export async function sendLeadEmail(lead: LeadEmail, env: EmailEnv, fetchFn: typeof fetch = fetch): Promise<string> {
  const key = env.RESEND_API_KEY
  if (!key) throw new Error('RESEND_API_KEY ausente')
  const { subject, html, text } = buildLeadEmail(lead)
  const body = JSON.stringify({
    from: env.NOTIFY_EMAIL_FROM || DEFAULT_FROM,
    to: [env.NOTIFY_EMAIL_TO || contact.email],
    subject,
    html,
    text,
  })
  const attempt = async () => {
    const res = await fetchFn('https://api.resend.com/emails', {
      method: 'POST',
      // Idempotency-Key: o retry não gera um segundo e-mail se o primeiro tiver chegado.
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', 'Idempotency-Key': `lead-${lead.id}` },
      body,
      signal: AbortSignal.timeout(8000),
    })
    const data = (await res.json().catch(() => ({}))) as { id?: string; message?: string; name?: string }
    if (!res.ok || !data.id) throw new Error(`resend ${res.status}: ${String(data.name ?? '')} ${String(data.message ?? '').slice(0, 200)}`.trim())
    return data.id
  }
  try {
    return await attempt()
  } catch {
    await new Promise((r) => setTimeout(r, 300))
    return attempt()
  }
}
