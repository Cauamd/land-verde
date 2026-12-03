import { defineConfig, type Plugin } from 'vite'
import { site } from './site.config'

/**
 * Monta o index.html a partir de site.config.ts:
 *  <!--render:nome--> ou <!--render:nome:argumento--> vira um bloco gerado aqui;
 *  {{chave}} (com pontos, ex.: copy.hero.sub) vira o texto do config.
 */
const brl = (n: number) => n.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 2 })
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const waUrl = `https://wa.me/55${site.whatsapp.replace(/\D/g, '')}`
const href = (h: string) => (h === 'wa' ? waUrl : h)
const ext = (h: string) => (/^https?:/.test(href(h)) ? ' target="_blank" rel="noopener"' : '')
const c = site.copy

const icons: Record<string, string> = {
  grid: '<rect x="4" y="4" width="16" height="16" rx="1"/><path d="M4 10h16M10 10v10"/>',
  list: '<path d="M4 7h10M4 12h16M4 17h7"/><circle cx="18" cy="7" r="2"/>',
  box: '<path d="M4 8l8-4 8 4-8 4-8-4z"/><path d="M4 8v8l8 4 8-4V8"/>',
  clock: '<circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/>',
  bars: '<path d="M5 19V11M12 19V5M19 19v-6"/>',
  coin: '<circle cx="12" cy="12" r="8"/><path d="M14.5 9.5c-.5-1-1.4-1.5-2.5-1.5-1.4 0-2.5.8-2.5 2s1.1 1.6 2.5 2 2.5.8 2.5 2-1.1 2-2.5 2c-1.1 0-2-.5-2.5-1.5M12 6.5v11"/>',
  doc: '<rect x="5" y="4" width="14" height="16" rx="1"/><path d="M9 9h6M9 13h6M9 17h3"/>',
  up: '<path d="M4 17l5-5 4 4 7-8"/><path d="M15 8h5v5"/>',
}
const icon = (name: string, cls: string) => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${icons[name]}</svg>`
const corners = '<span class="corner tl"></span><span class="corner tr"></span><span class="corner bl"></span><span class="corner br"></span>'
const ctaLink = (cls = '') =>
  `<a href="${site.links.cta.href}" class="link-cta${cls}" data-roll>${site.links.cta.label} <span aria-hidden="true">↗</span></a>`
const links = (list: readonly { label: string; href: string }[]) =>
  list.map((l) => `<li><a href="${href(l.href)}"${ext(l.href)} data-roll>${esc(l.label)}</a></li>`).join('')

/** Título em duas cores a partir de [parte clara, parte esmaecida]. */
const title = (path: string) => {
  const [a, b] = path.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown>)[k], site) as [string, string]
  return `<span class="t1">${esc(a)}</span> <span class="t2">${esc(b)}</span>`
}

function renderPlans(): string {
  const annualFactor = 1 - site.annualDiscount / 100
  return site.plans
    .map((p) => {
      const annual = Math.round(p.monthly * annualFactor * 100) / 100
      return `<article class="plan frame${p.featured ? ' is-featured' : ''}" aria-labelledby="plan-${p.id}" data-plan="${p.id}" data-name="${p.name}" data-sales="${p.limits.salesPerMonth}" data-users="${p.limits.users}">
  <div class="plan-tags">${p.featured ? '<p class="plan-flag">Mais escolhido</p>' : ''}<p class="plan-you">Para você</p></div>
  <h3 id="plan-${p.id}">${p.name}</h3>
  <p class="plan-desc">${p.description}</p>
  <p class="plan-price"><span class="cur">R$</span><span class="amount" data-monthly="${p.monthly}" data-annual="${annual}">${brl(p.monthly)}</span><span class="per">/mês</span></p>
  <p class="plan-billed" data-monthly-text="Cobrado todo mês" data-annual-text="R$ ${brl(Math.round(annual * 12))} por ano">Cobrado todo mês</p>
  <ul class="plan-features">${p.features.map((f) => `<li><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>${f}</li>`).join('')}</ul>
  <a href="#comecar" class="btn ${p.featured ? 'btn-primary' : 'btn-ghost'} btn-block" data-ripple>Começar com ${p.name}</a>
