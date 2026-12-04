// Gera src/theme/tokens.css a partir de src/theme/palette.json (única fonte de cor).
// Papéis por luminância/saturação, sem matiz novo: só swatches da paleta e misturas entre eles (color-mix em sRGB).
// Também grava os valores resolvidos em palette.json -> "tokens" (o WebGL das partículas lê de lá),
// imprime o mapa token -> hex -> origem e confere contraste WCAG (falha com exit 1).
import { readFileSync, writeFileSync } from 'node:fs'

const PAL = new URL('../src/theme/palette.json', import.meta.url)
const OUT = new URL('../src/theme/tokens.css', import.meta.url)
const pal = JSON.parse(readFileSync(PAL, 'utf8'))

/* oklab (Björn Ottosson) para as derivadas: escurecer com preto em oklab mantém o matiz do indigo. */
const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
const gam = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)
const toLab = (h) => {
  const [r, g, b] = [1, 3, 5].map((i) => lin(parseInt(h.slice(i, i + 2), 16) / 255))
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]
}
const fromLab = ([L, A, B]) => {
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3
  const c = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s]
  return '#' + c.map((v) => Math.round(Math.min(1, Math.max(0, gam(v))) * 255).toString(16).padStart(2, '0')).join('')
}
const BLACK = '#000000'

/* Swatches da imagem + derivadas (color-mix de um swatch com black, em oklab). Derivadas são --pal-* também. */
const sw = { ...pal.swatches }
const palCss = {}
for (const [k, d] of Object.entries(pal.derived ?? {})) {
  const [a, p, b] = d.mix
  const ha = sw[a]?.hex ?? (a === 'black' ? BLACK : null)
  const hb = sw[b]?.hex ?? (b === 'black' ? BLACK : null)
  const la = toLab(ha)
  const lb = toLab(hb)
  sw[k] = { hex: fromLab(la.map((v, i) => v * (p / 100) + lb[i] * (1 - p / 100))), label: d.label }
  const ref = (n) => (n === 'black' ? 'black' : `var(--pal-${n})`)
  palCss[k] = `color-mix(in ${d.space}, ${ref(a)} ${p}%, ${ref(b)})`
}

/* Papéis. s = swatch; [a, p, b] = color-mix(in srgb, a p%, b) entre swatches. Nada fora da paleta. */
const ROLES = {
  bg: { s: 'fundo', why: 'mais escura' },
  surface: { s: 'principal', why: 'segunda mais escura (navy)' },
  navy: { m: ['fundo', 60, 'principal'], why: 'fundo profundo dos degradês' },
  'surface-2': { m: ['principal', 88, 'lavanda-decorativa'], why: 'hover/inputs' },
  border: { m: ['principal', 72, 'lavanda-suave'], why: 'bordas e divisores' },
  primary: { s: 'lavanda-decorativa', why: 'mais saturada de luminância média' },
  'primary-hover': { m: ['lavanda-decorativa', 65, 'lavanda-clara'], why: 'hover do acento' },
  'primary-deep': { m: ['lavanda-decorativa', 60, 'principal'], why: 'barras do gráfico' },
  cta: { s: 'coral', why: 'Coral (CTA) da paleta' },
  'cta-hover': { m: ['coral', 80, 'lavanda-clara'], why: 'hover do CTA' },
  'on-cta': { s: 'fundo', why: 'texto sobre o botão' },
  text: { s: 'lavanda-clara', why: 'mais clara' },
  'text-2': { s: 'lavanda-suave', why: 'Lavanda Suave da paleta (corpo)' },
  'text-muted': { m: ['lavanda-clara', 76, 'fundo'], why: 'clara + bg' },
  'accent-text': { m: ['lavanda-decorativa', 50, 'lavanda-clara'], why: 'texto em cor de acento (>= 4.5:1 sobre surface)' },
  success: { m: ['lavanda-decorativa', 50, 'lavanda-clara'], why: 'sucesso (lavanda, sem verde)' },
  error: { m: ['coral', 55, 'lavanda-decorativa'], why: 'erro: coral rosado, distinto do botão' },
}

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const hex = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')
const mix = (a, p, b) => hex(rgb(a).map((v, i) => v * (p / 100) + rgb(b)[i] * (1 - p / 100)))
const lum = (h) => {
  const c = rgb(h).map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
}
const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m)
  return (x + 0.05) / (y + 0.05)
}

