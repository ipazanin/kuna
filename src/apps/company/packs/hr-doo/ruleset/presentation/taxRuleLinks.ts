import type { RouteLocationRaw } from 'vue-router'

import type { MovedScreen } from '../../../../../../shared/app/appContribution'
import type { RuleId } from '../ruleset'

/** The Tax rules tab's value in `?tab=` on Settings. */
export const TAX_RULES_TAB = 'tax-rules'

/** The Tax rules tab of Company's Settings, which lists every rule. */
export const TAX_RULES_LINK = `/company/settings?tab=${TAX_RULES_TAB}` as const

/** One tax rule's page, named by its id in `?rule=`. */
export const COMPANY_TAX_RULE_ROUTE = '/company/tax-rule'

/** A tax rule's page, where a figure links to show the rule it rests on. */
export function ruleLink(ruleId: RuleId): RouteLocationRaw {
  return { path: COMPANY_TAX_RULE_ROUTE, query: { rule: ruleId } }
}

/** A rule an old link marked on Settings' Tax rules tab, which now has a page of its own. The tab without a `?rule=` stays. */
export const MARKED_TAX_RULE: MovedScreen = {
  path: '/company/settings',
  tab: TAX_RULES_TAB,
  carrying: 'rule',
  to: ({ rule }) => ({ path: COMPANY_TAX_RULE_ROUTE, query: { rule: typeof rule === 'string' ? rule : '' } }),
}
