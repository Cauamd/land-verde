/**
 * COPY OFICIAL DA LANDING (PT-BR). Todo texto visível ou lido por leitor de tela sai daqui:
 * index.html usa {{copy.caminho}} e <!--render:nome--> (vite.config.ts); os módulos TS importam `copy`.
 *
 * Regras:
 *  - Títulos em duas cores: o texto antes de "|" fica em --text, o depois em --text-2 a ~55%.
 *  - Itens com `confirmed: false` estão aguardando confirmação e NÃO são renderizados.
 *    Para publicar, troque para `confirmed: true` (ou apague a chave).
 *  - Textos com {nome} são modelos preenchidos em tempo de execução.
 *  - Nada de preço, número inventado, depoimento ou promessa: preço só pelo WhatsApp.
 */

/** Texto que depende de confirmação. `fallback` é usado enquanto `confirmed` for false (se existir). */
export type Gated = { text: string; confirmed?: boolean; fallback?: string }
/** O item aparece na página? */
export const isShown = (x: object) => (x as { confirmed?: boolean }).confirmed !== false
/** Só os itens confirmados de uma lista. */
export const shown = <T extends object>(list: readonly T[]) => list.filter(isShown)
/** Texto de um item com confirmação: o próprio texto, o fallback ou null (não renderizar). */
export const gated = (g: Gated) => (isShown(g) ? g.text : (g.fallback ?? null))
/** Preenche {chaves} de um modelo. */
export const fill = (tpl: string, vars: Record<string, string | number>) => tpl.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m))

