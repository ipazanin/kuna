import type { RouteLocationRaw } from 'vue-router'

import type { Label } from '../../../../shared/categorising/domain/labels'
import { keyOfRecordId, recordIdOf } from '../../../../shared/storage/domain/recordId'
import type { RecordId } from '../../../../shared/storage/domain/recordId'
import { LABEL_RECORDS, LEDGER_RECORDS } from '../../workbook/domain/coreKinds'
import type { Category, Transaction } from '../../workbook/domain/workbook'

/** Categories, labels and the rules that file under them, each on a tab of its own. */
export const COMPANY_SORTING_ROUTE = '/company/sorting'

/** The tabs of Sorting in `?tab=`, Categories first, which stays out of the address. */
export const SORTING_TABS = { categories: 'categories', labels: 'labels', rules: 'rules' } as const

/** The Categories tab of Sorting. */
export const CATEGORIES_LINK = COMPANY_SORTING_ROUTE

/** The Labels tab of Sorting. */
export const LABELS_LINK = `${COMPANY_SORTING_ROUTE}?tab=${SORTING_TABS.labels}` as const

/** One label's page, named by its bare id in `?label=`. */
export const COMPANY_LABEL_ROUTE = '/company/label'

/** The page that adds a label. */
export const COMPANY_LABEL_NEW_ROUTE = '/company/label/new'

/** The page that edits the label its bare id names in `?label=`. */
export const COMPANY_LABEL_EDIT_ROUTE = '/company/label/edit'

/** One category's page, named by its short name in `?category=`. */
export const COMPANY_CATEGORY_ROUTE = '/company/category'

/** The page that adds a category. */
export const COMPANY_CATEGORY_NEW_ROUTE = '/company/category/new'

/** The page that edits the category its short name names in `?category=`. */
export const COMPANY_CATEGORY_EDIT_ROUTE = '/company/category/edit'

/** The Rules tab of Sorting. */
export const RULES_LINK = `${COMPANY_SORTING_ROUTE}?tab=${SORTING_TABS.rules}` as const

/** One rule's page, named by its id in `?rule=`. */
export const COMPANY_RULE_ROUTE = '/company/rule'

/** The page that adds a rule, blank or drafted from the bank row `?row=` names or the rows the coverage group `?group=` names. */
export const COMPANY_RULE_NEW_ROUTE = '/company/rule/new'

/** The page that edits the rule its id names in `?rule=`. */
export const COMPANY_RULE_EDIT_ROUTE = '/company/rule/edit'

/** A rule's page, which names the rule by its id in `?rule=`. */
export function ruleLink(ruleId: string): RouteLocationRaw {
  return { path: COMPANY_RULE_ROUTE, query: { rule: ruleId } }
}

/** Where a new rule's draft starts: blank, from one bank row, or from the rows of a coverage group by the group's key. */
export type NewRuleFrom = { readonly row: Pick<Transaction, 'id'> } | { readonly group: string } | null

/** The page that adds a rule, drafted from what `from` names: a bank row by its ledger key in `?row=`, a coverage group by its key in `?group=`. */
export function newRuleLink(from: NewRuleFrom = null): RouteLocationRaw {
  if (from === null) return { path: COMPANY_RULE_NEW_ROUTE }
  return { path: COMPANY_RULE_NEW_ROUTE, query: 'row' in from ? { row: keyOfRecordId(LEDGER_RECORDS, from.row.id) } : { group: from.group } }
}

/** The page that edits a rule, by its id. */
export function editRuleLink(ruleId: string): RouteLocationRaw {
  return { path: COMPANY_RULE_EDIT_ROUTE, query: { rule: ruleId } }
}

/** The rule a page's `?rule=` names by its id in any case, or null when the books hold none by that id. */
export function ruleNamed<Named extends { readonly id: string }>(rules: readonly Named[], key: unknown): Named | null {
  return typeof key === 'string' && key !== '' ? (rules.find((rule) => rule.id.toLowerCase() === key.toLowerCase()) ?? null) : null
}

/** The Rules tab showing only the rules that file under the category, named by its short name in `?category=`. */
export function rulesIntoCategoryLink(slug: string): RouteLocationRaw {
  return { path: COMPANY_SORTING_ROUTE, query: { tab: SORTING_TABS.rules, category: slug } }
}

/** The Rules tab showing only the rules that put the label on, named by its bare id in `?label=`. */
export function rulesOfLabelLink(label: Pick<Label, 'id'>): RouteLocationRaw {
  return { path: COMPANY_SORTING_ROUTE, query: { tab: SORTING_TABS.rules, label: keyOfRecordId(LABEL_RECORDS, label.id) } }
}

/** A category's page, which names the category by its short name in `?category=`. */
export function categoryLink(slug: string): RouteLocationRaw {
  return { path: COMPANY_CATEGORY_ROUTE, query: { category: slug } }
}

/** The page that adds a category. */
export function newCategoryLink(): RouteLocationRaw {
  return { path: COMPANY_CATEGORY_NEW_ROUTE }
}

/** The page that edits a category, by its short name. */
export function editCategoryLink(slug: string): RouteLocationRaw {
  return { path: COMPANY_CATEGORY_EDIT_ROUTE, query: { category: slug } }
}

/** The category a page's `?category=` names by its short name, or null when the books hold none by that name. */
export function categoryNamed(categories: readonly Category[], key: unknown): Category | null {
  return typeof key === 'string' && key !== '' ? (categories.find((category) => category.slug === key) ?? null) : null
}

/** A label's page, which names the label by its bare id in `?label=`. */
export function labelLink(label: Pick<Label, 'id'>): RouteLocationRaw {
  return { path: COMPANY_LABEL_ROUTE, query: { label: keyOfRecordId(LABEL_RECORDS, label.id) } }
}

/** The page that adds a label. */
export function newLabelLink(): RouteLocationRaw {
  return { path: COMPANY_LABEL_NEW_ROUTE }
}

/** The page that edits a label, by its bare id. */
export function editLabelLink(label: Pick<Label, 'id'>): RouteLocationRaw {
  return { path: COMPANY_LABEL_EDIT_ROUTE, query: { label: keyOfRecordId(LABEL_RECORDS, label.id) } }
}

/** The label a page's `?label=` names, or null when the books hold none by that id. */
export function labelNamed(labels: readonly Label[], key: unknown): Label | null {
  const id = labelIdNamed(key)
  return id === null ? null : (labels.find((label) => label.id === id) ?? null)
}

/** The label id a page's `?label=` names, or null. */
export function labelIdNamed(key: unknown): RecordId | null {
  return typeof key === 'string' && key !== '' ? recordIdOf(LABEL_RECORDS, key) : null
}
