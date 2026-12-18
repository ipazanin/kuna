import type { LocationQuery, RouteLocationRaw } from 'vue-router'
import type { Label } from '../../../../shared/categorising/domain/labels'

import { ACCOUNT_KINDS, SPENDING_SOURCES } from '../../workbook/domain/account'
import type { Account, AccountKind, SpendingSource } from '../../workbook/domain/account'
import type { Category } from '../../workbook/domain/category'
import type { SpendingEvent } from '../../workbook/domain/event'
import type { SharedCost } from '../../workbook/domain/sharedCost'
import type { Shortcut } from '../../workbook/domain/shortcut'
import type { SpendingRule } from '../../workbook/domain/spendingRule'
import { SOMEONE_ELSE_PAID } from '../../workbook/domain/transaction'
import type { Transaction } from '../../workbook/domain/transaction'
import { OPENING_PERIOD, PAYEE_PERIODS } from '../../payees/domain/payeePeriod'
import type { PayeePeriod } from '../../payees/domain/payeePeriod'
import {
  ACCOUNT_RECORDS,
  CATEGORY_RECORDS,
  EVENT_RECORDS,
  LABEL_RECORDS,
  RECIPE_RECORDS,
  RULE_RECORDS,
  SHARED_COST_RECORDS,
  SHORTCUT_RECORDS,
  TRANSACTION_RECORDS,
} from '../../workbook/domain/spendingKinds'
import type { SavedRecipe } from '../../../../shared/recipes/domain/savedRecipe'
import { parseCivilDate } from '../../../../shared/calendar/civilDate'
import type { CivilDate } from '../../../../shared/calendar/civilDate'
import { CURRENCY_CODES } from '../../../../shared/money/currencyCode'
import type { CurrencyCode } from '../../../../shared/money/currencyCode'
import type { DateRange } from '../../../../shared/calendar/dateRange'
import { monthOf, parseMonthKey } from '../../../../shared/calendar/monthKey'
import type { MonthKey } from '../../../../shared/calendar/monthKey'
import { keyOfRecordId, recordIdOf } from '../../../../shared/storage/domain/recordId'
import type { RecordId } from '../../../../shared/storage/domain/recordId'

