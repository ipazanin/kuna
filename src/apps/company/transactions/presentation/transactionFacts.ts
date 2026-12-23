import { words } from './words'
import { REVIEW_LINK } from './transactionsLinks'
import { counterpartyLink } from '../../counterparties/presentation/counterpartyLinks'
import { categoryLink, labelLink } from '../../sorting/presentation/sortingLinks'
import { accountLink } from '../../accounts/presentation/accountLinks'
import { invoiceLink } from '../../receivables/presentation/invoiceLinks'
import type { PackRowRecord } from '../../packs/packContribution'
import { installedPack } from '../../packs/packContribution'
import { invoicesPaidBy, receivablesOf } from '../../receivables/domain/invoiceMatching'
import { ledgerRowOrigin } from '../../workbook/domain/accountSources'
import { counterpartyIdentity, counterpartyReadingOf } from '../../counterparties/domain/counterpartyIdentity'
import type { DisplayNames } from '../../workbook/domain/displayName'
import { needsReview } from '../../workbook/domain/needsReview'
import { itemIdOfRow } from '../../workbook/domain/splits'
import type { Transaction, Workbook } from '../../workbook/domain/workbook'
import { dayLabel } from '../../../../shared/calendar/dayLabel'
import { formatMoney } from '../../../../shared/money/moneyFormat'
import { fold } from '../../../../shared/text/fold'
import { groupedIban } from '../../../../shared/text/iban'
import type { Fact, FactLink } from '../../../../shared/ui/FactGrid.vue'

/** A fact that names records, read as their names in a row and drawn as a link each. */
function linked(label: string, links: readonly FactLink[]): Fact {
  return { label, value: links.map((link) => link.text).join(', '), links }
}

/** The row's counterparty, opening its page: a merged one by its name, else as the row writes it. */
function counterpartyFact(workbook: Workbook, row: Transaction): Fact {
  const identity = counterpartyIdentity(row, counterpartyReadingOf(workbook))
  return linked(words.page.counterparty, [{ text: identity.merged?.names[0] ?? row.counterparty, to: counterpartyLink(identity.key) }])
}

/** What a row not split is filed as: its category, or a link to To review for a row waiting with none, the category's tax class and the labels it carries. */
function filedFacts(workbook: Workbook, row: Transaction, names: DisplayNames, on: Transaction['date']): readonly Fact[] {
  const category = workbook.categories.find((candidate) => candidate.slug === row.category)
  const taxClass = category === undefined ? undefined : (installedPack().workbook?.categoryClasses ?? []).find((held) => category.roles.includes(held.role))
  const className = taxClass === undefined ? null : (installedPack().categoryClassHelp(taxClass.role, on)?.name ?? null)
  const labels = (workbook.itemLabels.get(itemIdOfRow(row)) ?? []).flatMap((id) => workbook.labels.filter((label) => label.id === id))
  return [
    row.category === ''
      ? needsReview(row)
        ? linked(words.page.category, [{ text: words.page.waits, to: REVIEW_LINK }])
        : { label: words.page.category, value: words.noCategory }
      : linked(words.page.category, [{ text: names.category(row.category), to: categoryLink(row.category) }]),
    ...(className === null ? [] : [{ label: words.page.taxClass, value: className }]),
    ...(labels.length === 0
      ? []
      : [
          linked(
            words.page.labels,
            labels.map((label) => ({ text: label.name, to: labelLink(label) })),
          ),
        ]),
  ]
}

/** Each invoice the row pays, opening its page, with what the row pays of it. One fact each, so a phone's links never share a line. */
function paidInvoices(booked: Workbook, row: Transaction): readonly Fact[] {
  return invoicesPaidBy(receivablesOf(booked), row).map(({ invoice, amount }) => ({
    ...linked(words.page.pays, [{ text: words.page.invoice(invoice.number), to: invoiceLink(invoice) }]),
    caption: formatMoney(amount),
  }))
}

/**
 * What a bank row's page lists of it: its day, account and counterparty, what a row not split is filed as, the invoices and the
 * pack's records it pays, the balance after it, where it came from and what the bank said of it, with the bank's text last. The
 * account, the counterparty, the category and a label open their pages. The bank's text is left out where it only repeats the
 * counterparty.
 */
export function transactionFacts(workbook: Workbook, booked: Workbook, row: Transaction, split: boolean, names: DisplayNames): readonly Fact[] {
  const account = workbook.accounts.find((candidate) => candidate.slug === row.account)
  const origin = ledgerRowOrigin(row, account?.sources ?? [])
  const records: readonly PackRowRecord[] = installedPack().rowRecords(booked, row)
  const facts: readonly Fact[] = [
    { label: words.page.day, value: dayLabel(row.date) },
    linked(words.page.account, [{ text: names.account(row.account), to: accountLink(row.account) }]),
    ...(row.counterparty === '' ? [] : [counterpartyFact(workbook, row)]),
    ...(split ? [] : filedFacts(workbook, row, names, row.date)),
    ...paidInvoices(booked, row),
    ...records.map((record) => ({ ...linked(record.label, [{ text: record.name, to: record.to }]), ...(record.amount === undefined ? {} : { caption: formatMoney(record.amount) }) })),
    { label: words.page.balance, amount: { cents: row.balance, tone: 'balance' } },
    { label: words.page.cameFrom, value: words.page.origins[origin], ...(row.statement === '' ? {} : { caption: words.page.statement(row.statement) }) },
    ...(row.reference === '' ? [] : [{ label: words.page.reference, value: row.reference }]),
    ...(row.counterpartyIban === '' ? [] : [{ label: words.page.iban, value: groupedIban(row.counterpartyIban) }]),
    ...(row.description === '' || fold(row.description) === fold(row.counterparty) ? [] : [{ label: words.page.bankText, value: row.description, wide: true }]),
  ]
  return [...facts.filter((fact) => fact.wide !== true), ...facts.filter((fact) => fact.wide === true)]
}
