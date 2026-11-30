import type { RouteLocationRaw } from 'vue-router'

import { yearOfMonth } from '../../../../shared/calendar/monthKey'
import type { MonthKey } from '../../../../shared/calendar/monthKey'
import { encodeFilters } from '../../filters/domain/filterQuery'
import { DEFAULT_FILTERS } from '../../filters/domain/filterState'

/** The clients editor on the Clients tab of Invoicing. */
export const CLIENTS_LINK: RouteLocationRaw = { path: '/company/invoicing', query: { tab: 'clients' } }

/** The billing and invoice terms below the clients, opened. */
export const TERMS_LINK: RouteLocationRaw = { path: '/company/invoicing', query: { tab: 'clients' }, hash: '#invoicing-terms' }

/** One month of the Plan tab's month by month list, opened and scrolled to. */
export function planMonthLink(month: MonthKey): RouteLocationRaw {
  return { path: '/company/invoicing', query: { tab: 'plan', year: String(yearOfMonth(month)), month }, hash: `#billing-month-${month}` }
}

/** The client's invoices on the Invoices tab, over every month, so an invoice of any year shows. */
export function clientInvoicesLink(client: string): RouteLocationRaw {
  return { path: '/company/invoicing', query: { tab: 'invoices', client, ...encodeFilters({ ...DEFAULT_FILTERS, period: { preset: 'all' } }, { explicitPeriod: true }) } }
}
