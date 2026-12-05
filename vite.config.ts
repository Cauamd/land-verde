import { defineConfig, loadEnv, type Plugin } from 'vite'
import { site } from './site.config'
import { contact, EXTERNAL, mailLink, waLink } from './src/content/contact'
import { fill, gated, shown, type Gated } from './src/content/copy'
import { illos } from './src/modules/iso'

/**
 * Monta o index.html a partir de site.config.ts e src/content/copy.ts:
 *  <!--render:nome--> ou <!--render:nome:argumento--> vira um bloco gerado aqui;
 *  {{chave}} (com pontos, ex.: copy.hero.sub) vira o texto do config.
 * Itens com confirmed:false (copy.ts) não são renderizados.
 */
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const c = site.copy
const waUrl = waLink()
const mailUrl = mailLink
const href = (h: string) => (h === 'wa' ? waUrl : h === 'mail' ? mailUrl : h)
const ext = (h: string) => (/^https?:/.test(href(h)) ? ` ${EXTERNAL}` : '')
const pad = (i: number) => String(i + 1).padStart(2, '0')
const brl0 = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 0, maximumFractionDigits: 0 })
const get = (path: string) => path.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown>)?.[k], site)

const svg = (cls: string, body: string) => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${body}</svg>`
const icons: Record<string, string> = {
  grid: '<rect x="4" y="4" width="16" height="16" rx="1"/><path d="M4 10h16M10 10v10"/>',
  clock: '<circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/>',
  check: '<circle cx="12" cy="12" r="8"/><path d="m8.5 12.5 2.5 2.5 4.5-5"/>',
  up: '<path d="M4 17l5-5 4 4 7-8"/><path d="M15 8h5v5"/>',
  hand: '<path d="M8 12V6a1.5 1.5 0 0 1 3 0v5M11 11V4.5a1.5 1.5 0 0 1 3 0V11M14 11V6a1.5 1.5 0 0 1 3 0v7c0 4-2.5 7-6 7-2.6 0-4.2-1.4-5.5-3.5L4 13.5a1.5 1.5 0 0 1 2.5-1.6L8 14"/>',
  blocks: '<rect x="4" y="13" width="7" height="7" rx="1"/><rect x="13" y="13" width="7" height="7" rx="1"/><rect x="8.5" y="4" width="7" height="7" rx="1"/>',
}
/** Ícones dos passos de "Como funciona", na ordem: conversa, módulos, combinado, em uso. */
const STEP_ICONS = [
  '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/>',
  '<rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1"/><rect x="4" y="13" width="7" height="7" rx="1"/><path d="M16.5 13v7M13 16.5h7"/>',
  '<rect x="5" y="3" width="14" height="18" rx="1"/><path d="M9 8h6M9 12h6M9 16h3"/><path d="m14 16 1.5 1.5L18 15"/>',
  '<circle cx="12" cy="12" r="8"/><path d="m8.5 12.5 2.5 2.5 4.5-5"/>',
]
const ARROW = ' <span aria-hidden="true">↗</span>'
const NEXT = ' <span aria-hidden="true">→</span>'
const corners = '<span class="corner tl"></span><span class="corner tr"></span><span class="corner bl"></span><span class="corner br"></span>'

/** Link de CTA principal (header, hero, rodapé): "Testar grátis" se confirmado, senão o WhatsApp. */
const ctaLink = (cls = '') => {
  const g = c.header.cta
  const label = gated(g)
  if (!label) return ''
  const h = g.confirmed === false ? 'wa' : '#comecar'
  return `<a href="${href(h)}"${ext(h)} class="link-cta${cls}" data-roll>${esc(label)}${ARROW}</a>`
}
/** Links de contato com rótulo e aria-label de copy.contact. */
const CT = c.contact
const contactLink = (kind: 'wa' | 'mail' | 'ig', cls = '') => {
  const klass = cls ? ` class="${cls}"` : ''
  if (kind === 'wa') {
    const n = contact.whatsapp.display
    return `<a href="${waUrl}" ${EXTERNAL}${klass} aria-label="${esc(fill(CT.ariaWhatsapp, { numero: n }))}" data-roll>${esc(fill(CT.whatsapp, { numero: n }))}</a>`
  }
  if (kind === 'mail') return `<a href="${mailUrl}"${klass} aria-label="${esc(fill(CT.ariaEmail, { email: contact.email }))}" data-roll>${esc(contact.email)}</a>`
  const h = contact.instagram.handle
  return `<a href="${contact.instagram.url}" ${EXTERNAL}${klass} aria-label="${esc(fill(CT.ariaInstagram, { handle: h }))}" data-roll>${esc(fill(CT.instagram, { handle: h }))}</a>`
}
/** Primeira menção a "WhatsApp" num texto já escapado vira link wa.me. */
const linkWhatsapp = (html: string) =>
  html.replace('WhatsApp', `<a href="${waUrl}" ${EXTERNAL} class="text-link" aria-label="${esc(fill(CT.ariaWhatsapp, { numero: contact.whatsapp.display }))}">WhatsApp</a>`)
const links = (list: readonly { label: string; href: string; confirmed?: boolean }[]) =>
  shown(list).map((l) => `<li><a href="${href(l.href)}"${ext(l.href)} data-roll>${esc(l.label)}</a></li>`).join('')

/** Título em duas cores: antes de "|" em --text (.t1), depois em --text-2 ~55% (.t2). */
const twoTone = (s: string) => {
  const [a, b = ''] = s.split('|').map((x) => x.trim())
  return b ? `<span class="t1">${esc(a)}</span> <span class="t2">${esc(b)}</span>` : `<span class="t1">${esc(a)}</span>`
}
const plain = (s: string) => s.replace(/\s*\|\s*/, ' ')

type HubItem = (typeof c.hub.items)[number]
const nodeIds = shown(c.hub.nodes).map((n) => n.id as string)
function hubVisual(v: HubItem['visual']) {
  const rows = (r: readonly (readonly [string, string])[]) => `<ol class="hv-flow">${r.map(([k, n]) => `<li><span>${esc(k)}</span><span class="mono">${esc(n)}</span></li>`).join('')}</ol>`
  switch (v.kind) {
    case 'screen':
      return `<dl class="hv-stats hv-screen">${v.cards.map(([k, n]) => `<div><dt>${esc(k)}</dt><dd>${esc(n)}</dd></div>`).join('')}</dl>`
    case 'split':
      return `<div class="hv-split">${v.cols.map(([h, list]) => `<div><p class="hv-note mono">${esc(h)}</p><ul>${list.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>`).join('')}</div>`
    case 'stock':
      return `<div class="hv-stocks">${v.rows
        .map(([name, left, total]) => {
          const low = left / total <= 0.2
          return `<div class="hv-stock${low ? ' is-low' : ''}"><p><span>${esc(name)}${low ? ` <span class="hv-alert">${esc(v.alert)}</span>` : ''}</span><strong class="mono">${fill(c.demo.unit, { n: left })}</strong></p><span class="hv-bar" style="--p:${(left / total) * 100}%"></span></div>`
        })
        .join('')}</div>`
    case 'timeline':
      return `<div class="hv-chat"><p class="hv-to mono">${esc(v.who)}</p>${rows(v.rows)}</div>`
    case 'client':
      return rows(v.rows)
    case 'sale':
      return `<div class="hv-sale"><p class="hv-to mono">${esc(v.title)}</p>${rows(v.rows)}<span class="hv-btn">${esc(v.button)}</span><p class="hv-note mono">${esc(v.note)}</p></div>`
  }
}
const hubItems = shown(c.hub.items)
const visibleMods = shown(c.modules.items)
/** Primeiro módulo selecionável ligado a um item da solução (o link "Quero esse módulo" já marca ele). */
const pickFor = (it: HubItem) => (it.mods === 'all' ? '' : (visibleMods.find((m) => it.mods.split(',').some((id) => m.id.startsWith(id)))?.id ?? ''))

const renderers: Record<string, (arg: string) => string> = {
  /** <!--render:title:copy.x.title--> */
  title: (path) => twoTone(get(path) as string),
  /** <!--render:text:copy.x--> texto com confirmação (some se não confirmado e sem fallback) */
  gated: (path) => esc(gated(get(path) as Gated) ?? ''),
  cta: (arg) => ctaLink(arg ? ` ${arg}` : ''),
  nav: () => links(c.header.nav),
  /** Contatos reais (src/content/contact.ts). <!--render:waContact:classe--> etc. */
  waContact: (cls) => contactLink('wa', cls),
  mailContact: (cls) => contactLink('mail', cls),
  footContact: () => (['wa', 'mail', 'ig'] as const).map((k) => `<li>${contactLink(k)}</li>`).join(''),
  /** canonical, og:url e og:image absolutos só quando site.url estiver preenchido. */
  headMeta: () =>
    site.url
      ? `<link rel="canonical" href="${esc(site.url)}" />
    <meta property="og:url" content="${esc(site.url)}" />
    <meta property="og:image" content="${esc(site.url + site.ogImage)}" />`
      : `<meta property="og:image" content="${esc(site.ogImage)}" />`,
  jsonLd: () => {
    const org = {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: site.name,
      ...(site.url ? { url: site.url, logo: site.url + '/favicon.svg' } : {}),
      email: contact.email,
      telephone: contact.whatsapp.intl,
      sameAs: [contact.instagram.url],
    }
    return `<script type="application/ld+json">${JSON.stringify(org).replace(/</g, '\u003c')}</script>`
  },
  legal: () => links(c.footer.legal),
  copyright: () => esc(fill(c.footer.copyright, { ano: site.year })),
  heroH1: () => esc(`${site.name}: ${plain(c.hero.headlines[0])}`),
  heroPhrases: () => c.hero.headlines.map((h, i) => `<span class="hero-phrase${i ? '' : ' is-on'}">${twoTone(h)}</span>`).join(''),
  heroActions: () => {
    const primary = gated(c.hero.ctaPrimary)
    return (
      (primary ? `<a href="#comecar" class="btn btn-primary" data-ripple>${esc(primary)}</a>` : '') +
      `<a href="#modulos" class="link-cta" data-roll>${esc(c.hero.ctaSecondary)}${NEXT}</a>`
    )
  },
  heroProof: () => c.hero.proof.map((p) => `<li>${svg('proof-ico', icons.check)}${esc(p)}</li>`).join(''),
  gapCards: () =>
    shown(c.gap.cards)
      .map(
        (card, i) => `<article class="pcard" aria-labelledby="p${i + 1}">${corners}
  <div class="pcard-copy">
    <p class="num mono">[${pad(i)}]</p>
    <h3 id="p${i + 1}">${esc(card.title)}</h3>
    <hr />
    <p>${esc(card.text)}</p>
    <p class="familiar">${esc(card.footer)}</p>
    <a href="#comecar" class="link-cta" data-roll>${esc(c.gap.cta)}${NEXT}</a>
  </div>
  <div class="pcard-art" role="img" aria-label="${esc(card.alt)}">${illos[card.illo](card.labels)}</div>
