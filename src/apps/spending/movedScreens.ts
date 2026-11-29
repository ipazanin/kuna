import { SORTING_TABS, SPENDING_SETTINGS_ROUTE, SPENDING_SORTING_ROUTE } from './overview/presentation/spendingLinks'
import type { MovedScreen } from '../../shared/app/appContribution'

/** The Labels screen, whose labels are now a tab of Sorting. */
const LABELS: MovedScreen = { path: '/spending/labels', to: (query) => ({ path: SPENDING_SORTING_ROUTE, query: { ...query, tab: SORTING_TABS.labels } }) }

/** Settings' Rules tab, whose rules are now a tab of Sorting. Settings keeps its other tabs. */
const RULES_TAB: MovedScreen = {
  path: SPENDING_SETTINGS_ROUTE,
  tab: 'rules',
  to: (query) => ({ path: SPENDING_SORTING_ROUTE, query: { ...query, tab: SORTING_TABS.rules } }),
}

export const SPENDING_MOVED_SCREENS: readonly MovedScreen[] = [LABELS, RULES_TAB]
