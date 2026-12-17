import type { LocationQueryRaw } from 'vue-router'

import type { YearTab } from '../../domain/yearChoice'

export const YEAR_ROUTE = '/company/year'

/** A tab of Year, keeping the `query` that already picks the year and what is compared. */
export function yearTabLink(tab: YearTab, query: LocationQueryRaw = {}): { readonly path: string; readonly query: LocationQueryRaw } {
  return { path: YEAR_ROUTE, query: { ...query, tab } }
}

/** The Assets tab of Year, with the register and the grants. */
export const ASSETS_LINK = yearTabLink('assets')

/** The Statements tab of Year, with the year-end konto rows. */
export const YEAR_STATEMENTS_LINK = yearTabLink('statements')

/** The Plan tab of Year. */
export const YEAR_PLAN_LINK = yearTabLink('plan')
