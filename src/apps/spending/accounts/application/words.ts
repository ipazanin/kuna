import { language } from '../../../../shared/text/language'
import type { Translation } from '../../../../shared/text/translation'
import type { DraftName } from '../domain/accountDraft'

export const en = {
  draftName: ((bank, currency, savings) => `${bank} ${currency}${savings ? ' savings' : ''}`) satisfies DraftName,
}

export const hr: Translation<typeof en> = {
  draftName: (bank, currency, savings) => `${bank} ${currency}${savings ? ' štednja' : ''}`,
}

export const words = language === 'hr' ? hr : en
