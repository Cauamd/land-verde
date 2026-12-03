import '@fontsource-variable/geist'
import '@fontsource-variable/geist-mono'
import 'lenis/dist/lenis.css'
import './styles/tokens.css'
import './styles/main.css'
import './styles/demos.css'
import './styles/select.css'

import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'

import { initMenu, initCursor, initRollLinks } from './modules/chrome'
import { renderArt, initInteractive, initSections, splitWords, blurIn, blurOut } from './modules/sections'
import { initDemo } from './modules/demo'
import { initPricing, initCalculator, initLeadForm } from './modules/demos'
import { initSelects } from './modules/select'

gsap.registerPlugin(ScrollTrigger)

const root = document.documentElement
const motionOk = root.classList.contains('motion-ok')

/* ---------- Desenhos e links (valem também sem movimento) ---------- */
renderArt()
initRollLinks(motionOk)

/* ---------- Demos já existentes (lógica original) ---------- */
initDemo(motionOk)
initPricing(motionOk)
initCalculator()
initLeadForm()
// Depois dos demos: o select de produto já tem as opções.
initSelects()

/* ---------- Smooth scroll: Lenis no ticker do GSAP ---------- */
let lenis: Lenis | null = null
if (motionOk) {
  lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 1, smoothWheel: true })
  lenis.on('scroll', ScrollTrigger.update)
  gsap.ticker.add((time) => lenis!.raf(time * 1000))
  gsap.ticker.lagSmoothing(0)
  lenis.stop()
}

function scrollTo(target: HTMLElement | number) {
  if (lenis) lenis.scrollTo(target, { duration: 1.6 })
  else if (typeof target === 'number') window.scrollTo({ top: target })
  else target.scrollIntoView()
}

// Âncoras: rolagem suave + foco no destino (teclado e leitor de tela).
document.addEventListener('click', (e) => {
  const link = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="#"]')
  if (!link) return
  const id = link.getAttribute('href')!.slice(1)
  const target = id ? document.getElementById(id) : null
  if (!target) return
  e.preventDefault()
  scrollTo(target)
  history.replaceState(null, '', `#${id}`)
  if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1')
  target.focus({ preventScroll: true })
})

initMenu(() => lenis?.start())
document.querySelector('.menu-toggle')!.addEventListener('click', () => (root.classList.contains('menu-open') ? lenis?.stop() : lenis?.start()))

/* ---------- Header: links somem depois do hero, fica só logo, menu e CTA ---------- */
const header = document.querySelector<HTMLElement>('.site-header')!
ScrollTrigger.create({
  trigger: '.hero',
  start: 'bottom 70%',
  onToggle: (self) => header.classList.toggle('is-compact', self.isActive || self.progress > 0),
  end: 'max',
})

/* ---------- Hero ---------- */
const hubSt = initInteractive((y) => scrollTo(y))

if (motionOk) {
  // WebGL só com movimento; sem suporte, o CSS mostra o gradiente estático.
  const heroEl = document.querySelector<HTMLElement>('.hero')!
  // Three.js carrega depois (chunk separado): não pesa no primeiro paint.
  let field: { setScroll(p: number): void } | null = null
  // Começa depois do load, em tempo ocioso; o canvas entra com fade quando o primeiro quadro sai.
  const startHero = () =>
    import('./modules/hero')
      .then(({ initFlowField }) => initFlowField(heroEl.querySelector<HTMLCanvasElement>('.hero-canvas')!))
      .then((f) => {
        field = f
        if (!f) heroEl.classList.add('no-gl')
      })
      .catch(() => heroEl.classList.add('no-gl'))
  const idle = window.requestIdleCallback ?? ((cb: () => void) => setTimeout(cb, 200))
  const onLoad = () => idle(() => void startHero(), { timeout: 2500 })
  if (document.readyState === 'complete') onLoad()
  else addEventListener('load', onLoad, { once: true })
  initCursor()
  initSections(hubSt)

  // Scroll no hero: ruído e câmera andam (parallax); texto se afasta.
  ScrollTrigger.create({ trigger: '.hero', start: 'top top', end: 'bottom top', onUpdate: (s) => field?.setScroll(s.progress) })
  gsap.to('.hero-cube', { yPercent: -18, opacity: 0.2, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } })
  gsap.fromTo('.hero-copy, .hero-contact', { y: 0, opacity: 1 }, { y: -80, opacity: 0, ease: 'none', immediateRender: false, scrollTrigger: { trigger: '.hero', start: '30% top', end: 'bottom top', scrub: true } })

  // Headline troca de frase sozinha (blur/fade palavra por palavra).
  const phrases = [...document.querySelectorAll<HTMLElement>('.hero-phrase')]
  const phraseWords = phrases.map((p) => splitWords(p))
  let current = 0
  const nextPhrase = () => {
    const prev = current
    current = (current + 1) % phrases.length
    gsap.to(phraseWords[prev], { ...blurIn, y: -10, duration: 0.6, stagger: 0.03, ease: 'power2.in', onComplete: () => phrases[prev].classList.remove('is-on') })
    phrases[current].classList.add('is-on')
    gsap.fromTo(phraseWords[current], blurIn, { ...blurOut, duration: 1, stagger: 0.05, delay: 0.45, ease: 'power3.out' })
  }

  /* ---------- 0. Preloader: contador 000% -> 100%, cubo sobe e revela o hero ---------- */
  const count = document.querySelector<HTMLElement>('.pre-count span')!
  const counter = { v: 0 }
  gsap.set('.hero-copy [data-hero-in], .hero-contact', { opacity: 0, y: 20 })
  gsap.set(phraseWords[0], blurIn)
  gsap.set('.hero-cube', { opacity: 0 })
  gsap.fromTo('.preloader .ray', { strokeDasharray: 1, strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 1.6, stagger: 0.08, ease: 'power2.out' })

  gsap.timeline()
    .to(counter, { v: 100, duration: 2.4, ease: 'power2.inOut', onUpdate: () => (count.textContent = String(Math.round(counter.v)).padStart(3, '0')) })
    .addLabel('out', '+=0.2')
    .to('.pre-count', { opacity: 0, y: -10, duration: 0.4, ease: 'power2.in' }, 'out')
    .to('.pre-cube', { y: '-30vh', opacity: 0, duration: 1.2, ease: 'power3.inOut' }, 'out')
    .to('.preloader', { clipPath: 'inset(0% 0% 100% 0%)', duration: 1.2, ease: 'power3.inOut' }, 'out+=0.1')
    .to('.hero-cube', { opacity: 1, duration: 1.8, ease: 'power2.out' }, 'out+=0.4')
    .add(() => {
      root.classList.remove('is-loading')
      lenis?.start()
    }, 'out+=0.6')
    .to('[data-hero-in], .hero-contact', { opacity: 1, y: 0, duration: 1, stagger: 0.1, ease: 'power3.out' }, 'out+=0.8')
    .to(phraseWords[0], { ...blurOut, duration: 1.1, stagger: 0.05, ease: 'power3.out' }, 'out+=0.9')
    .set('.preloader', { display: 'none' })
    .add(() => {
      if (phrases.length > 1) setInterval(() => !document.hidden && nextPhrase(), 4800)
    })
}

document.fonts?.ready.then(() => ScrollTrigger.refresh())
