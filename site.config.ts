/**
 * Configuração da marca: nome, logo e URL. Contatos (WhatsApp, e-mail, Instagram): src/content/contact.ts.
 * TODOS os textos ficam em src/content/copy.ts (reexportado aqui como `site.copy`, para o
 * index.html usar {{copy.caminho}}). No index.html, {{chave}} vira texto e <!--render:nome-->
 * vira um bloco gerado em vite.config.ts.
 */
import { copy } from './src/content/copy.js' // .js: também importado pela função da Netlify (ESM do Node)

export const site = {
  name: 'Evo',
  /**
   * Domínio público do site, sem barra no fim (ex.: 'https://www.seudominio.com.br').
   * TODO: preencher quando o domínio existir. Vazio: sem canonical/og:url e og:image relativo.
   */
  url: 'https://evo-sistemas.netlify.app',
  ogImage: '/og.png',
  year: new Date().getFullYear(),

  /** Logo em SVG inline (cubo em wireframe: face de trás esmaecida). Use currentColor para herdar a cor do tema. */
  logo: `<svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"><path d="M10 4h18v18H10z" stroke-opacity=".45"/><path d="M4 10h18v18H4zM4 10l6-6M22 10l6-6M22 28l6-6M4 28l6-6"/></svg>`,

  copy,
} as const

export type SiteConfig = typeof site