</article>`,
      )
      .join('\n'),
  hubSteps: () =>
    hubItems
      .map((it, i) => `<li><button type="button" class="hub-step" data-i="${i}" aria-controls="hub-p${i + 1}" aria-label="${esc(fill(c.hub.itemAria, { nome: it.title }))}"${i ? '' : ' aria-current="step"'}><span class="num mono" aria-hidden="true">[${pad(i)}]</span><span>${esc(it.title)}</span></button></li>`)
      .join(''),
  hubNums: () => hubItems.map((_, i) => `<span>${pad(i)}</span>`).join(''),
  hubPanels: () =>
    hubItems
      .map((it, i) => {
        const mods = it.mods === 'all' ? 'all' : it.mods.split(',').filter((m) => nodeIds.includes(m)).join(',')
        const pick = pickFor(it)
        return `<article class="hub-panel${i ? '' : ' is-active'}" id="hub-p${i + 1}" data-mods="${mods}" aria-labelledby="hub-t${i + 1}"${i ? ' inert' : ''}>
  <h3 id="hub-t${i + 1}">${esc(it.title)}</h3>
  <p class="hub-desc">${esc(it.text)}</p>
  <div class="hub-visual" aria-hidden="true">${hubVisual(it.visual)}</div>
  <a href="#modulos" class="link-cta"${pick ? ` data-pick="${pick}"` : ''} data-roll>${esc(c.hub.cta)}${NEXT}</a>
