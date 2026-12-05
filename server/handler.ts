/**
 * POST /api/lead (netlify/functions/lead.ts): valida, salva o lead (backup) e avisa o dono por e-mail.
 *
 * Ordem: CORS/método -> tamanho -> JSON -> rate limit -> honeypot -> time-trap -> zod -> Turnstile -> dedupe
 *        -> salvar + enviar (em paralelo) -> 200 se o e-mail saiu OU o lead foi salvo; 502 se os dois falharam.
 * Respostas: { ok: true } | { ok: false, error, fields? }. Logs em JSON, sem chaves nem IP puro.
 */
import { site } from '../site.config.js'
import { sendLeadEmail, type EmailEnv, type LeadEmail } from './email.js'
import { moduleNames, parseLead } from './schema.js'
import { fallbackMemory, storeFromEnv, type LeadRecord, type Store } from './store.js'

export const LIMITS = {
  bodyBytes: 10 * 1024,
  rate: 5,
  rateWindowS: 10 * 60,
  dedupeS: 10 * 60,
  minFillMs: 3000,
}

export type Env = EmailEnv & {
  TURNSTILE_SECRET?: string
  LEAD_IP_SALT?: string
  ALLOWED_ORIGINS?: string
  /** Netlify: URL do site, do deploy e contexto ('production', 'deploy-preview', 'branch-deploy', 'dev'). */
  URL?: string
  DEPLOY_URL?: string
  DEPLOY_PRIME_URL?: string
  CONTEXT?: string
  [k: string]: string | undefined
}

export type Deps = {
  env: Env
  store: Store | null
  sendEmail?: (lead: LeadEmail) => Promise<string>
  fetchFn?: typeof fetch
  now?: () => number
  log?: (evt: string, data?: Record<string, unknown>) => void
}

const defaultLog = (evt: string, data: Record<string, unknown> = {}) => {
  const line = JSON.stringify({ evt, ...data })
  if (evt.endsWith('_failed') || evt.endsWith('_error')) console.error(line)
  else console.log(line)
}

/** Origens aceitas: site.url, URLs da Netlify deste deploy, ALLOWED_ORIGINS (vírgula) e localhost fora de produção. */
export function allowedOrigin(origin: string, env: Env): boolean {
  const list = [site.url, env.URL, env.DEPLOY_URL, env.DEPLOY_PRIME_URL, ...(env.ALLOWED_ORIGINS ?? '').split(',')]
    .map((s) => s?.trim().replace(/\/$/, ''))
    .filter(Boolean)
    .map((s) => (s!.startsWith('http') ? s! : `https://${s}`))
  if (list.includes(origin)) return true
  return env.CONTEXT !== 'production' && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)
}

