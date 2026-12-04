/**
 * Envio do lead do formulário final (#lead-form).
 *
 * TODO(backend): ainda NÃO existe backend. Os dados do formulário não são enviados para servidor nenhum.
 *   Quando houver um endpoint:
 *   1. Implemente o POST em `submitLead` (ex.: `fetch('/api/leads', { method: 'POST', body: JSON.stringify(lead) })`)
 *      e resolva `false` em erro (o formulário mostra copy.cta.error).
 *   2. Troque `HAS_BACKEND` para `true`: o formulário deixa de abrir o WhatsApp sozinho.
 *
 * Fallback atual (HAS_BACKEND = false): ao enviar um formulário válido, abre o WhatsApp da Evo (wa.me)
 * com nome, tipo de negócio e módulos de interesse pré-preenchidos na mensagem. A pessoa só toca em enviar.
 */
import { copy, fill } from '../content/copy'
import { waLink } from '../content/contact'

export const HAS_BACKEND = false

export type Lead = { name: string; phone: string; type: string; modules: string[]; message: string }

export function leadFromForm(form: HTMLFormElement): Lead {
  const data = new FormData(form)
  const str = (k: string) => String(data.get(k) ?? '').trim()
  return { name: str('name'), phone: str('phone'), type: str('type'), modules: data.getAll('modules').map(String), message: str('message') }
}

/** Mensagem do fallback: nome, tipo de negócio e módulos (se marcados). */
export const leadMessage = (lead: Lead) =>
  fill(copy.contact.waLead, { nome: lead.name, tipo: lead.type }) +
  (lead.modules.length ? fill(copy.contact.waLeadModules, { modulos: lead.modules.join(', ') }) : '')

/**
 * Abre o WhatsApp com os dados do lead. Precisa rodar no mesmo tique do clique em enviar
 * (antes de qualquer await), senão o navegador bloqueia a nova aba.
 */
export function openLeadFallback(lead: Lead) {
  if (HAS_BACKEND) return
  window.open(waLink(leadMessage(lead)), '_blank', 'noopener,noreferrer')
}

/** Envio para o backend. Hoje: simulado (resolve true), ver TODO acima. */
export function submitLead(lead: Lead): Promise<boolean> {
  void lead
  return new Promise((resolve) => window.setTimeout(() => resolve(true), 900))
}
