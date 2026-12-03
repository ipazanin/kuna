import { COMPANY_ACCOUNTS_ROUTE } from './accounts/presentation/accountLinks'
import { withoutFilterKeys } from './filters/domain/filterQuery'
import { COMPANY_SORTING_ROUTE, ruleLink, SORTING_TABS } from './sorting/presentation/sortingLinks'
import type { MovedScreen } from '../../shared/app/appContribution'

const SETTINGS_ROUTE = '/company/settings'

/** The Labels screen, whose labels are now a tab of Sorting. Sorting reads no filters, so the old address's filter keys stay behind. */
const LABELS: MovedScreen = {
  path: '/company/labels',
  to: (query) => ({ path: COMPANY_SORTING_ROUTE, query: { ...withoutFilterKeys(query), tab: SORTING_TABS.labels } }),
}

/** Settings' Categories tab, whose categories are now the first tab of Sorting. Settings keeps its other tabs. */
const CATEGORIES_TAB: MovedScreen = {
  path: SETTINGS_ROUTE,
  tab: 'categories',
  to: ({ tab: _tab, ...query }) => ({ path: COMPANY_SORTING_ROUTE, query }),
}

/** Settings' Category rules tab, whose rules are now a tab of Sorting. A `?rule=` opens that rule's page. */
const CATEGORY_RULES_TAB: MovedScreen = {
  path: SETTINGS_ROUTE,
  tab: 'category-rules',
  to: ({ rule, ...query }) => (typeof rule === 'string' && rule !== '' ? ruleLink(rule) : { path: COMPANY_SORTING_ROUTE, query: { ...query, tab: SORTING_TABS.rules } }),
}

/** A rule marked on Sorting's Rules tab, which now has a page of its own. The Rules tab without a `?rule=` stays. */
const MARKED_RULE: MovedScreen = {
  path: COMPANY_SORTING_ROUTE,
  tab: SORTING_TABS.rules,
  carrying: 'rule',
  to: ({ rule }) => ruleLink(typeof rule === 'string' ? rule : ''),
}

/** Settings' Accounts tab, whose accounts are now a screen of their own with a page and a dialog for each. */
const ACCOUNTS_TAB: MovedScreen = {
  path: SETTINGS_ROUTE,
  tab: 'accounts',
  to: ({ tab: _tab, ...query }) => ({ path: COMPANY_ACCOUNTS_ROUTE, query }),
}

export const COMPANY_MOVED_SCREENS: readonly MovedScreen[] = [LABELS, CATEGORIES_TAB, CATEGORY_RULES_TAB, MARKED_RULE, ACCOUNTS_TAB]
