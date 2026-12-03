/** Seções: desenhos, interações (valem sempre) e animações de scroll (só com movimento e tela larga). */
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { site } from '../../site.config'
import { cube, illos, radialCube } from './iso'
import { scramble } from './chrome'

const $ = <T extends Element = HTMLElement>(s: string, root: ParentNode = document) => root.querySelector<T>(s)!
const $$ = <T extends Element = HTMLElement>(s: string, root: ParentNode = document) => [...root.querySelectorAll<T>(s)]
type ScrollTo = (y: number) => void

/** Pins e scrubs só aqui: tela larga e movimento permitido. */
export const PIN_QUERY = '(min-width: 761px) and (prefers-reduced-motion: no-preference)'

const MODULES = site.copy.hub.modules
const RADII = [300, 250, 320, 235, 300, 255, 315, 240]
const hubPoint = (i: number) => {
  const a = -Math.PI / 2 + (i / MODULES.length) * Math.PI * 2 + 0.25
  const r = RADII[i % RADII.length]
  return [Math.cos(a) * r, Math.sin(a) * r]
}

/* ---------- Desenhos estáticos (sempre) ---------- */
export function renderArt() {
  $$('[data-illo]').forEach((el) => (el.innerHTML = illos[el.dataset.illo!]))
  $$('[data-cube]').forEach((el) => {
    const kind = el.dataset.cube
    el.innerHTML = radialCube(kind === 'hub' ? { rays: 0, s: 60 } : kind === 'build' ? { rays: 0, s: 70 } : {})
  })

  // Hub
  let hub = '<circle class="hub-ring" r="370"/><circle class="hub-ring" r="275" stroke-dasharray="2 6"/><circle class="hub-ring" r="160"/>'
  MODULES.forEach((_, i) => {
    const [x, y] = hubPoint(i)
    hub += `<path class="hub-spoke" pathLength="1" d="M0 0L${x.toFixed(1)} ${y.toFixed(1)}"/><circle class="hub-pulse" data-i="${i}" r="3" cx="0" cy="0" opacity="0"/>`
  })
  $('.hub-svg').innerHTML = hub
  $('.hub-labels').innerHTML = MODULES.map((m, i) => {
    const [x, y] = hubPoint(i)
    return `<li data-mod="${m[0]}" style="--i:${i};--x:${(50 + x / 8).toFixed(2)}%;--y:${(50 + y / 8).toFixed(2)}%">${m[1]}</li>`
  }).join('')

  // Construímos: uma cena por item (anéis e chips mudam; glow muda no CSS)
  const chip = (x: number, y: number, t: string) => {
    const w = t.length * 6.4 + 14
    return `<g class="chip" transform="translate(${x} ${y})"><rect x="${-w / 2}" y="-9" width="${w}" height="18"/><text text-anchor="middle" y="3.5">${t}</text></g>`
  }
  const scenes = [
    [[-120, -95, 'Pix'], [120, -95, 'Dinheiro'], [-120, 95, 'Cartão'], [120, 95, 'Fiado']]
      .map(([x, y, t]) => `<path class="il-line" d="M0 0L${x} ${y}"/><circle class="il-dot" cx="${x}" cy="${y}" r="2"/>${chip(+x, +y + (+y < 0 ? -16 : 16), t as string)}`)
      .join('') + '<circle class="orbit" r="70"/>',
    `<circle class="orbit" r="70"/><circle class="orbit" r="120" stroke-dasharray="2 5"/><path class="il-line" d="M-160 0H160"/>${chip(-150, -20, 'Venda')}${chip(150, -20, 'Recibo')}<circle class="il-glow traveler-3" cx="-150" cy="0" r="3.5"/>`,
    `<circle class="orbit spin" r="105" stroke-dasharray="3 6"/><circle class="orbit" r="150"/><g class="spin">${cube(105, 6, 12)}</g>${chip(0, -170, 'backup diário')}${chip(0, 170, 'exportar tudo')}`,
  ]
  $('.build-svg').innerHTML =
    '<path class="il-axis" d="M-200 0H200M0 -200V200"/>' + scenes.map((s, i) => `<g class="scene${i ? '' : ' is-on'}">${s}</g>`).join('')

  // Processo: barras do equalizador (semente fixa: mesmo desenho sempre)
  const n = innerWidth < 760 ? 24 : 48
  let seed = 7
  const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280
  $('.proc-bars').innerHTML = Array.from(
    { length: n },
    () => `<i style="--h:${(0.08 + rnd() ** 1.6 * 0.92).toFixed(3)};--d:${(1.4 + rnd() * 2).toFixed(2)}s;--dl:${(-rnd() * 3).toFixed(2)}s"></i>`,
  ).join('')

  $('.cta-rays').innerHTML = Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * Math.PI * 2 + 0.2
    return `<path d="M${(Math.cos(a) * 120).toFixed(0)} ${(Math.sin(a) * 90).toFixed(0)}L${(Math.cos(a) * 620).toFixed(0)} ${(Math.sin(a) * 460).toFixed(0)}"/>`
  }).join('')
}

