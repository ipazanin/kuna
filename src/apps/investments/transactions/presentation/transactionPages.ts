import type { LocationQuery, RouteLocationRaw } from 'vue-router'

import { TRANSACTION_KINDS } from '../domain/listedTransactions'
import type { TransactionRecord } from '../domain/listedTransactions'
import { HAPPENINGS, keyOf } from '../domain/transactionDraft'
import type { Happening } from '../domain/transactionDraft'
import type { Instrument } from '../../workbook/domain/instrument'
import { INSTRUMENT_RECORDS } from '../../workbook/domain/investmentKinds'
import { keyOfRecordId, recordIdOf } from '../../../../shared/storage/domain/recordId'
import type { RecordId } from '../../../../shared/storage/domain/recordId'

/** A transaction's page, which names the record by its kind and its bare UUID, such as `?trade=`. */
export const TRANSACTION_ROUTE = '/investments/transaction'
/** The page that adds a transaction. */
export const TRANSACTION_NEW_ROUTE = '/investments/transaction/new'
/** The page that edits the transaction its query names, as its page does. */
export const TRANSACTION_EDIT_ROUTE = '/investments/transaction/edit'

/** The query key of a new transaction's add page that marks a holding already held, written with the deposit that paid for it. */
const ALREADY_HELD = 'held'

function recordQuery(entry: TransactionRecord): Record<string, string> {
  return { [entry.kind]: keyOf(entry) }
}

/** A transaction's page. */
export function transactionLink(entry: TransactionRecord): RouteLocationRaw {
  return { path: TRANSACTION_ROUTE, query: recordQuery(entry) }
}

/** The page that edits a transaction. */
export function editTransactionLink(entry: TransactionRecord): RouteLocationRaw {
  return { path: TRANSACTION_EDIT_ROUTE, query: recordQuery(entry) }
}

/** Where a new transaction starts: what happened and its holding, or a buy of something already held. */
export interface NewTransaction {
  readonly happened?: Happening
  readonly instrument?: Pick<Instrument, 'id'>
  readonly alreadyHeld?: boolean
}

/** The page that adds a transaction, starting as asked. */
export function newTransactionLink(start: NewTransaction = {}): RouteLocationRaw {
  return {
    path: TRANSACTION_NEW_ROUTE,
    query: {
      ...(start.happened === undefined ? {} : { happened: start.happened }),
      ...(start.instrument === undefined ? {} : { instrument: keyOfRecordId(INSTRUMENT_RECORDS, start.instrument.id) }),
      ...(start.alreadyHeld === true ? { [ALREADY_HELD]: '1' } : {}),
    },
  }
}

/** Where the add page's query says a new transaction starts. */
export function newTransactionOf(query: LocationQuery): { readonly happened: Happening | undefined; readonly instrument: RecordId | null; readonly alreadyHeld: boolean } {
  const { happened, instrument } = query
  return {
    happened: HAPPENINGS.find((known) => known === happened),
    instrument: typeof instrument === 'string' && instrument !== '' ? recordIdOf(INSTRUMENT_RECORDS, instrument) : null,
    alreadyHeld: query[ALREADY_HELD] === '1',
  }
}

/** The record the page's query names by its kind and bare UUID, or null when the file has none by that id. */
export function transactionNamed<Entry extends TransactionRecord>(records: readonly Entry[], query: LocationQuery): Entry | null {
  const kind = TRANSACTION_KINDS.find((candidate) => typeof query[candidate] === 'string')
  if (kind === undefined) return null
  return records.find((entry) => entry.kind === kind && keyOf(entry) === query[kind]) ?? null
}
