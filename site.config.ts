/**
 * Configuração central da marca.
 * Troque aqui o nome, o logo, contatos e preços: o resto da página lê daqui.
 * Textos marcados com {{chave}} no index.html são preenchidos no build/dev.
 */
export const site = {
  name: 'Caixinha',
  tagline: 'Gestão simples para MEI',
  url: 'https://caixinha.example.com',
  description:
    'Controle vendas, estoque, financeiro e clientes num lugar só. Feito para MEI e pequeno negócio. Teste grátis por 14 dias.',
  ogImage: '/og.png',
  email: 'contato@caixinha.example.com',
  /** WhatsApp de atendimento: aparece no link da tela de sucesso do formulário. */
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
} as const

export type SiteConfig = typeof site
