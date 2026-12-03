// Trava de cor: falha (exit 1) se src/, public/ ou index.html tiverem hex/rgb()/hsl() fora de src/theme/palette.json.
// Permitido: swatches da paleta e tokens resolvidos dela (misturas geradas por scripts/build-tokens.mjs).
// O resto do CSS usa var(--token) e color-mix(); o swatch excluído da paleta também é proibido.
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative, extname } from 'node:path'

const root = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')
const pal = JSON.parse(readFileSync(join(root, 'src/theme/palette.json'), 'utf8'))
const norm = (h) => {
  h = h.toLowerCase()
  return h.length === 4 ? '#' + [...h.slice(1)].map((c) => c + c).join('') : h
}
const allowed = new Set(
  [...Object.values(pal.swatches).map((s) => s.hex), ...Object.values(pal.tokens ?? {}), ...Object.values(pal.functional ?? {})].map(norm),
)

const EXT = new Set(['.css', '.ts', '.js', '.mjs', '.html', '.svg', '.json', '.glsl'])
const SKIP = new Set([join(root, 'src/theme/palette.json')]) // a própria fonte (lista também o swatch excluído)
const files = []
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) walk(p)
    else if (EXT.has(extname(p)) && !SKIP.has(p)) files.push(p)
  }
}
walk(join(root, 'src'))
walk(join(root, 'public'))
files.push(join(root, 'index.html'))

const HEX = /(?<![&\w])#[0-9a-fA-F]{3,8}\b/g
const FN = /\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(/g
const bad = []
for (const f of files) {
  readFileSync(f, 'utf8')
    .split('\n')
    .forEach((line, i) => {
      for (const m of line.matchAll(HEX)) {
        const len = m[0].length - 1
        if (![3, 6].includes(len) && len !== 8) continue
        if (!allowed.has(norm(m[0].slice(0, len === 8 ? 7 : len + 1)))) bad.push(`${relative(root, f)}:${i + 1}  ${m[0]}  (fora da paleta)`)
      }
      for (const m of line.matchAll(FN)) bad.push(`${relative(root, f)}:${i + 1}  ${m[0]}  (use var(--token) / color-mix)`)
    })
}
if (bad.length) {
  console.error(`check:colors: ${bad.length} cor(es) fora de src/theme/palette.json\n` + bad.join('\n'))
  process.exit(1)
}
console.log(`check:colors: ok (${files.length} arquivos, ${allowed.size} cores permitidas)`)
