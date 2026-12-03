/** Menu mobile e header. */

export function initMenu() {
  const btn = document.querySelector<HTMLButtonElement>('.menu-toggle')!
  const nav = document.getElementById('nav')!

  const set = (open: boolean) => {
    btn.setAttribute('aria-expanded', String(open))
    btn.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu')
    nav.classList.toggle('is-open', open)
  }

  btn.addEventListener('click', () => set(btn.getAttribute('aria-expanded') !== 'true'))
  nav.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).closest('a')) set(false)
  })
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && nav.classList.contains('is-open')) {
      set(false)
      btn.focus()
    }
  })
}

/** Header ganha fundo ao rolar, esconde ao descer e volta ao subir. */
export function initHeader() {
  const header = document.querySelector<HTMLElement>('.site-header')!
  const nav = document.getElementById('nav')!
  let lastY = window.scrollY
  const update = () => {
    const y = window.scrollY
    header.classList.toggle('is-scrolled', y > 12)
    if (Math.abs(y - lastY) < 6) return
    const down = y > lastY && y > header.offsetHeight * 2
    header.classList.toggle('is-hidden', down && !nav.classList.contains('is-open'))
    lastY = y
  }
  window.addEventListener('scroll', update, { passive: true })
  update()
}
