/**
 * Wordmark do hero -> logo do header (um único elemento, .wordmark, position: fixed).
 * No topo (como a referência AIR): grade full-bleed "1fr auto 1fr" na largura da viewport, com padding de 1vw:
 * tinta da 1ª letra no início, da do meio centrada em 50%, da última no fim; centro da versal em 50% da altura.
 * font-size = min(27vh, 26vw) (versal ~19-20% da altura no desktop). Com scroll (scrub), cada letra interpola posição e escala
 * (só transform; font-size fica fixo) até a letra correspondente do logo (.site-header .bn-l, medida com getBoundingClientRect).
 * No fim, o wordmark É o logo: as letras do header ficam invisíveis e servem só de alvo e área de clique.
 * Só roda com movimento (o CSS mostra o logo compacto sem .has-wordmark).
 */
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { SCROLL } from '../config/scroll'

/** Defasagem de cada letra numa linha de 1 s (V e O atrasam 40 ms / 80 ms). */
const DELAY = [0, 0.04, 0.08]
const SPAN = 1 - DELAY[DELAY.length - 1]
/** font-size das letras no hero: min(27vh, 26vw); padding lateral da grade: 1vw. */
const FS_VH = 0.27
const FS_VW = 0.26
const PAD_VW = 0.01
const REF = 600 // px da fonte na varredura de tinta (canvas 960x960)

type Geo = { fs: number; from: { x: number; y: number }[]; to: { x: number; y: number; s: number }[] }

/** Caixa da tinta de um glifo (por px de fonte): left/right a partir da origem, top = altura acima da linha de base. */
function scanInk(ctx: CanvasRenderingContext2D, ch: string) {
  const c = ctx.canvas
  const font = ctx.font
  c.width = c.height = Math.ceil(REF * 1.6)
  ctx.font = font // mudar o tamanho do canvas zera o estado
  return scanOn(ctx, ch, c.width)
}
function scanOn(ctx: CanvasRenderingContext2D, ch: string, size: number) {
  const ox = REF * 0.3
  const base = REF * 1.2
  ctx.clearRect(0, 0, size, size)
  ctx.fillText(ch, ox, base)
  const d = ctx.getImageData(0, 0, size, size).data
  let l = size, r = -1, t = size
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++)
      if (d[(y * size + x) * 4 + 3] > 127) {
        if (x < l) l = x
        if (x > r) r = x
        if (y < t) t = y
      }
  return { left: (l - ox) / REF, right: (r + 1 - ox) / REF, top: (base - t) / REF }
}

export function initWordmark() {
  const wm = document.querySelector<HTMLElement>('.wordmark')
  const hero = document.querySelector<HTMLElement>('.hero')
  const targets = [...document.querySelectorAll<HTMLElement>('.site-header .bn-l')]
  if (!wm || !hero || !targets.length) return null
  const letters = [...wm.querySelectorAll<HTMLElement>('.wm-l')]
  const sup = document.querySelector<HTMLElement>('.site-header .brand-name sup')
  const ctx = document.createElement('canvas').getContext('2d')!
  const ease = gsap.parseEase('power2.inOut')
  document.documentElement.classList.add('has-wordmark')
  letters.forEach((l, i) => l.style.setProperty('--i', String(i)))

  let geo: Geo | null = null
  const state = { p: 0 }

  function measure() {
    const cs = getComputedStyle(wm!)
    const upper = cs.textTransform === 'uppercase'
    // Tinta real de cada glifo: varredura de pixels no canvas (as métricas do measureText vêm quantizadas em 1/64 em).
    ctx.font = `${cs.fontWeight} ${REF}px ${cs.fontFamily}`
    const ink = letters.map((l) => scanInk(ctx, upper ? l.textContent!.toUpperCase() : l.textContent!))
    const capR = ink[0].top
    const inkL = ink.map((g) => g.left) // posição da tinta em relação à origem, por px de fonte
    const inkW = ink.map((g) => g.right - g.left)
    // Linha de base dentro da caixa (line-height 1), medida no DOM com um marcador de altura zero.
    const mark = document.createElement('span')
    mark.style.cssText = 'display:inline-block;width:0;height:0'
    letters[0].firstElementChild!.append(mark)
    const baseR = mark.offsetTop / parseFloat(cs.fontSize)
    mark.remove()

    // Grade full-bleed "1fr auto 1fr" pela tinta: 1ª no início, última no fim, as do meio centradas na sua fração.
    const W = document.documentElement.clientWidth
    const H = innerHeight
    const fs = Math.min(FS_VH * H, FS_VW * W)
    wm!.style.setProperty('--wm-fs', `${fs}px`)
    const x0 = PAD_VW * W
    const x1 = W - x0
    const n = letters.length
    // Mesma linha de base para todas; centro da versal em 50% da altura.
    const base = H / 2 + (capR * fs) / 2
    const boxTop = base - baseR * fs
    const from = letters.map((_, i) => {
      const inkLeft = i === 0 ? x0 : i === n - 1 ? x1 - inkW[i] * fs : x0 + ((x1 - x0) * i) / (n - 1) - (inkW[i] * fs) / 2
      return { x: inkLeft - inkL[i] * fs, y: boxTop }
    })
    const to = targets.map((t) => {
      const r = t.getBoundingClientRect()
      return { x: r.left, y: r.top, s: parseFloat(getComputedStyle(t).fontSize) / fs }
    })
    geo = { fs, from, to }
    apply()
  }

  function apply() {
    if (!geo) return
    const p = state.p
    letters.forEach((l, i) => {
      const a = geo!.from[i]
      const b = geo!.to[i] ?? geo!.to[geo!.to.length - 1]
      const e = ease(Math.min(1, Math.max(0, (p - (DELAY[i] ?? 0)) / SPAN)))
      const s = 1 + (b.s - 1) * e
      l.style.transform = `translate(${a.x + (b.x - a.x) * e}px, ${a.y + (b.y - a.y) * e}px) scale(${s})`
    })
    wm!.classList.toggle('is-docked', p >= 1)
    if (sup) sup.style.opacity = String(Math.min(1, Math.max(0, (p - 0.85) / 0.15)))
  }

  gsap.to(state, {
    p: 1,
    ease: 'none',
    onUpdate: apply,
    scrollTrigger: { trigger: hero, start: 'top top', end: () => `+=${innerHeight * 0.9 * SCROLL.pinDistanceMultiplier}`, scrub: SCROLL.scrubSmoothing },
  })
  ScrollTrigger.addEventListener('refresh', measure)
  measure()

  return {
    /** Entrada: cada letra sobe de dentro da máscara (CSS: 0.9 s, stagger 0.08 s, --ease-out). */
    enter() {
      wm.classList.add('is-in')
    },
    measure,
  }
}
