import { language } from '../../../../shared/text/language'
import type { Translation } from '../../../../shared/text/translation'
import type { FeeWords } from '../domain/transfer'

// Croatian addresses the reader as vi, written lowercase inside a sentence. A transfer is prijenos.

export const en = {
  transferFee: { description: 'Fee on a transfer' } satisfies FeeWords,
  notPaidForYou: 'Only money out you typed, with no receipt and no link and not a transfer, can be what someone else paid for you.',
}

export const hr: Translation<typeof en> = {
  transferFee: { description: 'Naknada za prijenos' },
  notPaidForYou: 'Samo isplata koju ste upisali, bez fiskalnog računa i veze i koja nije prijenos, može biti ono što je netko drugi platio za vas.',
}

export const words = language === 'hr' ? hr : en
