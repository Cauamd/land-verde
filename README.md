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
| Cores "Forest & Mint" (só tema escuro) | `src/styles/tokens.css` (única fonte de cor; regras de uso no topo do arquivo) |
| Estrutura das seções | `index.html` (`{{chave}}` e `<!--render:nome-->` vêm do config, ver `vite.config.ts`) |
| Ilustrações isométricas (rótulos dos SVGs inclusos) | `src/modules/iso.ts` |
| Partículas do site inteiro (Three.js, GPU): um canvas fixo, as mesmas partículas mudam de forma por seção (física em `PHYS`, intro do preloader, pós) | `src/modules/particles.ts` |
| Forma por seção: `data-particles='{"shape","anchor","scale","opacity","bloom","ca","mouse","m"}'` (shape: cube, cloud, rings, bars, wave, wirecube, dust, coins, ground; anchor `[x,y]` em fração da tela ou seletor; `m` sobrescreve no mobile). Áreas a evitar: `data-particle-avoid` (`="text"` usa a caixa justa do texto) | `index.html` |
| Hub (mandala + card do item ativo; dados do bloco visual em `copy.hub.items[].visual`), resultado, processo, construímos, CTA | `src/modules/sections.ts` |
| Demos: venda (produtos do demo), calculadora, preços, formulário | `src/modules/demo.ts`, `src/modules/demos.ts`, `src/styles/demos.css` |
| Dropdown customizado (todos os `<select>`; ícones via `data-icons`) | `src/modules/select.ts`, `src/styles/select.css` |
| Favicon / imagem Open Graph | `public/favicon.svg`, `public/og.png` |

Grade e alinhamento: todo texto começa em `--container-x` (`src/styles/main.css`). Linhas de grade só com `data-grid="edges"` na seção (hoje hero e rodapé), numa faixa vazia (`--grid-top`, `--grid-band`); sem o atributo, nenhuma grade.

Seções: preloader (nuvem de partículas converge no cubo; 1x por sessão, depois ~1 s; botão "Pular"), hero, lacuna (cards empilhados), hub (pin: mandala à esquerda, card à direita; no mobile mandala em cima e card embaixo), resultado, processo (pin, número rolando), construímos (split sticky), demos (venda, calculadora, preços), CTA final (decode + formulário), rodapé.
O fundo vem do atributo `data-bg` (`dark`, `mid`, `deep`): três camadas de gradiente vertical com crossfade por scroll.

Movimento: pins e scrubs só com `(min-width: 761px) and (prefers-reduced-motion: no-preference)`.
Com movimento reduzido: sem Lenis, sem pin, sem decode, sem preloader, partículas paradas, troca com fade entre as formas (sem física e sem mouse); cada seção leva o próprio gradiente.

Stack: Vite + TypeScript, GSAP + ScrollTrigger, Lenis, Three.js (canvas fixo atrás do conteúdo, em chunk separado; sem WebGL2 o hero mostra gradiente estático). Fontes Geist e Geist Mono auto-hospedadas via `@fontsource-variable`.

## Contraste (WCAG AA)

| Par | Razão |
|---|---|
| `--lav-light` / `--bg` (texto) | 16.4:1 |
| `--lav-soft` / `--surface` (secundário em card) | 7.3:1 |
| `--lav-deco` / `--bg` (eyebrows, números) | 10.6:1 |
| `--on-cta` / `--cta` (texto do botão) | 6.0:1 |
| `--cta` / `--bg` | 6.0:1 |
| `--cta` / `--indigo-dim` (opção selecionada em foco) | 4.6:1 |
| `--error` / `--bg` | 5.9:1 |
| `--success` / `--bg` | 8.6:1 |

Verde menta (`--cta`) é escasso: botão primário, estado selecionado, número-chave, barra de hoje e o ponto luminoso do hero.
