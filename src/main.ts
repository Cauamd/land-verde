import '@fontsource-variable/geist'
import '@fontsource-variable/geist-mono'
import 'lenis/dist/lenis.css'
import './theme/tokens.css'
import './styles/main.css'
import './styles/demos.css'
import './styles/select.css'
import './styles/polish.css'
import './styles/sections.css'
import './styles/button.css'

import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'
import { SCROLL, easeInOutCubic } from './config/scroll'

import { initMenu, initCursor, initRollLinks } from './modules/chrome'
import { renderArt, initInteractive, initSections, splitWords, blurIn, blurOut } from './modules/sections'
import { initDemo } from './modules/demo'
import { initModules, initCalculator, initLeadForm, setLeadCelebration } from './modules/demos'
import { copy, fill } from './content/copy'
import { initWordmark } from './modules/wordmark'
import { initSelects } from './modules/select'
import { initButtons } from './modules/button'
import type { Particles } from './modules/particles'

gsap.registerPlugin(ScrollTrigger)

const root = document.documentElement
const motionOk = root.classList.contains('motion-ok')

/* ---------- Desenhos e links (valem também sem movimento) ---------- */
renderArt()
initRollLinks(motionOk)
// Cursor customizado também com movimento reduzido (sem lerp e sem transição); só com mouse.
initCursor(motionOk)
// Botão primário: preenchimento circular a partir do ponto de entrada do mouse (src/styles/button.css).
initButtons()

/* ---------- Demos já existentes (lógica original) ---------- */
initDemo()
initModules()
initCalculator()
initLeadForm()
// Depois dos demos: o select de produto já tem as opções.
initSelects()

/* ---------- Smooth scroll: Lenis no ticker do GSAP ---------- */
let lenis: Lenis | null = null
if (motionOk) {
  // Números em src/config/scroll.ts. syncTouch false: no toque fica a rolagem nativa.
  lenis = new Lenis({ lerp: SCROLL.lerp, wheelMultiplier: SCROLL.wheelMultiplier, touchMultiplier: SCROLL.touchMultiplier, syncTouch: false, smoothWheel: true, infinite: false })
  lenis.on('scroll', ScrollTrigger.update)
  gsap.ticker.add((time) => lenis!.raf(time * 1000))
  gsap.ticker.lagSmoothing(0)
  lenis.stop()
}

function scrollTo(target: HTMLElement | number) {
  if (lenis) lenis.scrollTo(target, { duration: SCROLL.anchorDuration, easing: easeInOutCubic })
  else if (typeof target === 'number') window.scrollTo({ top: target })
  else target.scrollIntoView()
}

// Âncoras: rolagem suave + foco no destino (teclado e leitor de tela).
document.addEventListener('click', (e) => {
  const link = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="#"]')
  if (!link || link.getAttribute('aria-disabled') === 'true') return
  const id = link.getAttribute('href')!.slice(1)
  const target = id ? document.getElementById(id) : null
  if (!target) return
  e.preventDefault()
  // Formulário: rola até o bloco inteiro (título do CTA visível).
  scrollTo(target.closest<HTMLElement>('.cta') ?? target)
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
  // onUpdate (não onToggle): um salto direto para além do end (reload no fim da página) não dispara toggle.
  onUpdate: (self) => header.classList.toggle('is-compact', self.progress > 0),
  onRefresh: (self) => header.classList.toggle('is-compact', self.progress > 0),
  end: 'max',
})

/* ---------- Hero ---------- */
const hubSt = initInteractive((y) => scrollTo(y))
const heroEl = document.querySelector<HTMLElement>('.hero')!
const pCanvas = document.querySelector<HTMLCanvasElement>('.particles')!
// Partículas do site inteiro (Three.js em chunk separado). Sem WebGL2/float: o CSS mostra o gradiente estático do hero.
const loadCube = (opts: { static?: boolean }) =>
  import('./modules/particles')
    .then(({ initParticles }) => initParticles(pCanvas, opts))
    .catch(() => null)
    .then((c) => {
      if (!c) {
        heroEl.classList.add('no-gl')
        document.documentElement.classList.add('no-gl')
      }
      return c
    })

