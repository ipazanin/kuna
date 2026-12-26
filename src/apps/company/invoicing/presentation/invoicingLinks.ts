import type { RouteLocationRaw } from 'vue-router'

import { yearOfMonth } from '../../../../shared/calendar/monthKey'
import type { MonthKey } from '../../../../shared/calendar/monthKey'
import { encodeFilters } from '../../filters/domain/filterQuery'
import { DEFAULT_FILTERS } from '../../filters/domain/filterState'
import { PICKED_FOR } from '../../../../shared/ui/heldPage'

/** Invoicing, whose tabs hold the invoices, the billing plan and the clients. */
export const COMPANY_INVOICING_ROUTE = '/company/invoicing'

/** The Invoices tab of Invoicing. */
export const INVOICES_LINK: RouteLocationRaw = { path: COMPANY_INVOICING_ROUTE, query: { tab: 'invoices' } }

/** The clients editor on the Clients tab of Invoicing. */
export const CLIENTS_LINK: RouteLocationRaw = { path: COMPANY_INVOICING_ROUTE, query: { tab: 'clients' } }

/** One client's page, named by its short name in `?client=`. */
export const COMPANY_CLIENT_ROUTE = '/company/client'

/** The page that adds a client. */
export const COMPANY_CLIENT_NEW_ROUTE = '/company/client/new'

/** The page that edits the client its short name names in `?client=`. */
export const COMPANY_CLIENT_EDIT_ROUTE = '/company/client/edit'

/** A client's page, by its short name. */
export function clientLink(slug: string): RouteLocationRaw {
  return { path: COMPANY_CLIENT_ROUTE, query: { client: slug } }
}

/** The page that adds a client, picked into the held page's field `pick` names on the way back. */
export function newClientLink(pick?: string): RouteLocationRaw {
  return { path: COMPANY_CLIENT_NEW_ROUTE, query: pick === undefined ? {} : { [PICKED_FOR]: pick } }
}

/** The page that edits a client, by its short name. */
export function editClientLink(slug: string): RouteLocationRaw {
  return { path: COMPANY_CLIENT_EDIT_ROUTE, query: { client: slug } }
}

/** The short name a page's `?client=` names, or null when it names none. */
export function clientSlugNamed(key: unknown): string | null {
  return typeof key === 'string' && key !== '' ? key : null
}

/** The billing and invoice terms below the clients, opened. */
export const TERMS_LINK: RouteLocationRaw = { path: COMPANY_INVOICING_ROUTE, query: { tab: 'clients' }, hash: '#invoicing-terms' }

/** One month of the Plan tab's month by month list, opened and scrolled to. */
export function planMonthLink(month: MonthKey): RouteLocationRaw {
  return { path: COMPANY_INVOICING_ROUTE, query: { tab: 'plan', year: String(yearOfMonth(month)), month }, hash: `#billing-month-${month}` }
}

/** The client's invoices on the Invoices tab, over every month, so an invoice of any year shows. */
export function clientInvoicesLink(client: string): RouteLocationRaw {
  return { path: COMPANY_INVOICING_ROUTE, query: { tab: 'invoices', client, ...encodeFilters({ ...DEFAULT_FILTERS, period: { preset: 'all' } }, { explicitPeriod: true }) } }
}
