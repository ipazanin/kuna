import { breakdownPeriodOf } from '../analytics/domain/breakdownPeriod'
import { words as analysisWords } from '../analytics/presentation/words'
import {
  SPENDING_ACCOUNT_ROUTE,
  SPENDING_ACCOUNTS_ROUTE,
  SPENDING_ANALYSIS_ROUTE,
  SPENDING_ASSISTANT_LINK,
  SPENDING_BANK_SYNC_LINK,
  SPENDING_BUDGETS_ROUTE,
  SPENDING_ENTRY_ROUTE,
  SPENDING_EVENT_ROUTE,
  SPENDING_CATEGORY_ROUTE,
  SPENDING_LABEL_ROUTE,
  SPENDING_LIMIT_ROUTE,
  SPENDING_OVERVIEW_ROUTE,
  SPENDING_PAYEE_ROUTE,
  SPENDING_PAYEES_ROUTE,
  SPENDING_LABELS_LINK,
  SPENDING_IMPORT_LINK,
  SPENDING_RECIPE_ROUTE,
  SPENDING_REVIEW_LINK,
  SPENDING_RULES_LINK,
  SPENDING_RULE_ROUTE,
  SPENDING_QUICK_ADD_ROUTE,
  SPENDING_QUICK_ADDS_ROUTE,
  SPENDING_SETTINGS_ROUTE,
  SPENDING_SHARED_COST_ROUTE,
  SPENDING_SORTING_ROUTE,
  SPENDING_TRANSACTIONS_ROUTE,
} from '../overview/presentation/spendingLinks'
import { payeeDirectory, personPayees } from '../payees/domain/payeeDirectory'
import { PAYEE_PERIODS, periodNamed } from '../payees/domain/payeePeriod'
import { words as receiptWords } from '../receipts/presentation/words'
import { words as workbookWords } from '../workbook/domain/words'
import { words as screenWords } from '../screenWords'
import { words as settingsWords } from '../settings/presentation/words'
import { words as sortingWords } from '../sorting/presentation/words'
import { words as statementWords } from '../statements/presentation/words'
import * as spendingKinds from '../workbook/domain/spendingKinds'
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
} from '../workbook/domain/spendingKinds'
import { BANK_SYNC_APPLICATION_KEY } from '../workbook/domain/spendingSettings'
import type { AppAssistant, AssistantPlace, PeriodParam } from '../../../shared/app/appContribution'
import type { AppAcceptance, AppProposer } from '../../../shared/app/assistantOperations'
import { PAYEE_LINES, spendingReader } from './spendingReader'
import type { SpendingReading } from './spendingReader'
import { words } from './words'
import type { GuideLabels } from './words'

const RECEIPTS_LINK = `${SPENDING_SETTINGS_ROUTE}?tab=receipts`

/** Every Spending screen and tab, the tabs first, since a person on a tab is on that tab and not on its screen. */
/** The periods of a payee's page, read back the way the page reads its address. */
const PAYEE_PERIOD: PeriodParam = {
  periods: `one of ${PAYEE_PERIODS.join(', ')}, for this month, the twelve months up to it and all time`,
  reads: (key) => periodNamed(key) === key,
}

/** The periods of Analysis's breakdown, read back the way the tab reads its address. */
const BREAKDOWN_PERIOD: PeriodParam = {
  periods: 'a month such as 2026-10, a quarter such as 2026q3, a year such as 2026, l12 for the twelve months up to this one, or days such as 2026-01-01..2026-03-31',
  reads: (key) => breakdownPeriodOf(key) !== null,
}

