// Trava de segredos: falha (exit 1) se o código do navegador (src/, index.html, privacidade/) ou o bundle (dist/)
// citar envs do servidor, a API do Resend ou algo com cara de chave. Se as envs estiverem definidas
// (ex.: no build da Netlify), procura também os próprios valores.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

const root = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')
const SERVER_ENVS = ['RESEND_API_KEY', 'NOTIFY_EMAIL_FROM', 'NOTIFY_EMAIL_TO', 'KV_REST_API_URL', 'KV_REST_API_TOKEN', 'UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN', 'LEAD_IP_SALT', 'TURNSTILE_SECRET']
const patterns = [
  ...SERVER_ENVS.map((k) => [new RegExp(`\\b${k}\\b`), `nome de env do servidor ${k}`]),
  [/api\.resend\.com/, 'API do Resend'],
  [/\bre_[A-Za-z0-9_]{16,}/, 'chave do Resend'],
  [/\bsk_(live|test)_[A-Za-z0-9]{16,}/, 'chave secreta'],
]
for (const k of SERVER_ENVS) {
  const v = process.env[k]
  if (v && v.length >= 8 && !/^Evo Leads|@/.test(v)) patterns.push([new RegExp(v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), `valor de ${k}`])
}

const files = []
const walk = (p) => {
  if (!existsSync(p)) return
  if (statSync(p).isDirectory()) for (const n of readdirSync(p)) walk(join(p, n))
  else if (/\.(ts|js|mjs|html|css|json|map)$/.test(p)) files.push(p)
}
;['src', 'dist', 'index.html', 'privacidade'].forEach((d) => walk(join(root, d)))

const bad = []
for (const f of files) {
  const text = readFileSync(f, 'utf8')
  for (const [re, what] of patterns) if (re.test(text)) bad.push(`${relative(root, f)}: ${what}`)
}
if (bad.length) {
  console.error(`check:secrets: ${bad.length} ocorrência(s) no código do navegador\n` + bad.join('\n'))
  process.exit(1)
}
console.log(`check:secrets: ok (${files.length} arquivos do navegador/bundle)`)
