import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { countUp, format, brl, rollText } from './format'
import { site } from '../../site.config'

/* ---------- Recursos: abas + seção fixa no scroll ---------- */
export function initFeatures(motionOk: boolean, scrollTo: (t: HTMLElement | number) => void) {
  const section = document.querySelector<HTMLElement>('.features')!
  const tabs = [...section.querySelectorAll<HTMLButtonElement>('[role="tab"]')]
  const panels = tabs.map((t) => document.getElementById(t.getAttribute('aria-controls')!)!)
  const dots = [...section.querySelectorAll<HTMLElement>('.features-dots i')]
  const bar = section.querySelector<HTMLElement>('.feature-progress span')
  let current = 0
  let pin: ScrollTrigger | null = null

  const setActive = (i: number, focus = false) => {
    if (i === current && !focus) return
    const prev = current
    current = i
    tabs.forEach((t, k) => {
      const on = k === i
      t.setAttribute('aria-selected', String(on))
      t.tabIndex = on ? 0 : -1
      dots[k]?.classList.toggle('is-on', on)
    })
    if (bar && !pin) bar.style.transform = `scaleY(${(i + 1) / tabs.length})`
    panels.forEach((p, k) => {
      if (k !== i) {
        gsap.killTweensOf(p)
        gsap.set(p, { clearProps: 'opacity,visibility,transform' })
      }
      p.hidden = k !== i
      p.classList.toggle('is-active', k === i)
    })
    if (focus) tabs[i].focus()
    if (motionOk && prev !== i) {
      const dir = i > prev ? 1 : -1
      gsap.fromTo(panels[i], { opacity: 0, y: 40 * dir, scale: 0.96 }, { opacity: 1, y: 0, scale: 1, duration: 0.7, ease: 'power3.out' })
    }
  }

  const goTo = (i: number, focus: boolean) => {
    if (pin) {
      // Com a seção fixa, a aba ativa é definida pela posição do scroll.
      const pos = pin.start + ((i + 0.5) / tabs.length) * (pin.end - pin.start)
      scrollTo(pos)
      if (focus) tabs[i].focus()
    }
    setActive(i, focus)
  }

  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => goTo(i, false))
    tab.addEventListener('keydown', (e) => {
      const keys: Record<string, number> = {
        ArrowDown: i + 1,
        ArrowRight: i + 1,
        ArrowUp: i - 1,
        ArrowLeft: i - 1,
        Home: 0,
        End: tabs.length - 1,
      }
      if (!(e.key in keys)) return
      e.preventDefault()
      goTo((keys[e.key] + tabs.length) % tabs.length, true)
    })
  })
  dots[0]?.classList.add('is-on')

  const mm = gsap.matchMedia()
  mm.add('(min-width: 960px) and (min-height: 680px) and (prefers-reduced-motion: no-preference)', () => {
    pin = ScrollTrigger.create({
      trigger: section,
      start: 'top top',
      end: () => `+=${window.innerHeight * tabs.length * 0.6}`,
      pin: true,
      anticipatePin: 1,
      onUpdate: (self) => {
        // Indicador lateral acompanha o scroll de forma contínua.
        if (bar) bar.style.transform = `scaleY(${Math.max(1 / tabs.length, self.progress)})`
        setActive(Math.min(tabs.length - 1, Math.floor(self.progress * tabs.length)))
      },
    })
    return () => {
      pin = null
    }
  })
}