const PLACES: readonly AssistantPlace[] = [
  { route: SPENDING_REVIEW_LINK, title: statementWords.tabs.review },
  { route: SPENDING_IMPORT_LINK, title: statementWords.tabs.import },
  { route: SPENDING_BANK_SYNC_LINK, title: settingsWords.tabs.bankSync },
  { route: RECEIPTS_LINK, title: settingsWords.tabs.receipts },
  { route: SPENDING_ASSISTANT_LINK, title: settingsWords.tabs.assistant },
  { route: `${SPENDING_ANALYSIS_ROUTE}?tab=over-time`, title: analysisWords.analysis.tabs.overTime, params: { category: { kind: CATEGORY_RECORDS.name } } },
  { route: `${SPENDING_ANALYSIS_ROUTE}?tab=year`, title: analysisWords.analysis.tabs.year, params: { category: { kind: CATEGORY_RECORDS.name }, year: 'year' } },
  { route: `${SPENDING_ANALYSIS_ROUTE}?tab=savings`, title: analysisWords.analysis.tabs.savings },
  { route: SPENDING_OVERVIEW_ROUTE, title: screenWords.overview, params: { group: { kind: CATEGORY_RECORDS.name } } },
  {
    route: SPENDING_TRANSACTIONS_ROUTE,
    title: screenWords.entries,
    params: { month: 'month', from: 'day', to: 'day', account: { kind: ACCOUNT_RECORDS.name }, category: { kind: CATEGORY_RECORDS.name }, payee: { kind: PAYEE_LINES.name } },
  },
  { route: SPENDING_ENTRY_ROUTE, title: screenWords.entry, params: { entry: { kind: TRANSACTION_RECORDS.name } } },
  { route: SPENDING_SHARED_COST_ROUTE, title: screenWords.sharedCost, params: { cost: { kind: SHARED_COST_RECORDS.name } } },
  { route: SPENDING_QUICK_ADDS_ROUTE, title: screenWords.quickAdds },
  { route: SPENDING_QUICK_ADD_ROUTE, title: screenWords.quickAdd, params: { 'quick-add': { kind: SHORTCUT_RECORDS.name } } },
  { route: SPENDING_BUDGETS_ROUTE, title: screenWords.limits, params: { month: 'month' } },
  { route: SPENDING_LIMIT_ROUTE, title: screenWords.limit, params: { category: { kind: CATEGORY_RECORDS.name } } },
  { route: SPENDING_SORTING_ROUTE, title: screenWords.sorting },
  { route: SPENDING_LABELS_LINK, title: sortingWords.tabs.labels },
  { route: SPENDING_CATEGORY_ROUTE, title: screenWords.category, params: { category: { kind: CATEGORY_RECORDS.name } } },
  { route: SPENDING_LABEL_ROUTE, title: screenWords.label, params: { label: { kind: LABEL_RECORDS.name } } },
  { route: SPENDING_RULES_LINK, title: sortingWords.tabs.rules, params: { category: { kind: CATEGORY_RECORDS.name }, label: { kind: LABEL_RECORDS.name } } },
  { route: SPENDING_RULE_ROUTE, title: screenWords.rule, params: { rule: { kind: RULE_RECORDS.name } } },
  { route: SPENDING_EVENT_ROUTE, title: screenWords.event, params: { event: { kind: EVENT_RECORDS.name } } },
  { route: SPENDING_PAYEES_ROUTE, title: screenWords.payees },
  { route: SPENDING_PAYEE_ROUTE, title: screenWords.payee, params: { payee: { kind: PAYEE_LINES.name }, period: PAYEE_PERIOD } },
  { route: SPENDING_ANALYSIS_ROUTE, title: screenWords.analysis, params: { period: BREAKDOWN_PERIOD } },
  { route: SPENDING_ACCOUNTS_ROUTE, title: screenWords.accounts },
  { route: SPENDING_ACCOUNT_ROUTE, title: screenWords.account, params: { account: { kind: ACCOUNT_RECORDS.name } } },
  { route: SPENDING_SETTINGS_ROUTE, title: screenWords.settings },
  { route: SPENDING_RECIPE_ROUTE, title: screenWords.recipe, params: { recipe: { kind: RECIPE_RECORDS.name } } },
]

const LABELS: GuideLabels = {
  entries: screenWords.entries,
  review: statementWords.tabs.review,
  import: statementWords.tabs.import,
  always: statementWords.review.always,
  settings: screenWords.settings,
  sorting: screenWords.sorting,
  bankSync: settingsWords.tabs.bankSync,
  limits: screenWords.limits,
  application: workbookWords.settingLabels.application,
  addReceipt: receiptWords.add,
}

/** What Spending tells the chat: what it keeps and where things are, with the first guides, its automation and what it can read. */
export const spendingAssistant = (reading: SpendingReading, changes: { readonly proposer: AppProposer; readonly acceptance: AppAcceptance } | null = null): AppAssistant => ({
  kinds: Object.values(spendingKinds),
  places: PLACES,
  automations: [{ id: 'bank-sync', title: words.automations.bankSync.title, what: words.automations.bankSync.what(LABELS), setUpRoute: SPENDING_BANK_SYNC_LINK, guide: 'link-a-bank' }],
  settings: [{ key: BANK_SYNC_APPLICATION_KEY, note: words.settings.bankSyncApplication, neverPropose: true }],
  guides: [
    { id: 'set-up', label: words.guides.setUp.label, title: words.guides.setUp.title, body: words.guides.setUp.body, places: [SPENDING_OVERVIEW_ROUTE, SPENDING_ACCOUNTS_ROUTE, SPENDING_IMPORT_LINK] },
    { id: 'first-rules', title: words.guides.rules.title, body: words.guides.rules.body(LABELS), places: [SPENDING_REVIEW_LINK, SPENDING_IMPORT_LINK, SPENDING_RULES_LINK] },
    { id: 'first-import', title: words.guides.import.title, body: words.guides.import.body(LABELS), places: [SPENDING_IMPORT_LINK, SPENDING_REVIEW_LINK] },
    { id: 'link-a-bank', title: words.guides.bankSync.title, body: words.guides.bankSync.body(LABELS), places: [SPENDING_BANK_SYNC_LINK] },
    { id: 'first-limit', title: words.guides.limits.title, body: words.guides.limits.body(LABELS), places: [SPENDING_BUDGETS_ROUTE] },
    { id: 'categories', title: words.guides.categories.title, body: words.guides.categories.body(LABELS), places: [SPENDING_SORTING_ROUTE] },
    { id: 'receipts', title: words.guides.receipts.title, body: words.guides.receipts.body(LABELS), places: [SPENDING_TRANSACTIONS_ROUTE] },
  ],
  setUp: [
    { key: 'first-account', about: 'The file has no account yet.', operations: ['add-account'] },
    { key: 'first-entries', about: 'No entry is in yet.', operations: ['import-statement', 'add-entry'] },
  ],
  reader: spendingReader(reading),
  proposer: changes?.proposer ?? null,
  acceptance: changes?.acceptance ?? null,
  quickActions: [words.quickActions.sort, words.quickActions.rules, words.quickActions.higher],
  persons: () => {
    const book = reading.book()
    if (book === null) return []
    return personPayees(payeeDirectory(book.payees, book.readings.settings.facts)).flatMap((payee) => payee.names.map((name) => ({ name, employee: false, ibans: payee.ibans })))
  },
})
