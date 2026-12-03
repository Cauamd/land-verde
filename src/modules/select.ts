/**
 * Dropdown customizado sobre um <select> nativo (padrão WAI-ARIA "select-only combobox").
 *
 * O <select> continua no DOM (visually-hidden) com name/value/required: validação, envio e
 * qualquer código que leia select.value seguem funcionando. Cada escolha dispara "change" e "input".
 * O painel vai para o <body> (position absolute), então molduras com overflow/transform não o cortam.
 * Em telas <= 640px o painel vira bottom sheet (arraste para fechar).
 *
 * Uso: enhanceSelect(selectEl) ou initSelects() para todos os selects da página.
 * Ícones opcionais: data-icons="store,food,scissors,wrench,person,dots" (um por opção, em ordem).
 */

const svg = (cls: string, body: string) =>
  `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`

const ICONS: Record<string, string> = {
  store: '<path d="M4 10v10h16V10M3 10l2-6h14l2 6M3 10a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0M10 20v-5h4v5"/>',
  food: '<path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M17 21V3c-2 1.5-3 4-3 7v3h3"/>',
  scissors: '<circle cx="6" cy="6" r="2.5"/><circle cx="6" cy="18" r="2.5"/><path d="M8 7.5 20 18M8 16.5 20 6"/>',
  wrench: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.8-3.8a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9z"/>',
  person: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-6 8-6s8 2 8 6"/>',
  dots: '<circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/>',
}
const CHEVRON = svg('cs-chev', '<path d="m6 9 6 6 6-6"/>')
const CHECK = svg('cs-check', '<path pathLength="1" d="m5 12.5 4.5 4.5L19 7.5"/>')

const SHEET = '(max-width: 640px)'
const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

