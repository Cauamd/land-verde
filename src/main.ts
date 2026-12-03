import '@fontsource-variable/bricolage-grotesque'
import '@fontsource-variable/inter'
import '@fontsource-variable/jetbrains-mono'
import 'lenis/dist/lenis.css'
import './styles/tokens.css'
import './styles/main.css'

import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'

import { initMenu, initHeader } from './modules/chrome'
import { initInteractions } from './modules/interactions'
import { initFeatures, initCarousel, initPricing, initCalculator, initFaq, initLeadForm } from './modules/sections'
import { initDemo } from './modules/demo'
import { countUp } from './modules/format'

gsap.registerPlugin(ScrollTrigger)

const root = document.documentElement
export const motionOk = root.classList.contains('motion-ok')

/* ---------- Smooth scroll (Lenis + GSAP ticker) ---------- */
let lenis: Lenis | null = null
if (motionOk) {
  lenis = new Lenis({ lerp: 0.1, smoothWheel: true })
  lenis.on('scroll', ScrollTrigger.update)
  gsap.ticker.add((time) => lenis!.raf(time * 1000))
  gsap.ticker.lagSmoothing(0)
  root.classList.add('lenis')
}

export function scrollToTarget(target: HTMLElement | number) {
  const offset = -(parseInt(getComputedStyle(root).getPropertyValue('--header-h')) || 72) - 8
  if (lenis) lenis.scrollTo(target, { offset: typeof target === 'number' ? 0 : offset, duration: 1.4 })
  else if (typeof target === 'number') window.scrollTo({ top: target })
  else target.scrollIntoView({ behavior: motionOk ? 'smooth' : 'auto' })
}

// Links âncora: rolagem suave + foco no destino (teclado e leitor de tela).
document.addEventListener('click', (e) => {
  const link = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="#"]')
  if (!link) return
  const id = link.getAttribute('href')!.slice(1)
  const target = id ? document.getElementById(id) : null
  if (!target) return
  e.preventDefault()
  scrollToTarget(target)
  history.replaceState(null, '', `#${id}`)
  if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1')
  target.focus({ preventScroll: true })
})

/* ---------- Partes da página ---------- */
initMenu()
initHeader()
initInteractions(motionOk)
initFeatures(motionOk, scrollToTarget)
initDemo(motionOk)
initCarousel(motionOk)
initPricing(motionOk)
initCalculator()
initFaq()
initLeadForm()

/* ---------- Barra de progresso ---------- */
const bar = document.querySelector<HTMLElement>('.scroll-progress span')!
ScrollTrigger.create({
  start: 0,
  end: 'max',
  onUpdate: (self) => gsap.set(bar, { scaleX: self.progress }),
})

/* ---------- Contadores ---------- */
document.querySelectorAll<HTMLElement>('[data-count]').forEach((el) => {
  const to = parseFloat(el.dataset.count!)
  const fmt = el.dataset.format === 'dec' ? 'dec' : 'int'
  // Enquanto conta, mostra zeros à esquerda (000 -> 092 -> 92), no estilo de painel.
  const pad = el.textContent!.replace(/\D/g, '').length
  ScrollTrigger.create({
    trigger: el,
    start: 'top 90%',
    once: true,
    onEnter: () => countUp(el, 0, to, fmt, motionOk ? 2.2 : 0, pad),
  })
})

/* ---------- Animações (só com movimento permitido) ---------- */
const mm = gsap.matchMedia()

/** Quebra o texto em palavras com máscara, preservando elementos internos (em, strong). */
function splitWords(el: HTMLElement) {
  const walk = (node: Node) => {
    ;[...node.childNodes].forEach((child) => {
      if (child.nodeType === Node.TEXT_NODE) {
        const frag = document.createDocumentFragment()
        child.textContent!.split(/(\s+)/).forEach((part) => {
          if (!part) return
          if (/^\s+$/.test(part)) return frag.append(' ')
          const w = document.createElement('span')
          w.className = 'w'
          w.innerHTML = '<span></span>'
          w.firstElementChild!.textContent = part
          frag.append(w)
        })
        child.replaceWith(frag)
      } else if (child.nodeType === Node.ELEMENT_NODE) walk(child)
    })
  }
  walk(el)
  return el.querySelectorAll<HTMLElement>('.w > span')
}

/** Agrupa as palavras do título em linhas reais (medidas no layout) com máscara. */
function splitLines(el: HTMLElement) {
  const text = el.textContent!.trim()
  el.innerHTML = text
    .split(/\s+/)
    .map((w) => `<span class="probe">${w}</span>`)
    .join(' ')
  const lines: string[][] = []
  let top = -1
  el.querySelectorAll<HTMLElement>('.probe').forEach((w) => {
    if (w.offsetTop !== top) {
      top = w.offsetTop
      lines.push([])
    }
    lines[lines.length - 1].push(w.textContent!)
  })
  el.innerHTML = lines.map((l) => `<span class="line"><span>${l.join(' ')}</span></span>`).join('')
  return text
}