export const SPENDING_OVERVIEW_ROUTE = '/spending'
/** The Spending first run, with its step in the query. */
export const SPENDING_START_ROUTE = '/spending/start'
export const SPENDING_TRANSACTIONS_ROUTE = '/spending/transactions'
/** One entry's page, named by its bare UUID in `?entry=`. */
export const SPENDING_ENTRY_ROUTE = '/spending/transaction'
/** The page that adds an entry. */
export const SPENDING_ENTRY_NEW_ROUTE = '/spending/transaction/new'
/** The page that edits the entry its bare UUID names in `?entry=`. */
export const SPENDING_ENTRY_EDIT_ROUTE = '/spending/transaction/edit'
/** One shared cost's page, named by its bare UUID in `?cost=`. */
export const SPENDING_SHARED_COST_ROUTE = '/spending/shared-cost'
/** The page that makes a shared cost of the entries whose bare UUIDs `?entries=` names, joined by commas. */
export const SPENDING_SHARED_COST_NEW_ROUTE = '/spending/shared-cost/new'
/** The page that edits the shared cost its bare UUID names in `?cost=`. */
export const SPENDING_SHARED_COST_EDIT_ROUTE = '/spending/shared-cost/edit'
/** Every quick add in the order of its button. */
export const SPENDING_QUICK_ADDS_ROUTE = '/spending/quick-adds'
/** One quick add's page, named by its bare UUID in `?quick-add=`. */
export const SPENDING_QUICK_ADD_ROUTE = '/spending/quick-add'
/** The page that makes a quick add. */
export const SPENDING_QUICK_ADD_NEW_ROUTE = '/spending/quick-add/new'
/** The page that edits the quick add its bare UUID names in `?quick-add=`. */
export const SPENDING_QUICK_ADD_EDIT_ROUTE = '/spending/quick-add/edit'
/** The To review tab's value in `?tab=`. */
export const SPENDING_REVIEW_TAB = 'review'
/** The rows that wait for you, on the To review tab of Entries. */
export const SPENDING_REVIEW_LINK = `${SPENDING_TRANSACTIONS_ROUTE}?tab=${SPENDING_REVIEW_TAB}`
/** The statement import, on the Import tab of Entries. */
export const SPENDING_IMPORT_LINK = `${SPENDING_TRANSACTIONS_ROUTE}?tab=import`
/** One statement recipe's page, named by its bare UUID in `?recipe=`. */
export const SPENDING_RECIPE_ROUTE = '/spending/recipe'
/** The page that adds a statement recipe, with `?from=import` when Import opened it. */
export const SPENDING_RECIPE_NEW_ROUTE = '/spending/recipe/new'
/** The page that edits the statement recipe its bare UUID names in `?recipe=`, with `?from=import` when Import opened it. */
export const SPENDING_RECIPE_EDIT_ROUTE = '/spending/recipe/edit'
const FROM_IMPORT = 'import'
export const SPENDING_BUDGETS_ROUTE = '/spending/budgets'
/** The page of one category's limit, named by the category's bare UUID in `?category=`. */
export const SPENDING_LIMIT_ROUTE = '/spending/limit'
/** The page that sets a limit, on the category `?category=` names when it names one, from the month in `?month=`. */
export const SPENDING_LIMIT_NEW_ROUTE = '/spending/limit/new'
/** The page that changes the limit of the category its bare UUID names in `?category=`, from the month in `?month=`. */
export const SPENDING_LIMIT_EDIT_ROUTE = '/spending/limit/edit'
/** Categories, labels and rules, each on a tab of its own. */
export const SPENDING_SORTING_ROUTE = '/spending/sorting'
/** The tabs of Sorting in `?tab=`, Categories first, which stays out of the address. */
export const SORTING_TABS = { categories: 'categories', labels: 'labels', rules: 'rules' } as const
/** The Labels tab of Sorting. */
export const SPENDING_LABELS_LINK = `${SPENDING_SORTING_ROUTE}?tab=${SORTING_TABS.labels}` as const
/** The Rules tab of Sorting. */
export const SPENDING_RULES_LINK = `${SPENDING_SORTING_ROUTE}?tab=${SORTING_TABS.rules}` as const
/** One rule's page, named by its bare UUID in `?rule=`. */
export const SPENDING_RULE_ROUTE = '/spending/rule'
/** The page that adds a rule. */
export const SPENDING_RULE_NEW_ROUTE = '/spending/rule/new'
/** The page that edits the rule its bare UUID names in `?rule=`. */
export const SPENDING_RULE_EDIT_ROUTE = '/spending/rule/edit'
/** One label's page, named by its bare UUID in `?label=`. */
export const SPENDING_LABEL_ROUTE = '/spending/label'
/** The page that adds a label. */
export const SPENDING_LABEL_NEW_ROUTE = '/spending/label/new'
/** The page that edits the label its bare UUID names in `?label=`. */
export const SPENDING_LABEL_EDIT_ROUTE = '/spending/label/edit'
/** One category's page, named by its bare UUID in `?category=`. */
export const SPENDING_CATEGORY_ROUTE = '/spending/category'
/** The page that adds a group, or a category to the group its bare UUID names in `?group=`. */
export const SPENDING_CATEGORY_NEW_ROUTE = '/spending/category/new'
/** The page that edits the category its bare UUID names in `?category=`. */
export const SPENDING_CATEGORY_EDIT_ROUTE = '/spending/category/edit'
export const SPENDING_EVENTS_ROUTE = '/spending/events'
/** One event's page, named by its bare UUID in `?event=`. */
export const SPENDING_EVENT_ROUTE = '/spending/event'
/** The page that adds an event. */
export const SPENDING_EVENT_NEW_ROUTE = '/spending/event/new'
/** The page that edits the event its bare UUID names in `?event=`. */
export const SPENDING_EVENT_EDIT_ROUTE = '/spending/event/edit'
export const SPENDING_PAYEES_ROUTE = '/spending/payees'
/** One payee's page, named by their key in `?payee=` with the Payees period in `?period=`. */
export const SPENDING_PAYEE_ROUTE = '/spending/payee'
/** The page that edits the details of the payee their key names in `?payee=`, with the Payees period of their page in `?period=`. */
export const SPENDING_PAYEE_EDIT_ROUTE = '/spending/payee/edit'
/** Spending's money over any span, grouped, over time, year against year and what stays, each tab in `?tab=`. */
export const SPENDING_ANALYSIS_ROUTE = '/spending/analysis'
/** The value of `?month=` that shows every month at once, as a label's and an event's entries do. */
export const ALL_MONTHS = 'all'
/** The value of `?month=` that shows the twelve whole months up to this one, as the Payees tab counts them. */
export const LAST_12_MONTHS = 'last-12-months'
/** The months Entries shows: one month, every month, or the last twelve. */
export type EntriesMonths = MonthKey | typeof ALL_MONTHS | typeof LAST_12_MONTHS
export const SPENDING_ACCOUNTS_ROUTE = '/spending/accounts'
export const SPENDING_ACCOUNT_ROUTE = '/spending/account'
/** The page that adds an account, with what it starts as in `?kind=`, `?currency=`, `?day=` and `?source=`. */
export const SPENDING_ACCOUNT_NEW_ROUTE = '/spending/account/new'
/** The page that edits the account its bare UUID names in `?account=`, opened at the period `?period=` names. */
export const SPENDING_ACCOUNT_EDIT_ROUTE = '/spending/account/edit'
export const SPENDING_SETTINGS_ROUTE = '/spending/settings'
/** Settings' Bank sync tab. */
export const SPENDING_BANK_SYNC_LINK = `${SPENDING_SETTINGS_ROUTE}?tab=bank-sync`
/** The Assistant tab of Settings, which the chat can link to. */
export const SPENDING_ASSISTANT_LINK = `${SPENDING_SETTINGS_ROUTE}?tab=assistant`