if (!motionOk) {
  // Movimento reduzido: cubo estático, sem preloader e sem repulsão (só o fade-in do canvas).
  void loadCube({ static: true })
} else {
  // O preloader usa a mesma cena: começa a carregar já.
  const cubeReady = loadCube({})
  let cube: Particles | null = null
  initSections(hubSt)
  const wordmark = initWordmark()

  // Scroll no hero: textos esmaecem com blur enquanto o wordmark converge (as partículas leem o scroll sozinhas).
  gsap.fromTo('.hero-copy, .hero-contact', { y: 0, opacity: 1, filter: 'blur(0px)' }, { y: -60, opacity: 0, filter: 'blur(12px)', ease: 'none', immediateRender: false, scrollTrigger: { trigger: '.hero', start: 'top top', end: '55% top', scrub: SCROLL.scrubSmoothing } })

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

  /* ---------- 0. Preloader: nuvem de partículas converge no cubo; contador segue a convergência ---------- */
  const count = document.querySelector<HTMLElement>('.pre-count span')!
  const live = document.querySelector<HTMLElement>('.pre-live')!
  const skipBtn = document.querySelector<HTMLButtonElement>('.pre-skip')!
  const SEEN = 'intro-seen'
  const seen = sessionStorage.getItem(SEEN) === '1'
  let skipped = false
  let lastStep = -1
  const setCount = (p: number) => {
    const v = Math.round(p * 100)
    count.textContent = String(v).padStart(3, '0')
    const stepV = Math.floor(v / 25) * 25
    if (stepV !== lastStep) live.textContent = fill(copy.preloader.live, { n: (lastStep = stepV) })
  }
  skipBtn.addEventListener('click', () => {
    skipped = true
    cube?.skip()
  })
  gsap.set('.site-header', { opacity: 0 })
  gsap.set('.hero [data-hero-in]', { opacity: 0, y: 20 })
  gsap.set(phraseWords[0], blurIn)

  // Espera fontes e o cubo (assets críticos); depois a convergência dita o contador.
  Promise.all([cubeReady, document.fonts?.ready]).then(async ([c]) => {
    cube = c
    if (c) setLeadCelebration((result, onDrawn) => c.celebrate(result, onDrawn))
    const duration = skipped ? 0.35 : seen ? 1 : 3.2
    if (c) await c.intro(duration, setCount)
    else {
      const counter = { v: 0 }
      await gsap.to(counter, { v: 1, duration: Math.min(duration, 1.2), ease: 'power2.inOut', onUpdate: () => setCount(counter.v) })
    }
    sessionStorage.setItem(SEEN, '1')
    c?.pulse()
    gsap.timeline()
      .to('.preloader', { opacity: 0, duration: 0.6, ease: 'power2.out' })
      .add(() => {
        root.classList.remove('is-loading')
        lenis?.start()
      }, 0.1)
      .to('.site-header', { opacity: 1, duration: 0.8, ease: 'power2.out' }, 0.2)
      // Letras gigantes sobem da máscara; os mini-textos entram depois.
      .add(() => wordmark?.enter(), 0.15)
      .to(phraseWords[0], { ...blurOut, duration: 1.1, stagger: 0.05, ease: 'power3.out' }, 0.75)
      .to('.hero [data-hero-in]', { opacity: 1, y: 0, duration: 0.9, stagger: 0.1, ease: 'power3.out' }, 0.95)
      .set('.preloader', { display: 'none' })
      .add(() => {
        if (phrases.length > 1) setInterval(() => !document.hidden && nextPhrase(), 5000)
      })
  })
}

document.fonts?.ready.then(() => ScrollTrigger.refresh())
