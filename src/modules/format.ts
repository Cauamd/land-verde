import { gsap } from 'gsap'

export const brl = (n: number, decimals = 2) =>
  n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: decimals, maximumFractionDigits: decimals })

export type Fmt = 'int' | 'dec' | 'brl' | 'brl0' | 'price'

export function format(n: number, fmt: Fmt): string {
  switch (fmt) {
    case 'dec':
      return n.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
    case 'brl':
      return brl(n)
    case 'brl0':
      return brl(n, 0)
    case 'price':
      return n.toLocaleString('pt-BR', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })
    default:
      return Math.round(n).toLocaleString('pt-BR')
  }
}

/** Anima um número de `from` até `to` no texto do elemento. */
export function countUp(el: HTMLElement, from: number, to: number, fmt: Fmt, duration = 1, pad = 0) {
  if (duration <= 0) {
    el.textContent = format(to, fmt)
    return
  }
  const obj = { v: from }
  gsap.to(obj, {
    v: to,
    duration,
    ease: 'power2.out',
    overwrite: true,
    onUpdate: () => {
      if (pad) {
        const digits = (fmt === 'dec' ? Math.round(obj.v * 10) : Math.round(obj.v)).toString().padStart(pad, '0')
        el.textContent = fmt === 'dec' ? `${digits.slice(0, -1)},${digits.slice(-1)}` : digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
        return
      }
      el.textContent = format(fmt === 'price' ? Math.round(obj.v * 100) / 100 : obj.v, fmt)
    },
    onComplete: () => {
      el.textContent = format(to, fmt)
    },
  })
}

/**
 * Mostra `text` com cada dígito numa coluna 0–9 que rola até o valor (efeito odômetro).
 * O valor real fica num texto oculto para leitores de tela.
 */
export function rollText(el: HTMLElement, text: string, animate: boolean) {
  const shape = text.replace(/\d/g, '0')
  let cols = [...el.querySelectorAll<HTMLElement>('.roll-col')]
  if (el.dataset.shape !== shape) {
    el.dataset.shape = shape
    let i = 0
    el.innerHTML =
      `<span class="visually-hidden"></span><span aria-hidden="true">` +
      [...text]
        .map((ch) =>
          /\d/.test(ch)
            ? `<span class="roll"><span class="roll-col" style="--i:${i++}">${'0123456789'
                .split('')
                .map((d) => `<span>${d}</span>`)
                .join('')}</span></span>`
            : `<span>${ch}</span>`,
        )
        .join('') +
      `</span>`
    cols = [...el.querySelectorAll<HTMLElement>('.roll-col')]
    void el.offsetWidth // aplica a posição inicial antes de animar
  }
  el.querySelector('.visually-hidden')!.textContent = text
  const digits = text.replace(/\D/g, '')
  cols.forEach((c, k) => {
    c.style.transition = animate ? '' : 'none'
    c.style.transform = `translateY(-${Number(digits[k]) * 10}%)`
  })
}
