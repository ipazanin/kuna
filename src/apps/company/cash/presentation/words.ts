import { language } from '../../../../shared/text/language'
import type { Translation } from '../../../../shared/text/translation'
import { monthCase } from '../../../../shared/calendar/monthCase'

// Croatian addresses the reader as vi, written lowercase inside a sentence. Buttons take the short imperative: Spremi, Poništi, Obriši.
// A bank account is račun u banci, since račun alone also means an invoice. A month name takes za, since its accusative reads as written.

export const en = {
  /** The line over the stacked accounts. */
  total: 'All accounts',
  /** Under a stacked account's figure in the tooltip, since the total line has no point of its own to hover. */
  totalLine: (amount: string) => `${amount} in all accounts`,
  noMonths: 'No months to show.',
  /** The balance chart for a screen reader: which accounts, over which months, and the newest total. */
  description: (accounts: string, months: string) => `Month-end balance of ${accounts}, ${months}, stacked, with the total as a line. `,
  atTheEnd: (month: string, total: string) => `At the end of ${month} the total was ${total}.`,
  soFar: (month: string, total: string) => `So far in ${month} the total was ${total}.`,
}

export const hr: Translation<typeof en> = {
  total: 'Svi računi u banci',
  totalLine: (amount) => `Ukupno na svim računima u banci ${amount}`,
  noMonths: 'Nema mjeseci za prikaz.',
  description: (accounts, months) => `Stanje na kraju mjeseca za ${accounts}, ${months}, naslagano, s ukupnim stanjem kao crtom. `,
  atTheEnd: (month, total) => `Na kraju ${monthCase(month, 'genitive')} ukupno stanje bilo je ${total}.`,
  soFar: (month, total) => `Dosad u ${monthCase(month, 'locative')} ukupno stanje je ${total}.`,
}

export const words = language === 'hr' ? hr : en
