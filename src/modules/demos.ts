/** Módulos (seletor + proposta no WhatsApp), calculadora de tempo e formulário final. Textos: src/content/copy.ts. */
import { countUp, format } from './format'
import { waLink } from '../content/contact'
import { leadFromForm, submitLead, type FieldErrors } from '../lib/submitLead'
import { copy, fill } from '../content/copy'

/** Tipo de negócio escolhido no formulário (entra na mensagem do WhatsApp, se informado). */
const businessType = () => (document.getElementById('f-type') as HTMLSelectElement | null)?.value ?? ''
const waMessage = (mods: string[]) =>
  fill(copy.modules.waMessage, { modulos: mods.join(', ') }) + (businessType() ? fill(copy.modules.waMessageType, { tipo: businessType() }) : '')

/* ---------- Módulos: cards selecionáveis, contador e link do WhatsApp ---------- */
export function initModules() {
  const cards = [...document.querySelectorAll<HTMLButtonElement>('.mod[data-mod]')]
  const count = document.getElementById('mod-count')!
  const empty = document.getElementById('mod-empty')!
  const wa = document.getElementById('mod-wa') as HTMLAnchorElement
  const picked = () => cards.filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.dataset.name!)

  const update = () => {
    const mods = picked()
    count.textContent = fill(copy.modules.summary, { n: mods.length, total: cards.length })
    empty.hidden = mods.length > 0
    wa.setAttribute('aria-disabled', String(!mods.length))
    wa.href = mods.length ? waLink(waMessage(mods)) : '#modulos'
    // Sem módulo o link não sai da página; com módulo abre em nova aba (rel fica no HTML).
    if (mods.length) wa.setAttribute('target', '_blank')
    else wa.removeAttribute('target')
  }
  const set = (id: string, on: boolean) => {
    const b = cards.find((x) => x.dataset.mod === id)
    if (b) b.setAttribute('aria-pressed', String(on))
  }

  cards.forEach((b) => b.addEventListener('click', () => (set(b.dataset.mod!, b.getAttribute('aria-pressed') !== 'true'), update())))
  // Sem módulo escolhido: o botão não leva ao WhatsApp, só lembra de escolher.
  wa.addEventListener('click', (e) => {
    if (wa.getAttribute('aria-disabled') !== 'true') return
    e.preventDefault()
    empty.classList.remove('is-shake')
    void empty.offsetWidth
    empty.classList.add('is-shake')
  })
  // "Quero esse módulo" na seção Solução já marca o módulo.
  document.querySelectorAll<HTMLAnchorElement>('a[data-pick]').forEach((a) => a.addEventListener('click', () => (set(a.dataset.pick!, true), update())))
  // O tipo de negócio do formulário muda a mensagem.
  document.getElementById('f-type')?.addEventListener('change', update)
  update()
}

/* ---------- Calculadora de tempo ---------- */
/**
 * Horas por mês = minutos por dia × dias ÷ 60 × (N − 1) ÷ N.
 * Juntar N lugares num só tira (N − 1)/N das trocas entre eles; com 1 lugar não há ganho.
 * É uma estimativa feita só com os números que a pessoa informou (sem porcentagem fixa).
 */
export function initCalculator() {
  const ids = ['c-places', 'c-min', 'c-days', 'c-hour'] as const
  const inputs = ids.map((id) => document.getElementById(id) as HTMLInputElement)
  const outs = ids.map((id) => document.getElementById(`${id}-out`)!)
  const hoursEl = document.getElementById('calc-hours')!
  const moneyEl = document.getElementById('calc-money')!
  const moneyLine = document.getElementById('calc-money-line')!
  let last = { hours: 0, money: 0 }

  const update = () => {
    const [places, min, days, hour] = inputs.map((i) => Number(i.value))
    inputs.forEach((input, k) => {
      const p = ((Number(input.value) - Number(input.min)) / (Number(input.max) - Number(input.min))) * 100
      input.style.setProperty('--p', `${p}%`)
      outs[k].textContent = k === 3 ? (hour ? format(hour, 'brl0') : outs[k].dataset.empty!) : input.value
    })
    const hours = ((min * days) / 60) * ((places - 1) / places)
    const money = hours * hour
    countUp(hoursEl, last.hours, hours, 'int', 0.5)
    moneyLine.hidden = !hour
    // O modelo já tem "R$": mostra só o número.
    if (hour) countUp(moneyEl, last.money, money, 'int', 0.5)
    last = { hours, money }
  }

  inputs.forEach((i) => i.addEventListener('input', update))
  update()
}

/* ---------- Formulário final ---------- */
/** Sequência das partículas (dissolve -> check -> cubo). Recebe o resultado do envio; chama onDrawn quando o check fecha.
 *  Resolve com o resultado do envio. Sem ela (sem WebGL / movimento reduzido), o sucesso usa o check SVG. */
type Celebrate = (result: Promise<boolean>, onDrawn: () => void) => Promise<boolean>
let celebrate: Celebrate | null = null
export function setLeadCelebration(fn: Celebrate) {
  celebrate = fn
  document.getElementById('lead-form')?.classList.add('has-particle-check')
}

