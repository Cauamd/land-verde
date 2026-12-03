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
| Cores (só tema escuro): fonte única `src/theme/palette.json` (pixels reais de `paleta-roxo.jpeg`). `npm run tokens` gera `src/theme/tokens.css` e confere contraste; `npm run check:colors` falha com qualquer cor fora da paleta (os dois rodam no `npm run build`) | `src/theme/`, `scripts/build-tokens.mjs`, `scripts/check-colors.mjs` |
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
| `--text` / `--bg` | 15.9:1 |
| `--text-2` / `--surface` | 6.2:1 |
| `--text-muted` / `--surface` | 5.0:1 |
| `--on-cta` / `--cta` (coral) | 8.5:1 |
| `--primary` / `--bg` | 8.5:1 |
| `--accent-text` / `--surface-2` | 5.2:1 |
| `--text-2` 55% / `--bg` (título >= 24px) | 4.1:1 |

Destaque escasso em `--cta` (Coral da paleta): botão primário, número-chave, barra de hoje, ponto luminoso e pulso das partículas. `--primary` (Lavanda Decorativa): estado ativo/selecionado, foco, thumb de slider, check do dropdown, anéis. Brilhos das partículas em `--text`. Texto em cor de acento usa `--accent-text`.