/* ---------- Títulos: palavras com blur -> nítido ---------- */
export function splitWords(el: HTMLElement) {
  const walk = (node: Node) => {
    ;[...node.childNodes].forEach((child) => {
      if (child.nodeType === Node.TEXT_NODE) {
        const frag = document.createDocumentFragment()
        child.textContent!.split(/(\s+)/).forEach((part) => {
          if (!part) return
          if (/^\s+$/.test(part)) return frag.append(' ')
          const w = document.createElement('span')
          w.className = 'w'
          w.textContent = part
          frag.append(w)
        })
        child.replaceWith(frag)
      } else if (child.nodeType === Node.ELEMENT_NODE) walk(child)
    })
  }
  walk(el)
  return $$('.w', el)
}

export const blurIn = { opacity: 0, filter: 'blur(12px)', y: 10 }
export const blurOut = { opacity: 1, filter: 'blur(0px)', y: 0 }

/* ---------- Estado dos blocos interativos (sem depender de animação) ---------- */
type Setter = (i: number) => void
let setHub: Setter = () => {}
let setBuild: Setter = () => {}
let setStep: Setter = () => {}
/** Item ativo de cada seção vai para o sistema de partículas (anel, ponto do fio, face do cubo). */
const stepEvent = (key: string, i: number) => document.dispatchEvent(new CustomEvent('particles:step', { detail: { key, i } }))

