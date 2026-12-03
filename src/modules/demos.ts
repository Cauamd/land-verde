/** Demos já existentes: preços (toggle mensal/anual + simulador), calculadora e formulário final. Lógica original preservada. */
import { countUp, format, rollText } from './format'
import { site } from '../../site.config'

export function initPricing(motionOk: boolean) {
  const sw = document.getElementById('billing-switch') as HTMLButtonElement
  const labels = [document.getElementById('billing-monthly')!, document.getElementById('billing-annual')!]
  const amounts = [...document.querySelectorAll<HTMLElement>('.plan-price .amount')]
  const billed = [...document.querySelectorAll<HTMLElement>('.plan-billed')]

  const set = (annual: boolean) => {
    sw.setAttribute('aria-checked', String(annual))
    labels[0].classList.toggle('is-on', !annual)
    labels[1].classList.toggle('is-on', annual)
    amounts.forEach((el) => {
      const to = parseFloat(annual ? el.dataset.annual! : el.dataset.monthly!)
      el.dataset.current = String(to)
      // Mesmo formato nos dois modos (29,00 / 23,20) para os dígitos rolarem no lugar.
      rollText(el, to.toLocaleString('pt-BR', { minimumFractionDigits: 2 }), motionOk)
    })
    billed.forEach((el) => (el.textContent = annual ? el.dataset.annualText! : el.dataset.monthlyText!))
  }

  sw.addEventListener('click', () => set(sw.getAttribute('aria-checked') !== 'true'))
  labels[0].addEventListener('click', () => set(false))
  labels[1].addEventListener('click', () => set(true))
  set(false)
  initPlanSimulator()
}

/** Recomenda o plano pelo volume de vendas e pessoas, e estima a economia vs. caderninho. */
function initPlanSimulator() {
  const sales = document.getElementById('s-sales') as HTMLInputElement
  const salesOut = document.getElementById('s-sales-out')!
  const usersOut = document.getElementById('s-users')!
  const planEl = document.getElementById('sim-plan')!
  const saveEl = document.getElementById('sim-save')!
  const hoursEl = document.getElementById('sim-hours')!
  const plans = [...document.querySelectorAll<HTMLElement>('.plan[data-plan]')]
  const { minutesPerSale, timeSaved, hourValue } = site.simulator
  let users = 1
  let lastSave = 0

  const update = () => {
    const n = Number(sales.value)
    sales.style.setProperty('--p', `${((n - Number(sales.min)) / (Number(sales.max) - Number(sales.min))) * 100}%`)
    salesOut.textContent = n.toLocaleString('pt-BR')
    usersOut.textContent = String(users)
    const pick = plans.find((p) => n <= Number(p.dataset.sales) && users <= Number(p.dataset.users)) ?? plans[plans.length - 1]
    plans.forEach((p) => p.classList.toggle('is-recommended', p === pick))
    planEl.textContent = `Plano ${pick.dataset.name}`
    const hours = (n * minutesPerSale * timeSaved) / 60
    const save = hours * hourValue
    countUp(saveEl, lastSave, save, 'brl0', 0.5)
    lastSave = save
    hoursEl.textContent = `(${Math.round(hours).toLocaleString('pt-BR')} h)`
  }

  sales.addEventListener('input', update)
  document.querySelectorAll<HTMLButtonElement>('[data-users-step]').forEach((b) =>
    b.addEventListener('click', () => {
      users = Math.max(1, Math.min(5, users + Number(b.dataset.usersStep)))
      update()
    }),
  )
  update()
}

/* ---------- Calculadora ---------- */
export function initCalculator() {
  const ids = ['c-sales', 'c-min', 'c-days', 'c-hour'] as const
  const inputs = ids.map((id) => document.getElementById(id) as HTMLInputElement)
  const outs = ids.map((id) => document.getElementById(`${id}-out`)!)
  const hoursEl = document.getElementById('calc-hours')!
  const moneyEl = document.getElementById('calc-money')!
  const SAVED = 0.8
  let last = { hours: 0, money: 0 }

  const update = () => {
    const [sales, min, days, hour] = inputs.map((i) => Number(i.value))
    inputs.forEach((input, k) => {
      const p = ((Number(input.value) - Number(input.min)) / (Number(input.max) - Number(input.min))) * 100
      input.style.setProperty('--p', `${p}%`)
      outs[k].textContent = k === 3 ? format(Number(input.value), 'brl0') : input.value
    })
    const hours = (sales * min * days * SAVED) / 60
    const money = hours * hour
    countUp(hoursEl, last.hours, hours, 'int', 0.5)
    countUp(moneyEl, last.money, money, 'brl0', 0.5)
    last = { hours, money }
  }

  inputs.forEach((i) => i.addEventListener('input', update))
  update()
}

/* ---------- Formulário final ---------- */
export function initLeadForm() {
  const form = document.getElementById('lead-form') as HTMLFormElement
  const name = form.querySelector<HTMLInputElement>('#f-name')!
  const phone = form.querySelector<HTMLInputElement>('#f-phone')!
  const type = form.querySelector<HTMLSelectElement>('#f-type')!
  let submitted = false

  phone.addEventListener('input', () => {
    const d = phone.value.replace(/\D/g, '').slice(0, 11)
    let v = d
    if (d.length > 2) v = `(${d.slice(0, 2)}) ${d.slice(2)}`
    if (d.length > 6) v = `(${d.slice(0, 2)}) ${d.slice(2, d.length - 4)}-${d.slice(-4)}`
    phone.value = v
  })

  const rules: [HTMLInputElement | HTMLSelectElement, () => string][] = [
    [name, () => (name.value.trim().length < 2 ? 'Digite seu nome.' : '')],
    [
      phone,
      () => {
        const n = phone.value.replace(/\D/g, '').length
        return n < 10 || n > 11 ? 'Digite um WhatsApp com DDD, como (11) 91234-5678.' : ''
      },
    ],
    [type, () => (!type.value ? 'Escolha o tipo do seu negócio.' : '')],
  ]

  const check = (el: HTMLInputElement | HTMLSelectElement, rule: () => string) => {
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
    el.addEventListener(el instanceof HTMLSelectElement ? 'change' : 'input', () => submitted && check(el, rule))
    el.addEventListener('blur', () => submitted && check(el, rule))
  })

  form.addEventListener('submit', (e) => {
    e.preventDefault()
    submitted = true
    const invalid = rules.filter(([el, rule]) => !check(el, rule))
    if (invalid.length) {
      invalid[0][0].focus()
      return
    }
    const btn = form.querySelector<HTMLButtonElement>('.submit-btn')!
    btn.classList.add('is-loading')
    btn.querySelector('.btn-text')!.textContent = 'Enviando…'
    form.classList.add('is-loading')
    form.setAttribute('aria-busy', 'true')
    // Simula o envio. Troque por um fetch para a sua API.
    window.setTimeout(() => {
      form.classList.remove('is-loading')
      form.classList.add('is-done')
      form.removeAttribute('aria-busy')
      document.getElementById('success-name')!.textContent = name.value.trim().split(' ')[0]
      document.getElementById('success-phone')!.textContent = phone.value
      const msg = `Oi! Sou ${name.value.trim()} e quero começar meu teste do ${site.name}.`
      ;(document.getElementById('wa-link') as HTMLAnchorElement).href =
        `https://wa.me/55${site.whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(msg)}`
      form.querySelector<HTMLElement>('.form-success')!.focus()
    }, 1400)
  })
}