</article>`
      })
      .join('\n'),
  resultsCta: () => `<a href="${waUrl}" ${EXTERNAL} class="link-cta" data-roll>${esc(c.results.cta)}${ARROW}</a>`,
  resultsCards: () =>
    c.results.cards.map((it) => `<li class="ben" data-spot><div class="ben-top">${svg('ben-ico', icons[it.icon])}</div><div><h3>${esc(it.title)}</h3><p>${esc(it.text)}</p></div></li>`).join(''),
  moduleCards: () =>
    visibleMods
      .map(
        (m) => `<li><button type="button" class="mod" data-mod="${m.id}" data-name="${esc(m.name)}" aria-pressed="false" aria-label="${esc(fill(c.modules.selectAria, { nome: m.name }))}">
  <span class="mod-toggle" aria-hidden="true"><span></span></span>
  <span class="mod-name">${esc(m.name)}</span>
  <span class="mod-text">${esc(m.text)}</span>
</button></li>`,
      )
      .join(''),
  moduleChips: () =>
    visibleMods.map((m) => `<label class="chip"><input type="checkbox" name="modules" value="${m.id}" data-mod="${m.id}" /><span>${esc(m.name)}</span></label>`).join(''),
  /** Seções da página /privacidade; {email} vira o link de contact.email. */
  privacySections: () =>
    c.privacy.sections.map((s) => `<h2>${esc(s.h)}</h2><p>${esc(s.p).replace('{email}', contactLink('mail', 'text-link'))}</p>`).join('\n'),
  processNums: () => c.process.steps.map((_, i) => `<span>${pad(i)}</span>`).join(''),
  processSteps: () =>
    c.process.steps
      .map(
        (s, i) =>
          `<li class="pstep${i ? '' : ' is-on'}"><svg class="pstep-ico" viewBox="0 0 24 24" aria-hidden="true">${STEP_ICONS[i % STEP_ICONS.length]}</svg><h3><span class="visually-hidden">${esc(fill(c.process.stepAria, { n: i + 1 }))}</span>${esc(s.label)}</h3><p>${esc(s.text)}</p></li>`,
      )
      .join(''),
  calcHours: () => {
    const [a, b] = c.calc.result.split('{n}')
    return `${esc(a)}<strong class="mono" id="calc-hours">0</strong>${esc(b)}`
  },
  calcMoney: () => {
    const [a, b] = c.calc.resultValue.split('{valor}')
    return `${esc(a)}<strong class="mono" id="calc-money">0</strong>${esc(b)}`
  },
  completeItems: () => c.complete.items.map((t, i) => `<li><span class="num mono">[${pad(i)}]</span><span>${esc(t)}</span></li>`).join(''),
  /** Mockup do dashboard (dados de exemplo de copy.complete). */
  completePreview: () => {
    const k = c.complete
    const max = Math.max(...k.sales)
    const month = brl0(k.sales[k.sales.length - 1])
    const year = brl0(k.sales.reduce((s, v) => s + v, 0))
    const top = k.rank[0].n
    return `<figure class="rm-preview frame" role="img" aria-label="${esc(fill(k.previewAria, { mes: month, ano: year }))}" data-reveal data-particle-avoid>
  <div class="rm-top"><span class="rm-title">${esc(k.previewTitle)}</span></div>
  <div class="rm-kpis" aria-hidden="true"><div><span class="rm-kpi"><small class="mono">${esc(k.kpiMonth)}</small><b class="mono">${month}</b></span><span class="rm-kpi"><small class="mono">${esc(k.kpiYear)}</small><b class="mono">${year}</b></span></div></div>
  <div class="rm-body" aria-hidden="true">
    <div class="rm-sales"><p class="rm-sub mono">${esc(k.chartTitle)}</p><div class="rm-chart">${k.sales.map((v, i) => `<span class="rm-bar${i === k.sales.length - 1 ? ' is-now' : ''}"><i style="--h:${(v / max).toFixed(3)}"></i><small class="mono">${esc(k.months[i])}</small></span>`).join('')}</div></div>
    <div class="rm-rank"><p class="rm-sub mono">${esc(k.rankTitle)}</p><ol>${k.rank.map((r) => `<li><span>${esc(r.name)}</span><b class="mono">${esc(fill(k.rankUnit, { n: r.n }))}</b><i style="--w:${(r.n / top).toFixed(3)}"></i></li>`).join('')}</ol></div>
  </div>
  <figcaption class="demo-note mono">${esc(k.note)}</figcaption>