async function sha256(s: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

const clientIp = (req: Request) =>
  req.headers.get('x-nf-client-connection-ip') ||
  req.headers.get('x-real-ip') || req.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown'
const errMsg = (e: unknown) => (e instanceof Error ? e.message : String(e)).slice(0, 300)

let warnedSalt = false

export function createHandler(deps: Deps) {
  const { env, store } = deps
  const now = deps.now ?? Date.now
  const log = deps.log ?? defaultLog
  const send = deps.sendEmail ?? ((lead: LeadEmail) => sendLeadEmail(lead, env, deps.fetchFn))


  return async function handle(req: Request): Promise<Response> {
    const origin = req.headers.get('origin')
    const cors: Record<string, string> = { Vary: 'Origin' }
    // Mesma origem (o próprio site em qualquer domínio da Netlify) ou origem da lista.
    if (origin && (origin === new URL(req.url).origin || allowedOrigin(origin, env))) {
      cors['Access-Control-Allow-Origin'] = origin
      cors['Access-Control-Allow-Methods'] = 'POST, OPTIONS'
      cors['Access-Control-Allow-Headers'] = 'Content-Type'
      cors['Access-Control-Max-Age'] = '600'
    }
    const json = (status: number, body: Record<string, unknown>, extra: Record<string, string> = {}) =>
      new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...cors, ...extra } })

    if (origin && !cors['Access-Control-Allow-Origin']) return json(403, { ok: false, error: 'origin' })
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })
    if (req.method !== 'POST') return json(405, { ok: false, error: 'method' }, { Allow: 'POST, OPTIONS' })

    // Tamanho: Content-Length declarado e, de novo, o corpo lido (pode vir sem o header).
    if (Number(req.headers.get('content-length') ?? 0) > LIMITS.bodyBytes) return json(413, { ok: false, error: 'too_large' })
    const raw = await req.text()
    if (new TextEncoder().encode(raw).length > LIMITS.bodyBytes) return json(413, { ok: false, error: 'too_large' })
    let body: Record<string, unknown>
    try {
      body = JSON.parse(raw)
      if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error('not an object')
    } catch {
      return json(400, { ok: false, error: 'invalid_json' })
    }

    if (!env.LEAD_IP_SALT && !warnedSalt) {
      warnedSalt = true
      log('config_error', { msg: 'LEAD_IP_SALT ausente: ip_hash usa sal padrão' })
    }
    const ip = clientIp(req)
    const ipHash = (await sha256(`${env.LEAD_IP_SALT ?? 'evo-lead'}:${ip}`)).slice(0, 32)

    // Rate limit: Redis; se ele falhar, memória da instância.
    let allowed: boolean
    try {
      allowed = store ? await store.hit(ipHash, LIMITS.rate, LIMITS.rateWindowS) : await fallbackMemory.hit(ipHash, LIMITS.rate, LIMITS.rateWindowS)
    } catch (e) {
      log('ratelimit_store_failed', { error: errMsg(e) })
      allowed = await fallbackMemory.hit(ipHash, LIMITS.rate, LIMITS.rateWindowS)
    }
    if (!allowed) return json(429, { ok: false, error: 'rate_limited' }, { 'Retry-After': String(LIMITS.rateWindowS) })

    // Honeypot preenchido: finge sucesso, não salva nem envia.
    if (typeof body.hp === 'string' ? body.hp.trim() !== '' : body.hp != null) {
      log('lead_honeypot', { ip_hash: ipHash })
      return json(200, { ok: true })
    }

    // Time-trap: as duas marcas vêm do relógio do navegador (sem efeito de fuso/relógio do servidor).
    const startedAt = Number(body.startedAt)
    const sentAt = Number(body.sentAt ?? now())
    if (!Number.isFinite(startedAt) || sentAt - startedAt < LIMITS.minFillMs) {
      log('lead_too_fast', { ip_hash: ipHash })
      return json(400, { ok: false, error: 'too_fast' })
    }

    const parsed = parseLead(body)
    if (!parsed.ok) return json(400, { ok: false, error: 'validation', fields: parsed.fields })
    const lead = parsed.lead

    if (env.TURNSTILE_SECRET) {
      const ok = await verifyTurnstile(env.TURNSTILE_SECRET, String(body.turnstileToken ?? ''), ip, deps.fetchFn ?? fetch).catch((e) => {
        log('turnstile_failed', { error: errMsg(e) })
        return false
      })
      if (!ok) return json(400, { ok: false, error: 'turnstile' })
    }

    const t = new Date(now())
    const iso = t.toISOString()
    const id = crypto.randomUUID()
    const userAgent = (req.headers.get('user-agent') ?? '').slice(0, 300)
    const modules = moduleNames(lead.modules)
    const data = {
      name: lead.name,
      whatsapp_e164: lead.whatsapp,
      business_type: lead.businessType,
      modules,
      message: lead.message,
      consent_at: iso,
      ip_hash: ipHash,
      user_agent: userAgent,
    }

    // Dedupe: mesmo WhatsApp em < 10 min atualiza o registro e não manda outro e-mail.
    let dupId: string | null
    try {
      dupId = store ? await store.claim(lead.whatsapp, id, LIMITS.dedupeS) : await fallbackMemory.claim(lead.whatsapp, id, LIMITS.dedupeS)
    } catch (e) {
      log('dedupe_store_failed', { error: errMsg(e) })
      dupId = await fallbackMemory.claim(lead.whatsapp, id, LIMITS.dedupeS)
    }
    if (dupId) {
      await store?.update(dupId, { ...data, updated_at: iso }).catch((e) => log('lead_update_failed', { id: dupId, error: errMsg(e) }))
      log('lead_duplicate', { id: dupId })
      return json(200, { ok: true })
    }

    const rec: LeadRecord = { id, created_at: iso, ...data, status: 'novo', source: 'site', email_status: 'pendente' }
    const [saved, sent] = await Promise.allSettled([
      store ? store.save(rec) : Promise.reject(new Error('armazenamento não configurado')),
      send({ id, name: lead.name, whatsappE164: lead.whatsapp, businessType: lead.businessType, modules, message: lead.message, createdAt: t }),
    ])
    const isSaved = saved.status === 'fulfilled' && !!store?.durable
    if (saved.status === 'rejected') log('lead_save_failed', { id, error: errMsg(saved.reason) })
    else if (!store?.durable) log('lead_saved_memory', { id, msg: 'sem Redis: lead só na memória (dev)' })

    if (sent.status === 'rejected') {
      log('lead_email_failed', { id, error: errMsg(sent.reason), saved: saved.status === 'fulfilled' })
      if (saved.status === 'fulfilled') await store!.update(id, { email_status: 'falhou', email_error: errMsg(sent.reason) }).catch(() => {})
    } else if (saved.status === 'fulfilled') {
      await store!.update(id, { email_status: 'enviado' }).catch((e) => log('lead_update_failed', { id, error: errMsg(e) }))
    }

    if (sent.status === 'fulfilled' || saved.status === 'fulfilled') {
      log('lead_ok', { id, email: sent.status === 'fulfilled', saved: isSaved })
      return json(200, { ok: true })
    }
    return json(502, { ok: false, error: 'unavailable' })
  }
}

async function verifyTurnstile(secret: string, token: string, ip: string, fetchFn: typeof fetch) {
  if (!token) return false
  const res = await fetchFn('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    body: new URLSearchParams({ secret, response: token, remoteip: ip }),
    signal: AbortSignal.timeout(5000),
  })
  const data = (await res.json()) as { success?: boolean }
  return data.success === true
}

/** Handler com as dependências reais. `platform`: store da hospedagem (Netlify Blobs na função). */
export function handlerFromEnv(env: Env = process.env as Env, platform?: () => Store) {
  return createHandler({ env, store: storeFromEnv(env, platform) })
}