export function initLeadForm() {
  const form = document.getElementById('lead-form') as HTMLFormElement
  const name = form.querySelector<HTMLInputElement>('#f-name')!
  const phone = form.querySelector<HTMLInputElement>('#f-phone')!
  const type = form.querySelector<HTMLSelectElement>('#f-type')!
  const msg = form.querySelector<HTMLTextAreaElement>('#f-msg')!
  const consent = form.querySelector<HTMLInputElement>('#f-consent')!
  const E = copy.cta.errors
  /** Time-trap: quando o formulário montou (o servidor recusa envio em menos de 3 s). */
  const startedAt = Date.now()
  let submitted = false

  phone.addEventListener('input', () => {
    const d = phone.value.replace(/\D/g, '').slice(0, 11)
    let v = d
    if (d.length > 2) v = `(${d.slice(0, 2)}) ${d.slice(2)}`
    if (d.length > 6) v = `(${d.slice(0, 2)}) ${d.slice(2, d.length - 4)}-${d.slice(-4)}`
    phone.value = v
  })

  type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
  const rules: [Field, () => string][] = [
    [name, () => (name.value.trim().length < 2 ? E.name : '')],
    [
      phone,
      () => {
        const n = phone.value.replace(/\D/g, '').length
        return n < 10 || n > 11 ? E.phone : ''
      },
    ],
    [type, () => (!type.value ? E.type : '')],
    [msg, () => (msg.value.length > 500 ? E.message : '')],
    [consent, () => (!consent.checked ? E.consent : '')],
  ]

  const check = (el: Field, rule: () => string) => {
    const msg = rule()
    el.setAttribute('aria-invalid', String(!!msg))
    const err = document.getElementById(`${el.id}-err`)!
    if (msg) {
      err.classList.remove('is-hiding')
      err.textContent = msg
    } else if (err.textContent) {
      // Erro corrigido: some com transição antes de sair do layout.
      err.classList.add('is-hiding')
      setTimeout(() => {
        if (!err.classList.contains('is-hiding')) return
        err.textContent = ''
        err.classList.remove('is-hiding')
      }, 220)
    }
    return !msg
  }

  rules.forEach(([el, rule]) => {
    const live = el instanceof HTMLSelectElement || (el instanceof HTMLInputElement && el.type === 'checkbox')
    el.addEventListener(live ? 'change' : 'input', () => submitted && check(el, rule))
    el.addEventListener('blur', () => submitted && check(el, rule))
  })

  // Cloudflare Turnstile (opcional): só com VITE_TURNSTILE_SITE_KEY (chave pública). O secret fica no servidor.
  const turnstileKey = import.meta.env.VITE_TURNSTILE_SITE_KEY as string | undefined
  const btn = form.querySelector<HTMLButtonElement>('.submit-btn')!
  if (turnstileKey) {
    const box = Object.assign(document.createElement('div'), { className: 'cf-turnstile' })
    box.dataset.sitekey = turnstileKey
    box.dataset.language = 'pt-br'
    btn.before(box)
    document.head.append(Object.assign(document.createElement('script'), { src: 'https://challenges.cloudflare.com/turnstile/v0/api.js', async: true }))
  }

  const btnText = btn.querySelector<HTMLElement>('.btn-text')!
  const label = btnText.textContent
  const formErr = document.getElementById('form-err')!
  let busy = false

  /** Erro geral. Com `withWa`, "WhatsApp" no texto vira link wa.me (fallback do envio). */
  const showFormError = (text: string, withWa = true) => {
    const [before, after] = text.split('WhatsApp')
    if (!withWa || after === undefined) {
      formErr.textContent = text
      return
    }
    const a = Object.assign(document.createElement('a'), { href: waLink(), textContent: 'WhatsApp', className: 'text-link', target: '_blank', rel: 'noopener noreferrer' })
    formErr.replaceChildren(before, a, after)
  }

  const setBusy = (on: boolean) => {
    busy = on
    btn.classList.toggle('is-loading', on)
    btn.setAttribute('aria-disabled', String(on))
    btnText.textContent = on ? copy.cta.loading : label
    form.classList.toggle('is-loading', on)
    if (on) form.setAttribute('aria-busy', 'true')
    else form.removeAttribute('aria-busy')
  }
  let shown = false
  const showSuccess = () => {
    if (shown) return
    shown = true
    form.classList.add('is-done')
    // "Ou fale com a gente agora": WhatsApp com a mensagem de quem acabou de deixar o contato.
    ;(document.getElementById('wa-link') as HTMLAnchorElement).href = waLink(copy.contact.waAfterLead)
    form.querySelector<HTMLElement>('.form-success')!.focus({ preventScroll: true })
  }

  /** Erros por campo vindos do servidor (mesmos textos de copy.cta.errors). */
  const FIELD_EL: Record<keyof FieldErrors, Field | null> = { name, whatsapp: phone, businessType: type, message: msg, consent, modules: null }
  const showFieldErrors = (fields: FieldErrors) => {
    let first: Field | null = null
    for (const [k, text] of Object.entries(fields) as [keyof FieldErrors, string][]) {
      const el = FIELD_EL[k]
      if (!el) {
        showFormError(text, false)
        continue
      }
      check(el, () => text)
      first ??= el
    }
    first?.focus()
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault()
    if (busy || shown) return // sem envio duplo durante o envio e a animação
    submitted = true
    formErr.textContent = ''
    const invalid = rules.filter(([el, rule]) => !check(el, rule))
    if (invalid.length) {
      // Erro inline, sem partículas.
      invalid[0][0].focus()
      return
    }
    setBusy(true)
    // A animação começa já; o check das partículas só é desenhado se o servidor responder 200.
    const sending = submitLead(leadFromForm(form, startedAt))
    const okP = sending.then((r) => r.ok)
    const ok = celebrate ? await celebrate(okP, showSuccess) : await okP
    const result = await sending
    setBusy(false)
    if (ok) return showSuccess()
    ;(window as { turnstile?: { reset(): void } }).turnstile?.reset()
    if (result.ok) return
    if (result.kind === 'fields') showFieldErrors(result.fields)
    else if (result.kind === 'too_fast') showFormError(E.tooFast, false)
    else if (result.kind === 'rate_limited') showFormError(E.rateLimited)
    else showFormError(copy.cta.error)
  })
}