/** An account's page, which names the account by its bare UUID in `?account=`. */
export function accountLink(account: Pick<Account, 'id'>): RouteLocationRaw {
  return { path: SPENDING_ACCOUNT_ROUTE, query: { account: keyOfRecordId(ACCOUNT_RECORDS, account.id) } }
}

/** The account the page's `?account=` names, or null when the file has none by that id. */
export function accountNamed(accounts: readonly Account[], key: unknown): Account | null {
  return typeof key === 'string' ? (accounts.find((account) => account.id === recordIdOf(ACCOUNT_RECORDS, key)) ?? null) : null
}

/** What Entries' `?account=` names: an account the file holds, Someone else paid, or null for neither. */
export function accountChoiceNamed(accounts: readonly Account[], key: unknown): Account | typeof SOMEONE_ELSE_PAID | null {
  return key === SOMEONE_ELSE_PAID ? SOMEONE_ELSE_PAID : accountNamed(accounts, key)
}

/** What a new account starts as, for a screen that asks for one. A blank part starts as the page's own default. */
export interface NewAccountStart {
  readonly kind?: AccountKind
  readonly currency?: CurrencyCode
  /** The day its balance starts from. */
  readonly day?: CivilDate
  /** Where its rows come from. */
  readonly source?: SpendingSource
}

/** The page that adds an account, starting as the screen that opens it asks. */
export function newAccountLink(start: NewAccountStart = {}): RouteLocationRaw {
  return { path: SPENDING_ACCOUNT_NEW_ROUTE, query: { ...start } }
}