mm.add('(prefers-reduced-motion: no-preference)', () => {
  // Preloader curto (< 1 s) e revelação do hero. Espera as fontes para medir as linhas certas.
  const title = document.querySelector<HTMLElement>('[data-split-lines]')!
  const fontsReady = Promise.race([document.fonts?.ready ?? Promise.resolve(), new Promise((r) => setTimeout(r, 500))])
  gsap.set('.hero-title, [data-hero-fade], .hero-visual', { opacity: 0 })
  const pre = gsap.timeline()
  pre.fromTo('.pre-bar i', { scaleX: 0 }, { scaleX: 1, duration: 0.5, ease: 'power2.inOut' })

  fontsReady.then(() => {
    const original = splitLines(title)
    const intro = gsap.timeline({ defaults: { ease: 'power4.out' }, paused: true })
    intro
      .to('.preloader', { yPercent: -100, duration: 0.45, ease: 'power3.inOut' })
      .set('.preloader', { display: 'none' })
      .set('.hero-title', { opacity: 1 }, 0.15)
      .from('.hero-title .line > span', { yPercent: 110, duration: 1.1, stagger: 0.1 }, 0.15)
      .fromTo('[data-hero-fade]', { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.9, stagger: 0.1 }, 0.6)
      .fromTo('.hero-visual', { opacity: 0, y: 80 }, { opacity: 1, y: 0, duration: 1.2, ease: 'expo.out' }, 0.4)
      .from('.mini-chart i', { scaleY: 0, duration: 0.8, stagger: 0.05, ease: 'power3.out' }, 0.8)
      .from('.receipt-hero', { opacity: 0, y: 40, duration: 0.9, ease: 'back.out(1.6)' }, 1)
      // Volta o título ao texto simples: a quebra de linha se ajusta sozinha ao redimensionar.
      .add(() => (title.textContent = original))
    pre.eventCallback('onComplete', () => intro.play())
    if (!pre.isActive()) intro.play()
  })

  // Títulos de seção: palavra por palavra.
  document.querySelectorAll<HTMLElement>('.section-title').forEach((el) => {
    el.removeAttribute('data-reveal')
    const words = splitWords(el)
    gsap.from(words, {
      yPercent: 110,
      duration: 1,
      ease: 'power4.out',
      stagger: 0.06,
      scrollTrigger: { trigger: el, start: 'top 85%', once: true },
    })
  })

  // Reveal genérico.
  gsap.utils.toArray<HTMLElement>('[data-reveal]').forEach((el) => {
    gsap.fromTo(
      el,
      { opacity: 0, y: 36 },
      { opacity: 1, y: 0, duration: 1.1, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 88%', once: true } },
    )
  })

  // Grupos em sequência.
  gsap.utils.toArray<HTMLElement>('[data-stagger]').forEach((group) => {
    gsap.fromTo(
      group.children,
      { opacity: 0, y: 50 },
      {
        opacity: 1,
        y: 0,
        duration: 0.9,
        ease: 'power3.out',
        stagger: 0.12,
        scrollTrigger: { trigger: group, start: 'top 85%', once: true },
        clearProps: 'transform',
      },
    )
  })

  // Parallax do mockup no hero.
  gsap.utils.toArray<HTMLElement>('[data-parallax]').forEach((el) => {
    gsap.to(el, {
      yPercent: parseFloat(el.dataset.parallax!) * 100,
      ease: 'none',
      scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true },
    })
  })

  // Glows do fundo andam devagar com o scroll da página inteira.
  const page = { trigger: document.body, start: 'top top', end: 'bottom bottom', scrub: 1.5 }
  gsap.to('.glow-1', { x: '-30vw', y: '60vh', ease: 'none', scrollTrigger: page })
  gsap.to('.glow-2', { x: '40vw', y: '-20vh', ease: 'none', scrollTrigger: { ...page } })
  gsap.to('.glow-3', { x: '-20vw', y: '-70vh', ease: 'none', scrollTrigger: { ...page } })

  // Diagrama "sem sincronia".
  gsap.from('.desync-nodes li, .desync-tag', {
    opacity: 0,
    y: 16,
    duration: 0.7,
    stagger: 0.1,
    ease: 'power3.out',
    scrollTrigger: { trigger: '.desync', start: 'top 75%', once: true },
  })

  // Hub "tudo ligado": linhas se desenham e os pulsos começam ao entrar.
  gsap
    .timeline({ defaults: { ease: 'power3.out' }, scrollTrigger: { trigger: '.connected', start: 'top 75%', once: true } })
    .from('.hub-core', { opacity: 0, scale: 0.6, duration: 0.8, ease: 'back.out(1.6)' })
    .fromTo('.spoke', { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 1, stagger: 0.08, ease: 'power2.inOut' }, 0.2)
    .from('.hub-ring', { opacity: 0, scale: 0.85, transformOrigin: '0px 0px', duration: 1.2 }, 0.1)
    .from('.hub-nodes li', { opacity: 0, scale: 0.7, duration: 0.5, stagger: 0.07, ease: 'back.out(2)' }, 0.6)
    .from('.hub-pulses', { opacity: 0, duration: 0.8 }, 1.1)

  // Como funciona: linha vertical desenhada pelo scroll, passos acendem ao serem alcançados.
  gsap.fromTo(
    '.steps-line span',
    { scaleY: 0 },
    { scaleY: 1, ease: 'none', scrollTrigger: { trigger: '.steps-track', start: 'top 70%', end: 'bottom 60%', scrub: 0.6 } },
  )
  document.querySelectorAll<HTMLElement>('.step').forEach((step) => {
    ScrollTrigger.create({ trigger: step, start: 'top 65%', onToggle: (self) => step.classList.toggle('is-on', self.isActive || self.progress > 0), end: 'max' })
  })

  return () => document.querySelectorAll('.step').forEach((s) => s.classList.remove('is-on'))
})

document.fonts?.ready.then(() => ScrollTrigger.refresh())
