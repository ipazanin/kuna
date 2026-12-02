import { dayLabel } from '../../../../shared/calendar/dayLabel'
import { parseMonthKey } from '../../../../shared/calendar/monthKey'
import { monthLabel } from '../../../../shared/calendar/monthLabel'
import { formatPlainAmount } from '../../../../shared/money/moneyFormat'
import { labelWords, numberText } from '../../../../shared/storage/domain/recordCodec'
import { textOf } from '../../../../shared/storage/domain/storedFields'
import type { StoredFields } from '../../../../shared/storage/domain/storedFields'
import { language } from '../../../../shared/text/language'
import type { Translation } from '../../../../shared/text/translation'
import type { PayeeProblem } from '../../payees/domain/payeeDetails'

// Croatian addresses the reader as vi, written lowercase inside a sentence. A field keeps its name as the file stores it, such as opened_on.
// An entry is unos, and a limit ograničenje.

/**
 * An entry as a write's message names it: its day and amount as the language writes them, and its payee, or the fields' text where
 * they hold neither. The amount has no currency sign, since the fields do not say which currency its account holds.
 */
function entryLabel(fields: StoredFields): string {
  const day = fields.date?.date ?? null
  const amount = fields.amount?.money ?? null
  return labelWords([day === null ? textOf(fields.date) : dayLabel(day), amount === null ? textOf(fields.amount) : formatPlainAmount(amount), textOf(fields.payee)])
}

/** The fields that hold the words a rule looks for, the payee's first, so a rule is named by what a person typed and never by a stored amount or key. */
const RULE_TEXT_FIELDS = ['payee_is', 'payee_contains', 'payee_starts_with', 'counterparty_contains', 'iban_is', 'counterparty_iban', 'description_contains', 'description_starts_with']

/** A rule as a write's message names it: the first words or IBAN it looks for. */
function ruleLabel(fields: StoredFields): string {
  const named = RULE_TEXT_FIELDS.map((name) => textOf(fields[name]).split('\n')[0] ?? '').find((text) => text !== '')
  return labelWords([named ?? ''])
}

export const en = {
  /** The words that name an entry, as its stored fields read. */
  entryLabel,
  /** The words that name a limit, as its stored fields read. */
  budgetLabel: (fields: StoredFields) => labelWords([textOf(fields.from), numberText(fields.amount)]),
  accountOfStatementRow: 'a row a statement brought stays on its account, since the next statement finds it there by its key',
  byHandOnBankAccount: (account: string) => `${account} takes the rows of that day from another source, so this row cannot go on it. Change where its rows come from on the account's edit page`,
  ruleLabel,
  /** The words that name a receipt, as its stored fields read. */
  receiptLabel: (fields: StoredFields) => labelWords([textOf(fields.issued_at), numberText(fields.total), textOf(fields.merchant)]),
  /** The words that name a part of an entry, as its stored fields read. */
  partLabel: (fields: StoredFields) => labelWords([textOf(fields.note), textOf(fields.text), textOf(fields.printed), numberText(fields.amount)]),
  payeeNoName: 'has no name',
  payeeNameTaken: (name: string, holder: string) => `another payee, ${holder}, is also called ${name}, so a row could not tell the two apart`,
  payeeNotAnIban: (iban: string) => `${iban} is not an IBAN`,
  payeeIbanTaken: (iban: string, holder: string) => `another payee, ${holder}, holds the IBAN ${iban} too`,
  payeeNotAnOib: (taxId: string) => `${taxId} has eleven digits but is not a valid OIB`,
  /** A payee write refused for a problem of the payee, named by its first name. */
  payeeRefused: (name: string, reason: string) => (name === '' ? `A payee ${reason}.` : `${name}: ${reason}.`),
  /** A write refused because the file keeps rows as files did before items, by what the file cannot keep. */
  beforeItems: (keeps: KeptAfterItems) => `A file from before items keeps no ${{ labels: 'labels', 'shared-cost': 'shared cost', event: 'event chosen by hand' }[keeps]}. Move it to items first.`,
  /** Each setting by the label its screen shows, which a change to it and any sentence naming it read. */
  settingLabels: {
    application: 'Enable Banking application ID',
    personPayees: 'Payees who are people',
    notInKuna: 'Bank accounts not in Kuna',
    keepMine: 'Accounts that keep their own bank and kind',
    instalmentsPutOff: 'Past instalments put off',
    companyRolesPutOff: 'Where payments from Company file, put off',
    companyPaymentsPutOff: 'Payments with Company put off',
    bankLink: (bank: string) => `${bank} link expiry`,
    bankFetched: (bank: string) => `Last answer from ${bank}`,
  },
}

