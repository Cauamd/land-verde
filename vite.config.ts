import { defineConfig, type Plugin } from 'vite'
import { site } from './site.config'

/** Troca {{chave}} no index.html pelos valores de site.config.ts. */
const brl = (n: number) => n.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 2 })

/** Gera os cards de preço a partir de site.plans. */
function renderPlans(): string {
  const annualFactor = 1 - site.annualDiscount / 100
  return site.plans
    .map((p) => {
      const annual = Math.round(p.monthly * annualFactor * 100) / 100
      return `<article class="plan card glow${p.featured ? ' is-featured' : ''}" aria-labelledby="plan-${p.id}" data-plan="${p.id}" data-name="${p.name}" data-sales="${p.limits.salesPerMonth}" data-users="${p.limits.users}">
  <div class="plan-tags">${p.featured ? '<p class="plan-flag">Mais escolhido</p>' : ''}<p class="plan-you">Para você</p></div>
  <h3 id="plan-${p.id}">${p.name}</h3>
  <p class="plan-desc">${p.description}</p>
  <p class="plan-price"><span class="cur">R$</span><span class="amount mono" data-monthly="${p.monthly}" data-annual="${annual}">${brl(p.monthly)}</span><span class="per">/mês</span></p>
  <p class="plan-billed" data-monthly-text="Cobrado todo mês" data-annual-text="R$ ${brl(Math.round(annual * 12))} por ano">Cobrado todo mês</p>
  <ul class="plan-features">${p.features.map((f) => `<li><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>${f}</li>`).join('')}</ul>
  <a href="#comecar" class="btn ${p.featured ? 'btn-primary' : 'btn-ghost'} btn-block" data-ripple>Começar com ${p.name}</a>
</article>`
    })
    .join('\n')
}

function injectSiteConfig(): Plugin {
  return {
    name: 'inject-site-config',
    transformIndexHtml(html) {
      html = html.replace('<!--plans-->', renderPlans())
      return html.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (match, key: string) => {
        const value = key.split('.').reduce<unknown>((obj, k) => (obj as Record<string, unknown>)?.[k], site)
        return value === undefined ? match : String(value)
      })
    },
  }
}

export default defineConfig({
  plugins: [injectSiteConfig()],
})
