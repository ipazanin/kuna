import type { Workbook } from '../../workbook/domain/workbook'
import { withRemoved } from '../../../../shared/app/cardRecords'

/**
 * The books a card names records from: as its steps leave them, so a label or category an earlier step adds reads by its name,
 * with each record a step removes as it was, so a removal still reads by name too. `packRecords` does the same for the pack's records.
 */
export function namingBooks(before: Workbook, after: Workbook, packRecords: ((before: Workbook, after: Workbook) => Workbook) | null): Workbook {
  const named: Workbook = {
    ...after,
    transactions: withRemoved(after.transactions, before.transactions, (transaction) => transaction.id),
    categories: withRemoved(after.categories, before.categories, (category) => category.slug),
    accounts: withRemoved(after.accounts, before.accounts, (account) => account.slug),
    labels: withRemoved(after.labels, before.labels, (label) => label.id),
    clients: withRemoved(after.clients, before.clients, (client) => client.slug),
    invoices: withRemoved(after.invoices, before.invoices, (invoice) => invoice.id),
  }
  return packRecords === null ? named : packRecords(before, named)
}
