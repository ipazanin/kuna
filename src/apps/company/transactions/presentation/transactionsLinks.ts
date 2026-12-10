import type { RouteLocationRaw } from 'vue-router'

import type { MonthKey } from '../../../../shared/calendar/monthKey'
import { keyOfRecordId, recordIdOf } from '../../../../shared/storage/domain/recordId'
import { monthPeriod } from '../../filters/domain/drillTarget'
import { encodeFilters } from '../../filters/domain/filterQuery'
import { DEFAULT_FILTERS } from '../../filters/domain/filterState'
import type { FilterState } from '../../filters/domain/filterState'
import { LEDGER_RECORDS } from '../../workbook/domain/coreKinds'
import type { Transaction } from '../../workbook/domain/workbook'
import { installedPack } from '../../packs/packContribution'
import type { ListedRow } from '../domain/listedRows'

/** Every row of the ledger, under the filters. */
export const COMPANY_TRANSACTIONS_ROUTE = '/company/transactions'

/** One bank row, named by its ledger key in `?transaction=`. */
export const COMPANY_TRANSACTION_ROUTE = '/company/transaction'

/** The page that splits a bank row, or edits its parts, named by its ledger key in `?transaction=`. */
export const COMPANY_TRANSACTION_SPLIT_ROUTE = '/company/transaction/split'

/** The To review tab's value in `?tab=`. */
export const REVIEW_TAB = 'review'

/** The rows that wait for a person, on the To review tab of Transactions. A string, since a sync step's link takes one. */
export const REVIEW_LINK = `${COMPANY_TRANSACTIONS_ROUTE}?tab=${REVIEW_TAB}`

/** The page of the bank row a listed row or part belongs to, since every part keeps its row's id. */
export function transactionLink(row: Pick<Transaction, 'id'>): RouteLocationRaw {
  return { path: COMPANY_TRANSACTION_ROUTE, query: { transaction: keyOfRecordId(LEDGER_RECORDS, row.id) } }
}

/** Transactions over one month, narrowed to a category or a label, which that month on the category's or the label's page opens. */
export function monthRowsLink(month: MonthKey, narrowed: Pick<FilterState, 'categories'> | Pick<FilterState, 'labels'>): RouteLocationRaw {
  return { path: COMPANY_TRANSACTIONS_ROUTE, query: encodeFilters({ ...DEFAULT_FILTERS, ...narrowed, period: monthPeriod(month) }, { explicitPeriod: true }) }
}

/** Transactions over every month, searched for the text, which stands in for a record that has no page, such as a card merchant. */
export function rowsFoundLink(text: string): RouteLocationRaw {
  return { path: COMPANY_TRANSACTIONS_ROUTE, query: encodeFilters({ ...DEFAULT_FILTERS, period: { preset: 'all' }, text }, { explicitPeriod: true }) }
}

/** The page a listed row or part opens: its bank row's, or for a cost the owner paid its own, which only the pack keeps. */
export function listedRowLink(row: ListedRow): RouteLocationRaw | null {
  return row.kind === 'bank' ? transactionLink(row) : installedPack().ownerAdvanceLink(row.advance)
}

/** The page that splits a bank row, or edits its parts. */
export function splitLink(row: Pick<Transaction, 'id'>): RouteLocationRaw {
  return { path: COMPANY_TRANSACTION_SPLIT_ROUTE, query: { transaction: keyOfRecordId(LEDGER_RECORDS, row.id) } }
}

/** The bank row as booked that a page's `?transaction=` names, or null when the books hold none by that key. */
export function transactionNamed(rows: readonly Transaction[], key: unknown): Transaction | null {
  return typeof key === 'string' && key !== '' ? (rows.find((row) => row.id === recordIdOf(LEDGER_RECORDS, key)) ?? null) : null
}