/** What the add page's address says a new account starts as, leaving out a part it does not name rightly. */
export function newAccountStartNamed(query: LocationQuery): NewAccountStart {
  const kind = ACCOUNT_KINDS.find((known) => known === query.kind)
  const currency = CURRENCY_CODES.find((known) => known === query.currency)
  const day = typeof query.day === 'string' ? parseCivilDate(query.day) : null
  const source = SPENDING_SOURCES.find((known) => known === query.source)
  return { ...(kind === undefined ? {} : { kind }), ...(currency === undefined ? {} : { currency }), ...(day === null ? {} : { day }), ...(source === undefined ? {} : { source }) }
}

/** The page that edits an account, by its bare UUID, opened at the place of a period, the start day for the first, or at the top. */
export function editAccountLink(account: Pick<Account, 'id'>, period: number | null = null): RouteLocationRaw {
  return { path: SPENDING_ACCOUNT_EDIT_ROUTE, query: { account: keyOfRecordId(ACCOUNT_RECORDS, account.id), ...(period === null ? {} : { period: String(period) }) } }
}

/** The place of the period the edit page's `?period=` names, or null for none. */
export function accountPeriodNamed(key: unknown): number | null {
  return typeof key === 'string' && /^\d+$/.test(key) ? Number(key) : null
}

/** An entry's page, which names the entry by its bare UUID in `?entry=`. */
export function entryLink(entry: Pick<Transaction, 'id'>): RouteLocationRaw {
  return { path: SPENDING_ENTRY_ROUTE, query: { entry: keyOfRecordId(TRANSACTION_RECORDS, entry.id) } }
}

/** The page that adds an entry. */
export function newEntryLink(): RouteLocationRaw {
  return { path: SPENDING_ENTRY_NEW_ROUTE }
}

/** The page that edits an entry, by its bare UUID. */
export function editEntryLink(entry: Pick<Transaction, 'id'>): RouteLocationRaw {
  return { path: SPENDING_ENTRY_EDIT_ROUTE, query: { entry: keyOfRecordId(TRANSACTION_RECORDS, entry.id) } }
}

/** The entry the page's `?entry=` names, or null when the file has none by that id. */
export function entryNamed(entries: readonly Transaction[], key: unknown): Transaction | null {
  return typeof key === 'string' && key !== '' ? (entries.find((entry) => entry.id === recordIdOf(TRANSACTION_RECORDS, key)) ?? null) : null
}

/** A shared cost's page, which names it by its bare UUID in `?cost=`. */
export function sharedCostLink(sharedCost: Pick<SharedCost, 'id'>): RouteLocationRaw {
  return { path: SPENDING_SHARED_COST_ROUTE, query: { cost: keyOfRecordId(SHARED_COST_RECORDS, sharedCost.id) } }
}

/** The page that makes a shared cost of the entries, each by its bare UUID. */
export function newSharedCostLink(entries: readonly Pick<Transaction, 'id'>[]): RouteLocationRaw {
  return { path: SPENDING_SHARED_COST_NEW_ROUTE, query: { entries: entries.map((entry) => keyOfRecordId(TRANSACTION_RECORDS, entry.id)).join(',') } }
}

/** Entries of the shared cost's month picking entries to join it, which names it by its bare UUID in `?join=`. */
export function addToSharedCostLink(sharedCost: Pick<SharedCost, 'id' | 'day'>): RouteLocationRaw {
  return { path: SPENDING_TRANSACTIONS_ROUTE, query: { month: monthOf(sharedCost.day), join: keyOfRecordId(SHARED_COST_RECORDS, sharedCost.id) } }
}

/** The page that edits a shared cost, by its bare UUID. */
export function editSharedCostLink(sharedCost: Pick<SharedCost, 'id'>): RouteLocationRaw {
  return { path: SPENDING_SHARED_COST_EDIT_ROUTE, query: { cost: keyOfRecordId(SHARED_COST_RECORDS, sharedCost.id) } }
}

