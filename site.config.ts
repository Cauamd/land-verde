/**
 * Configuração central da marca.
 * Troque aqui o nome, o logo, contatos, preços, links e TODOS os textos das seções:
 * o resto da página lê daqui. No index.html, {{chave}} vira texto e <!--render:nome-->
 * vira um bloco gerado em vite.config.ts. Os módulos TS importam `site` direto.
 * Ficam fora daqui só os rótulos dentro das ilustrações SVG (src/modules/iso.ts)
 * e os produtos de exemplo da demo (src/modules/demo.ts).
 */
export const site = {
  name: 'Caixinha',
  tagline: 'Gestão simples para MEI',
  url: 'https://caixinha.example.com',
  description:
    'Controle vendas, estoque, financeiro e clientes num lugar só. Feito para MEI e pequeno negócio. Teste grátis por 14 dias.',
  ogImage: '/og.png',
  email: 'contato@caixinha.example.com',
  /** WhatsApp de atendimento: vira link wa.me em toda a página. */
  whatsapp: '(11) 90000-0000',
  year: new Date().getFullYear(),

  /** Logo em SVG inline. Use currentColor para herdar a cor do tema. */
  logo: `<svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true" focusable="false"><rect x="3" y="7" width="26" height="20" rx="6" fill="currentColor"/><path d="M10 7V5.5A2.5 2.5 0 0 1 12.5 3h7A2.5 2.5 0 0 1 22 5.5V7" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M10 17.5l4 4 8-8.5" fill="none" stroke="var(--logo-mark)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`,

  trialDays: 14,
  /** Desconto do plano anual, em porcentagem. */
  annualDiscount: 20,
  /**
   * Simulador de plano (seção Preços).
   * minutesPerSale: tempo gasto anotando e conferindo cada venda no caderno.
   * timeSaved: parte desse tempo que o sistema elimina (0.8 = 80%).
   * hourValue: valor da hora usado para calcular a economia, em R$.
   */
  simulator: { minutesPerSale: 3, timeSaved: 0.8, hourValue: 30 },
  plans: [
    {
      id: 'essencial',
      name: 'Essencial',
      monthly: 29,
      description: 'Para quem está começando a sair do caderno.',
      features: ['Vendas e recibos ilimitados', 'Até 100 produtos', 'Cadastro de clientes', 'Relatório do mês'],
      featured: false,
      /** Limites usados pelo simulador para recomendar o plano. */
      limits: { salesPerMonth: 150, users: 1 },
    },
    {
      id: 'negocio',
      name: 'Negócio',
      monthly: 49,
      description: 'O que a maioria dos MEIs precisa no dia a dia.',
      features: [
        'Tudo do Essencial',
        'Produtos ilimitados',
        'Aviso de estoque baixo',
        'Cobrança por WhatsApp',
        'Fluxo de caixa completo',
      ],
      featured: true,
      limits: { salesPerMonth: 100000, users: 1 },
    },
    {
      id: 'completo',
      name: 'Completo',
      monthly: 89,
      description: 'Para quem tem equipe ou mais de um ponto de venda.',
      features: ['Tudo do Negócio', 'Até 5 usuários', 'Mais de uma loja', 'Suporte prioritário'],
      featured: false,
      limits: { salesPerMonth: 100000, users: 5 },
    },
  ],

  /* ---------- Links ---------- */
  links: {
    cta: { label: 'Testar grátis', href: '#comecar' },
    nav: [
      { label: 'Início', href: '#topo' },
      { label: 'Soluções', href: '#solucoes' },
      { label: 'Processo', href: '#processo' },
      { label: 'Trabalho', href: '#trabalho' },
    ],
    /** Href "wa" vira o link wa.me do número acima. */
    social: [
      { label: 'Instagram', href: 'https://instagram.com/' },
      { label: 'WhatsApp', href: 'wa' },
      { label: 'YouTube', href: 'https://youtube.com/' },
    ],
    legal: [
      { label: 'Termos de uso', href: '#' },
      { label: 'Privacidade', href: '#' },
      { label: 'Cookies', href: '#' },
    ],
  },

  /* ---------- Textos das seções ---------- */
  copy: {
    hero: {
      eyebrow: 'Menos papel, mais venda',
      /** Frases que se alternam no hero: [parte clara, parte esmaecida]. */
      phrases: [
        ['Venda no caderno', 'é dinheiro que some'],
        ['Fiado sem lembrete', 'vira prejuízo no fim do mês'],
        ['Estoque no chute', 'é cliente indo embora'],
      ],
      sub: 'Vendas, estoque, fiado e caixa do seu MEI num app só. Você vende. O {{name}} faz a conta, emite o recibo e avisa o que está acabando.',
    },
    gap: {
      tag: 'O problema',
      title: ['A lacuna entre uma venda perdida', 'e um cliente fiel'],
      familiar: 'Parece familiar? A gente resolve.',
      cards: [
        { title: 'Planilha bagunçada', text: 'Uma aba para vendas, outra para gastos e o resto no caderno. Nada conversa com nada, e no fim do mês ninguém sabe quanto sobrou.', alt: 'Planilha, caderno e WhatsApp desalinhados, sem sincronia' },
        { title: 'Esqueceu de cobrar', text: '"Depois eu te pago" vira R$ 50 aqui, R$ 80 ali. O fiado anotado no papel some junto com o papel.', alt: 'Cliente e fiado ligados por uma linha quebrada, sem lembrete' },
        { title: 'Estoque furado', text: 'O cliente pede, você jura que tinha, e não tem. Ou compra de novo o que ainda estava parado no fundo.', alt: 'Pilha de caixas de estoque com uma faltando, sem sincronia' },
        { title: 'Cliente que não volta', text: 'Comprou uma vez e sumiu. Sem histórico, você não sabe quem é, do que gosta nem quando chamar de novo.', alt: 'Loja e cliente afastados, ligação perdida' },
      ],
    },
    hub: {
      tag: 'Soluções',
      title: ['Um sistema.', 'Fazendo as contas por você.'],
      /** Módulos do diagrama: id usado em `items[].mods`. */
      modules: [
        ['vendas', 'Vendas'],
        ['estoque', 'Estoque'],
        ['financeiro', 'Financeiro'],
        ['clientes', 'Clientes e fiado'],
        ['recibos', 'Recibos'],
        ['relatorios', 'Relatórios'],
        ['pix', 'Pix'],
        ['whatsapp', 'WhatsApp'],
      ],
      items: [
        { title: 'Tudo em um app', text: 'Venda, estoque, fiado, recibo e caixa no mesmo lugar. Você abre um app e vê o dia inteiro do negócio.', mods: 'all', icon: 'grid',
          visual: { kind: 'stats', rows: [['Vendas hoje', 'R$ 1.240'], ['Fiado em aberto', 'R$ 310'], ['No caixa', 'R$ 980'], ['Avisos', '3']] } },
        { title: 'Um sistema, não três', text: 'Cada venda baixa o estoque e entra no caixa sozinha. Nada de copiar número do caderno para a planilha.', mods: 'vendas,estoque,financeiro', icon: 'list',
          visual: { kind: 'flow', rows: [['Venda #128', 'R$ 49,90'], ['Estoque', '−1 camiseta'], ['Caixa', '+ R$ 49,90'], ['Recibo', 'enviado']] } },
        { title: 'Estoque que avisa', text: 'Quando um produto está acabando, você recebe o aviso antes do cliente pedir. Repor deixa de ser chute.', mods: 'estoque,whatsapp', icon: 'box',
          visual: { kind: 'stock', item: 'Boné bordado', left: 2, total: 20, note: 'Aviso enviado no WhatsApp às 9h' } },
        { title: 'Cobrança no automático', text: 'O fiado fica registrado por cliente. Um toque manda a cobrança com Pix pelo WhatsApp, educada e no dia certo.', mods: 'clientes,pix,whatsapp', icon: 'clock',
          visual: { kind: 'chat', to: 'Ana · fiado', text: 'Oi, Ana! Passando para lembrar do fiado de R$ 80,00. O Pix copia e cola está aqui embaixo. Obrigado!', status: 'Pago às 10:42' } },
        { title: 'Relatório que explica', text: 'O que mais vende, o melhor dia da semana e quanto sobrou de verdade. Em frases, sem fórmula.', mods: 'relatorios,financeiro,recibos', icon: 'bars',
          visual: { kind: 'report', bars: [42, 55, 38, 61, 70, 100, 30], days: ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'], text: 'Sábado é o seu melhor dia: R$ 2.310 em vendas.' } },
      ],
    },
    results: {
      title: ['Tempo, caixa e tranquilidade.', 'É isso que você recebe de volta.'],
      sub: 'Um negócio que funciona do mesmo jeito todo dia, com ou sem você no balcão.',
      cards: [
        { title: 'Mais tempo', text: 'O fechamento do dia que levava uma hora de calculadora agora leva dois minutos.', icon: 'clock' },
        { title: 'Menos atraso, mais caixa', text: 'Cada fiado tem nome, valor e data. O lembrete sai sozinho e o dinheiro entra antes.', icon: 'coin' },
        { title: 'Nada na cabeça de ninguém', text: 'Preço, estoque e histórico de cada cliente ficam guardados, não na memória de quem atende.', icon: 'doc' },
        { title: 'Cresce com você', text: 'Começa no celular de uma pessoa e vai para a equipe e para a segunda loja sem trocar de sistema.', icon: 'up' },
      ],
    },
    process: {
      title: ['Do cadastro', 'ao negócio rodando'],
      steps: [
        { label: 'Cadastro', text: 'Nome, WhatsApp e o tipo do negócio. Dois minutos, sem cartão. Seus produtos entram por foto ou planilha.' },
        { label: 'Primeira venda', text: 'Três toques: produto, pagamento, pronto. O estoque baixa e o recibo sai com o seu nome.' },
        { label: 'Cobrança', text: 'O fiado vira lembrete com Pix no WhatsApp do cliente, no dia combinado.' },
        { label: 'Crescimento', text: 'O relatório mostra o que vende e quando. Você decide a próxima compra com número, não com palpite.' },
      ],
    },
    build: {
      title: ['O que a {{name}}', 'faz de verdade'],
      items: [
        { title: 'Seu caixa, funcionando de verdade', text: 'Pix, dinheiro, cartão e fiado entram no mesmo caixa. O saldo do dia bate com a gaveta.' },
        { title: 'Venda que vira recibo', text: 'Cada venda gera um recibo com a sua marca, pronto para mandar no WhatsApp ou imprimir.' },
        { title: 'Seus dados, para sempre seus', text: 'Cópia de segurança todo dia e exportação quando quiser. Se cancelar, leva tudo junto.' },
      ],
    },
    demo: {
      tag: 'Teste agora',
      title: ['Faça uma venda agora.', 'Sem cadastro.'],
      lead: 'Escolha um produto e registre. Veja o caixa, o gráfico e o estoque mudarem na hora, e o recibo sair da impressora.',
    },
    calc: {
      tag: 'Faça a conta',
      title: ['Quanto o caderninho', 'te custa?'],
      foot: 'Estimativa: o {{name}} corta cerca de 80% do tempo gasto anotando e somando vendas.',
      button: 'Quero esse tempo de volta',
    },
    pricing: {
      tag: 'Preços',
      title: ['Custa menos', 'que um fiado esquecido.'],
      note: 'Todos os planos têm {{trialDays}} dias grátis. Sem fidelidade.',
    },
    cta: {
      title: 'Pare de perder venda com caderninho.',
      link: 'Testar grátis',
      formLabel: 'Teste grátis · {{trialDays}} dias',
      formLead: 'Deixe seu WhatsApp. A gente manda o acesso e ajuda a cadastrar seus primeiros produtos.',
      businessTypes: ['Comércio ou loja', 'Alimentação', 'Beleza e estética', 'Serviços e reparos', 'Autônomo ou revenda', 'Outro'],
      submit: 'Quero testar grátis',
      fine: 'Sem spam. Só mandamos o acesso e dicas de uso.',
    },
    footer: {
      text: 'Gestão simples para quem faz o Brasil girar. Vendas, estoque, fiado e caixa do MEI num lugar só.',
    },
  },
} as const

export type SiteConfig = typeof site
