import { language } from '../../../../shared/text/language'
import type { Translation } from '../../../../shared/text/translation'
import type { FeeWords } from '../domain/transfer'

// Croatian addresses the reader as vi, written lowercase inside a sentence. A transfer is prijenos.

export const en = {
  transferFee: { description: 'Fee on a transfer' } satisfies FeeWords,
}

export const hr: Translation<typeof en> = {
  transferFee: { description: 'Naknada za prijenos' },
}

export const words = language === 'hr' ? hr : en
