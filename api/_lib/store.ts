/**
 * Backup dos leads, rate limit e dedupe.
 * Produção: Upstash Redis (Vercel Marketplace; envs KV_REST_API_URL/KV_REST_API_TOKEN ou UPSTASH_REDIS_REST_URL/_TOKEN).
 * Sem credenciais: memória do processo (só serve para desenvolvimento; na Vercel não conta como lead salvo).
 *
 * Chaves no Redis:
 *   lead:{id}            JSON do LeadRecord
 *   leads                sorted set (score = timestamp) com os ids, do mais antigo ao mais novo
 *   leads:email_pending  set com ids cujo e-mail falhou (reenviar)
 *   dedupe:{e164}        id do último lead desse WhatsApp (expira em 10 min)
 *   rl:{ipHash}          contador do rate limit (expira na janela)
 */
import { Redis } from '@upstash/redis'

export type LeadRecord = {
  id: string
  created_at: string
  updated_at?: string
  name: string
  whatsapp_e164: string
  business_type: string
  modules: string[]
  message: string
  consent_at: string
  ip_hash: string
  user_agent: string
  status: 'novo' | 'contatado'
  source: 'site'
  email_status: 'pendente' | 'enviado' | 'falhou'
  email_error?: string
}

export interface Store {
  readonly durable: boolean
  /** Conta um envio; true se ainda dentro do limite. */
  hit(key: string, limit: number, windowS: number): Promise<boolean>
  /** Reserva o WhatsApp por ttlS. Devolve o id já reservado (duplicado) ou null (reservou agora). */
  claim(e164: string, id: string, ttlS: number): Promise<string | null>
  save(rec: LeadRecord): Promise<void>
  update(id: string, patch: Partial<LeadRecord>): Promise<void>
}

export class MemoryStore implements Store {
  readonly durable = false
  readonly leads = new Map<string, LeadRecord>()
  private hits = new Map<string, { n: number; until: number }>()
  private claims = new Map<string, { id: string; until: number }>()
  constructor(private now: () => number = Date.now) {}

  async hit(key: string, limit: number, windowS: number) {
    const t = this.now()
    const h = this.hits.get(key)
    if (!h || h.until <= t) {
      this.hits.set(key, { n: 1, until: t + windowS * 1000 })
      return true
    }
    h.n++
    return h.n <= limit
  }
  async claim(e164: string, id: string, ttlS: number) {
    const t = this.now()
    const c = this.claims.get(e164)
    if (c && c.until > t) return c.id
    this.claims.set(e164, { id, until: t + ttlS * 1000 })
    return null
  }
  async save(rec: LeadRecord) {
    this.leads.set(rec.id, rec)
  }
  async update(id: string, patch: Partial<LeadRecord>) {
    const rec = this.leads.get(id)
    if (rec) this.leads.set(id, { ...rec, ...patch })
  }
}

export class RedisStore implements Store {
  readonly durable = true
  constructor(private redis: Redis) {}

  async hit(key: string, limit: number, windowS: number) {
    const k = `rl:${key}`
    const n = await this.redis.incr(k)
    if (n === 1) await this.redis.expire(k, windowS)
    return n <= limit
  }
  async claim(e164: string, id: string, ttlS: number) {
    const k = `dedupe:${e164}`
    const ok = await this.redis.set(k, id, { nx: true, ex: ttlS })
    if (ok === 'OK') return null
    return (await this.redis.get<string>(k)) ?? null
  }
  async save(rec: LeadRecord) {
    const p = this.redis.pipeline()
    p.set(`lead:${rec.id}`, rec)
    p.zadd('leads', { score: Date.parse(rec.created_at), member: rec.id })
    if (rec.email_status !== 'enviado') p.sadd('leads:email_pending', rec.id)
    await p.exec()
  }
  async update(id: string, patch: Partial<LeadRecord>) {
    const rec = await this.redis.get<LeadRecord>(`lead:${id}`)
    if (!rec) throw new Error(`lead ${id} não encontrado`)
    const next = { ...rec, ...patch }
    const p = this.redis.pipeline()
    p.set(`lead:${id}`, next)
    if (next.email_status === 'enviado') p.srem('leads:email_pending', id)
    else p.sadd('leads:email_pending', id)
    await p.exec()
  }
}

type Env = Record<string, string | undefined>

/** Store a partir das envs. null: produção sem banco configurado (o lead não fica salvo; o e-mail ainda sai). */
export function storeFromEnv(env: Env): Store | null {
  const url = env.KV_REST_API_URL || env.UPSTASH_REDIS_REST_URL
  const token = env.KV_REST_API_TOKEN || env.UPSTASH_REDIS_REST_TOKEN
  if (url && token) return new RedisStore(new Redis({ url, token, retry: { retries: 1 } }))
  return env.VERCEL ? null : devMemory
}

/** Memória compartilhada entre requisições do mesmo processo (dev local e fallback do rate limit). */
const devMemory = new MemoryStore()
export const fallbackMemory = new MemoryStore()