export function enhanceSelect(select: HTMLSelectElement) {
  const id = select.id
  const label = document.querySelector<HTMLLabelElement>(`label[for="${id}"]`)
  const icons = (select.dataset.icons ?? '').split(',').filter(Boolean)
  const placeholder = [...select.options].find((o) => o.value === '')?.text ?? ''
  const items = [...select.options].filter((o) => o.value !== '')

  // Estrutura: wrapper com o select escondido + gatilho; painel e overlay no <body>.
  const wrap = document.createElement('div')
  wrap.className = 'cselect'
  select.before(wrap)
  wrap.append(select)
  select.classList.add('visually-hidden')
  select.tabIndex = -1
  select.setAttribute('aria-hidden', 'true')

  const btn = document.createElement('button')
  btn.type = 'button'
  btn.id = `${id}-btn`
  btn.className = 'cs-trigger'
  btn.setAttribute('role', 'combobox')
  btn.setAttribute('aria-haspopup', 'listbox')
  btn.setAttribute('aria-expanded', 'false')
  btn.setAttribute('aria-controls', `${id}-list`)
  if (select.required) btn.setAttribute('aria-required', 'true')
  const describedBy = select.getAttribute('aria-describedby')
  if (describedBy) btn.setAttribute('aria-describedby', describedBy)
  if (label) {
    label.id ||= `${id}-label`
    label.htmlFor = btn.id
    btn.setAttribute('aria-labelledby', `${label.id} ${id}-value`)
  }
  btn.innerHTML = `<span class="cs-value" id="${id}-value"></span>${CHEVRON}`
  wrap.append(btn)
  const valueEl = btn.querySelector<HTMLElement>('.cs-value')!

  const panel = document.createElement('div')
  panel.className = 'cs-panel'
  panel.innerHTML =
    `<div class="cs-grab" aria-hidden="true"><span></span><p>${label?.textContent ?? ''}</p></div>` +
    `<ul class="cs-list" role="listbox" id="${id}-list" tabindex="-1" data-lenis-prevent${label ? ` aria-labelledby="${label.id}"` : ''}>` +
    items
      .map(
        (o, i) =>
          `<li class="cs-opt" role="option" id="${id}-opt-${i}" aria-selected="false" style="--i:${i}">` +
          (icons[i] && ICONS[icons[i]] ? svg('cs-ico', ICONS[icons[i]]) : '') +
          `<span class="cs-text"></span>${CHECK}</li>`,
      )
      .join('') +
    '</ul>'
  const opts = [...panel.querySelectorAll<HTMLLIElement>('.cs-opt')]
  opts.forEach((li, i) => (li.querySelector('.cs-text')!.textContent = items[i].text))
  const list = panel.querySelector<HTMLElement>('.cs-list')!
  const overlay = document.createElement('div')
  overlay.className = 'cs-overlay'
  document.body.append(overlay, panel)

  let open = false
  let active = -1

  /* Valor exibido no gatilho (com fade rápido na troca). */
  const selectedIndex = () => items.findIndex((o) => o.value === select.value && select.value !== '')
  function render(animate: boolean) {
    const i = selectedIndex()
    valueEl.textContent = i < 0 ? placeholder : items[i].text
    valueEl.classList.toggle('is-placeholder', i < 0)
    opts.forEach((li, k) => li.setAttribute('aria-selected', String(k === i)))
    if (animate) {
      valueEl.classList.remove('is-swap')
      void valueEl.offsetWidth
      valueEl.classList.add('is-swap')
    }
  }

  function setActive(i: number) {
    active = Math.max(0, Math.min(items.length - 1, i))
    opts.forEach((li, k) => li.classList.toggle('is-active', k === active))
    btn.setAttribute('aria-activedescendant', opts[active].id)
    // Mantém a opção ativa visível dentro da lista (sem rolar a página).
    const li = opts[active]
    if (li.offsetTop < list.scrollTop) list.scrollTop = li.offsetTop - 6
    else if (li.offsetTop + li.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = li.offsetTop + li.offsetHeight - list.clientHeight + 6
  }

  function choose(i: number) {
    const changed = items[i].value !== select.value
    select.value = items[i].value
    render(changed)
    if (changed) {
      select.dispatchEvent(new Event('input', { bubbles: true }))
      select.dispatchEvent(new Event('change', { bubbles: true }))
    }
    close()
  }

  /* Posição: abaixo do gatilho, ou acima se faltar espaço; no mobile, bottom sheet. */
  function place() {
    const sheet = matchMedia(SHEET).matches
    panel.classList.toggle('is-sheet', sheet)
    overlay.classList.toggle('is-sheet', sheet)
    if (sheet) {
      panel.style.cssText = ''
      return
    }
    const r = btn.getBoundingClientRect()
    panel.style.width = `${r.width}px`
    panel.style.left = `${r.left + scrollX}px`
    const h = panel.offsetHeight
    const below = innerHeight - r.bottom
    const up = below < h + 12 && r.top > below
    panel.classList.toggle('is-up', up)
    panel.style.top = `${(up ? r.top - h - 6 : r.bottom + 6) + scrollY}px`
  }

  function openList(at?: number) {
    if (open) return
    open = true
    place()
    panel.classList.add('is-open')
    overlay.classList.add('is-open')
    wrap.classList.add('is-open')
    btn.setAttribute('aria-expanded', 'true')
    setActive(at ?? Math.max(0, selectedIndex()))
    if (panel.classList.contains('is-sheet')) document.documentElement.classList.add('cs-lock')
  }

  function close(focus = true) {
    if (!open) return
    open = false
    panel.classList.remove('is-open')
    overlay.classList.remove('is-open')
    wrap.classList.remove('is-open')
    panel.style.transform = ''
    btn.setAttribute('aria-expanded', 'false')
    btn.removeAttribute('aria-activedescendant')
    document.documentElement.classList.remove('cs-lock')
    if (focus) btn.focus({ preventScroll: true })
  }

  /* Digitar uma letra pula para a opção que começa com ela (repetir a letra alterna). */
  let typed = ''
  let typedAt = 0
  function typeahead(ch: string) {
    const now = performance.now()
    typed = now - typedAt > 600 ? ch : typed + ch
    typedAt = now
    const q = norm(typed)
    const start = typed.length === 1 ? active + 1 : active
    const order = items.map((_, k) => (start + k) % items.length)
    const hit = order.find((k) => norm(items[k].text).startsWith(q)) ?? (q.length > 1 ? undefined : order.find((k) => norm(items[k].text).startsWith(q[0])))
    if (hit !== undefined) setActive(hit)
  }

  btn.addEventListener('click', (e) => {
    if (e.detail === 0) return // clique gerado pelo teclado: o keydown já tratou
    open ? close() : openList()
  })

  btn.addEventListener('keydown', (e) => {
    const k = e.key
    if (!open) {
      if (['Enter', ' ', 'ArrowDown', 'ArrowUp', 'Home', 'End'].includes(k)) {
        e.preventDefault()
        openList(k === 'Home' ? 0 : k === 'End' || k === 'ArrowUp' ? items.length - 1 : undefined)
      } else if (k.length === 1 && /\S/.test(k) && !e.ctrlKey && !e.metaKey && !e.altKey) {
        openList()
        typeahead(k)
      }
      return
    }
    switch (k) {
      case 'ArrowDown':
        setActive(active + 1)
        break
      case 'ArrowUp':
        setActive(active - 1)
        break
      case 'Home':
      case 'PageUp':
        setActive(k === 'Home' ? 0 : active - 5)
        break
      case 'End':
      case 'PageDown':
        setActive(k === 'End' ? items.length - 1 : active + 5)
        break
      case 'Enter':
      case ' ':
        choose(active)
        break
      case 'Escape':
        close()
        break
      case 'Tab':
        close(false)
        return
      default:
        if (k.length === 1 && /\S/.test(k) && !e.ctrlKey && !e.metaKey && !e.altKey) typeahead(k)
        else return
    }
    e.preventDefault()
  })

  opts.forEach((li, i) => {
    li.addEventListener('pointerdown', (e) => e.preventDefault()) // o foco fica no gatilho
    li.addEventListener('pointermove', () => i !== active && setActive(i))
    li.addEventListener('click', () => choose(i))
  })

  // Fecha ao clicar fora (o overlay do sheet conta como fora).
  document.addEventListener('pointerdown', (e) => {
    const t = e.target as Node
    if (open && !wrap.contains(t) && !panel.contains(t)) close(false)
  })
  addEventListener('resize', () => open && place())

  /* Bottom sheet: arrastar a alça para baixo fecha. */
  const grab = panel.querySelector<HTMLElement>('.cs-grab')!
  let y0 = 0
  let dy = 0
  let t0 = 0
  grab.addEventListener('pointerdown', (e) => {
    if (!panel.classList.contains('is-sheet')) return
    y0 = e.clientY
    dy = 0
    t0 = performance.now()
    grab.setPointerCapture(e.pointerId)
    panel.classList.add('is-dragging')
  })
  grab.addEventListener('pointermove', (e) => {
    if (!panel.classList.contains('is-dragging')) return
    dy = Math.max(0, e.clientY - y0)
    panel.style.transform = `translateY(${dy}px)`
  })
  const release = () => {
    if (!panel.classList.contains('is-dragging')) return
    panel.classList.remove('is-dragging')
    const fast = dy / Math.max(1, performance.now() - t0) > 0.5
    if (dy > 90 || (fast && dy > 24)) close()
    else panel.style.transform = ''
  }
  grab.addEventListener('pointerup', release)
  grab.addEventListener('pointercancel', release)

  // O código da página foca o <select> (ex.: primeiro campo inválido): o foco vai para o gatilho.
  select.addEventListener('focus', () => btn.focus())
  // Estado de erro espelhado no gatilho.
  const mirror = () => {
    const v = select.getAttribute('aria-invalid')
    v === null ? btn.removeAttribute('aria-invalid') : btn.setAttribute('aria-invalid', v)
  }
  new MutationObserver(mirror).observe(select, { attributes: true, attributeFilter: ['aria-invalid'] })
  // Valor trocado por código (ou reset do formulário) atualiza o gatilho.
  select.addEventListener('change', () => render(false))
  select.form?.addEventListener('reset', () => setTimeout(() => render(false)))

  render(false)
  mirror()
}

export function initSelects(root: ParentNode = document) {
  root.querySelectorAll<HTMLSelectElement>('select:not([multiple])').forEach(enhanceSelect)
}
