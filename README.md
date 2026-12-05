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
| Envio do formulário: `fetch` JSON para `POST /api/lead` (ver "Leads do formulário" abaixo) | `src/lib/submitLead.ts`, `src/modules/demos.ts` |
| Endpoint de leads (função da Netlify): validação, anti-spam, backup no Netlify Blobs, e-mail pelo Resend | `netlify/functions/lead.ts`, `server/` |
| Página de privacidade (`/privacidade`; textos em `copy.privacy`) | `privacidade/index.html`, `src/styles/privacy.css` |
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

## Leads do formulário ("Quero testar grátis")

Fluxo: o formulário envia JSON para `POST /api/lead` (função da Netlify em `netlify/functions/lead.ts`, lógica em `server/`). O servidor valida (zod), salva o lead no Netlify Blobs e manda um e-mail para a Evo pelo Resend. O destino é `contact.email` de `src/content/contact.ts`, o mesmo e-mail exibido no site.

- **Resposta**: `200 { ok: true }` se o e-mail saiu **ou** o lead foi salvo; `502` só se os dois falharem (o site mostra o link do WhatsApp). `400` traz erros por campo (`fields`), mostrados inline.
- **Anti-spam**: honeypot `hp` (preenchido = 200 falso, nada salvo); time-trap (menos de 3 s entre montar e enviar = 400 `too_fast`); 5 envios por IP a cada 10 min (429; Netlify Blobs, ou memória se ele cair); CORS só para o próprio site, `site.url`, URLs da Netlify do deploy e `ALLOWED_ORIGINS`; corpo até 10 KB; Turnstile opcional.
- **Dedupe**: mesmo WhatsApp em menos de 10 min atualiza o registro e não manda outro e-mail.
- **E-mail**: 1 retry após 300 ms (com `Idempotency-Key`, sem e-mail duplicado). Se falhar, o lead fica com `email_status: 'falhou'` e entra no set `leads:email_pending` para reenvio.
- **Logs** (Netlify > Logs > Functions > lead): JSON com `evt` (`lead_ok`, `lead_email_failed`, `lead_save_failed`, `lead_duplicate`, `lead_honeypot`...). Sem chaves e sem IP puro.

### Variáveis de ambiente (só no servidor; modelo em `.env.example`)

| Variável | Obrigatória | O quê |
|---|---|---|
| `RESEND_API_KEY` | sim | Chave da API do Resend |
| `NOTIFY_EMAIL_FROM` | sim | Remetente. Teste: `Evo Leads <onboarding@resend.dev>`. Com domínio verificado: `Evo Leads <leads@seudominio.com.br>` |
| `NOTIFY_EMAIL_TO` | não | Destino. Vazio = `contact.email` |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | não | Upstash Redis no lugar do Netlify Blobs (também aceita `UPSTASH_REDIS_REST_URL`/`_TOKEN`) |
| `LEAD_IP_SALT` | sim | Sal do hash do IP (`openssl rand -hex 32`) |
| `ALLOWED_ORIGINS` | não | Origens extras do CORS, separadas por vírgula (ex.: domínio próprio antes de trocar `site.url`) |
| `TURNSTILE_SECRET` + `VITE_TURNSTILE_SITE_KEY` | não | Cloudflare Turnstile. Defina os dois juntos; só a site key (pública) vai para o navegador |

Nunca use prefixo `VITE_` em segredo: tudo com `VITE_` entra no bundle. `npm run build` roda `scripts/check-secrets.mjs`, que falha se o código do navegador ou o `dist/` citar uma env do servidor, a API do Resend ou algo com cara de chave.

### Configurar o Resend

1. Crie a conta em resend.com **com o e-mail da empresa** (`evo.com.br@gmail.com`). No plano grátis, o remetente de teste `onboarding@resend.dev` só entrega para o e-mail dono da conta.
2. API Keys > Create API Key, permissão "Sending access". Copie a chave (começa com `re_`) para `RESEND_API_KEY`.
3. Depois, com domínio próprio: Domains > Add Domain, crie os registros DNS (SPF/DKIM) que o Resend mostrar, espere ficar "Verified" e troque `NOTIFY_EMAIL_FROM` para `Evo Leads <leads@seudominio.com.br>`.

### Banco (Netlify Blobs)

Sem configuração: a função grava no store `leads` do Netlify Blobs. Chaves: `lead/{id}` (JSON: id, created_at, name, whatsapp_e164, business_type, modules, message, consent_at, ip_hash, user_agent, status `novo`/`contatado`, source `site`, email_status), `email_pending/{id}` (e-mail falhou, reenviar), `dedupe/{whatsapp}` e `rl/{ip_hash}`. Consulta: Netlify > projeto > Blobs > `leads`, ou `npx netlify-cli blobs:list leads --prefix lead/` e `npx netlify-cli blobs:get leads lead/{id}`. Para marcar como contatado, edite o campo `status`. Com `KV_REST_API_*` definidas, usa o Upstash Redis no lugar.

### Deploy das envs

```bash
npx netlify-cli login
npx netlify-cli link                                   # liga a pasta ao site evo-sistemas
npx netlify-cli env:set RESEND_API_KEY re_xxx --secret  # repita para cada variável
npx netlify-cli deploy --build --prod                  # ou conecte o repositório no painel (deploy a cada push no main)
```

Ou pelo painel: Site configuration > Environment variables, e Deploys > Trigger deploy. Envs novas só valem no próximo deploy.

### Rodar e testar

```bash
npm run dev        # /api/lead funciona no dev (plugin em vite.config.ts) com as envs de .env.local; lead em memória
npm test           # vitest: validação, e-mail, anti-spam, dedupe, 200/400/429/502 (tests/)
npm run test:e2e   # Playwright: preenche o formulário de verdade (e2e/); 1ª vez: npx playwright install chromium
```

Teste manual com curl (o `startedAt` precisa ser 3 s antes do `sentAt`):

```bash
curl -i https://evo-sistemas.netlify.app/api/lead -H 'content-type: application/json' \
  -d '{"name":"Teste","whatsapp":"(14) 99112-1573","businessType":"Outro","modules":["clientes"],"message":"","consent":true,"hp":"","startedAt":0,"sentAt":5000}'
```

Variações: `"hp":"x"` (200 sem e-mail), `"consent":false` (400), 6 envios seguidos (429).
