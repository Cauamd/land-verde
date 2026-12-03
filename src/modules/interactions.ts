import { gsap } from 'gsap'

/** Cursor, botões magnéticos, ripple, brilho nos cards e tilt do mockup. */
export function initInteractions(motionOk: boolean) {
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches

  // Ripple (o CSS desliga a animação com movimento reduzido).
  document.addEventListener('pointerdown', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-ripple]')
    if (!btn || !motionOk) return
    const rect = btn.getBoundingClientRect()
    const dot = document.createElement('span')
    dot.className = 'ripple'
    dot.style.left = `${e.clientX - rect.left}px`
    dot.style.top = `${e.clientY - rect.top}px`
    btn.appendChild(dot)
    dot.addEventListener('animationend', () => dot.remove())
  })

  // Spotlight que segue o mouse (--mx/--my usados no radial-gradient do CSS).
  document.querySelectorAll<HTMLElement>('.glow').forEach((card) => {
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect()
      card.style.setProperty('--mx', `${e.clientX - r.left}px`)
      card.style.setProperty('--my', `${e.clientY - r.top}px`)
    })
  })

  if (!finePointer || !motionOk) return

  // Cursor customizado.
  const cursor = document.querySelector<HTMLElement>('.cursor')!
  document.documentElement.classList.add('has-cursor')
  const xTo = gsap.quickTo(cursor, 'x', { duration: 0.35, ease: 'power3.out' })
  const yTo = gsap.quickTo(cursor, 'y', { duration: 0.35, ease: 'power3.out' })
  const label = cursor.querySelector<HTMLElement>('.cursor-label')!
  const interactive = 'a, button, input, select, label, [data-magnetic]'

  window.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return
    cursor.classList.add('is-visible')
    xTo(e.clientX)
    yTo(e.clientY)
  })
  // Cresce em elementos clicáveis; com data-cursor vira um rótulo ("Ver", "Arrastar").
  document.addEventListener('pointerover', (e) => {
    const t = e.target as HTMLElement
    const ctx = t.closest<HTMLElement>('[data-cursor]')
    const text = ctx && !t.closest('button') ? ctx.dataset.cursor! : ''
    label.textContent = text
    cursor.classList.toggle('is-label', !!text)
    cursor.classList.toggle('is-hover', !text && !!t.closest(interactive))
  })
  document.documentElement.addEventListener('pointerleave', () => cursor.classList.remove('is-visible'))

  // Botões magnéticos.
  document.querySelectorAll<HTMLElement>('[data-magnetic]').forEach((el) => {
    const x = gsap.quickTo(el, 'x', { duration: 0.4, ease: 'power3.out' })
    const y = gsap.quickTo(el, 'y', { duration: 0.4, ease: 'power3.out' })
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect()
      x((e.clientX - (r.left + r.width / 2)) * 0.3)
      y((e.clientY - (r.top + r.height / 2)) * 0.4)
    })
    el.addEventListener('pointerleave', () => {
      gsap.to(el, { x: 0, y: 0, duration: 0.8, ease: 'elastic.out(1, 0.4)', overwrite: true })
    })
  })

  // Tilt 3D do mockup seguindo o mouse no hero.
  const hero = document.querySelector<HTMLElement>('.hero')!
  const tilt = document.querySelector<HTMLElement>('[data-tilt]')
  if (!tilt) return
  gsap.set(tilt, { transformPerspective: 1200 })
  const rx = gsap.quickTo(tilt, 'rotationX', { duration: 0.8, ease: 'power3.out' })
  const ry = gsap.quickTo(tilt, 'rotationY', { duration: 0.8, ease: 'power3.out' })
  hero.addEventListener('pointermove', (e) => {
    const r = hero.getBoundingClientRect()
    const px = (e.clientX - r.left) / r.width - 0.5
    const py = (e.clientY - r.top) / r.height - 0.5
    ry(px * 12)
    rx(-py * 8)
  })
  hero.addEventListener('pointerleave', () => {
    rx(0)
    ry(0)
  })
}