const resolved = {}
const css = []
const map = []
for (const [tok, r] of Object.entries(ROLES)) {
  let value, expr, from
  if (r.s) {
    value = sw[r.s].hex
    expr = `var(--pal-${r.s})`
    from = r.s
  } else if (r.m) {
    const [a, p, b] = r.m
    value = mix(sw[a].hex, p, sw[b].hex)
    expr = `color-mix(in srgb, var(--pal-${a}) ${p}%, var(--pal-${b}))`
    from = `${a} ${p}% + ${b}`
  }
  resolved[tok] = value
  css.push(`  --${tok}: ${expr}; /* ${value} · ${r.why} */`)
  map.push([`--${tok}`, value, from])
}

/* Vidro dos cards: pior caso = fundo + partícula mais clara a alpha máximo (sem contar o blur).
   Se --text ou --text-2 não passarem 4.5:1, escurece o vidro (+10% de opacidade) em vez de apagar as partículas. */
const G = pal.glass
const lit = sw[G.brightest].hex
const underGlass = mix(lit, G.underGlass * 100, sw.fundo.hex)
let glassPct = G.surface
const glassOn = (p) => mix(sw.principal.hex, p, underGlass)
const glassOk = (p) => ratio(resolved.text, glassOn(p)) >= 4.5 && ratio(resolved['text-2'], glassOn(p)) >= 4.5
while (!glassOk(glassPct) && glassPct < 95) glassPct = Math.min(95, glassPct + 10)
G.resolved = glassPct

const out = `/*
 * GERADO por scripts/build-tokens.mjs a partir de src/theme/palette.json. Não edite à mão: rode \`npm run tokens\`.
 * Fonte única de cor: ${pal.source} (pixels reais). Só tema escuro.
 * Swatches (--pal-*) são os únicos hex; --pal-fundo deriva do indigo (oklab + black); papéis são swatches ou color-mix entre eles.
 *
 * Regras de uso:
 *  - --cta (coral) é o destaque escasso: botão primário, número-chave, barra de hoje, ponto luminoso/pulso. Texto sobre ele: --on-cta.
 *  - --primary (lavanda decorativa): estado ativo/selecionado, foco, thumb de slider, check, anéis. Texto de acento: --accent-text.
 *  - Brilhos (pontos de luz, faíscas) em --text. Profundidade com --navy / --surface / --surface-2.
 *  - Texto: --text títulos; --text-2 corpo; --text-muted legendas, placeholder, eyebrows (--deco).
 */

:root {
  color-scheme: dark;

  /* Paleta (${pal.source}) */
${Object.entries(sw)
  .map(([k, v]) => `  --pal-${k}: ${palCss[k] ?? v.hex}; /* ${palCss[k] ? v.hex + ' · ' : ''}${v.label} */`)
  .join('\n')}

  /* Papéis */
${css.join('\n')}

  /* Derivados */
  --bg-2: color-mix(in srgb, var(--bg) 70%, var(--navy));
  --bg-mid: var(--navy); /* meio do degradê das seções de respiro: --bg -> --navy -> --surface-2 */
  --glow: color-mix(in srgb, var(--primary) 22%, var(--navy)); /* luzes de fundo, névoa */
  --deco: var(--text-muted); /* eyebrows, numeração, ícones */
  --text-dim: color-mix(in srgb, var(--text-2) 55%, transparent);
  --line: color-mix(in srgb, var(--border) 45%, transparent);
  --line-strong: var(--border);
  --bracket: color-mix(in srgb, var(--primary) 60%, transparent); /* colchetes de canto */
  --hover-border: color-mix(in srgb, var(--primary) 50%, transparent);
  --glass: color-mix(in srgb, var(--surface) ${glassPct}%, transparent); /* cards de vidro: partículas passam atrás (pior caso AA conferido no build) */
  --glass-blur: ${G.blur}px;
  --glass-border: var(--border);
  --link-hover: var(--cta); /* hover/foco de links de texto (coral); botões preenchidos usam --cta-hover */
  --focus: var(--primary);
  --focus-glow: color-mix(in srgb, var(--primary) 28%, transparent);
  --shadow: color-mix(in srgb, var(--bg) 55%, transparent);

  /* Demos (simulador, preços, calculadora, formulário) */
  --surface-raised: var(--surface-2);
  --chart: var(--primary);
  --chart-muted: var(--primary-deep);
  --receipt-paper: var(--text);
  --receipt-ink: var(--bg);
  --receipt-edge: var(--text-2);
  --logo-mark: var(--bg);
}
`
writeFileSync(OUT, out)
pal.tokens = resolved
writeFileSync(PAL, JSON.stringify(pal, null, 2) + '\n')

