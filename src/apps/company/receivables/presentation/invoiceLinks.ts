import type { RouteLocationRaw } from 'vue-router'

import { keyOfRecordId, recordIdOf } from '../../../../shared/storage/domain/recordId'
import type { RecordId } from '../../../../shared/storage/domain/recordId'
import { INVOICE_RECORDS, ITEM_RECORDS } from '../../workbook/domain/coreKinds'
import type { Invoice } from '../../workbook/domain/workbook'

/** One invoice's page, named by its key of client and number in `?invoice=`. */
export const COMPANY_INVOICE_ROUTE = '/company/invoice'

/** The page that adds an invoice made elsewhere. */
export const COMPANY_INVOICE_NEW_ROUTE = '/company/invoice/new'

/** The page that edits the invoice `?invoice=` names. */
export const COMPANY_INVOICE_EDIT_ROUTE = '/company/invoice/edit'

/** An invoice's page. */
export function invoiceLink(invoice: Pick<Invoice, 'id'>): RouteLocationRaw {
  return { path: COMPANY_INVOICE_ROUTE, query: { invoice: keyOfRecordId(INVOICE_RECORDS, invoice.id) } }
}

/** The page that edits an invoice, with the bank row's item `payment` ticked under Paid by when one is given, as Place opens it. */
export function editInvoiceLink(invoice: Pick<Invoice, 'id'>, payment: RecordId | null = null): RouteLocationRaw {
  return {
    path: COMPANY_INVOICE_EDIT_ROUTE,
    query: { invoice: keyOfRecordId(INVOICE_RECORDS, invoice.id), ...(payment === null ? {} : { payment: keyOfRecordId(ITEM_RECORDS, payment) }) },
  }
}

/** The page that adds an invoice, for `client` and paid by the bank row's item `payment` when they are given, as Place opens it. */
export function newInvoiceLink(start: { readonly client: string; readonly payment: RecordId } | null = null): RouteLocationRaw {
  return { path: COMPANY_INVOICE_NEW_ROUTE, query: start === null ? {} : { client: start.client, payment: keyOfRecordId(ITEM_RECORDS, start.payment) } }
}

/** The id of the invoice a page's `?invoice=` names, or null when it names none. */
export function invoiceIdNamed(key: unknown): RecordId | null {
  return typeof key === 'string' && key !== '' ? recordIdOf(INVOICE_RECORDS, key) : null
}

/** The invoice a page's `?invoice=` names, or null when the books hold none by that key. */
export function invoiceNamed(invoices: readonly Invoice[], key: unknown): Invoice | null {
  const id = invoiceIdNamed(key)
  return id === null ? null : (invoices.find((invoice) => invoice.id === id) ?? null)
}

/** The item of a bank row a page's `?payment=` names, or null when it names none. */
export function paymentNamed(key: unknown): RecordId | null {
  return typeof key === 'string' && key !== '' ? recordIdOf(ITEM_RECORDS, key) : null
}
