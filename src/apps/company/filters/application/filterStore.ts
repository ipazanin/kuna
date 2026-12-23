import { readonly, shallowRef } from 'vue'
import type { DeepReadonly, Ref } from 'vue'
import { useRouter } from 'vue-router'
import type { RouteLocationNormalizedLoaded, RouteLocationRaw, Router } from 'vue-router'

import { counterpartyReadingOf } from '../../counterparties/domain/counterpartyIdentity'
import { useWorkbook } from '../../workbook/application/workbookStore'
import { applyDrill } from '../domain/drillTarget'
import type { DrillTarget } from '../domain/drillTarget'
import { decodeFilters, encodeFilters, hasFilterKeys, withoutFilterKeys } from '../domain/filterQuery'
import { DEFAULT_FILTERS } from '../domain/filterState'
import type { FilterState } from '../domain/filterState'

// One filter state for the whole app, mirrored into the route query so every view is linkable.
const filters = shallowRef<FilterState>(DEFAULT_FILTERS)
let boundRouter: Router | null = null
let unbind: (() => void) | null = null

export interface FilterStore {
  readonly filters: DeepReadonly<Ref<FilterState>>
  setFilters(next: FilterState): Promise<void>
  /** Where a figure's drill leads, for a link. Null when no row is behind the figure. */
  drillLocation(drill: DrillTarget): RouteLocationRaw | null
}

/**
 * The company's screens that no period changes: onboarding, Settings, Sorting, the accounts list, a tax rule's page, a transaction's page with its split page,
 * a counterparty's page and a loan to the owner's. Also the pages of a category, a label, a sorting rule, an account, an import recipe, a client, a billing plan row, an invoice,
 * an owner advance, an employee, an asset and a grant, each with the pages that add and edit one.
 */
const WITHOUT_FILTERS: ReadonlySet<string> = new Set([
  '/company/start',
  '/company/settings',
  '/company/sorting',
  '/company/category',
  '/company/category/new',
  '/company/category/edit',
  '/company/label',
  '/company/label/new',
  '/company/label/edit',
  '/company/rule',
  '/company/rule/new',
  '/company/rule/edit',
  '/company/tax-rule',
  '/company/accounts',
  '/company/account',
  '/company/account/new',
  '/company/account/edit',
  '/company/transaction',
  '/company/transaction/split',
  '/company/recipe',
  '/company/recipe/new',
  '/company/recipe/edit',
  '/company/counterparty',
  '/company/client',
  '/company/client/new',
  '/company/client/edit',
  '/company/billing-row',
  '/company/billing-row/new',
  '/company/billing-row/edit',
  '/company/invoice',
  '/company/invoice/new',
  '/company/invoice/edit',
  '/company/advance',
  '/company/advance/new',
  '/company/advance/edit',
  '/company/loan',
  '/company/employee',
  '/company/employee/new',
  '/company/employee/edit',
  '/company/asset',
  '/company/asset/new',
  '/company/asset/edit',
  '/company/grant',
  '/company/grant/new',
  '/company/grant/edit',
])

/** The company's screens carry the filters in their address, all but the ones no period changes. */
function carriesFilters(path: string): boolean {
  return (path === '/company' || path.startsWith('/company/')) && !WITHOUT_FILTERS.has(path)
}

/**
 * Keeps the filter state and the query of the company's screens in step. A query with filter keys
 * sets the state. A navigation without any, such as a plain nav link, keeps the state and writes it
 * back into the query, so the filters survive moving between screens. Returns the function that undoes it.
 */
export function bindFiltersToRouter(router: Router): () => void {
  unbind?.()
  boundRouter = router
  const follow = (route: RouteLocationNormalizedLoaded): void => {
    if (!carriesFilters(route.path)) {
      return
    }
    if (hasFilterKeys(route.query)) {
      filters.value = decodeFilters(route.query)
      return
    }
    const encoded = encodeFilters(filters.value)
    if (Object.keys(encoded).length > 0) {
      void router.replace({ query: { ...route.query, ...encoded }, hash: route.hash })
    }
  }
  follow(router.currentRoute.value)
  const stop = router.afterEach((to) => follow(to))
  unbind = () => {
    stop()
    boundRouter = null
    unbind = null
  }
  return unbind
}

/** The shared filter state. The first call from a component binds it to that app's router. */
export function useFilters(): FilterStore {
  if (boundRouter === null) {
    bindFiltersToRouter(useRouter())
  }
  return {
    filters: readonly(filters),
    setFilters,
    drillLocation,
  }
}

async function setFilters(next: FilterState): Promise<void> {
  filters.value = next
  const router = requireRouter()
  await router.replace({ query: queryFor(router, next) })
}

/** Before the books are read no counterparty is merged, so each key reads under itself. */
const BOOKS_NOT_READ = { settings: { cardSettlementIbans: [] }, counterparties: [] }

/**
 * Transactions with the narrowed filters in its query. The period is always written out, so
 * following the link sets the filters even where they come out at their defaults. The tab of the
 * page the drill starts from never carries over, so Transactions opens on its rows.
 */
function drillLocation(drill: DrillTarget): RouteLocationRaw | null {
  const books = useWorkbook().state.workbook ?? BOOKS_NOT_READ
  const narrowed = applyDrill(filters.value, drill.filters, counterpartyReadingOf(books))
  if (narrowed === null) {
    return null
  }
  const { tab: _sourceTab, ...query } = queryFor(requireRouter(), narrowed, { explicitPeriod: true })
  return { path: '/company/transactions', query }
}

function queryFor(router: Router, state: FilterState, options: { explicitPeriod?: boolean } = {}): Record<string, string | string[]> {
  const kept = withoutFilterKeys(router.currentRoute.value.query)
  const others = Object.fromEntries(Object.entries(kept).flatMap(([key, value]) => (typeof value === 'string' ? [[key, value]] : [])))
  return { ...others, ...encodeFilters(state, options) }
}

function requireRouter(): Router {
  if (boundRouter === null) {
    throw new Error('The filters are not bound to a router. Call useFilters() from a component first.')
  }
  return boundRouter
}
