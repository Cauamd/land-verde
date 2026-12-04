/** Elementos globais: menu, header, texto rolante dos links, decode e cursor. */
import { gsap } from 'gsap'
import { copy } from '../content/copy'

const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789#%&*+=/<>'

/** Embaralha o texto e revela da esquerda para a direita (decode). */
const running = new WeakMap<HTMLElement, gsap.core.Tween>()

export function scramble(el: HTMLElement, text: string, duration = 0.6) {
  const state = { p: 0 }
  running.get(el)?.kill()
  const tween = gsap.to(state, {
    p: 1,
    duration,
    ease: 'power2.out',
    onUpdate: () => {
      const n = Math.floor(state.p * text.length)
      let out = text.slice(0, n)
      for (let i = n; i < text.length; i++) out += text[i] === ' ' ? ' ' : GLYPHS[(Math.random() * GLYPHS.length) | 0]
      el.textContent = out
    },
    onComplete: () => (el.textContent = text),
  })
  running.set(el, tween)
  return tween
}

/** Links com data-roll: texto duplicado que sobe no hover, o novo entra com decode. */
export function initRollLinks(motionOk: boolean) {
  document.querySelectorAll<HTMLAnchorElement>('a[data-roll]').forEach((a) => {
    const textNode = [...a.childNodes].find((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim())
    if (!textNode) return
    const text = textNode.textContent!.trim()
    const roll = document.createElement('span')
    roll.className = 'roll'
    roll.innerHTML = '<span></span><span aria-hidden="true"></span>'
    roll.firstElementChild!.textContent = text
    roll.lastElementChild!.textContent = text
    textNode.replaceWith(roll)
    if (!motionOk) return
    const incoming = roll.lastElementChild as HTMLElement
    a.addEventListener('mouseenter', () => scramble(incoming, text, 0.45))
  })
}

export function initMenu(onNavigate: () => void) {
  const btn = document.querySelector<HTMLButtonElement>('.menu-toggle')!
  const menu = document.getElementById('menu')!
  const set = (open: boolean) => {
    btn.setAttribute('aria-expanded', String(open))
    btn.setAttribute('aria-label', open ? copy.global.close : copy.global.menu)
    menu.hidden = !open
    document.documentElement.classList.toggle('menu-open', open)
    if (open) {
      gsap.fromTo(menu.querySelectorAll('li, .menu-label'), { opacity: 0, y: 20, filter: 'blur(8px)' }, { opacity: 1, y: 0, filter: 'blur(0px)', duration: 0.8, stagger: 0.04, ease: 'power3.out' })
      menu.querySelector('a')?.focus()
    }
  }
  btn.addEventListener('click', () => set(btn.getAttribute('aria-expanded') !== 'true'))
  menu.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).closest('a')) {
      set(false)
      onNavigate()
    }
  })
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !menu.hidden) {
      set(false)
      btn.focus()
    }
  })
}

/** Cursor: ponto que segue com lerp; vira anel --primary em links e botões. */
export function initCursor() {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return
  const cursor = document.querySelector<HTMLElement>('.cursor')!
  document.documentElement.classList.add('has-cursor')
  const pos = { x: -100, y: -100, tx: -100, ty: -100 }
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return
    pos.tx = e.clientX
    pos.ty = e.clientY
    if (!cursor.classList.contains('is-visible')) {
      pos.x = pos.tx
      pos.y = pos.ty
      cursor.classList.add('is-visible')
    }
  })
  gsap.ticker.add(() => {
    pos.x += (pos.tx - pos.x) * 0.2
    pos.y += (pos.ty - pos.y) * 0.2
    cursor.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0)`
  })
  // Com data-cursor, o cursor vira um disco --primary com rótulo ("Começar").
  const label = cursor.querySelector<HTMLElement>('.cursor-label')!
  document.addEventListener('pointerover', (e) => {
    const t = e.target as HTMLElement
    const text = t.closest<HTMLElement>('[data-cursor]')?.dataset.cursor ?? ''
    label.textContent = text
    cursor.classList.toggle('is-label', !!text)
    cursor.classList.toggle('is-link', !text && !!t.closest('a, button, input, select, label'))
  })
  document.documentElement.addEventListener('pointerleave', () => cursor.classList.remove('is-visible'))

  // Elementos magnéticos: puxam para o cursor (só transform).
  document.querySelectorAll<HTMLElement>('[data-magnetic]').forEach((el) => {
    const x = gsap.quickTo(el, 'x', { duration: 0.4, ease: 'power3.out' })
    const y = gsap.quickTo(el, 'y', { duration: 0.4, ease: 'power3.out' })
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect()
      x((e.clientX - (r.left + r.width / 2)) * 0.3)
      y((e.clientY - (r.top + r.height / 2)) * 0.4)
    })
    el.addEventListener('pointerleave', () => gsap.to(el, { x: 0, y: 0, duration: 0.8, ease: 'elastic.out(1, 0.4)', overwrite: true }))
  })
}
