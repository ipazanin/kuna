import type { RouteLocationRaw } from 'vue-router'

import { words } from './words'
import { entryOrigin } from '../domain/bankRows'
import { otherLeg } from '../domain/transfer'
import { sideOf } from '../../categories/domain/rowSide'
import { eventMembership } from '../../events/domain/eventMembership'
import { accountLink, entryLink, eventLink, labelLink, payeePageLink, transactionsLink } from '../../overview/presentation/spendingLinks'
import { payeeNamed, rowPayeeKey } from '../../payees/domain/payeeDirectory'
import { OPENING_PERIOD } from '../../payees/domain/payeePeriod'
import { words as spendingWords } from '../../words'
import type { EuroRow } from '../../rates/domain/euroRows'
import { sharedCostHomes } from '../../sharedCosts/presentation/sharedCostNames'
import { isTransferCategory } from '../../workbook/domain/category'
import type { Category } from '../../workbook/domain/category'
import type { SpendingBook } from '../../workbook/domain/readSpendingBook'
import type { TransactionItem } from '../../workbook/domain/transactionItem'
import { dayLabel } from '../../../../shared/calendar/dayLabel'
import { monthOf } from '../../../../shared/calendar/monthKey'
import { fold } from '../../../../shared/text/fold'
import { groupedIban } from '../../../../shared/text/iban'
import type { Fact, FactLink } from '../../../../shared/ui/FactGrid.vue'

/** A fact that names records, read as their names in a row and drawn as a link each. */
function linked(label: string, links: readonly FactLink[]): Fact {
  return { label, value: links.map((link) => link.text).join(', '), links }
}

/** The payee page of a row's payee and IBAN, named as that page names the payee. */
function payeeLinkOf(book: SpendingBook, payee: string, counterpartyIban = ''): FactLink {
  const key = rowPayeeKey(book, { payee, counterpartyIban })
  return { text: payeeNamed(book, key)?.name ?? payee, to: payeePageLink(key, OPENING_PERIOD) }
}

/** The page of a category: its entries over the month of the row, until a category has a page of its own. */
function categoryLinkOf(row: Pick<EuroRow, 'transaction'>, category: Category): FactLink {
  return { text: category.name, to: transactionsLink(monthOf(row.transaction.date), category) }
}

/** A part of a split entry's line on its page, which opens a record's page when it names one. */
export interface PartName {
  readonly text: string
  readonly to: RouteLocationRaw | null
}

/**
 * How a part of a split entry is named on its page, as `RowLines` names it in a list: its category, its shared cost or who it
 * counts under, and its note. The category and the payee each open their own page.
 */
export function partNames(book: SpendingBook, row: Pick<EuroRow, 'transaction'>, part: TransactionItem): readonly PartName[] {
  const category = book.categories.find((candidate) => candidate.id === part.category) ?? null
  const sharedCost = part.sharedCost === null ? undefined : sharedCostHomes(book).get(part.sharedCost)
  const payee = part.payee.trim()
  return [
    ...(category === null ? [] : [categoryLinkOf(row, category)]),
    ...(sharedCost !== undefined ? [{ text: sharedCost, to: null }] : payee === '' ? [] : [payeeLinkOf(book, payee)]),
    ...(part.note === '' ? [] : [{ text: part.note, to: null }]),
  ]
}

/** The labels a part carries and the event it is in, each opening its own page. */
export function partTags(
  book: Pick<SpendingBook, 'categories' | 'labels' | 'events'>,
  row: Pick<EuroRow, 'transaction'>,
  part: TransactionItem,
): { readonly labels: readonly FactLink[]; readonly event: FactLink | null } {
  const category = book.categories.find((candidate) => candidate.id === part.category) ?? null
  const eventId = eventMembership(book.events)(part, row.transaction.date, sideOf(category))
  const event = book.events.find((candidate) => candidate.id === eventId)
  return {
    labels: part.labels.flatMap((id) => book.labels.filter((label) => label.id === id)).map((label) => ({ text: label.name, to: labelLink(label) })),
    event: event === undefined ? null : { text: event.name, to: eventLink(event) },
  }
}

/** What an entry not split is filed as: its category, who it counts under, its shared cost, labels, event and note, each left out when blank. */
function wholeFacts(book: SpendingBook, row: EuroRow, part: TransactionItem): readonly Fact[] {
  const category = book.categories.find((candidate) => candidate.id === part.category) ?? null
  const sharedCost = part.sharedCost === null ? undefined : sharedCostHomes(book).get(part.sharedCost)
  const { labels, event } = partTags(book, row, part)
  return [
    ...(category === null
      ? [{ label: words.dialog.category, value: words.waitsOnReview }]
      : row.transaction.pair !== null && isTransferCategory(category)
        ? []
        : [linked(words.dialog.category, [categoryLinkOf(row, category)])]),
    ...(part.payee.trim() === '' ? [] : [linked(words.page.countsUnder, [payeeLinkOf(book, part.payee.trim())])]),
    ...(sharedCost === undefined ? [] : [{ label: words.page.sharedCost, value: sharedCost }]),
    ...(labels.length === 0 ? [] : [linked(words.dialog.labels, labels)]),
    ...(event === null ? [] : [linked(words.dialog.event, [event])]),
    ...(part.note === '' ? [] : [{ label: spendingWords.form.note, value: part.note, wide: true }]),
  ]
}

/**
 * What an entry's page lists of it: its day, account and payee, what an entry not split is filed as, the other leg of a move
 * between your accounts, where it came from and what the bank said of it, with the note and the bank's text last. Category,
 * payee, account, labels, event and the other leg each open their own page. A move between your accounts leaves out its
 * category, which the page's subtitle names, and the bank's text is left out where it only repeats the payee.
 */
export function entryFacts(book: SpendingBook, row: EuroRow): readonly Fact[] {
  const { transaction, account, items } = row
  const whole = items.length === 1 ? items[0]! : null
  const other = otherLeg(book.transactions, transaction)
  const otherAccount = other === null ? undefined : book.accounts.find((candidate) => candidate.id === other.account)
  const origin = entryOrigin(transaction)
  const facts: readonly Fact[] = [
    { label: words.page.day, value: dayLabel(transaction.date) },
    linked(words.dialog.account, [{ text: account.name, to: accountLink(account) }]),
    ...(transaction.payee.trim() === '' ? [] : [linked(words.page.payee, [payeeLinkOf(book, transaction.payee.trim(), transaction.counterpartyIban)])]),
    ...(other === null || otherAccount === undefined ? [] : [linked(transaction.amount < 0 ? words.page.movedTo : words.page.movedFrom, [{ text: otherAccount.name, to: entryLink(other) }])]),
    ...(whole === null ? [] : wholeFacts(book, row, whole)),
    { label: words.page.cameFrom, value: origin === 'file' && transaction.statement !== '' ? words.page.statement(transaction.statement) : words.page.origins[origin] },
    ...(transaction.counterpartyIban === '' ? [] : [{ label: words.page.iban, value: groupedIban(transaction.counterpartyIban) }]),
    ...(transaction.description === '' || fold(transaction.description) === fold(transaction.payee) ? [] : [{ label: words.page.bankText, value: transaction.description, wide: true }]),
  ]
  return [...facts.filter((fact) => fact.wide !== true), ...facts.filter((fact) => fact.wide === true)]
}
