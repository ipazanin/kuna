import { language } from '../../../../shared/text/language'
import type { Translation } from '../../../../shared/text/translation'

export const en = {
  surtaxCity: { field: 'City or municipality' },
}

export const hr: Translation<typeof en> = {
  surtaxCity: { field: 'Grad ili općina' },
}

export const words = language === 'hr' ? hr : en