export const hr: Translation<typeof en> = {
  entryLabel,
  budgetLabel: (fields) => labelWords([fields.from === undefined ? '' : monthLabelOf(textOf(fields.from)), numberText(fields.amount)]),
  accountOfStatementRow: 'stavka iz izvoda ostaje na svom računu jer je sljedeći izvod tamo pronalazi po ključu',
  byHandOnBankAccount: (account) => `${account} retke tog dana dobiva iz drugog izvora, pa ovaj redak ne može ići na njega. Izvor redaka promijenite na stranici za uređivanje računa`,
  ruleLabel,
  receiptLabel: (fields) => labelWords([textOf(fields.issued_at), numberText(fields.total), textOf(fields.merchant)]),
  partLabel: (fields) => labelWords([textOf(fields.note), textOf(fields.text), textOf(fields.printed), numberText(fields.amount)]),
  payeeNoName: 'nema naziv',
  payeeNameTaken: (name, holder) => `i drugi se primatelj ili platitelj, ${holder}, zove ${name}, pa ih redak ne bi razlikovao`,
  payeeNotAnIban: (iban) => `${iban} nije IBAN`,
  payeeIbanTaken: (iban, holder) => `i drugi primatelj ili platitelj, ${holder}, ima IBAN ${iban}`,
  payeeNotAnOib: (taxId) => `${taxId} ima jedanaest znamenki, ali nije valjan OIB`,
  payeeRefused: (name, reason) => (name === '' ? `Primatelj ili platitelj ${reason}.` : `${name}: ${reason}.`),
  beforeItems: (keeps) =>
    `Datoteka iz vremena prije dijelova unosa ne čuva ${{ labels: 'oznake', 'shared-cost': 'zajednički trošak', event: 'ručno odabran događaj' }[keeps]}. Najprije je prebacite na dijelove.`,
  settingLabels: {
    application: 'ID aplikacije Enable Banking',
    personPayees: 'Primatelji koji su osobe',
    notInKuna: 'Bankovni računi koji nisu u Kuni',
    keepMine: 'Računi koji zadržavaju svoju banku i vrstu',
    instalmentsPutOff: 'Odgođene prošle rate',
    companyRolesPutOff: 'Odgođeno pitanje kamo idu isplate iz Tvrtke',
    companyPaymentsPutOff: 'Odgođena plaćanja s Tvrtkom',
    bankLink: (bank) => `Istek veze s bankom ${bank}`,
    bankFetched: (bank) => `Zadnji odgovor banke ${bank}`,
  },
}

/** A stored month as Croatian names it, or the text as it is when it is no month. */
function monthLabelOf(text: string): string {
  const month = parseMonthKey(text)
  return month === null ? text : monthLabel(month)
}

export const words = language === 'hr' ? hr : en

/** What a file from before items cannot keep until it moves to items. */
export type KeptAfterItems = 'labels' | 'shared-cost' | 'event'

/** A payee's problem in the words of the file's problems, which a refused payee write says too, in the language on screen unless the chat's English is asked for. */
export function payeeReason(problem: PayeeProblem, said: typeof en = words): string {
  switch (problem.kind) {
    case 'no-name':
      return said.payeeNoName
    case 'name-taken':
      return said.payeeNameTaken(problem.name, problem.holder)
    case 'not-an-iban':
      return said.payeeNotAnIban(problem.iban)
    case 'iban-taken':
      return said.payeeIbanTaken(problem.iban, problem.holder)
    case 'not-an-oib':
      return said.payeeNotAnOib(problem.taxId)
  }
}