/** The shared cost the page's `?cost=` names, or null when the file has none by that id. */
export function sharedCostNamed(sharedCosts: readonly SharedCost[], key: unknown): SharedCost | null {
  return typeof key === 'string' && key !== '' ? (sharedCosts.find((sharedCost) => sharedCost.id === recordIdOf(SHARED_COST_RECORDS, key)) ?? null) : null
}

/** The entries the page's `?entries=` names, or null when it names none or one the file does not hold. */
export function entriesNamed(entries: readonly Transaction[], key: unknown): readonly Transaction[] | null {
  if (typeof key !== 'string' || key === '') return null
  const named = key.split(',').map((part) => entryNamed(entries, part))
  return named.every((entry) => entry !== null) ? named.filter((entry) => entry !== null) : null
}

/** A quick add's page, which names it by its bare UUID in `?quick-add=`. */
export function quickAddLink(shortcut: Pick<Shortcut, 'id'>): RouteLocationRaw {
  return { path: SPENDING_QUICK_ADD_ROUTE, query: { 'quick-add': keyOfRecordId(SHORTCUT_RECORDS, shortcut.id) } }
}

/** The page that makes a quick add. */
export function newQuickAddLink(): RouteLocationRaw {
  return { path: SPENDING_QUICK_ADD_NEW_ROUTE }
}

/** The page that edits a quick add, by its bare UUID. */
export function editQuickAddLink(shortcut: Pick<Shortcut, 'id'>): RouteLocationRaw {
  return { path: SPENDING_QUICK_ADD_EDIT_ROUTE, query: { 'quick-add': keyOfRecordId(SHORTCUT_RECORDS, shortcut.id) } }
}

/** The quick add the page's `?quick-add=` names, or null when the file has none by that id. */
export function quickAddNamed<Held extends { readonly shortcut: Shortcut }>(shortcuts: readonly Held[], key: unknown): Held | null {
  return typeof key === 'string' && key !== '' ? (shortcuts.find((held) => held.shortcut.id === recordIdOf(SHORTCUT_RECORDS, key)) ?? null) : null
}

/** The one group of entries a link to Entries narrows to, besides its months. */
export type EntriesGroup = { readonly category: Category } | { readonly payee: string } | { readonly label: Label } | { readonly account: Pick<Account, 'id'> | typeof SOMEONE_ELSE_PAID }

/** The address of a group's key, each by the bare UUID of its record, a payee by their key. */
function groupQuery(group: EntriesGroup | null): Readonly<Record<string, string>> {
  if (group === null) return {}
  if ('category' in group) return { category: keyOfRecordId(CATEGORY_RECORDS, group.category.id) }
  if ('payee' in group) return { payee: group.payee }
  if ('label' in group) return { label: keyOfRecordId(LABEL_RECORDS, group.label.id) }
  return { account: group.account === SOMEONE_ELSE_PAID ? SOMEONE_ELSE_PAID : keyOfRecordId(ACCOUNT_RECORDS, group.account.id) }
}

/**
 * Entries over some months or a span of days, narrowed to at most one group. A span goes in `?from=` and `?to=`, and Entries
 * then counts the group's total over those days. Null months is this month, which stays out of the address.
 */
export function entriesLink(months: EntriesMonths | DateRange | null, group: EntriesGroup | null = null): RouteLocationRaw {
  const shown = months === null ? {} : typeof months === 'string' ? { month: months } : { from: months.from, to: months.to }
  return { path: SPENDING_TRANSACTIONS_ROUTE, query: { ...shown, ...groupQuery(group) } }
}

/** The span a page's `?from=` and `?to=` name, or null unless both are days and the first is not after the second. */
export function entriesSpanNamed(from: unknown, to: unknown): DateRange | null {
  const [first, last] = [typeof from === 'string' ? parseCivilDate(from) : null, typeof to === 'string' ? parseCivilDate(to) : null]
  return first === null || last === null || first > last ? null : { from: first, to: last }
}

