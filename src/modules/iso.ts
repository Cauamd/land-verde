/**
 * Desenhos isométricos em SVG (cubos, linhas, marcadores).
 * Tudo sai como string; as cores vêm das classes em main.css (que usam os tokens).
 */

const K = 0.866 // cos(30°)

type CubeOpts = { label?: string; ghost?: boolean; cls?: string }

/** Cubo isométrico com centro da face frontal em (cx, cy) e aresta s. */
export function cube(cx: number, cy: number, s: number, o: CubeOpts = {}) {
  const T = [cx, cy - s]
  const R = [cx + K * s, cy - s / 2]
  const L = [cx - K * s, cy - s / 2]
  const C = [cx, cy]
  const B = [cx, cy + s]
  const BR = [cx + K * s, cy + s / 2]
  const BL = [cx - K * s, cy + s / 2]
  const p = (...pts: number[][]) => 'M' + pts.map((q) => q.map((n) => n.toFixed(1)).join(' ')).join('L') + 'Z'
  const label = o.label
    ? `<text class="iso-label" transform="matrix(${K},-0.5,0,1,${(cx + K * s * 0.18).toFixed(1)},${(cy + s * 0.42).toFixed(1)})" font-size="${Math.max(8, s * 0.24).toFixed(1)}">${o.label}</text>`
    : ''
  return `<g class="iso${o.ghost ? ' iso-ghost' : ''} ${o.cls ?? ''}">
<path class="iso-face-top" d="${p(T, R, C, L)}"/><path class="iso-face-l" d="${p(L, C, B, BL)}"/><path class="iso-face-r" d="${p(C, R, BR, B)}"/>
<path class="iso-edge" d="${p(T, R, BR, B, BL, L)}"/><path class="iso-edge" d="M${L.join(' ')}L${C.join(' ')}L${R.join(' ')}M${C.join(' ')}L${B.join(' ')}"/>${label}</g>`
}

export const noSync = (x: number, y: number, text?: string, tx = 14, ty = -22) =>
  `<circle class="nosync-halo" cx="${x}" cy="${y}" r="12"/><circle class="nosync-dot" cx="${x}" cy="${y}" r="4"/>` +
  (text
    ? `<g class="nosync-tag" transform="translate(${x + tx} ${y + ty})"><rect width="${text.length * 6.2 + 12}" height="15"/><text x="6" y="11">${text}</text></g>`
    : '')

const field = (x: number, y: number, text: string) =>
  `<g class="field-tag" transform="translate(${x} ${y})"><rect width="${text.length * 5.6 + 12}" height="14"/><text x="6" y="10">${text}</text></g>`

const axes = (cx: number, cy: number, w: number, h: number) =>
  `<path class="il-axis" d="M${cx - w} ${cy}H${cx + w}M${cx} ${cy - h}V${cy + h}"/>`

/** Cubo wireframe com linhas radiais (preloader, hero, hub, construímos). */
export function radialCube(opts: { rays?: number; r?: number; s?: number; dots?: boolean } = {}) {
  const { rays = 8, r = 190, s = 34, dots = true } = opts
  let lines = ''
  for (let i = 0; i < rays; i++) {
    const a = (i / rays) * Math.PI * 2 + Math.PI / rays
    const len = r * (0.72 + ((i * 37) % 10) / 34)
    const x = Math.cos(a) * len
    const y = Math.sin(a) * len
    lines += `<path class="ray il-line" pathLength="1" d="M0 0L${x.toFixed(1)} ${y.toFixed(1)}"/>`
    if (dots) lines += `<circle class="ray-dot il-dot" r="1.6" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}"/>`
  }
  return `<svg viewBox="-210 -210 420 420" aria-hidden="true" overflow="visible">${lines}
${cube(0, s * 0.5, s)}<circle class="traveler il-glow" r="3" cx="0" cy="0"/></svg>`
}

/** Ilustrações dos cards de problema. Os rótulos (L) vêm de copy.gap.cards[].labels, na ordem de cada desenho. */
export const illos: Record<string, (L: readonly string[]) => string> = {
  // Planilha, Caderno, WhatsApp, marcador "separados", três campos
  spread: (L) => `<svg viewBox="0 0 400 360" preserveAspectRatio="xMidYMid meet">${axes(200, 180, 150, 140)}
${cube(112, 238, 34, { label: L[0] })}${cube(206, 176, 34, { label: L[1] })}${cube(298, 124, 34, { label: L[2] })}
${noSync(158, 206)}${noSync(252, 150, L[3], -30, -40)}
<path class="il-dash" d="M126 270L300 270L300 300M300 160V240"/>
<circle class="il-dot" cx="300" cy="240" r="2.5"/><circle class="il-dot" cx="126" cy="270" r="2.5"/>
${field(300, 286, L[4])}${field(300, 304, L[5])}${field(300, 322, L[6])}</svg>`,

  // Três produtos, marcador e campo
  stock: (L) => `<svg viewBox="0 0 400 360" preserveAspectRatio="xMidYMid meet">${axes(200, 190, 150, 140)}
${cube(170, 260, 30, { label: L[0] })}${cube(222, 230, 30, { label: L[1] })}${cube(118, 230, 30)}${cube(170, 200, 30)}
${cube(170, 200 - 60, 30, { ghost: true })}${cube(222, 170, 30, { label: L[2] })}
${noSync(170, 110, L[3], 18, -8)}
<path class="il-dash" d="M262 230H320V300"/>${field(290, 304, L[4])}</svg>`,

  // Loja, Cliente, marcador e campo
  client: (L) => `<svg viewBox="0 0 400 360" preserveAspectRatio="xMidYMid meet">${axes(200, 180, 150, 140)}
<circle class="orbit" cx="122" cy="222" r="70"/>
${cube(122, 226, 36, { label: L[0] })}${cube(298, 112, 30, { label: L[1], ghost: true })}
<path class="il-dash" d="M156 202L268 132" stroke-dasharray="2 8"/>
${noSync(212, 167, L[2], 12, 10)}<circle class="il-glow traveler-2" cx="192" cy="222" r="4"/>
${field(36, 318, L[3])}</svg>`,

  // Negócio, Fornecedor, marcador e campo
  supplier: (L) => `<svg viewBox="0 0 400 360" preserveAspectRatio="xMidYMid meet">${axes(210, 170, 150, 130)}
<circle class="orbit" cx="290" cy="120" r="58"/>
${cube(130, 228, 36, { label: L[0] })}${cube(290, 126, 36, { label: L[1] })}
<path class="il-dash" d="M160 210L200 186"/><path class="il-line" d="M224 172L262 148"/>
${noSync(212, 179, L[2], 14, 10)}<circle class="il-glow traveler-2" cx="290" cy="62" r="5"/>
${field(40, 300, L[3])}</svg>`,
}
