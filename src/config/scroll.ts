/*
 * Ajuste fino da rolagem: só números. Lido por src/main.ts (Lenis), src/modules/sections.ts e src/modules/wordmark.ts.
 * Com prefers-reduced-motion o Lenis não é criado (rolagem nativa) e nada daqui se aplica.
 */
export const SCROLL = {
  /** Distância por giro da roda (1 = nativo). 0.75 = 25% menos página por giro. */
  wheelMultiplier: 0.75,
  /** Inércia do Lenis (menor = mais suave e mais lento para parar). Usado no lugar de duration. */
  lerp: 0.075,
  /** Toque: multiplicador do Lenis; syncTouch false mantém a rolagem nativa no mobile. */
  touchMultiplier: 1,
  /** Duração (s) da rolagem até âncoras (links do header, "Ver os módulos", CTAs), com easeInOutCubic. */
  anchorDuration: 1.6,
  /** Distância de scroll das seções fixas (mandala, processo) e da convergência do wordmark EVO. */
  pinDistanceMultiplier: 1.2,
  /** Atraso (s) com que as animações ligadas ao scroll (scrub) acompanham a rolagem. */
  scrubSmoothing: 1,
}

/** easeInOutCubic */
export const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