/** Transactions filtered to a month and, when given, a category and its children. */
export function transactionsLink(month: MonthKey, category: Category | null = null): RouteLocationRaw {
  return entriesLink(month, category === null ? null : { category })
}

/** The Overview with its spending ring opened on a group's children, named by the group's bare UUID in `?group=`. */
export function overviewGroupLink(group: Category): RouteLocationRaw {
  return { path: SPENDING_OVERVIEW_ROUTE, query: { group: keyOfRecordId(CATEGORY_RECORDS, group.id) } }
}

/** A category's page, which names the category by its bare UUID in `?category=`. */
export function categoryLink(category: Pick<Category, 'id'>): RouteLocationRaw {
  return { path: SPENDING_CATEGORY_ROUTE, query: { category: keyOfRecordId(CATEGORY_RECORDS, category.id) } }
}

/** The page that adds a group, or with a group a category in it. */
export function newCategoryLink(group: Pick<Category, 'id'> | null): RouteLocationRaw {
  return { path: SPENDING_CATEGORY_NEW_ROUTE, query: group === null ? {} : { group: keyOfRecordId(CATEGORY_RECORDS, group.id) } }
}

/** The page that edits a category. */
export function editCategoryLink(category: Pick<Category, 'id'>): RouteLocationRaw {
  return { path: SPENDING_CATEGORY_EDIT_ROUTE, query: { category: keyOfRecordId(CATEGORY_RECORDS, category.id) } }
}

/** The category the page's `?category=` names, or null when the file has none by that id. */
export function categoryNamed(categories: readonly Category[], key: unknown): Category | null {
  const id = categoryIdNamed(key)
  return id === null ? null : (categories.find((category) => category.id === id) ?? null)
}

/** The category a page's `?category=` names by its bare UUID, or null. */
export function categoryIdNamed(key: unknown): RecordId | null {
  return typeof key === 'string' && key !== '' ? recordIdOf(CATEGORY_RECORDS, key) : null
}

/** The page of a category's limit, which names the category by its bare UUID in `?category=`. */
export function limitLink(category: Pick<Category, 'id'>): RouteLocationRaw {
  return { path: SPENDING_LIMIT_ROUTE, query: { category: keyOfRecordId(CATEGORY_RECORDS, category.id) } }
}

/** The page that sets a limit, on a category when one is given, from a month when one is given, which leaves this month out. */
export function newLimitLink(category: Pick<Category, 'id'> | null, month: MonthKey | null): RouteLocationRaw {
  return { path: SPENDING_LIMIT_NEW_ROUTE, query: { ...(category === null ? {} : { category: keyOfRecordId(CATEGORY_RECORDS, category.id) }), ...(month === null ? {} : { month }) } }
}

/** The page that changes a category's limit, from a month when one is given, which leaves this month out. */
export function editLimitLink(category: Pick<Category, 'id'>, month: MonthKey | null): RouteLocationRaw {
  return { path: SPENDING_LIMIT_EDIT_ROUTE, query: { category: keyOfRecordId(CATEGORY_RECORDS, category.id), ...(month === null ? {} : { month }) } }
}

/** A label's page, which names the label by its bare UUID in `?label=`. */
export function labelLink(label: Pick<Label, 'id'>): RouteLocationRaw {
  return { path: SPENDING_LABEL_ROUTE, query: { label: keyOfRecordId(LABEL_RECORDS, label.id) } }
}

/** The page that adds a label. */
export function newLabelLink(): RouteLocationRaw {
  return { path: SPENDING_LABEL_NEW_ROUTE }
}

/** The page that edits a label, by its bare UUID. */
export function editLabelLink(label: Pick<Label, 'id'>): RouteLocationRaw {
  return { path: SPENDING_LABEL_EDIT_ROUTE, query: { label: keyOfRecordId(LABEL_RECORDS, label.id) } }
}