console.log('token           hex      origem')
for (const [t, v, f] of map) console.log(t.padEnd(15), v, f)

// Contraste WCAG: texto >= 4.5:1, elementos >= 3:1, título grande "dim" >= 3:1
const R = resolved
const dim = mix(R['text-2'], 55, R.bg)
const pairs = [
  ['--text / --bg', R.text, R.bg, 4.5],
  ['--text / --surface', R.text, R.surface, 4.5],
  ['--text-2 / --surface', R['text-2'], R.surface, 4.5],
  ['--text-muted / --surface', R['text-muted'], R.surface, 4.5],
  ['--text-muted / --bg', R['text-muted'], R.bg, 4.5],
  ['--on-cta / --cta', R['on-cta'], R.cta, 4.5],
  ['--on-cta / --cta-hover', R['on-cta'], R['cta-hover'], 4.5],
  ['--link-hover / --bg', R.cta, R.bg, 4.5],
  ['--link-hover / --navy', R.cta, R.navy, 4.5],
  ['--link-hover / --surface (cards)', R.cta, R.surface, 3],
  ['--primary / --bg (elemento)', R.primary, R.bg, 3],
  ['--accent-text / --bg', R['accent-text'], R.bg, 4.5],
  ['--accent-text / --surface', R['accent-text'], R.surface, 4.5],
  ['--accent-text / --surface-2', R['accent-text'], R['surface-2'], 4.5],
  ['--text / --surface-2', R.text, R['surface-2'], 4.5],
  ['--text-2 55% / --bg (>= 24px)', dim, R.bg, 3],
  ['--success / --bg', R.success, R.bg, 4.5],
  ['--error / --bg', R.error, R.bg, 4.5],
]
const underText = mix(lit, G.underText * 100, sw.fundo.hex)
pairs.push(
  [`--text / vidro ${glassPct}% + partícula ${G.underGlass}`, R.text, glassOn(glassPct), 4.5],
  [`--text-2 / vidro ${glassPct}% + partícula ${G.underGlass}`, R['text-2'], glassOn(glassPct), 4.5],
  [`--text / partícula ${G.underText} (texto solto)`, R.text, underText, 4.5],
  [`--text-2 / partícula ${G.underText} (texto solto)`, R['text-2'], underText, 4.5],
  [`--text-muted / partícula ${G.underText} (texto solto)`, R['text-muted'], underText, 4.5],
)
console.log(`
vidro: --surface ${G.surface}% -> ${glassPct}% (pior caso: ${G.brightest} a ${G.underGlass} atrás)`)
let fail = 0
console.log('\ncontraste')
for (const [n, a, b, min] of pairs) {
  const r = ratio(a, b)
  if (r < min) fail++
  console.log(n.padEnd(32), r.toFixed(2) + ':1', r >= min ? 'ok' : `FALHA (< ${min})`)
}
process.exit(fail ? 1 : 0)
