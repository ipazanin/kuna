import type { RouteLocationRaw } from 'vue-router'

import type { Label } from '../../../../shared/categorising/domain/labels'
import { keyOfRecordId, recordIdOf } from '../../../../shared/storage/domain/recordId'
import { encodeFilters } from '../../filters/domain/filterQuery'
import { DEFAULT_FILTERS } from '../../filters/domain/filterState'
import type { FilterState } from '../../filters/domain/filterState'
import { LEDGER_RECORDS } from '../../workbook/domain/coreKinds'
import type { Transaction } from '../../workbook/domain/workbook'

/** Every row of the ledger, under the filters. */
export const COMPANY_TRANSACTIONS_ROUTE = '/company/transactions'

/** One bank row, named by its ledger key in `?transaction=`. */
export const COMPANY_TRANSACTION_ROUTE = '/company/transaction'

/** The To review tab's value in `?tab=`. */
export const REVIEW_TAB = 'review'

/** The rows that wait for a person, on the To review tab of Transactions. A string, since a sync step's link takes one. */
export const REVIEW_LINK = `${COMPANY_TRANSACTIONS_ROUTE}?tab=${REVIEW_TAB}`

/** Every row of every month from the counterparty, by its identity's key, until a counterparty has a page of its own. */
export function counterpartyLink(key: string): RouteLocationRaw {
  return everyMonthLink({ counterparties: [key] })
}

/** Every row of every month in the category, until a category has a page of its own. */
export function categoryLink(slug: string): RouteLocationRaw {
  return everyMonthLink({ categories: [slug] })
}

function everyMonthLink(narrowing: Partial<FilterState>): RouteLocationRaw {
  return { path: COMPANY_TRANSACTIONS_ROUTE, query: encodeFilters({ ...DEFAULT_FILTERS, ...narrowing, period: { preset: 'all' } }, { explicitPeriod: true }) }
}

/** Every row of every month that carries the label, since a label spans any months and Company opens on the last twelve. */
export function labelLink(label: Pick<Label, 'id'>): RouteLocationRaw {
  return everyMonthLink({ labels: [label.id] })
}

/** The page of the bank row a listed row or part belongs to, since every part keeps its row's id. */
export function transactionLink(row: Pick<Transaction, 'id'>): RouteLocationRaw {
  return { path: COMPANY_TRANSACTION_ROUTE, query: { transaction: keyOfRecordId(LEDGER_RECORDS, row.id) } }
}

/** The bank row as booked that a page's `?transaction=` names, or null when the books hold none by that key. */
export function transactionNamed(rows: readonly Transaction[], key: unknown): Transaction | null {
  return typeof key === 'string' && key !== '' ? (rows.find((row) => row.id === recordIdOf(LEDGER_RECORDS, key)) ?? null) : null
}
