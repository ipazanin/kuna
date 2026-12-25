import { language } from '../../../../shared/text/language'
import type { Translation } from '../../../../shared/text/translation'

// Croatian addresses the reader as vi, written lowercase inside a sentence.
// The billing plan is plan naplate and its row stavka plana. An item is the file's text, which an invoice prints, so it is never translated.

export const en = {
  form: {
    named: (item: string, client: string, day: string) => `${item} for ${client}, ${day}`,
    billableFrom: 'Billable from',
    description: 'Description',
  },
}

export const hr: Translation<typeof en> = {
  form: {
    named: (item, client, day) => `${item} za „${client}”, ${day}`,
    billableFrom: 'Naplativo od',
    description: 'Opis',
  },
}

export const words = language === 'hr' ? hr : en
