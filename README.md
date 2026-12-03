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
| Nome, logo (SVG), SEO, e-mail, WhatsApp, dias de teste, desconto anual | `site.config.ts` |
| **Todos os textos, preços e links** (nav, social, legais, CTA) | `site.config.ts` (`copy`, `plans`, `links`) |
| Cores "Indigo + Coral" (só tema escuro) | `src/styles/tokens.css` (única fonte de cor; regras de uso no topo do arquivo) |
| Estrutura das seções | `index.html` (`{{chave}}` e `<!--render:nome-->` vêm do config, ver `vite.config.ts`) |
| Ilustrações isométricas (rótulos dos SVGs inclusos) | `src/modules/iso.ts` |
| Hero Three.js (campo de fios: camadas, densidade, ruído, mola do mouse, cubo) | `src/modules/hero.ts` |
| Hub, resultado, processo, construímos, CTA | `src/modules/sections.ts` |
| Demos: venda (produtos do demo), calculadora, preços, formulário | `src/modules/demo.ts`, `src/modules/demos.ts`, `src/styles/demos.css` |
| Dropdown customizado (todos os `<select>`; ícones via `data-icons`) | `src/modules/select.ts`, `src/styles/select.css` |
| Favicon / imagem Open Graph | `public/favicon.svg`, `public/og.png` |

Seções: preloader, hero, lacuna (cards empilhados), hub (pin + acordeão), resultado, processo (pin, número rolando), construímos (split sticky), demos (venda, calculadora, preços), CTA final (decode + formulário), rodapé.
O fundo vem do atributo `data-bg` (`dark`, `mid`, `deep`): três camadas de gradiente vertical com crossfade por scroll.

Movimento: pins e scrubs só com `(min-width: 761px) and (prefers-reduced-motion: no-preference)`.
Com movimento reduzido: sem Lenis, sem pin, sem decode, sem WebGL (gradiente estático); cada seção leva o próprio gradiente.

Stack: Vite + TypeScript, GSAP + ScrollTrigger, Lenis, Three.js (só no hero, carregado depois do `load` em chunk separado). Fontes Geist e Geist Mono auto-hospedadas via `@fontsource-variable`.

## Contraste (WCAG AA)

| Par | Razão |
|---|---|
| `--lav-light` / `--bg` (texto) | 16.7:1 |
| `--lav-soft` / `--surface` (secundário em card) | 11.1:1 |
| `--lav-deco` / `--bg` (eyebrows, números) | 8.4:1 |
| `--on-cta` / `--cta` (texto do botão) | 8.3:1 |
| `--cta` / `--bg` | 8.3:1 |
| `--cta` / `--indigo-dim` (opção selecionada em foco) | 5.4:1 |
| `--error` / `--bg` | 6.5:1 |

Coral é escasso: botão primário, estado selecionado, número-chave, barra de hoje e o ponto luminoso do hero.