/** The Rules tab of Sorting with only the rules that file under the category, named by its bare UUID in `?category=`. */
export function rulesIntoCategoryLink(category: Category): RouteLocationRaw {
  return { path: SPENDING_SORTING_ROUTE, query: { tab: SORTING_TABS.rules, category: keyOfRecordId(CATEGORY_RECORDS, category.id) } }
}

/** The Rules tab of Sorting with only the rules that put the label on, named by its bare UUID in `?label=`. */
export function rulesOfLabelLink(label: Label): RouteLocationRaw {
  return { path: SPENDING_SORTING_ROUTE, query: { tab: SORTING_TABS.rules, label: keyOfRecordId(LABEL_RECORDS, label.id) } }
}

/** A rule's page, which names the rule by its bare UUID in `?rule=`. */
export function ruleLink(rule: Pick<SpendingRule, 'id'>): RouteLocationRaw {
  return { path: SPENDING_RULE_ROUTE, query: { rule: keyOfRecordId(RULE_RECORDS, rule.id) } }
}

/** The page that adds a rule. */
export function newRuleLink(): RouteLocationRaw {
  return { path: SPENDING_RULE_NEW_ROUTE }
}

/** The page that edits a rule, by its bare UUID. */
export function editRuleLink(rule: Pick<SpendingRule, 'id'>): RouteLocationRaw {
  return { path: SPENDING_RULE_EDIT_ROUTE, query: { rule: keyOfRecordId(RULE_RECORDS, rule.id) } }
}

/** A statement recipe's page, which names the recipe by its bare UUID in `?recipe=`. */
export function recipeLink(recipe: Pick<SavedRecipe, 'id'>): RouteLocationRaw {
  return { path: SPENDING_RECIPE_ROUTE, query: { recipe: keyOfRecordId(RECIPE_RECORDS, recipe.id) } }
}

/** The page that adds a statement recipe, from Import with the columns of the file it holds. */
export function newRecipeLink(fromImport: boolean): RouteLocationRaw {
  return { path: SPENDING_RECIPE_NEW_ROUTE, query: fromImport ? { from: FROM_IMPORT } : {} }
}

/** The page that edits a statement recipe, by its bare UUID, from Import with the columns of the file it holds. */
export function editRecipeLink(recipe: Pick<SavedRecipe, 'id'>, fromImport: boolean): RouteLocationRaw {
  return { path: SPENDING_RECIPE_EDIT_ROUTE, query: { recipe: keyOfRecordId(RECIPE_RECORDS, recipe.id), ...(fromImport ? { from: FROM_IMPORT } : {}) } }
}

/** Whether a recipe's edit page was opened from Import, so it picks columns from the file Import holds and goes back there. */
export function recipeFromImport(query: LocationQuery): boolean {
  return query.from === FROM_IMPORT
}

/** The statement recipe the page's `?recipe=` names, or null when the file has none by that id. */
export function recipeNamed(recipes: readonly SavedRecipe[], key: unknown): SavedRecipe | null {
  return typeof key === 'string' && key !== '' ? (recipes.find((recipe) => recipe.id === recordIdOf(RECIPE_RECORDS, key)) ?? null) : null
}

/** The rule the page's `?rule=` names, or null when the file has none by that id. */
export function ruleNamed(rules: readonly SpendingRule[], key: unknown): SpendingRule | null {
  return typeof key === 'string' && key !== '' ? (rules.find((rule) => rule.id === recordIdOf(RULE_RECORDS, key)) ?? null) : null
}

/** The label the page's, Entries' or the Rules tab's `?label=` names, or null when the file has none by that id. */
export function labelNamed(labels: readonly Label[], key: unknown): Label | null {
  return typeof key === 'string' && key !== '' ? (labels.find((label) => label.id === recordIdOf(LABEL_RECORDS, key)) ?? null) : null
}

