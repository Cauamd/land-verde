/**
 * Contatos reais da Evo. Único lugar com número, e-mail e Instagram: o site inteiro importa daqui
 * (vite.config.ts no build, src/modules/* no navegador). Textos e mensagens ficam em copy.ts (copy.contact).
 */
import { copy } from './copy.js' // .js: este arquivo também roda na função da Netlify (ESM do Node)

export const contact = {
  whatsapp: {
    /** Como aparece na página. */
    display: '(14) 99112-1573',
    /** Formato internacional, sem símbolos (wa.me). */
    number: '5514991121573',
    /** Formato internacional legível (JSON-LD). */
    intl: '+55 14 99112-1573',
  },
  email: 'evo.com.br@gmail.com',
  instagram: { handle: '@evo_sistemas', url: 'https://instagram.com/evo_sistemas' },
} as const

/**
 * Link wa.me com mensagem pré-preenchida (encodeURIComponent).
 * No celular abre o app do WhatsApp; no desktop, o WhatsApp Web.
 */
export const waLink = (text: string = copy.contact.waDefault) =>
  `https://wa.me/${contact.whatsapp.number}?text=${encodeURIComponent(text)}`

export const mailLink = `mailto:${contact.email}`

/** Atributos de link externo (wa.me, Instagram). mailto não leva target. */
export const EXTERNAL = 'target="_blank" rel="noopener noreferrer"'
