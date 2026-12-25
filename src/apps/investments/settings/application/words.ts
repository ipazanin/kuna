import { language } from '../../../../shared/text/language'
import type { Translation } from '../../../../shared/text/translation'

// Croatian addresses the reader as vi, written lowercase inside a sentence.

export const en = {
  title: 'Settings',
  tabs: { label: 'Parts of the settings', general: 'General', prices: 'Prices', checks: 'Checks', assistant: 'Assistant' },
  accounts: {
    fromMail: (day: string) => `IBKR report by mail from ${day}`,
    uploads: 'Reports you upload',
    uploadsFrom: (day: string) => `reports you upload from ${day}`,
    byHand: 'By hand',
    byHandFrom: (day: string) => `by hand from ${day}`,
  },
  checks: { error: 'A percent above 0, at most 100' },
  accountForm: { nameError: 'A name', rowsFrom: 'Rows come in' },
}

export const hr: Translation<typeof en> = {
  title: 'Postavke',
  tabs: { label: 'Dijelovi postavki', general: 'Općenito', prices: 'Cijene', checks: 'Provjere', assistant: 'Asistent' },
  accounts: {
    fromMail: (day) => `Izvješće IBKR-a poštom od ${day}`,
    uploads: 'Izvješća koja učitate',
    uploadsFrom: (day) => `izvješća koja učitate od ${day}`,
    byHand: 'Ručno',
    byHandFrom: (day) => `ručno od ${day}`,
  },
  checks: { error: 'Postotak veći od 0, najviše 100' },
  accountForm: { nameError: 'Upiši naziv', rowsFrom: 'Retci stižu' },
}

export const words = language === 'hr' ? hr : en
