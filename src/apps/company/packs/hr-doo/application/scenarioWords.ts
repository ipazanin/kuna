import { language } from '../../../../../shared/text/language'
import type { Translation } from '../../../../../shared/text/translation'

export const en = {
  /** The name a copied pay scenario starts with, on the copy dialog and from the chat. */
  copyLabel: (scenario: string) => `${scenario}, copy`,
}

export const hr: Translation<typeof en> = {
  copyLabel: (scenario) => `${scenario}, kopija`,
}

export const words = language === 'hr' ? hr : en