/** An event's page, which names the event by its bare UUID in `?event=`. */
export function eventLink(event: Pick<SpendingEvent, 'id'>): RouteLocationRaw {
  return { path: SPENDING_EVENT_ROUTE, query: { event: keyOfRecordId(EVENT_RECORDS, event.id) } }
}

/** An event's page with its spending ring opened on a group's children, named by the group's bare UUID in `?group=`. */
export function eventGroupLink(event: Pick<SpendingEvent, 'id'>, group: Pick<Category, 'id'>): RouteLocationRaw {
  return { path: SPENDING_EVENT_ROUTE, query: { event: keyOfRecordId(EVENT_RECORDS, event.id), group: keyOfRecordId(CATEGORY_RECORDS, group.id) } }
}

/** The page that adds an event. */
export function newEventLink(): RouteLocationRaw {
  return { path: SPENDING_EVENT_NEW_ROUTE }
}

/** The page that edits an event, by its bare UUID. */
export function editEventLink(event: Pick<SpendingEvent, 'id'>): RouteLocationRaw {
  return { path: SPENDING_EVENT_EDIT_ROUTE, query: { event: keyOfRecordId(EVENT_RECORDS, event.id) } }
}

/** The event the page's or Entries' `?event=` names, or null when the file has none by that id. */
export function eventNamed(events: readonly SpendingEvent[], key: unknown): SpendingEvent | null {
  return typeof key === 'string' && key !== '' ? (events.find((event) => event.id === recordIdOf(EVENT_RECORDS, key)) ?? null) : null
}

/** The Payees tab over a period, which leaves the opening one out of `?period=`. */
export function payeesLink(period: PayeePeriod): RouteLocationRaw {
  return { path: SPENDING_PAYEES_ROUTE, query: period === OPENING_PERIOD ? {} : { period } }
}

/** The months Entries shows for each period of the Payees tab, so a payee's entries add up to the figure tapped. This month stays out of the address. */
const ENTRIES_MONTHS_OF_PERIOD: Readonly<Record<PayeePeriod, typeof ALL_MONTHS | typeof LAST_12_MONTHS | null>> = { month: null, year: LAST_12_MONTHS, all: ALL_MONTHS }

/** Entries of one payee over the period the Payees tab shows, named by their key in `?payee=`. */
export function payeeLink(key: string, period: PayeePeriod): RouteLocationRaw {
  return entriesLink(ENTRIES_MONTHS_OF_PERIOD[period], { payee: key })
}

/**
 * The Payees period whose entries Entries shows over the months, so a payee's page opens on what the list counts. Another month or
 * a span of days, null, opens the opening period, which the page's chart shows too.
 */
export function payeePeriodShowing(months: EntriesMonths | null, thisMonth: MonthKey): PayeePeriod {
  return PAYEE_PERIODS.find((period) => (ENTRIES_MONTHS_OF_PERIOD[period] ?? thisMonth) === months) ?? OPENING_PERIOD
}

/** A payee's page over the period of the Payees tab it came from, which leaves the opening one out of `?period=`. */
export function payeePageLink(key: string, period: PayeePeriod): RouteLocationRaw {
  return { path: SPENDING_PAYEE_ROUTE, query: { payee: key, ...(period === OPENING_PERIOD ? {} : { period }) } }
}

/** The page that edits a payee's details, keeping the period of their page for the way back. */
export function editPayeeLink(key: string, period: PayeePeriod): RouteLocationRaw {
  return { path: SPENDING_PAYEE_EDIT_ROUTE, query: { payee: key, ...(period === OPENING_PERIOD ? {} : { period }) } }
}

/** The months a page's `?month=` names, or null when it names none, which Entries reads as this month. */
export function entriesMonthsNamed(key: unknown): EntriesMonths | null {
  if (key === ALL_MONTHS || key === LAST_12_MONTHS) return key
  return typeof key === 'string' ? parseMonthKey(key) : null
}
