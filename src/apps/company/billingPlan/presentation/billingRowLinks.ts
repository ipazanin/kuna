import type { RouteLocationRaw } from 'vue-router'

import { keyOfRecordId, recordIdOf } from '../../../../shared/storage/domain/recordId'
import type { RecordId } from '../../../../shared/storage/domain/recordId'
import { COMPANY_INVOICING_ROUTE } from '../../invoicing/presentation/invoicingLinks'
import type { BillingItem } from '../../workbook/domain/billingPlan'
import { BILLING_RECORDS } from '../../workbook/domain/coreKinds'

/** One plan row's page, named by its id in `?row=`. */
export const COMPANY_BILLING_ROW_ROUTE = '/company/billing-row'

/** The page that adds a plan row. */
export const COMPANY_BILLING_ROW_NEW_ROUTE = '/company/billing-row/new'

/** The page that edits the plan row `?row=` names. */
export const COMPANY_BILLING_ROW_EDIT_ROUTE = '/company/billing-row/edit'

/** The Plan tab of Invoicing, on a year when one is given. */
export function planLink(year: number | null = null): RouteLocationRaw {
  return { path: COMPANY_INVOICING_ROUTE, query: year === null ? { tab: 'plan' } : { tab: 'plan', year: String(year) } }
}

/** A plan row's page. */
export function billingRowLink(row: Pick<BillingItem, 'id'>): RouteLocationRaw {
  return { path: COMPANY_BILLING_ROW_ROUTE, query: { row: keyOfRecordId(BILLING_RECORDS, row.id) } }
}

/** The page that adds a plan row. */
export function newBillingRowLink(): RouteLocationRaw {
  return { path: COMPANY_BILLING_ROW_NEW_ROUTE }
}

/** The page that edits a plan row. */
export function editBillingRowLink(row: Pick<BillingItem, 'id'>): RouteLocationRaw {
  return { path: COMPANY_BILLING_ROW_EDIT_ROUTE, query: { row: keyOfRecordId(BILLING_RECORDS, row.id) } }
}

/** The id of the plan row a page's `?row=` names, or null when it names none. */
export function billingRowIdNamed(key: unknown): RecordId | null {
  return typeof key === 'string' && key !== '' ? recordIdOf(BILLING_RECORDS, key) : null
}
