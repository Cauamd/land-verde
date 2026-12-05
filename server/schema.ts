/**
 * Validação do lead no servidor (zod). Listas válidas (tipos de negócio, módulos) e mensagens de erro
 * vêm de src/content/copy.ts: a mesma fonte do formulário.
 *
 * Imports com extensão .js: o código também roda como ESM do Node (função da Netlify), que exige a extensão.
 */
import { z } from 'zod'
import { copy, shown } from '../src/content/copy.js'

const E = copy.cta.errors

/** Módulos selecionáveis no site (os mesmos 9 dos cards e chips). */
export const MODULES = shown(copy.modules.items).map((m) => ({ id: m.id as string, name: m.name as string }))
const MODULE_IDS = MODULES.map((m) => m.id)
export const BUSINESS_TYPES = copy.cta.businessTypes

/** DDDs brasileiros em uso (Anatel). */
const DDD = new Set([
  11, 12, 13, 14, 15, 16, 17, 18, 19, 21, 22, 24, 27, 28, 31, 32, 33, 34, 35, 37, 38, 41, 42, 43, 44, 45, 46, 47, 48, 49, 51, 53, 54, 55,
  61, 62, 63, 64, 65, 66, 67, 68, 69, 71, 73, 74, 75, 77, 79, 81, 82, 83, 84, 85, 86, 87, 88, 89, 91, 92, 93, 94, 95, 96, 97, 98, 99,
])

/**
 * WhatsApp brasileiro -> E.164 sem "+" (55 + DDD + número). Aceita máscara, +55, 0 de longa distância.
 * Celular: 9 dígitos começando com 9. Fixo: 8 dígitos começando com 2-8. null se inválido.
 */
export function normalizeWhatsapp(raw: string): string | null {
  let d = raw.replace(/\D/g, '')
  if ((d.length === 12 || d.length === 13) && d.startsWith('55')) d = d.slice(2)
  if (d.length === 11 || d.length === 12) d = d.replace(/^0/, '')
  if (d.length !== 10 && d.length !== 11) return null
  if (!DDD.has(Number(d.slice(0, 2)))) return null
  const local = d.slice(2)
  if (local.length === 9 ? local[0] !== '9' : !/^[2-8]/.test(local)) return null
  return `55${d}`
}

/** 5514991121573 -> (14) 99112-1573 */
export function formatWhatsapp(e164: string): string {
  const d = e164.slice(2)
  const local = d.slice(2)
  return `(${d.slice(0, 2)}) ${local.slice(0, -4)}-${local.slice(-4)}`
}

/** HTML ou link (http, www., domínio.tld). */
const HAS_MARKUP_OR_LINK = /<[^>]*>|[<>]|https?:\/\/|www\.|\b[a-z0-9-]+\.(?:com|net|org|info|biz|br|io|co|xyz|ru|top|site|online|app|me|ly)\b/i

const text = (max: number, tooLong: string) =>
  z
    .string({ error: tooLong })
    .transform((s) => s.replace(/\s+/g, ' ').trim())
    .pipe(z.string().max(max, tooLong).refine((s) => !HAS_MARKUP_OR_LINK.test(s), E.noLinks))

export const leadSchema = z.object({
  name: text(80, E.nameLong).pipe(z.string().min(2, E.name)),
  whatsapp: z
    .string({ error: E.phone })
    .max(30, E.phone)
    .transform((s, ctx) => {
      const e164 = normalizeWhatsapp(s)
      if (!e164) ctx.addIssue({ code: 'custom', message: E.phone })
      return e164 ?? ''
    }),
  businessType: z.enum(BUSINESS_TYPES, { error: E.type }),
  modules: z
    .array(z.enum(MODULE_IDS as [string, ...string[]], { error: E.modules }), { error: E.modules })
    .max(MODULE_IDS.length, E.modules)
    .default([])
    .transform((ids) => [...new Set(ids)]),
  message: text(500, E.message).optional().default(''),
  consent: z.literal(true, { error: E.consent }),
})

export type LeadInput = z.output<typeof leadSchema>
export type FieldErrors = Partial<Record<keyof LeadInput, string>>

/** Valida e devolve o lead normalizado ou os erros por campo (o primeiro de cada campo). */
export function parseLead(body: unknown): { ok: true; lead: LeadInput } | { ok: false; fields: FieldErrors } {
  const r = leadSchema.safeParse(body)
  if (r.success) return { ok: true, lead: r.data }
  const fields: FieldErrors = {}
  for (const issue of r.error.issues) {
    const key = issue.path[0] as keyof LeadInput | undefined
    if (key && !fields[key]) fields[key] = issue.message
  }
  return { ok: false, fields }
}

export const moduleNames = (ids: string[]) => ids.map((id) => MODULES.find((m) => m.id === id)?.name ?? id)