export function initInteractive(scrollTo: ScrollTo) {
  const hubSt: { st: ScrollTrigger | null } = { st: null }

  /* Hub: lista compacta + card grande do item ativo + destaque no diagrama. */
  const stepsBtns = $$<HTMLButtonElement>('.hub-step')
  const panels = $$('.hub-panel')
  const labels = $$('.hub-labels li')
  const spokes = $$('.hub-spoke')
  const pulses = $$('.hub-pulse')
  const tagTrack = $('.hub-tag-track')
  const motion = document.documentElement.classList.contains('motion-ok')
  let hubActive = -1
  setHub = (i) => {
    if (i === hubActive) return
    stepEvent('hub', i)
    const prev = hubActive
    hubActive = i
    stepsBtns.forEach((b, k) => (k === i ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current')))
    tagTrack.style.transform = `translateY(${(-100 / panels.length) * i}%)`
    panels.forEach((el, k) => (el.inert = k !== i))
    // Troca do card: sai subindo com blur, entra de baixo (easeOutQuint = cubic-bezier(0.22, 1, 0.36, 1)).
    const next = panels[i]
    if (motion && prev >= 0) {
      const old = panels[prev]
      gsap.to(old, { opacity: 0, y: -16, filter: 'blur(8px)', duration: 0.3, ease: 'power2.in', overwrite: true, onComplete: () => hubActive !== prev && old.classList.remove('is-active') })
      next.classList.add('is-active')
      gsap.fromTo(next, { opacity: 0, y: 24, filter: 'blur(8px)' }, { opacity: 1, y: 0, filter: 'blur(0px)', duration: 0.55, delay: 0.12, ease: 'power4.out', overwrite: true })
    } else panels.forEach((el, k) => el.classList.toggle('is-active', k === i))

    // Diagrama: nós do item acendem (linha forte + pulso), os demais esmaecem.
    const mods = next.dataset.mods!
    const all = mods === 'all'
    const on = all ? MODULES.map((m) => m[0] as string) : mods.split(',')
    // Sem zoom: a mandala fica dentro do próprio palco e nunca invade o título.
    MODULES.forEach((m, k) => {
      const hit = on.includes(m[0])
      labels[k].classList.toggle('is-on', hit && !all)
      labels[k].classList.toggle('is-off', !hit)
      spokes[k].classList.toggle('is-hot', hit && !all)
      spokes[k].classList.toggle('is-dim', !hit)
      pulses[k]?.classList.toggle('is-off', !hit)
    })
  }
  setHub(0)
  stepsBtns.forEach((btn, i) =>
    btn.addEventListener('click', () => {
      const st = hubSt.st
      if (st) scrollTo(st.start + ((i + 0.5) / panels.length) * (st.end - st.start))
      else setHub(i)
    }),
  )
  // Card: spotlight segue o cursor; tilt 3D de no máximo 3 graus (só com movimento e mouse).
  const card = $('.hub-card')
  const tilt = motion && matchMedia('(hover: hover) and (pointer: fine)').matches
  const rx = tilt ? gsap.quickTo(card, 'rotationX', { duration: 0.6, ease: 'power3.out' }) : null
  const ry = tilt ? gsap.quickTo(card, 'rotationY', { duration: 0.6, ease: 'power3.out' }) : null
  if (tilt) gsap.set(card, { transformPerspective: 1000 })
  card.addEventListener('pointermove', (e) => {
    const r = card.getBoundingClientRect()
    card.style.setProperty('--mx', `${e.clientX - r.left}px`)
    card.style.setProperty('--my', `${e.clientY - r.top}px`)
    rx?.(((e.clientY - r.top) / r.height - 0.5) * -6)
    ry?.(((e.clientX - r.left) / r.width - 0.5) * 6)
  })
  card.addEventListener('pointerleave', () => {
    rx?.(0)
    ry?.(0)
  })

  /* Spotlight dos cards de resultado. */
  $$('[data-spot]').forEach((el) =>
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect()
      el.style.setProperty('--mx', `${e.clientX - r.left}px`)
      el.style.setProperty('--my', `${e.clientY - r.top}px`)
    }),
  )

  /* Processo: número rola, rótulo e texto trocam. */
  const steps = $$('.pstep')
  const track = $('.proc-num-track')
  let stepNow = 0
  setStep = (i) => {
    if (i === stepNow) return
    stepNow = i
    stepEvent('proc', i)
    steps.forEach((s, k) => s.classList.toggle('is-on', k === i))
    gsap.to(track, { yPercent: (-100 / steps.length) * i, duration: 0.9, ease: 'power3.inOut', overwrite: true })
  }

  /* Construímos: item ativo em negrito, cena e glow trocam. */
  const bItems = $$('.build-item')
  const scenes = $$('.build-svg .scene')
  const art = $('.build-art')
  setBuild = (i) => {
    stepEvent('build', i)
    bItems.forEach((el, k) => el.classList.toggle('is-on', k === i))
    scenes.forEach((el, k) => el.classList.toggle('is-on', k === i))
    art.dataset.on = String(i)
  }
  // Sem pin (mobile / movimento reduzido): o item no meio da tela fica ativo.
  const io = new IntersectionObserver(
    (entries) => entries.forEach((e) => e.isIntersecting && !matchMedia(PIN_QUERY).matches && setBuild(+(e.target as HTMLElement).dataset.i!)),
    { rootMargin: '-45% 0px -45% 0px' },
  )
  bItems.forEach((el) => io.observe(el))

  return hubSt
}