export const copy = {
  /* 0. Meta / SEO */
  meta: {
    title: 'Evo | Sistema de gestão para MEI e pequenas empresas',
    description: 'Clientes, produtos, estoque, vendas e compras em um só sistema. Monte o Evo só com os módulos que seu negócio precisa.',
    ogTitle: 'Evo, tudo do seu negócio em um só lugar',
    ogDescription: 'Chega de controlar o negócio em vários lugares. Gestão simples para MEI e pequenas empresas.',
  },

  /* 1. Header */
  header: {
    nav: [
      { label: 'Início', href: '#topo' },
      { label: 'Módulos', href: '#modulos' },
      { label: 'Como funciona', href: '#como-funciona' },
      { label: 'Dúvidas', href: '#duvidas' },
    ],
    /** [CONFIRMAR se existe teste grátis; se não, usar "Falar no WhatsApp ↗"] */
    cta: { text: 'Testar grátis', confirmed: false, fallback: 'Falar no WhatsApp' } as Gated,
    logoAria: 'Evo, página inicial',
    navAria: 'Principal',
  },

  /* 2. Preloader */
  preloader: {
    skip: 'Pular',
    skipAria: 'Pular animação de abertura',
    /** Anúncio para leitor de tela enquanto carrega. */
    live: 'Carregando {n}%',
  },

  /* 3. Hero */
  hero: {
    /** Alternam com troca blur/fade, ~5 s cada. */
    headlines: [
      'Seu negócio inteiro | em um só lugar.',
      'Chega de gerenciar | em vários lugares.',
      'Clientes, produtos, estoque e vendas | sem abrir cinco ferramentas.',
    ],
    sub: 'O Evo reúne tudo que você precisa para gerir seu MEI ou pequena empresa. Você economiza tempo, erra menos e sabe como o negócio está.',
    /** [CONFIRMAR] */
    ctaPrimary: { text: 'Quero testar grátis', confirmed: false } as Gated,
    ctaSecondary: 'Ver os módulos',
    /** Faixa qualitativa (sem números). */
    proof: ['Tudo em um só sistema', 'Você escolhe os módulos', 'Valor acessível'],
  },

  /* 4. A lacuna (problemas) */
  gap: {
    eyebrow: '[01] O problema',
    title: 'A lacuna entre | um negócio no improviso e um negócio no controle.',
    cta: 'Quero resolver isso',
    cards: [
      {
        title: 'Tudo espalhado',
        text: 'Clientes no caderno, vendas na planilha, estoque na cabeça e contatos no WhatsApp. Cada informação mora num lugar diferente, e juntar tudo toma o seu tempo.',
        footer: 'Parece familiar? O Evo junta tudo.',
        illo: 'spread',
        labels: ['Planilha', 'Caderno', 'WhatsApp', 'separados', 'Clientes', 'Vendas', 'Estoque'],
        alt: 'Planilha, caderno e WhatsApp soltos, sem ligação entre si',
      },
      {
        title: 'Estoque no chute',
        text: 'Sem saber o que ainda tem, você descobre que acabou na hora da venda. E quando mistura produto pronto com insumo, a conta nunca fecha.',
        footer: 'Parece familiar? O Evo separa e acompanha.',
        illo: 'stock',
        labels: ['Caneca', 'Boné', 'Camiseta', 'estoque: ?', 'acabou'],
        alt: 'Pilha de caixas de estoque com uma faltando',
      },
      {
        title: 'Cliente sem histórico',
        text: 'Quem comprou o quê, quando e quantas vezes? Sem esse registro, cada atendimento começa do zero.',
        footer: 'Parece familiar? O Evo organiza seus clientes.',
        illo: 'client',
        labels: ['Loja', 'Cliente', 'sem registro', 'última compra: ?'],
        alt: 'Loja e cliente afastados, sem registro entre eles',
      },
      {
        /** [CONFIRMAR módulo de fornecedores] */
        confirmed: false,
        title: 'Compras de fornecedor perdidas',
        text: 'O preço que você pagou da última vez, quanto comprou e de quem. Sem histórico, você compra no escuro.',
        footer: 'Parece familiar? O Evo guarda o histórico.',
        illo: 'supplier',
        labels: ['Você', 'Fornecedor', 'sem histórico', 'última compra: ?'],
        alt: 'Negócio e fornecedor ligados por uma linha quebrada',
      },
    ],
  },

  /* 5. A solução (mandala + card) */
  hub: {
    eyebrow: '[02] A solução',
    title: 'Um sistema. | Todo o seu negócio.',
    listAria: 'Itens da solução',
    /** Aria do botão de cada item. */
    itemAria: 'Abrir módulo {nome}',
    cta: 'Quero esse módulo',
    /** Nós da mandala: [id, rótulo]. Os sem confirmação somem do diagrama. */
    nodes: [
      { id: 'clientes', label: 'Clientes' },
      { id: 'produtos', label: 'Produtos' },
      { id: 'insumos', label: 'Insumos', confirmed: false },
      { id: 'estoque', label: 'Estoque' },
      { id: 'vendas', label: 'Vendas' },
      { id: 'fornecedores', label: 'Fornecedores', confirmed: false },
      { id: 'compras', label: 'Compras', confirmed: false },
    ],
    items: [
      {
        title: 'Tudo em um só lugar',
        text: 'Clientes, produtos, estoque, vendas e compras conversam entre si. Você registra uma vez e a informação aparece onde precisa.',
        mods: 'all',
        visual: { kind: 'screen', cards: [['Clientes', 'Ana Souza'], ['Vendas', 'Camiseta básica ×2'], ['Estoque', 'Boné bordado · 3 un.']] },
      },
      {
        /** [CONFIRMAR] */
        confirmed: false,
        title: 'Produto pronto e insumo, separados',
        text: 'Cadastre o que você vende e o que você usa para produzir, cada um no seu lugar. Fica claro o que está pronto para vender e o que ainda é matéria-prima.',
        mods: 'produtos,insumos',
        visual: { kind: 'split', cols: [['Produtos prontos', ['Bolo de cenoura', 'Brigadeiro']], ['Insumos', ['Farinha', 'Chocolate']]] },
      },
      {
        title: 'Estoque que acompanha o negócio',
        text: 'Veja o que tem, o que está acabando e o que precisa comprar, sem contar na mão.',
        mods: 'estoque,produtos',
        visual: { kind: 'stock', alert: 'Repor', rows: [['Camiseta básica', 18, 24], ['Boné bordado', 2, 15], ['Caneca', 9, 18]] },
      },
      {
        /** [CONFIRMAR] */
        confirmed: false,
        title: 'Histórico de compras de fornecedor',
        text: 'Saiba de quem você comprou, quanto pagou e quando. Na hora de repor, você decide com informação, não com memória.',
        mods: 'fornecedores,compras',
        visual: { kind: 'timeline', who: 'Fornecedor', rows: [['mar', '20 un.'], ['abr', '30 un.'], ['mai', '25 un.']] },
      },
      {
        title: 'Clientes organizados',
        text: 'Cadastro completo de cada cliente, tudo num só lugar e fácil de achar.',
        mods: 'clientes',
        visual: { kind: 'client', rows: [['Nome', 'Ana Souza'], ['WhatsApp', '(11) 91234-5678'], ['Última compra', 'Camiseta básica']] },
      },
      {
        title: 'Vendas sem complicação',
        text: 'Registre vendas de forma rápida e acompanhe o que sai do estoque.',
        mods: 'vendas,estoque',
        visual: { kind: 'sale', title: 'Nova venda', rows: [['Produto', 'Camiseta básica'], ['Quantidade', '2']], button: 'Registrar venda', note: 'Estoque de Camiseta básica: 16' },
      },
    ],
  },

  /* 6. Resultados */
  results: {
    eyebrow: '[03] O que você ganha',
    title: 'Mais tempo, | menos bagunça.',
    sub: 'Um negócio que funciona do mesmo jeito todo dia, com ou sem você no balcão.',
    cta: 'Falar no WhatsApp',
    cards: [
      { title: 'Tempo de volta', text: 'Você deixa de abrir vários lugares para fazer uma coisa só. Tudo que precisa fazer está no mesmo sistema.', icon: 'clock' },
      { title: 'Mais acerto', text: 'Informação em um só lugar reduz esquecimento e erro de conta.', icon: 'check' },
      { title: 'Tudo na mão', text: 'Clientes, produtos, estoque e vendas visíveis sem procurar em planilhas e cadernos.', icon: 'grid' },
      { title: 'Cresce com você', text: 'Comece com poucos módulos e acrescente outros quando o negócio pedir.', icon: 'up' },
    ],
  },

  /* 7. Módulos (no lugar dos preços) */
  modules: {
    eyebrow: '[04] Módulos',
    title: 'Monte o Evo | do tamanho do seu negócio.',
    sub: 'Você escolhe só os módulos que precisa. O valor é acessível e combinado direto com você no WhatsApp.',
    notice: 'Sem tabela de preço aqui: cada negócio é diferente, então conversamos e montamos juntos.',
    selectAria: 'Selecionar módulo {nome}',
    items: [
      { id: 'clientes', name: 'Clientes', text: 'Cadastro e organização de todos os seus clientes.' },
      { id: 'produtos-insumos', name: 'Produtos e insumos', text: 'O que você vende e o que usa para produzir, separados.' },
      { id: 'estoque', name: 'Estoque', text: 'Quanto tem, o que está acabando, o que repor.' },
      { id: 'vendas', name: 'Vendas', text: 'Registre vendas e acompanhe o que sai.' },
      { id: 'fornecedores', name: 'Fornecedores e compras', text: 'Histórico do que você comprou, de quem e por quanto.' },
      { id: 'orcamentos', name: 'Orçamentos', text: 'O cliente aprova o orçamento e faz o pagamento direto pelo sistema.' },
      { id: 'resumo', name: 'Resumo de vendas e compras', text: 'Um resumo claro do que entrou e do que saiu.' },
      { id: 'historico', name: 'Histórico por cliente', text: 'Tudo que cada cliente já comprou com você.' },
      { id: 'dashboard', name: 'Dashboard', text: 'Faturamento do mês e do ano, vendas mês a mês e produtos mais vendidos.' },
    ],
    /** {total} = quantidade de módulos da lista acima. */
    summary: 'Seu Evo: {n} de {total} módulos escolhidos',
    button: 'Pedir proposta no WhatsApp',
    empty: 'Escolha ao menos um módulo para montar sua proposta.',
    /** Mensagem pré-preenchida. {tipo} só entra se o visitante informou o tipo no formulário. */
    waMessage: 'Olá! Quero conhecer o Evo. Tenho interesse nos módulos: {modulos}.',
    waMessageType: ' Meu negócio é: {tipo}.',
  },

  /* 8. Como funciona — [ajustar ao processo real] */
  process: {
    eyebrow: '[05] Como funciona',
    title: 'Da conversa | ao negócio rodando.',
    stepAria: 'Passo {n}: ',
    steps: [
      { label: 'Conversa', text: 'Você nos conta como seu negócio funciona hoje, pelo WhatsApp.' },
      { label: 'Módulos', text: 'Escolhemos juntos os módulos que fazem sentido para você.' },
      { label: 'Combinado', text: 'Você recebe o valor e as condições. Simples e direto.' },
      { label: 'Em uso', text: 'Você passa a gerir tudo em um só lugar.' },
    ],
  },

  /* 9. Demo interativa */
  demo: {
    eyebrow: '[06] Teste agora',
    title: 'Veja como é | registrar uma venda.',
    sub: 'Escolha um produto, informe a quantidade e veja o estoque atualizar na hora. Sem cadastro.',
    product: 'Produto',
    quantity: 'Quantidade',
    qtyLess: 'Diminuir quantidade',
    qtyMore: 'Aumentar quantidade',
    submit: 'Registrar venda',
    success: 'Venda registrada. Estoque de {produto}: {n}.',
    low: 'Só restam {n} unidades de {produto}.',
    note: 'Demonstração com dados de exemplo.',
    stockTitle: 'Estoque',
    unit: '{n} un.',
    /** Rótulo do item com pouco estoque. */
    lowTag: 'Repor',
    kpiTotal: 'Vendido hoje',
    kpiCount: 'Vendas',
    kpiAvg: 'Ticket médio',
    chartTitle: 'Vendas da semana',
    /** Leitores de tela: {dias} = "Sáb R$ 412,30, Dom ..."; {hoje} = valor de hoje. */
    chartAria: 'Vendas da semana: {dias}; hoje {hoje}',
    dayCol: 'Dia',
    valueCol: 'Valor',
    tip: '{dia}: {valor}',
    receiptHead: 'EVO',
    receiptTotal: 'Total',
    receiptFoot: 'Obrigado pela compra!',
    receiptAria: 'Recibo da venda',
    /** Dados de exemplo (fictícios). Os 6 dias anteriores; "Hoje" começa em todayStart. */
    days: ['Sáb', 'Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Hoje'],
    week: [412.3, 289.5, 538.2, 471.0, 602.8, 559.4],
    todayStart: { total: 129.7, count: 3 },
    products: [
      { id: 'camiseta', name: 'Camiseta básica', stock: 24, price: 49.9 },
      { id: 'bone', name: 'Boné bordado', stock: 12, price: 39.9 },
      { id: 'caneca', name: 'Caneca personalizada', stock: 6, price: 34.9 },
      { id: 'ecobag', name: 'Ecobag', stock: 9, price: 24.9 },
    ],
  },

  /* 10. Calculadora de tempo */
  calc: {
    eyebrow: '[07] Faça a conta',
    title: 'Quanto tempo você perde | gerindo em vários lugares?',
    places: 'Quantos lugares você usa hoje (caderno, planilha, WhatsApp...)',
    minutes: 'Minutos por dia nessas tarefas',
    days: 'Dias de trabalho no mês',
    hour: '(opcional) Quanto vale sua hora',
    hourEmpty: 'não informado',
    result: 'Você ganha de volta {n} horas por mês',
    resultValue: 'que valem R$ {valor}',
    note: 'Estimativa com base nos números que você informou.',
    cta: 'Quero esse tempo de volta',
  },

  /* 11. Gestão completa */
  complete: {
    eyebrow: '[08] Gestão completa',
    title: 'Do orçamento | ao dashboard.',
    text: 'Do orçamento aprovado ao resumo do mês, tudo fica registrado no Evo. Você acompanha o faturamento, as vendas mês a mês e os produtos que mais saem, sem montar planilha.',
    items: [
      'Orçamentos com aprovação e pagamento do cliente',
      'Resumo de vendas e compras',
      'Histórico de compras de cada cliente',
      'Dashboard com faturamento do mês e do ano, gráfico de vendas por mês e produtos mais vendidos',
    ],
    /** Mockup do dashboard. Dados de exemplo: o faturado no mês é o último mês, o do ano é a soma dos meses. */
    previewTitle: 'Dashboard',
    previewAria: 'Exemplo do dashboard: faturado no mês {mes}, faturado no ano {ano}, vendas por mês e produtos mais vendidos. Dados de exemplo.',
    kpiMonth: 'Faturado no mês',
    kpiYear: 'Faturado no ano',
    chartTitle: 'Vendas por mês',
    months: ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'],
    sales: [4200, 4800, 5100, 4600, 5900, 6300, 5800, 6900, 7200, 7800, 8100, 8400],
    rankTitle: 'Mais vendidos',
    rankUnit: '{n} un.',
    rank: [
      { name: 'Camiseta básica', n: 182 },
      { name: 'Boné bordado', n: 141 },
      { name: 'Caneca personalizada', n: 96 },
      { name: 'Ecobag', n: 74 },
    ],
    note: 'Dados de exemplo.',
  },

  /* 12. Por que o Evo */
  why: {
    eyebrow: '[09] Por que o Evo',
    title: 'O pilar das informações | do seu negócio.',
    text: 'Quando clientes, produtos, estoque e vendas vivem no mesmo lugar, o Evo vira o sistema principal do seu negócio. Tudo que você precisa saber está aqui.',
    cards: [
      { title: 'Simples de usar', text: 'Feito para quem tem pouco tempo e não quer aprender sistema complicado.', icon: 'hand' },
      { title: 'Tudo em um só lugar', text: 'Você não precisa mais pular entre cadernos, planilhas e conversas.', icon: 'grid' },
      { title: 'Valor acessível, por módulo', text: 'Você paga só pelo que usa e cresce no seu ritmo.', icon: 'blocks' },
    ],
  },

  /* 13. FAQ */
  faq: {
    title: 'Perguntas de quem | está começando.',
    items: [
      { q: 'Preciso entender de computador?', a: 'O Evo foi pensado para ser simples. Se você consegue usar o celular, consegue usar o Evo.', confirmed: false }, // [CONFIRMAR plataforma]
      { q: 'Posso contratar só alguns módulos?', a: 'Pode. O Evo é vendido por módulos, então você escolhe só o que precisa e acrescenta outros depois.' },
      { q: 'Quanto custa?', a: 'O valor é acessível e depende dos módulos que você escolher. Passamos tudo direto pelo WhatsApp, em uma conversa rápida.' },
      { q: 'Posso separar produto pronto de insumo?', a: 'Pode. Você cadastra o que vende e o que usa para produzir, cada um no seu lugar.', confirmed: false }, // [CONFIRMAR]
      { q: 'Consigo ver de quem comprei e quanto paguei?', a: 'Sim, o módulo de fornecedores guarda o histórico das suas compras.', confirmed: false }, // [CONFIRMAR]
      { q: 'Funciona para MEI e para pequena empresa?', a: 'Funciona para os dois. É feito para negócios pequenos que querem gerir tudo num lugar só.' },
      { q: 'Quais módulos existem?', a: 'Clientes, produtos e insumos, estoque, vendas, fornecedores e compras, orçamentos, resumo de vendas e compras, histórico por cliente e dashboard. Você escolhe os que precisa.' },
      { q: 'Meus dados ficam seguros?', a: '', confirmed: false }, // [CONFIRMAR resposta real (backup, LGPD, criptografia)]
      { q: 'Posso cancelar?', a: '', confirmed: false }, // [CONFIRMAR política]
    ],
  },

  /* 14. CTA final + formulário */
  cta: {
    title: 'Chega de gerir | em vários lugares.',
    sub: 'Deixe seu WhatsApp. A gente conversa, entende seu negócio e monta o Evo com os módulos certos.',
    name: 'Seu nome',
    phone: 'WhatsApp',
    phonePlaceholder: '(11) 91234-5678',
    type: 'Tipo de negócio',
    typePlaceholder: 'Escolha uma opção',
    businessTypes: ['Comércio ou loja', 'Alimentação', 'Beleza e estética', 'Serviços e reparos', 'Autônomo ou revenda', 'Outro'],
    modules: 'Módulos de interesse',
    message: 'Mensagem',
    optional: '(opcional)',
    /** [CONFIRMAR; alternativa: Quero conversar no WhatsApp] */
    submit: { text: 'Quero testar grátis', confirmed: false, fallback: 'Quero conversar no WhatsApp' } as Gated,
    fine: 'Sem spam. A gente só chama para falar do Evo.',
    errors: {
      name: 'Digite seu nome.',
      phone: 'Digite um WhatsApp com DDD, como (11) 91234-5678.',
      type: 'Escolha o tipo do seu negócio.',
      nameLong: 'Use até 80 caracteres no nome.',
      noLinks: 'Escreva sem links nem código HTML.',
      modules: 'Escolha módulos da lista.',
      message: 'A mensagem pode ter até 500 caracteres.',
      consent: 'Marque a caixa para a Evo poder te chamar no WhatsApp.',
      tooFast: 'Envio rápido demais. Espere um instante e tente de novo.',
      rateLimited: 'Muitos envios seguidos. Espere alguns minutos ou fale pelo WhatsApp.',
    },
    /** Consentimento (LGPD), com link para /privacidade. */
    consent: 'Concordo em ser contatado pela Evo pelo WhatsApp.',
    privacy: 'Política de Privacidade',
    /** Campo anti-spam invisível (aria-hidden; só robôs preenchem). */
    honeypot: 'Não preencha este campo',
    loading: 'Enviando...',
    success: 'Pronto! A Evo vai te chamar no WhatsApp.',
    successSub: 'Nossa conversa começa no número que você informou.',
    successLink: 'Ou fale com a gente agora',
    error: 'Não foi possível enviar agora. Tente de novo ou fale pelo WhatsApp.',
    secondary: 'Falar direto no WhatsApp',
  },

  /* 15. Footer */
  footer: {
    text: 'Gestão simples para quem tem um negócio pequeno e quer tudo em um só lugar.',
    navTitle: 'Navegação',
    navAria: 'Rodapé',
    contactTitle: 'Contato',
    copyright: '© {ano} Evo. Todos os direitos reservados.',
    legal: [
      { label: 'Política de Privacidade', href: '/privacidade' },
      { label: 'Termos de Uso', href: '#' },
    ],
    wordmark: 'EVO',
  },

  /* Contato: rótulos, aria-labels e mensagens do WhatsApp. Número, e-mail e Instagram: src/content/contact.ts */
  contact: {
    whatsapp: 'WhatsApp {numero}',
    instagram: 'Instagram {handle}',
    /** aria-label: começa pelo pedido e inclui o texto visível do link (WCAG 2.5.3). */
    ariaWhatsapp: 'Falar com a Evo no WhatsApp {numero}',
    ariaEmail: 'Enviar e-mail para a Evo: {email}',
    ariaInstagram: 'Instagram {handle} da Evo (abre em nova aba)',
    /** Mensagem padrão (header e CTAs genéricos). */
    waDefault: 'Olá! Quero conhecer o Evo.',
    /** Link "Ou fale com a gente agora" no sucesso do formulário. */
    waAfterLead: 'Olá! Acabei de deixar meu contato no site da Evo.',
  },

  /* Página /privacidade (privacidade/index.html). {email} vira o link de contact.email. */
  privacy: {
    metaTitle: 'Política de Privacidade | Evo',
    title: 'Política de Privacidade',
    updated: 'Atualizada em dezembro de 2026.',
    sections: [
      {
        h: 'Quais dados coletamos',
        p: 'Quando você envia o formulário "Quero testar grátis": nome, WhatsApp, tipo de negócio, módulos de interesse e a mensagem, se escrever uma. Junto, guardamos a data do envio, o navegador usado e um código gerado a partir do seu IP (o IP em si não é guardado), só para barrar spam.',
      },
      {
        h: 'Para que usamos',
        p: 'Só para a Evo te chamar no WhatsApp e conversar sobre o Evo. Não vendemos nem repassamos seus dados. A base legal é o seu consentimento (LGPD, art. 7º, I), dado ao marcar a caixa do formulário.',
      },
      {
        h: 'Onde ficam',
        p: 'Os dados chegam por e-mail para a equipe da Evo (envio pelo Resend) e ficam guardados num banco de dados (Upstash), com o site hospedado na Vercel. Ficam lá pelo tempo do contato ou até você pedir a exclusão.',
      },
      {
        h: 'Seus direitos e exclusão',
        p: 'Você pode pedir acesso, correção ou exclusão dos seus dados a qualquer momento pelo e-mail {email}. Informe o WhatsApp que usou no formulário. Respondemos em até 15 dias.',
      },
    ],
    back: 'Voltar ao site',
  },

  /* 16. Microcopy global */
  global: {
    button: 'Quero conhecer o Evo',
    seeMore: 'Ver como funciona',
    menu: 'Menu',
    close: 'Fechar',
    menuNav: 'Navegação',
    menuContact: 'Contato',
    skipLink: 'Pular para o conteúdo',
  },
} as const

export type Copy = typeof copy
