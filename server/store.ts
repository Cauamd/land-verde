/**
 * Backup dos leads, rate limit e dedupe.
 * Produção (Netlify): Netlify Blobs, store "leads" (sem configuração; BlobsStore abaixo).
 * Opcional: Upstash Redis, se KV_REST_API_URL/KV_REST_API_TOKEN (ou UPSTASH_REDIS_REST_URL/_TOKEN) estiverem definidas.
 * Fora da Netlify e sem Redis: memória do processo (só para desenvolvimento).
 *
 * Chaves no Netlify Blobs (store "leads"):
 *   lead/{id}            JSON do LeadRecord
 *   email_pending/{id}   marcador: o e-mail desse lead falhou (reenviar)
 *   dedupe/{e164}        { id, until } do último lead desse WhatsApp
 *   rl/{ipHash}          { n, until } do rate limit
 *
 * Chaves no Redis:
 *   lead:{id}            JSON do LeadRecord
 *   leads                sorted set (score = timestamp) com os ids, do mais antigo ao mais novo
 *   leads:email_pending  set com ids cujo e-mail falhou (reenviar)
 *   dedupe:{e164}        id do último lead desse WhatsApp (expira em 10 min)
 *   rl:{ipHash}          contador do rate limit (expira na janela)
 */
import { Redis } from '@upstash/redis'
import type { Store as BlobStore } from '@netlify/blobs'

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

/**
 * Netlify Blobs (KV da Netlify, consistência forte). Sem incremento atômico: rate limit e dedupe
 * fazem leitura + escrita, o que basta para barrar spam (5 envios / 10 min).
 */
export class BlobsStore implements Store {
  readonly durable = true
  constructor(
    private blobs: BlobStore,
    private now: () => number = Date.now,
  ) {}

  async hit(key: string, limit: number, windowS: number) {
    const k = `rl/${key}`
    const t = this.now()
    const h = (await this.blobs.get(k, { type: 'json' })) as { n: number; until: number } | null
    const next = h && h.until > t ? { n: h.n + 1, until: h.until } : { n: 1, until: t + windowS * 1000 }
    await this.blobs.setJSON(k, next)
    return next.n <= limit
  }
  async claim(e164: string, id: string, ttlS: number) {
    const k = `dedupe/${e164}`
    const t = this.now()
    const c = (await this.blobs.get(k, { type: 'json' })) as { id: string; until: number } | null
    if (c && c.until > t) return c.id
    await this.blobs.setJSON(k, { id, until: t + ttlS * 1000 })
    return null
  }
  async save(rec: LeadRecord) {
    await this.blobs.setJSON(`lead/${rec.id}`, rec)
    if (rec.email_status !== 'enviado') await this.blobs.set(`email_pending/${rec.id}`, rec.created_at)
  }
  async update(id: string, patch: Partial<LeadRecord>) {
    const rec = (await this.blobs.get(`lead/${id}`, { type: 'json' })) as LeadRecord | null
    if (!rec) throw new Error(`lead ${id} não encontrado`)
    const next = { ...rec, ...patch }
    await this.blobs.setJSON(`lead/${id}`, next)
    if (next.email_status === 'enviado') await this.blobs.delete(`email_pending/${id}`)
    else await this.blobs.set(`email_pending/${id}`, next.created_at)
  }
}

type Env = Record<string, string | undefined>

/**
 * Store a partir das envs: Redis se configurado; senão `platform` (Netlify Blobs na função);
 * senão memória (dev local).
 */
export function storeFromEnv(env: Env, platform?: () => Store): Store {
  const url = env.KV_REST_API_URL || env.UPSTASH_REDIS_REST_URL
  const token = env.KV_REST_API_TOKEN || env.UPSTASH_REDIS_REST_TOKEN
  if (url && token) return new RedisStore(new Redis({ url, token, retry: { retries: 1 } }))
  return platform ? platform() : devMemory
}

/** Memória compartilhada entre requisições do mesmo processo (dev local e fallback do rate limit). */
const devMemory = new MemoryStore()
export const fallbackMemory = new MemoryStore()