/* ---------- Animações (só com movimento) ---------- */
export function initSections(hubSt: { st: ScrollTrigger | null }) {
  const mm = gsap.matchMedia()

  /* Névoa anda devagar com a página. */
  const page = { trigger: document.body, start: 'top top', end: 'bottom bottom', scrub: 1.5 }
  gsap.to('.fog-1', { x: '40vw', y: '-30vh', ease: 'none', scrollTrigger: page })
  gsap.to('.fog-2', { x: '-50vw', y: '40vh', ease: 'none', scrollTrigger: { ...page } })
  gsap.to('.fog-3', { x: '-20vw', y: '-50vh', ease: 'none', scrollTrigger: { ...page } })

  /* Títulos de seção. */
  $$('[data-words]').forEach((el) => {
    gsap.fromTo(splitWords(el), blurIn, { ...blurOut, duration: 1.2, stagger: 0.06, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 82%', once: true } })
  })
  $$('[data-reveal]').forEach((el) => {
    gsap.fromTo(el, { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 1.1, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 88%', once: true } })
  })

  /* Lacuna: card atual sobe e escurece enquanto o próximo entra por cima (só desktop). */
  const cards = $$('.pcard')
  cards.forEach((card) => {
    gsap.from(card.querySelectorAll('.pcard-copy > *'), { opacity: 0, y: 16, filter: 'blur(6px)', duration: 0.9, stagger: 0.06, ease: 'power3.out', scrollTrigger: { trigger: card, start: 'top 75%', once: true } })
    gsap.from(card.querySelectorAll('.iso, .nosync-dot, .field-tag'), { opacity: 0, y: 14, duration: 0.8, stagger: 0.08, ease: 'back.out(2)', scrollTrigger: { trigger: card, start: 'top 70%', once: true } })
    gsap.to(card.querySelectorAll('.nosync-halo'), { scale: 1.8, opacity: 0, transformOrigin: '50% 50%', duration: 1.4, repeat: -1, ease: 'power1.out' })
  })
  mm.add(PIN_QUERY, () => {
    cards.forEach((card, i) => {
      if (!i) return
      gsap.to(cards[i - 1], {
        scale: 0.93,
        yPercent: -6,
        '--dim': 0.65,
        ease: 'none',
        scrollTrigger: { trigger: card, start: 'top bottom', end: () => `top ${parseFloat(getComputedStyle(card).top) || 0}px`, scrub: true, invalidateOnRefresh: true },
      })
    })
  })
  $$('.traveler-2').forEach((dot) => gsap.to(dot, { attr: { cy: '+=110' }, duration: 2.4, repeat: -1, yoyo: true, ease: 'sine.inOut' }))

  /* Hub: linhas se desenham, rótulos acendem, pulsos viajam; pin no desktop. */
  const spokes = $$('.hub-spoke')
  const HUB_N = $$('.hub-panel').length
  gsap.fromTo(spokes, { strokeDasharray: 1, strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 1.4, stagger: 0.08, ease: 'power2.inOut', scrollTrigger: { trigger: '.hub', start: 'top 60%', once: true } })
  ScrollTrigger.create({ trigger: '.hub', start: 'top 60%', once: true, onEnter: () => $('.hub').classList.add('is-in') })
  $$('.hub-pulse').forEach((dot) => {
    const [x, y] = hubPoint(+dot.dataset.i!)
    const out = +dot.dataset.i! % 2 === 0
    gsap
      .timeline({ repeat: -1, delay: Math.random() * 2, repeatDelay: 0.6 + Math.random() * 1.6 })
      .set(dot, { attr: { cx: out ? 0 : x, cy: out ? 0 : y }, opacity: 0 })
      .to(dot, { opacity: 1, duration: 0.2 })
      .to(dot, { attr: { cx: out ? x : 0, cy: out ? y : 0 }, duration: 1.6, ease: 'power1.inOut' }, 0)
      .to(dot, { opacity: 0, duration: 0.3 }, 1.3)
  })
  const hubPin = $('.hub-pin')
  mm.add({ desk: '(min-width: 1024px)', mob: '(max-width: 1023.98px)' }, (ctx) => {
    const desk = ctx.conditions!.desk
    // Mobile: o cabeçalho rola antes; o pin prende diagrama + card logo abaixo do header fixo.
    const offset = () => (desk ? 0 : $('.hub-stage').offsetTop - parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')))
    hubSt.st = ScrollTrigger.create({
      trigger: hubPin,
      pin: true,
      start: () => `top+=${offset()} top`,
      end: () => `+=${innerHeight * 3.5}`,
      anticipatePin: 1,
      invalidateOnRefresh: true,
      onUpdate: (self) => setHub(Math.min(HUB_N - 1, Math.floor(self.progress * HUB_N))),
    })
    return () => (hubSt.st = null)
  })

  /* Resultado: cards entram em sequência. */
  gsap.fromTo('.ben', { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 1, stagger: 0.12, ease: 'power3.out', clearProps: 'transform', scrollTrigger: { trigger: '.bens', start: 'top 85%', once: true } })

  /* Processo: pin, número rola, ponto branco percorre as barras. */
  const steps = $$('.pstep')
  const bars = $$('.proc-bars i')
  mm.add(PIN_QUERY, () => {
    const dot = $('.proc-dot')
    const floor = $('.proc-floor')
    let lit = -1
    ScrollTrigger.create({
      trigger: '.proc-pin',
      pin: true,
      start: 'top top',
      end: () => `+=${innerHeight * 3}`,
      anticipatePin: 1,
      invalidateOnRefresh: true,
      onUpdate: (self) => {
        setStep(Math.min(steps.length - 1, Math.floor(self.progress * steps.length)))
        gsap.set(dot, { x: self.progress * floor.offsetWidth })
        const n = Math.round(self.progress * bars.length)
        if (n === lit) return
        lit = n
        bars.forEach((b, i) => b.classList.toggle('lit', i < n))
      },
    })
    gsap.from('.proc-floor', { opacity: 0, yPercent: 30, duration: 1.4, ease: 'power3.out', scrollTrigger: { trigger: '.process', start: 'top 70%', once: true } })
  })

  /* Construímos: pin com troca de item. */
  const bItems = $$('.build-item')
  gsap.to('.build-svg .spin', { rotation: 360, svgOrigin: '0 0', duration: 14, repeat: -1, ease: 'none' })
  gsap.to('.traveler-3', { attr: { cx: 150 }, duration: 2.2, repeat: -1, ease: 'power2.inOut', yoyo: true })
  mm.add(PIN_QUERY, () => {
    ScrollTrigger.create({
      trigger: '.build-pin',
      pin: true,
      start: 'top top',
      end: () => `+=${innerHeight * 2.4}`,
      anticipatePin: 1,
      invalidateOnRefresh: true,
      onUpdate: (self) => setBuild(Math.min(bItems.length - 1, Math.floor(self.progress * bItems.length))),
    })
  })
  gsap.from('.build-card', { opacity: 0, y: 60, duration: 1.2, ease: 'power3.out', scrollTrigger: { trigger: '.build-pin', start: 'top 80%', once: true } })

  /* CTA: raios abrem com o scroll e o título faz decode ao entrar. */
  gsap.fromTo('.cta-rays', { scale: 0.6, opacity: 0 }, { scale: 1.1, opacity: 1, ease: 'none', scrollTrigger: { trigger: '.cta', start: 'top bottom', end: 'bottom top', scrub: true } })
  const ctaTitle = $('.cta-scramble')
  const ctaText = ctaTitle.textContent!.trim()
  ScrollTrigger.create({
    trigger: ctaTitle,
    start: 'top 80%',
    once: true,
    onEnter: () => {
      gsap.fromTo(ctaTitle, { opacity: 0 }, { opacity: 1, duration: 0.6 })
      scramble(ctaTitle, ctaText, 2.2)
    },
  })

  /* Fundo: camadas com gradiente fazem crossfade (só opacity) entre seções. */
  const layers = { dark: $('.bg-dark'), mid: $('.bg-mid'), deep: $('.bg-deep') }
  const blocks = $$('[data-bg]')
  gsap.set(Object.values(layers), { opacity: 0 })
  gsap.set(layers[blocks[0].dataset.bg as keyof typeof layers], { opacity: 1 })
  blocks.forEach((el, i) => {
    if (!i) return
    const from = layers[blocks[i - 1].dataset.bg as keyof typeof layers]
    const to = layers[el.dataset.bg as keyof typeof layers]
    if (from === to) return
    gsap
      .timeline({ scrollTrigger: { trigger: el, start: 'top 85%', end: 'top 15%', scrub: true } })
      .fromTo(to, { opacity: 0 }, { opacity: 1, ease: 'none', immediateRender: false }, 0)
      .fromTo(from, { opacity: 1 }, { opacity: 0, ease: 'none', immediateRender: false }, 0)
  })

  // Pins mudam as posições: ordena os triggers pela posição real antes do refresh.
  ScrollTrigger.sort()
  ScrollTrigger.refresh()
}