</figure>`
  },
  whyCards: () =>
    c.why.cards.map((it) => `<li class="ben" data-spot><div class="ben-top">${svg('ben-ico', icons[it.icon])}</div><div><h3>${esc(it.title)}</h3><p>${esc(it.text)}</p></div></li>`).join(''),
  faqItems: () =>
    shown(c.faq.items)
      .map((it) => `<details class="faq-item"><summary><span>${esc(it.q)}</span><span class="faq-ico" aria-hidden="true"></span></summary><p>${linkWhatsapp(esc(it.a))}</p></details>`)
      .join(''),
  ctaTitle: () => {
    const [a, b = ''] = c.cta.title.split('|').map((x) => x.trim())
    return `<span class="visually-hidden">${esc(`${a} ${b}`)}</span><span class="cta-scramble t1" aria-hidden="true">${esc(a)}</span> <span class="cta-scramble t2" aria-hidden="true">${esc(b)}</span>`
  },
  waLink: (arg) => `<a href="${waUrl}" ${EXTERNAL} class="link-cta${arg ? ` ${arg}` : ''}" data-roll>${esc(c.cta.secondary)}${ARROW}</a>`,
  // Letras do nome: no logo do header (alvos medidos) e no wordmark (máscara > glifo; o JS move a máscara).
  brandLetters: () => [...site.name].map((ch) => `<span class="bn-l">${esc(ch)}</span>`).join(''),
  wordmarkLetters: () => [...site.name].map((ch) => `<span class="wm-l" aria-hidden="true"><span class="wm-g">${esc(ch)}</span></span>`).join(''),
  businessTypes: () => c.cta.businessTypes.map((t) => `<option>${esc(t)}</option>`).join(''),
}

function injectSiteConfig(): Plugin {
  return {
    name: 'inject-site-config',
    transformIndexHtml(html) {
      html = html.replace(/<!--render:(\w+)(?::([\w.\- ]+))?-->/g, (m, name: string, arg = '') => (renderers[name] ? renderers[name](arg) : m))
      html = html.replace(/\{\{\s*waUrl\s*\}\}/g, waUrl)
      return html.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (match, key: string) => {
        const value = get(key)
        if (typeof value !== 'string' && typeof value !== 'number') return match
        return key === 'logo' ? String(value) : esc(String(value)) // logo é SVG
      })
    },
  }
}

/**
 * Só no `npm run dev`: serve POST /api/lead com o mesmo handler da função da Netlify (netlify/functions/lead.ts),
 * com as envs do .env/.env.local (sem prefixo VITE_, nunca vão para o navegador).
 * Sem KV_REST_API_URL, o lead fica na memória do processo (o Netlify Blobs só existe na Netlify).
 */
function devApi(mode: string): Plugin {
  return {
    name: 'dev-api-lead',
    apply: 'serve',
    configureServer(server) {
      const env = loadEnv(mode, process.cwd(), '')
      for (const [k, v] of Object.entries(env)) if (!k.startsWith('VITE_') && process.env[k] === undefined) process.env[k] = v
      server.middlewares.use('/api/lead', async (req, res) => {
        try {
          const { handlerFromEnv } = await server.ssrLoadModule('/server/handler.ts')
          const handle = handlerFromEnv(process.env)
          const chunks: Buffer[] = []
          for await (const ch of req) chunks.push(ch as Buffer)
          const headers = new Headers()
          for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v)
          if (!headers.has('x-forwarded-for')) headers.set('x-forwarded-for', req.socket.remoteAddress ?? '127.0.0.1')
          const r: Response = await handle(
            new Request(`http://${req.headers.host}/api/lead`, { method: req.method, headers, body: chunks.length ? Buffer.concat(chunks) : undefined }),
          )
          res.writeHead(r.status, Object.fromEntries(r.headers))
          res.end(await r.text())
        } catch (e) {
          server.config.logger.error(String(e))
          res.writeHead(500).end()
        }
      })
    },
  }
}

export default defineConfig(({ mode }) => ({
  plugins: [injectSiteConfig(), devApi(mode)],
  build: {
    rollupOptions: { input: { main: 'index.html', privacidade: 'privacidade/index.html' } },
  },
}))
