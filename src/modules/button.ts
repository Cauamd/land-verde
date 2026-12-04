/** Botão primário: grava centro e raio do preenchimento circular (CSS em src/styles/button.css). Delegação em document. */
const SEL = '.btn-primary'
const off = (el: HTMLElement) => el.matches('[disabled], [aria-disabled="true"], .is-loading')

/** Ponto do ponteiro no botão (preso à borda) e distância até o canto mais distante. */
function place(el: HTMLElement, e: PointerEvent) {
  const r = el.getBoundingClientRect()
  const x = Math.min(r.width, Math.max(0, e.clientX - r.left))
  const y = Math.min(r.height, Math.max(0, e.clientY - r.top))
  el.style.setProperty('--x', `${x}px`)
  el.style.setProperty('--y', `${y}px`)
  const rMax = Math.hypot(Math.max(x, r.width - x), Math.max(y, r.height - y))
  el.style.setProperty('--r-max', `${rMax}px`)
  return rMax
}

export function initButtons() {
  // pointerenter/leave não sobem: escuta na captura para valer em botões criados depois.
  document.addEventListener(
    'pointerenter',
    (e) => {
      const el = e.target as HTMLElement
      if (e.pointerType === 'touch' || !el.matches?.(SEL) || off(el)) return
      place(el, e)
      el.classList.add('is-fill')
    },
    true,
  )
  document.addEventListener(
    'pointerleave',
    (e) => {
      const el = e.target as HTMLElement
      if (!el.matches?.(SEL) || !el.classList.contains('is-fill')) return
      const before = getComputedStyle(el, '::before')
      const full = parseFloat(before.getPropertyValue('--btn-r')) >= parseFloat(el.style.getPropertyValue('--r-max')) - 0.5
      place(el, e)
      if (full) {
        // Coberto: recomeça do raio que cobre a partir do ponto de saída e encolhe até ele.
        el.classList.add('is-snap')
        void before.getPropertyValue('--btn-r')
        el.classList.remove('is-snap')
      }
      // No meio da animação: o raio segue de onde está (transição contínua), só o centro muda.
      el.classList.remove('is-fill')
    },
    true,
  )
  // Teclado: raio que cobre a partir do centro.
  document.addEventListener('focusin', (e) => {
    const el = (e.target as HTMLElement).closest?.<HTMLElement>(SEL)
    if (!el) return
    const r = el.getBoundingClientRect()
    el.style.setProperty('--r-center', `${Math.hypot(r.width, r.height) / 2}px`)
  })
}
