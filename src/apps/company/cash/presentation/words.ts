import { language } from '../../../../shared/text/language'
import type { EnglishForms, Translation } from '../../../../shared/text/translation'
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
  /** A short name as the note on cash quotes it. */
  quoted: (name: string) => `"${name}"`,
  /** Why cash leaves out the accounts of the quoted short names, each of which more than one account has. */
  outOfCash: (names: string): EnglishForms => ({
    one: `Cash on hand leaves out ${names}, since more than one account has that short name.`,
    other: `Cash on hand leaves out ${names}, since more than one account has each of those short names.`,
  }),
  renameOnAccounts: 'Rename one on Accounts',
}

export const hr: Translation<typeof en> = {
  total: 'Svi računi u banci',
  totalLine: (amount) => `Ukupno na svim računima u banci ${amount}`,
  noMonths: 'Nema mjeseci za prikaz.',
  description: (accounts, months) => `Stanje na kraju mjeseca za ${accounts}, ${months}, naslagano, s ukupnim stanjem kao crtom. `,
  atTheEnd: (month, total) => `Na kraju ${monthCase(month, 'genitive')} ukupno stanje bilo je ${total}.`,
  soFar: (month, total) => `Dosad u ${monthCase(month, 'locative')} ukupno stanje je ${total}.`,
  quoted: (name) => `„${name}”`,
  outOfCash: (names) => ({
    one: `Novac na računima ne uključuje ${names}, jer taj kratki naziv ima više računa.`,
    few: `Novac na računima ne uključuje ${names}, jer svaki od tih kratkih naziva ima više računa.`,
    other: `Novac na računima ne uključuje ${names}, jer svaki od tih kratkih naziva ima više računa.`,
  }),
  renameOnAccounts: 'Preimenuj jedan na Računima u banci',
}

export const words = language === 'hr' ? hr : en
