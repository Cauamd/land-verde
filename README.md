# Landing page: Caixinha (placeholder)

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # gera dist/
npm run preview  # serve o build
```

## Onde trocar

| O quê | Arquivo |
|---|---|
| Nome, logo (SVG), URL, descrição/SEO, e-mail, WhatsApp, dias de teste, desconto anual, planos, preços, limites de cada plano e premissas do simulador (`simulator`) | `site.config.ts` |
| Cores (só tema escuro) | `src/styles/tokens.css` (única fonte de cor) |
| Textos das seções | `index.html` (`{{chave}}` vem do config) |
| Produtos da demo | `src/modules/demo.ts` |
| Envio do formulário (hoje simulado) | `initLeadForm` em `src/modules/sections.ts` |
| Favicon / imagem Open Graph | `public/favicon.svg`, `public/og.png` |

Stack: Vite + TypeScript, GSAP + ScrollTrigger, Lenis. Fontes auto-hospedadas via `@fontsource`.