/* ---------- Carrossel arrastável ---------- */
export function initCarousel(motionOk: boolean) {
  const viewport = document.querySelector<HTMLElement>('.carousel-viewport')!
  const track = viewport.querySelector<HTMLElement>('.carousel-track')!
  const cards = [...track.children] as HTMLElement[]
  const prevBtn = document.querySelector<HTMLButtonElement>('.carousel-nav [data-dir="-1"]')!
  const nextBtn = document.querySelector<HTMLButtonElement>('.carousel-nav [data-dir="1"]')!
  let x = 0
  let index = 0

  const minX = () => Math.min(0, viewport.clientWidth - track.scrollWidth)
  const xFor = (i: number) => Math.max(minX(), -cards[i].offsetLeft)
  const lastIndex = () => {
    const m = minX()
    const i = cards.findIndex((c) => -c.offsetLeft <= m)
    return i === -1 ? cards.length - 1 : i
  }

  const go = (i: number, duration = 0.7) => {
    index = Math.max(0, Math.min(lastIndex(), i))
    x = xFor(index)
    gsap.to(track, { x, duration: motionOk ? duration : 0, ease: 'power3.out', overwrite: true })
    prevBtn.disabled = index === 0
    nextBtn.disabled = index >= lastIndex()
    cards.forEach((c, k) => c.setAttribute('aria-hidden', String(k < index || c.offsetLeft + x > viewport.clientWidth)))
  }

  prevBtn.addEventListener('click', () => go(index - 1))
  nextBtn.addEventListener('click', () => go(index + 1))
  viewport.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') go(index + 1)
    else if (e.key === 'ArrowLeft') go(index - 1)
    else return
    e.preventDefault()
  })

  let startX = 0
  let startPos = 0
  let dragging = false
  let moved = false
  let velocity = 0
  let lastX = 0
  let lastT = 0

  viewport.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return
    dragging = true
    moved = false
    startX = e.clientX
    startPos = x
    velocity = 0
    lastX = e.clientX
    lastT = performance.now()
    gsap.killTweensOf(track)
  })
  window.addEventListener('pointermove', (e) => {
    if (!dragging) return
    const dx = e.clientX - startX
    if (!moved && Math.abs(dx) > 6) {
      moved = true
      viewport.classList.add('is-dragging')
      viewport.setPointerCapture?.(e.pointerId)
    }
    if (!moved) return
    const now = performance.now()
    // Velocidade em px/ms, suavizada para não depender de um único evento.
    velocity = velocity * 0.6 + ((e.clientX - lastX) / Math.max(1, now - lastT)) * 0.4
    lastX = e.clientX
    lastT = now
    let next = startPos + dx
    const m = minX()
    if (next > 0) next *= 0.35
    if (next < m) next = m + (next - m) * 0.35
    x = next
    gsap.set(track, { x })
  })
  const end = () => {
    if (!dragging) return
    dragging = false
    viewport.classList.remove('is-dragging')
    if (!moved) return
    // Inércia: projeta onde o trilho pararia com a velocidade do arraste e encaixa no card mais próximo.
    if (performance.now() - lastT > 120) velocity = 0
    const projected = x + velocity * (motionOk ? 320 : 0)
    const dir = projected < startPos ? 1 : -1
    let best = 0
    let bestDist = Infinity
    cards.forEach((_, k) => {
      const d = Math.abs(xFor(k) - projected) - (Math.sign(startPos - xFor(k)) === dir ? 40 : 0)
      if (d < bestDist) {
        bestDist = d
        best = k
      }
    })
    go(best, 0.9 + Math.min(0.6, Math.abs(velocity) * 0.25))
  }
  window.addEventListener('pointerup', end)
  window.addEventListener('pointercancel', end)
  viewport.addEventListener('click', (e) => moved && e.preventDefault(), true)
  window.addEventListener('resize', () => go(index))
  go(0)
}

/* ---------- Preços mensal/anual ---------- */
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

/* ---------- FAQ ---------- */
export function initFaq() {
  document.querySelectorAll<HTMLElement>('.acc-item').forEach((item) => {
    const btn = item.querySelector<HTMLButtonElement>('.acc-btn')!
    const panel = item.querySelector<HTMLElement>('.acc-panel')!
    panel.inert = true
    btn.addEventListener('click', () => {
      const open = btn.getAttribute('aria-expanded') !== 'true'
      btn.setAttribute('aria-expanded', String(open))
      item.classList.toggle('is-open', open)
      panel.inert = !open
    })
    panel.addEventListener('transitionend', (e) => {
      if (e.propertyName === 'grid-template-rows') ScrollTrigger.refresh()
    })
  })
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
    document.getElementById(`${el.id}-err`)!.textContent = msg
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

export { brl }
