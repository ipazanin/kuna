import type { RouteLocationRaw } from 'vue-router'

import { keyOfRecordId, recordIdOf } from '../../../../../shared/storage/domain/recordId'
import type { RecordId } from '../../../../../shared/storage/domain/recordId'
import { ITEM_RECORDS } from '../../../workbook/domain/coreKinds'
import { itemIdOfRow } from '../../../workbook/domain/splits'
import type { OwnerAdvance, Transaction } from '../../../workbook/domain/workbook'
import { OWNER_ADVANCE_RECORDS } from '../domain/hrDooKinds'

export const OWNER_ROUTE = '/company/owner'

/** The Who owes whom tab of Owner, which lists the loans to the owner and the costs the owner paid. */
export const OWED_LINK: RouteLocationRaw = { path: OWNER_ROUTE, query: { tab: 'owed' } }

/** One cost the owner paid privately, named by its bare id in `?advance=`. */
export const COMPANY_ADVANCE_ROUTE = '/company/advance'

/** The page that adds a cost the owner paid. */
export const COMPANY_ADVANCE_NEW_ROUTE = '/company/advance/new'

/** The page that edits the cost `?advance=` names. */
export const COMPANY_ADVANCE_EDIT_ROUTE = '/company/advance/edit'

/** One loan to the owner, named by the item of its loan-out row in `?loan=`, since a loan may be one part of a split row. */
export const COMPANY_LOAN_ROUTE = '/company/loan'

/** An advance's page. */
export function advanceLink(advance: Pick<OwnerAdvance, 'id'>): RouteLocationRaw {
  return { path: COMPANY_ADVANCE_ROUTE, query: { advance: keyOfRecordId(OWNER_ADVANCE_RECORDS, advance.id) } }
}

/** The page that edits an advance. */
export function editAdvanceLink(advance: Pick<OwnerAdvance, 'id'>): RouteLocationRaw {
  return { path: COMPANY_ADVANCE_EDIT_ROUTE, query: { advance: keyOfRecordId(OWNER_ADVANCE_RECORDS, advance.id) } }
}

/** The page that adds an advance, as the cost the payment to the owner with the item `payment` paid back when one is given. */
export function newAdvanceLink(payment: RecordId | null = null): RouteLocationRaw {
  return { path: COMPANY_ADVANCE_NEW_ROUTE, query: payment === null ? {} : { payment: keyOfRecordId(ITEM_RECORDS, payment) } }
}

/** The id of the advance a page's `?advance=` names, or null when it names none. */
export function advanceIdNamed(key: unknown): RecordId | null {
  return typeof key === 'string' && key !== '' ? recordIdOf(OWNER_ADVANCE_RECORDS, key) : null
}

/** A loan's page, by its loan-out row as booked. */
export function loanLink(row: Pick<Transaction, 'id' | 'rowId' | 'split'>): RouteLocationRaw {
  return { path: COMPANY_LOAN_ROUTE, query: { loan: keyOfRecordId(ITEM_RECORDS, itemIdOfRow(row)) } }
}

/** The item a page's `?loan=` or `?payment=` names, or null when it names none. */
export function itemNamed(key: unknown): RecordId | null {
  return typeof key === 'string' && key !== '' ? recordIdOf(ITEM_RECORDS, key) : null
}
