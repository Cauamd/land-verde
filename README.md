# Landing page: Evo

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # gera dist/
npm run preview  # serve o build
```

## Onde trocar

| O quê | Arquivo |
|---|---|
| Nome, logo (SVG) e domínio (`url`, vazio até existir: sem canonical/og:url) | `site.config.ts` |
| Contatos reais (WhatsApp, e-mail, Instagram), `waLink(texto)` e atributos de link externo. Rótulos, aria-labels e mensagens do WhatsApp em `copy.contact` | `src/content/contact.ts` |
| Envio do formulário: sem backend ainda (TODO no arquivo). Fallback: ao enviar, abre o wa.me com nome, tipo e módulos | `src/lib/submitLead.ts` |
| **Todos os textos** (PT-BR, copy oficial), dados de exemplo da demo e rótulos das ilustrações. Títulos em duas cores: antes de `\|` em `--text`, depois em `--text-2` ~55%. Itens com `confirmed: false` (os [CONFIRMAR]) **não são renderizados**: troque para `true` para publicar; `fallback` é usado enquanto isso (ex.: "Falar no WhatsApp" no lugar de "Testar grátis") | `src/content/copy.ts` |
| Cores (só tema escuro): fonte única `src/theme/palette.json` (pixels reais de `paleta-roxo.jpeg`). `npm run tokens` gera `src/theme/tokens.css` e confere contraste; `npm run check:colors` falha com qualquer cor fora da paleta (os dois rodam no `npm run build`) | `src/theme/`, `scripts/build-tokens.mjs`, `scripts/check-colors.mjs` |
| Estrutura das seções | `index.html` (`{{chave}}` e `<!--render:nome-->` vêm do config, ver `vite.config.ts`) |
| Ilustrações isométricas (desenho; rótulos vêm de `copy.gap.cards[].labels`) | `src/modules/iso.ts` |
| Partículas do site inteiro (Three.js, GPU): um canvas fixo, as mesmas partículas mudam de forma por seção (física em `PHYS`, intro do preloader, pós) | `src/modules/particles.ts` |
| Forma por seção: `data-particles='{"shape","anchor","scale","opacity","bloom","ca","mouse","m"}'` (shape: cube, cloud, rings, bars, wave, wirecube, dust, coins, ground; anchor `[x,y]` em fração da tela ou seletor; `m` sobrescreve no mobile). Áreas a evitar: `data-particle-avoid` (`="text"` usa a caixa justa do texto). `opacity` multiplica o peso de cada partícula (0.2–0.85): 0.45–0.6 nas formas laterais dá alfa efetivo ~0.15–0.35 | `index.html` |
| Solução (mandala + card do item ativo; nós em `copy.hub.nodes`, visual em `copy.hub.items[].visual`), resultados, como funciona, CTA | `src/modules/sections.ts` |
| Módulos (cards selecionáveis, contador, link do WhatsApp com os módulos escolhidos e o tipo do negócio, URL-encoded), demo de venda (KPIs, gráfico da semana, estoque, recibo), calculadora de tempo, formulário | `src/modules/demos.ts`, `src/modules/demo.ts`, `src/styles/sections.css` |
| Wordmark do hero (composição da referência AIR, `reference/air.png`): grade full-bleed "1fr auto 1fr" pela tinta real (E a 1vw, V em 50%, O a 99vw), font-size min(27vh, 26vw), versal centrada em 50%; que convergem com scroll até o logo do header e passam a ser o logo (um único elemento `.wordmark`, só transform). Caixa alta via CSS (`text-transform` em `.brand-name` e `.wordmark`) | `src/modules/wordmark.ts`, `src/styles/main.css` |
| Links de texto (`a[data-roll]`, `a.link-cta`): hover/foco em coral pelo token `--link-hover` (= `--cta`), sublinhado que cresce da esquerda, seta desliza; touch usa `:active`. Botões `.btn` ficam fora (o coral vai para `--cta-hover`) | `src/styles/main.css`, `scripts/build-tokens.mjs` |
| OK do formulário: dissolve o cubo, desenha um check coral com as partículas (alvo `tC`, ordenado ao longo do traço) e volta ao cubo; o envio (`sendLead`, hoje simulado) corre em paralelo e, se falhar, mostra erro e volta ao cubo. Sem WebGL/movimento: check SVG | `src/modules/particles.ts` (`celebrate`), `src/modules/demos.ts` |
| Dropdown customizado (todos os `<select>`; ícones via `data-icons`) | `src/modules/select.ts`, `src/styles/select.css` |
| Polimento (carregado por último): escala mínima de leitura (corpo de card 16px / 15px no mobile, line-height 1.55, peso 400; mono >= 12px), profundidade dos cards (gradiente --surface -> --surface-2, glow num canto, sombra, um destaque em indigo cheio por card), processo (ícone por passo), rodapé com a palavra da marca e CTA | `src/styles/polish.css` |
| Favicon / imagem Open Graph | `public/favicon.svg`, `public/og.png` |

Grade e alinhamento: todo texto começa em `--container-x` (`src/styles/main.css`). Linhas de grade só com `data-grid="edges"` na seção (hoje só o rodapé), numa faixa vazia (`--grid-top`, `--grid-band`); sem o atributo, nenhuma grade.

Seções: preloader, hero (manchetes alternando a cada 5 s, faixa qualitativa), lacuna (cards empilhados), solução (pin: mandala + card), resultados, módulos (seletor com os 9 módulos; sem preço na página), como funciona (pin, número rolando), demo + calculadora, gestão completa (mockup do dashboard com dados de exemplo), por que o Evo, dúvidas (FAQ), CTA final (título + formulário em duas colunas), rodapé.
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
| `--on-cta` / `--cta` (coral) | 8.3:1 |
| `--link-hover` (coral) / `--bg` | 8.3:1 |
| `--link-hover` (coral) / `--navy` | 6.9:1 |
| `--primary` / `--bg` | 8.5:1 |
| `--accent-text` / `--surface-2` | 5.2:1 |
| `--text-2` 55% / `--bg` (título >= 24px) | 4.1:1 |

Destaque escasso em `--cta` (Coral da paleta): botão primário, número-chave, barra de hoje, ponto luminoso e pulso das partículas. `--primary` (Lavanda Decorativa): estado ativo/selecionado, foco, thumb de slider, check do dropdown, anéis. Brilhos das partículas em `--text`. Texto em cor de acento usa `--accent-text`.
