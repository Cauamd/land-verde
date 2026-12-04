/*
 * Ajuste fino das partículas: só números. Lido por src/modules/particles.ts.
 * Cada seção do index.html aponta para cá pela chave "key" do seu data-particles; o que estiver aqui
 * sobrescreve o data-particles (forma, âncora e escala continuam no HTML).
 *
 *  - activeFraction: fração das partículas visíveis (máscara estável por partícula, uniforme na forma).
 *  - opacity: alvo de alpha da seção.
 *  - bloom: força do bloom (ausente = bloomStrength abaixo).
 */
export type SectionTuning = { activeFraction?: number; opacity?: number; bloom?: number }

export const PARTICLES = {
  /** Tamanho do ponto em px CSS (× DPR): perto da câmera / longe. */
  pointSize: { near: 2.6, far: 1.8 },
  /** Hero e CTA final (opacity 1): tamanho mantido. */
  pointSizeFull: { near: 3.2, far: 2.2 },
  /** Bloom das seções do meio (hero e CTA final usam o "bloom" do próprio data-particles). */
  bloomStrength: 0.2,
  /** Pulso coral percorrendo a forma: intervalo (s) e intensidade (0..1). */
  pulseInterval: 7,
  pulseStrength: 0.5,
  /** Transição entre seções: pico de opacidade e fração ativa durante a dissolução/reforma. */
  transitionPeak: 0.7,
  transitionActive: 0.7,
  /** Acender ao entrar numa seção: alpha parte de igniteFrom e chega ao alvo em igniteSeconds. */
  igniteFrom: 0.3,
  igniteSeconds: 1.1,
  /** Variação de brilho entre partículas nas seções do meio (1 = como no hero; menor = cada partícula ativa
   *  fica mais perto da opacity da seção). Hero e CTA final ficam sempre em 1. */
  brightnessVariation: 0.3,
  /** Mobile (faixas de cima/baixo): opacidade das seções de conteúdo fica entre estes limites. */
  mobileOpacity: [0.4, 0.55] as [number, number],

  sections: {
    hero: { activeFraction: 1 },
    problemas: { activeFraction: 0.55, opacity: 0.5 },
    mandala: { activeFraction: 0.6, opacity: 0.55 },
    resultados: { activeFraction: 0.6, opacity: 0.55 },
    modulos: { activeFraction: 0.55, opacity: 0.5 },
    processo: { activeFraction: 0.55, opacity: 0.55 },
    simulador: { activeFraction: 0.4, opacity: 0.35 },
    calculadora: { activeFraction: 0.45, opacity: 0.35 },
    gestao: { activeFraction: 0.55, opacity: 0.5 },
    porque: { activeFraction: 0.55, opacity: 0.5 },
    faq: { activeFraction: 0.55, opacity: 0.5 },
    cta: { activeFraction: 1 },
    rodape: { activeFraction: 0.5, opacity: 0.35 },
  } as Record<string, SectionTuning>,
}