</article>`
    })
    .join('\n')
}

type HubVisual = (typeof c.hub.items)[number]['visual']
function hubVisual(v: HubVisual) {
  switch (v.kind) {
    case 'stats':
      return `<dl class="hv-stats">${v.rows.map(([k, n]) => `<div><dt>${esc(k)}</dt><dd class="mono">${esc(n)}</dd></div>`).join('')}</dl>`
    case 'flow':
      return `<ol class="hv-flow">${v.rows.map(([k, n]) => `<li><span>${esc(k)}</span><span class="mono">${esc(n)}</span></li>`).join('')}</ol>`
    case 'stock':
      return `<div class="hv-stock"><p><span>${esc(v.item)}</span><strong class="mono">${v.left} un.</strong></p><span class="hv-bar" style="--p:${(v.left / v.total) * 100}%"></span><p class="hv-note mono">${esc(v.note)}</p></div>`
    case 'chat':
      return `<div class="hv-chat"><p class="hv-to mono">${esc(v.to)}</p><p class="hv-bubble">${esc(v.text)}</p><p class="hv-note mono">${esc(v.status)}</p></div>`
    case 'report':
      return `<div class="hv-report"><div class="hv-bars">${v.bars.map((h, i) => `<span style="--h:${h}%"${h === 100 ? ' class="is-top"' : ''}><i>${esc(v.days[i])}</i></span>`).join('')}</div><p>${esc(v.text)}</p></div>`
  }
}

const renderers: Record<string, (arg: string) => string> = {
  title,
  plans: renderPlans,
  cta: (arg) => ctaLink(arg ? ` ${arg}` : ''),
  nav: () => links(site.links.nav),
  social: () => links(site.links.social),
  legal: () => links(site.links.legal),
  heroPhrases: () =>
    c.hero.phrases
      .map(([a, b], i) => `<span class="hero-phrase${i ? '' : ' is-on'}"><span class="t1">${esc(a)}</span> <span class="t2">${esc(b)}</span></span>`)
      .join(''),
  gapCards: () =>
    c.gap.cards
      .map(
        (card, i) => `<article class="pcard" aria-labelledby="p${i + 1}">${corners}
  <div class="pcard-copy">
    <p class="num mono"><span aria-hidden="true">←</span>[0${i + 1}]</p>
    <h3 id="p${i + 1}">${esc(card.title)}</h3>
    <hr />
    <p>${esc(card.text)}</p>
    <p class="familiar">${esc(c.gap.familiar)}</p>
    ${ctaLink()}
  </div>
  <div class="pcard-art" data-illo="${i + 1}" role="img" aria-label="${esc(card.alt)}"></div>
</article>`,
      )
      .join('\n'),
  hubSteps: () =>
    c.hub.items
      .map((it, i) => `<li><button type="button" class="hub-step" data-i="${i}" aria-controls="hub-p${i + 1}"${i ? '' : ' aria-current="step"'}><span class="num mono">[0${i + 1}]</span><span>${esc(it.title)}</span></button></li>`)
      .join(''),
  hubNums: () => c.hub.items.map((_, i) => `<span>0${i + 1}</span>`).join(''),
  hubPanels: () =>
    c.hub.items
      .map(
        (it, i) => `<article class="hub-panel${i ? '' : ' is-active'}" id="hub-p${i + 1}" data-mods="${it.mods}" aria-labelledby="hub-t${i + 1}"${i ? ' inert' : ''}>
  <h3 id="hub-t${i + 1}">${esc(it.title)}</h3>
  <p class="hub-desc">${esc(it.text)}</p>
  <div class="hub-visual" aria-hidden="true">${hubVisual(it.visual)}</div>
  ${ctaLink()}
</article>`,
      )
      .join('\n'),
  resultsCards: () =>
    c.results.cards
      .map((it) => `<li class="ben" data-spot><div class="ben-top">${icon(it.icon, 'ben-ico')}</div><div><h3>${esc(it.title)}</h3><p>${esc(it.text)}</p></div></li>`)
      .join(''),
  processNums: () => c.process.steps.map((_, i) => `<span>${String(i + 1).padStart(2, '0')}</span>`).join(''),
  processSteps: () =>
    c.process.steps
      .map(
        (s, i) =>
          `<li class="pstep${i ? '' : ' is-on'}"><span class="pstep-n" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span><span class="visually-hidden">Passo ${i + 1}: </span><span class="tag mono">${esc(s.label)}</span><p>${esc(s.text)}</p></li>`,
      )
      .join(''),
  buildItems: () =>
    c.build.items
      .map((it, i) => `<div class="build-item${i ? '' : ' is-on'}" data-i="${i}"><h3>${esc(it.title)}</h3><p>${esc(it.text)}</p></div>`)
      .join(''),
  businessTypes: () => c.cta.businessTypes.map((t) => `<option>${esc(t)}</option>`).join(''),
}

function injectSiteConfig(): Plugin {
  return {
    name: 'inject-site-config',
    transformIndexHtml(html) {
      html = html.replace(/<!--render:(\w+)(?::([\w.\- ]+))?-->/g, (m, name: string, arg = '') => (renderers[name] ? renderers[name](arg) : m))
      html = html.replace(/\{\{\s*waUrl\s*\}\}/g, waUrl)
      const fill = (s: string) =>
        s.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (match, key: string) => {
          const value = key.split('.').reduce<unknown>((obj, k) => (obj as Record<string, unknown>)?.[k], site)
          return value === undefined ? match : String(value)
        })
      // Duas passadas: textos do config podem conter {{name}} e {{trialDays}}.
      return fill(fill(html))
    },
  }
}

export default defineConfig({
  plugins: [injectSiteConfig()],
})
