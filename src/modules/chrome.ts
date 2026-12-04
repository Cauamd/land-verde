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

/** Clicáveis: a bolinha cresce e inverte o que está por baixo (mix-blend-mode). */
const CURSOR_HOVER = 'a, button, [role="button"], [role="option"], summary, label, input[type="range"], select, .card-clickable, [data-cursor="hover"]'
/** Campos de texto: bolinha menor, deslocada para não cobrir o caret. */
const CURSOR_TEXT = 'textarea, [contenteditable="true"], input:not([type="range"], [type="checkbox"], [type="radio"], [type="button"], [type="submit"], [type="reset"], [type="color"], [type="file"])'

/**
 * Cursor: uma bolinha (#cursor) no lugar do cursor do sistema, só com mouse (hover + pointer fine; no toque nada é criado).
 * Segue o mouse com lerp 0.2 por quadro (sem lerp e sem transição com movimento reduzido); cor, tamanhos e blend em tokens
 * (--cursor-*, main.css). As partículas leem o ponteiro pelos próprios eventos, não por este elemento.
 */
export function initCursor(motion: boolean) {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return
  const cursor = document.createElement('div')
  cursor.id = 'cursor'
  cursor.setAttribute('aria-hidden', 'true')
  document.body.append(cursor)
  document.documentElement.classList.add('has-cursor')

  const pos = { x: 0, y: 0, tx: 0, ty: 0, s: 1, ts: 1 }
  let seen = false
  let mode = ''
  const setMode = (t: Element | null) => {
    const m = !t ? '' : t.closest(CURSOR_TEXT) ? 'text' : t.closest(CURSOR_HOVER) ? 'hover' : ''
    if (m === mode) return
    mode = m
    cursor.classList.toggle('is-hover', m === 'hover')
    cursor.classList.toggle('is-text', m === 'text')
  }

  window.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return
    pos.tx = e.clientX
    pos.ty = e.clientY
    if (!seen) {
      seen = true
      pos.x = pos.tx
      pos.y = pos.ty
    }
    cursor.classList.add('is-visible')
  })
  // Delegação: vale para elementos criados depois (opções do select, modais).
  document.addEventListener('mouseover', (e) => setMode(e.target as Element))
  document.addEventListener('mouseout', (e) => {
    if (!e.relatedTarget) cursor.classList.remove('is-visible') // saiu da janela
  })
  document.documentElement.addEventListener('mouseleave', () => cursor.classList.remove('is-visible'))
  document.documentElement.addEventListener('mouseenter', () => seen && cursor.classList.add('is-visible'))
  window.addEventListener('mousedown', () => (pos.ts = 0.85))
  window.addEventListener('mouseup', () => (pos.ts = 1))
  // Scroll com o mouse parado: o que passa por baixo também liga o hover (a cada ~100 ms).
  let lastCheck = 0
  window.addEventListener(
    'scroll',
    () => {
      const now = performance.now()
      if (!seen || now - lastCheck < 100) return
      lastCheck = now
      setMode(document.elementFromPoint(pos.tx, pos.ty))
    },
    { passive: true },
  )
  window.addEventListener('scrollend', () => seen && setMode(document.elementFromPoint(pos.tx, pos.ty)))

  const k = motion ? 0.2 : 1
  const loop = () => {
    pos.x += (pos.tx - pos.x) * k
    pos.y += (pos.ty - pos.y) * k
    pos.s += (pos.ts - pos.s) * (motion ? 0.3 : 1)
    cursor.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0) translate(-50%, -50%) scale(${pos.s})`
    requestAnimationFrame(loop)
  }
  requestAnimationFrame(loop)

  if (!motion) return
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
