import { anonymisingNow } from '../../shared/ai/presentation/aiProvider'
import type { AppContribution, AppScreen } from '../../shared/app/appContribution'
import { companyData } from './workbook/presentation/companyData'
import { homeCardFigures } from '../../shared/app/homeCardFigures'
import { isFirstRun } from '../../shared/app/isFirstRun'
import { forgetSetUpAnswer, hasSetUpAnswer, keepSetUpAnswer } from '../../shared/app/setUpAnswer'
import { tokenFor } from '../../shared/google/googleAuth'
import { loadWorkbookChoice } from '../../shared/storage/infrastructure/workbookChoice'
import { useRates } from '../../shared/rates/application/pageRates'
import { everydayRates } from '../../shared/rates/domain/ratesState'
import { bindFiltersToRouter } from './filters/application/filterStore'
import { COMPANY_HOME_CARD } from './home/presentation/companyHomeCard'
import { companyHubFigures } from './home/presentation/companyHubFigures'
import { ONBOARDING_ROUTE } from './onboarding/presentation/useOnboarding'
import { hrDooPack } from './packs/hr-doo/hrDooPack'
import { HR_DOO_TABS } from './packs/hr-doo/infrastructure/hrDooTabs'
import { installPack, installedPack, shownPack } from './packs/packContribution'
import { useSettings } from './settings/application/useSettings'
import { moneyFormatOf } from './settings/domain/settings'
import { COMPANY_ACCOUNT_EDIT_ROUTE, COMPANY_ACCOUNT_NEW_ROUTE, COMPANY_ACCOUNT_ROUTE, COMPANY_ACCOUNTS_ROUTE } from './accounts/presentation/accountLinks'
import { words as accountWords } from './accounts/presentation/words'
import { words as analysisWords } from './analysis/presentation/words'
import { mailDraftsOn, switchMailDrafts } from './invoicing/infrastructure/mailDraftSwitch'
import { words as invoicingWords } from './invoicing/presentation/words'
import { COMPANY_CLIENT_EDIT_ROUTE, COMPANY_CLIENT_NEW_ROUTE, COMPANY_CLIENT_ROUTE, COMPANY_INVOICING_ROUTE } from './invoicing/presentation/invoicingLinks'
import { COMPANY_INVOICE_EDIT_ROUTE, COMPANY_INVOICE_NEW_ROUTE, COMPANY_INVOICE_ROUTE } from './receivables/presentation/invoiceLinks'
import { COMPANY_BILLING_ROW_EDIT_ROUTE, COMPANY_BILLING_ROW_NEW_ROUTE, COMPANY_BILLING_ROW_ROUTE } from './billingPlan/presentation/billingRowLinks'
import { words as billingWords } from './billingPlan/presentation/words'
import { words as receivablesWords } from './receivables/presentation/words'
import { words as onboardingWords } from './onboarding/presentation/words'
import { words as overviewWords } from './overview/presentation/words'
import { words as settingsWords } from './settings/presentation/words'
import { words as transactionWords } from './transactions/presentation/words'
import { words as sortingWords } from './sorting/presentation/words'
import { words as labelWords } from './labels/presentation/words'
import { words as ruleWords } from './rules/presentation/words'
import { words as categoryWords } from './categories/presentation/words'
import { personSpellings } from './counterparties/domain/counterpartyRecords'
import { COMPANY_COUNTERPARTY_EDIT_ROUTE, COMPANY_COUNTERPARTY_ROUTE } from './counterparties/presentation/counterpartyLinks'
import { words as counterpartyWords } from './counterparties/presentation/words'
import { COMPANY_MOVED_SCREENS } from './movedScreens'
import { companySyncGroup } from './sync/presentation/useSync'
import { words } from './words'
import { gettingSetUp } from './onboarding/presentation/gettingSetUp'
import { useCategoriesLookRight } from './onboarding/presentation/useCategoriesLookRight'
import { useDeliveryOffer } from './onboarding/presentation/useDeliveryOffer'
import { useWorkbook } from './workbook/application/workbookStore'
import { reviewCount } from './workbook/domain/needsReview'
import { COMPANY_APP } from './workbook/domain/companyApp'
import { installPackTabs } from './workbook/infrastructure/packTabs'
import { useGoogleReturn } from './workbook/presentation/useGoogleReturn'
import { COMPANY_TRANSACTION_ROUTE, COMPANY_TRANSACTION_SPLIT_ROUTE, COMPANY_TRANSACTIONS_ROUTE, REVIEW_LINK } from './transactions/presentation/transactionsLinks'
import { COMPANY_RECIPE_EDIT_ROUTE, COMPANY_RECIPE_NEW_ROUTE, COMPANY_RECIPE_ROUTE } from './imports/presentation/importLinks'
import { words as importWords } from './imports/presentation/words'
import {
  COMPANY_CATEGORY_EDIT_ROUTE,
  COMPANY_CATEGORY_NEW_ROUTE,
  COMPANY_CATEGORY_ROUTE,
  COMPANY_LABEL_EDIT_ROUTE,
  COMPANY_LABEL_NEW_ROUTE,
  COMPANY_LABEL_ROUTE,
  COMPANY_RULE_EDIT_ROUTE,
  COMPANY_RULE_NEW_ROUTE,
  COMPANY_RULE_ROUTE,
  COMPANY_SORTING_ROUTE,
} from './sorting/presentation/sortingLinks'
import { publishedMoneyWithOwner } from './transactions/application/publishedMoneyWithOwner'
import { readSightingsThrough } from './transactions/application/spendingSightings'

const ACCOUNTS: AppScreen = { path: COMPANY_ACCOUNTS_ROUTE, title: accountWords.title, icon: 'i-lucide-landmark', component: () => import('./accounts/presentation/AccountsScreen.vue') }

const CORE_SCREENS: readonly AppScreen[] = [
  { path: '/company', title: overviewWords.title, icon: 'i-lucide-layout-dashboard', component: () => import('./overview/presentation/OverviewScreen.vue') },
  ACCOUNTS,
  { path: COMPANY_TRANSACTIONS_ROUTE, title: transactionWords.title, icon: 'i-lucide-list', component: () => import('./transactions/presentation/TransactionsScreen.vue') },
  { path: COMPANY_SORTING_ROUTE, title: sortingWords.title, icon: 'i-lucide-tags', component: () => import('./sorting/presentation/SortingScreen.vue') },
  { path: COMPANY_INVOICING_ROUTE, title: invoicingWords.title, icon: 'i-lucide-receipt-text', component: () => import('./invoicing/presentation/InvoicingScreen.vue') },
  { path: '/company/analysis', title: analysisWords.title, icon: 'i-lucide-chart-bar', component: () => import('./analysis/presentation/AnalysisScreen.vue') },
]

const SETTINGS: AppScreen = { path: '/company/settings', title: settingsWords.title, icon: 'i-lucide-settings', component: () => import('./settings/presentation/SettingsScreen.vue') }

const { state } = useWorkbook()
const { lookRight: categoriesLookRight } = useCategoriesLookRight()
const { offered: deliveryOffered } = useDeliveryOffer()
const settings = useSettings()
const rates = useRates()

/** The company's books, figures and setup, with the Croatian d.o.o. pack installed. */
export const companyApp: AppContribution = {
  id: COMPANY_APP,
  name: words.name,
  colour: '--app-company',
  async install(shell) {
    readSightingsThrough(() => shell.linkedRows(), COMPANY_APP)
    installPack(hrDooPack)
    installPackTabs(HR_DOO_TABS)
    // Inline, not hoisted into a constant, so a production build folds it away with the fixture.
    if (import.meta.env.VITE_FAKE_WORKBOOK === 'true') {
      const [{ seedFakeWorkbook }, { fakeStaffOf }, { registerFakeCompanyChat }, { registerFakeTripChat }] = await Promise.all([
        import('./workbook/infrastructure/fake/seedFakeWorkbook'),
        import('./packs/hr-doo/infrastructure/fake/fakeStaff'),
        import('./assistant/infrastructure/fake/fakeCompanyChat'),
        import('./packs/hr-doo/assistant/infrastructure/fake/fakeTripChat'),
      ])
      await seedFakeWorkbook(new URLSearchParams(window.location.search).get('fake'), fakeStaffOf)
      registerFakeCompanyChat()
      registerFakeTripChat()
    }
    // The real books of `npm run dev:real`, inline for the same reason.
    if (import.meta.env.DEV && import.meta.env.VITE_REAL_BOOKS === 'true') {
      const { seedRealBook } = await import('../../shared/storage/infrastructure/real/realBooks')
      await seedRealBook(COMPANY_APP)
    }
  },
  screens: [
    ...CORE_SCREENS,
    {
      path: COMPANY_ACCOUNT_ROUTE,
      needsRecord: true,
      under: COMPANY_ACCOUNTS_ROUTE,
      title: accountWords.account,
      icon: 'i-lucide-landmark',
      component: () => import('./accounts/presentation/AccountScreen.vue'),
    },
    {
      path: COMPANY_ACCOUNT_NEW_ROUTE,
      under: COMPANY_ACCOUNTS_ROUTE,
      title: accountWords.page.addTitle,
      icon: 'i-lucide-landmark',
      component: () => import('./accounts/presentation/AccountEditScreen.vue'),
    },
    {
      path: COMPANY_ACCOUNT_EDIT_ROUTE,
      needsRecord: true,
      under: COMPANY_ACCOUNTS_ROUTE,
      title: accountWords.page.editTitle,
      icon: 'i-lucide-landmark',
      component: () => import('./accounts/presentation/AccountEditScreen.vue'),
    },
    {
      path: COMPANY_TRANSACTION_ROUTE,
      needsRecord: true,
      under: COMPANY_TRANSACTIONS_ROUTE,
      title: transactionWords.page.transaction,
      icon: 'i-lucide-list',
      component: () => import('./transactions/presentation/TransactionScreen.vue'),
    },
    {
      path: COMPANY_TRANSACTION_SPLIT_ROUTE,
      needsRecord: true,
      under: COMPANY_TRANSACTIONS_ROUTE,
      title: transactionWords.splitPage.addTitle,
      icon: 'i-lucide-split',
      component: () => import('./transactions/presentation/SplitScreen.vue'),
    },
    {
      path: COMPANY_RECIPE_ROUTE,
      needsRecord: true,
      under: COMPANY_TRANSACTIONS_ROUTE,
      title: importWords.recipe.title,
      icon: 'i-lucide-file-spreadsheet',
      component: () => import('./imports/presentation/RecipeScreen.vue'),
    },
    {
      path: COMPANY_RECIPE_NEW_ROUTE,
      under: COMPANY_TRANSACTIONS_ROUTE,
      title: importWords.recipe.addTitle,
      icon: 'i-lucide-file-plus',
      component: () => import('./imports/presentation/RecipeEditScreen.vue'),
    },
    {
      path: COMPANY_RECIPE_EDIT_ROUTE,
      needsRecord: true,
      under: COMPANY_TRANSACTIONS_ROUTE,
      title: importWords.recipe.editTitle,
      icon: 'i-lucide-file-spreadsheet',
      component: () => import('./imports/presentation/RecipeEditScreen.vue'),
    },
    {
      path: COMPANY_COUNTERPARTY_ROUTE,
      needsRecord: true,
      under: COMPANY_TRANSACTIONS_ROUTE,
      title: counterpartyWords.page.counterparty,
      icon: 'i-lucide-handshake',
      component: () => import('./counterparties/presentation/CounterpartyScreen.vue'),
    },
    {
      path: COMPANY_COUNTERPARTY_EDIT_ROUTE,
      needsRecord: true,
      under: COMPANY_TRANSACTIONS_ROUTE,
      title: counterpartyWords.edit.title,
      icon: 'i-lucide-handshake',
      component: () => import('./counterparties/presentation/CounterpartyEditScreen.vue'),
    },
    {
      path: COMPANY_CLIENT_ROUTE,
      needsRecord: true,
      under: COMPANY_INVOICING_ROUTE,
      title: invoicingWords.clientPage.client,
      icon: 'i-lucide-user',
      component: () => import('./invoicing/presentation/ClientScreen.vue'),
    },
    {
      path: COMPANY_CLIENT_NEW_ROUTE,
      under: COMPANY_INVOICING_ROUTE,
      title: invoicingWords.clientPage.addTitle,
      icon: 'i-lucide-user-plus',
      component: () => import('./invoicing/presentation/ClientEditScreen.vue'),
    },
    {
      path: COMPANY_CLIENT_EDIT_ROUTE,
      needsRecord: true,
      under: COMPANY_INVOICING_ROUTE,
      title: invoicingWords.clientPage.editTitle,
      icon: 'i-lucide-user-pen',
      component: () => import('./invoicing/presentation/ClientEditScreen.vue'),
    },
    {
      path: COMPANY_BILLING_ROW_ROUTE,
      needsRecord: true,
      under: COMPANY_INVOICING_ROUTE,
      title: billingWords.page.row,
      icon: 'i-lucide-calendar-clock',
      component: () => import('./billingPlan/presentation/BillingRowScreen.vue'),
    },
    {
      path: COMPANY_BILLING_ROW_NEW_ROUTE,
      under: COMPANY_INVOICING_ROUTE,
      title: billingWords.form.addTitle,
      icon: 'i-lucide-calendar-plus',
      component: () => import('./billingPlan/presentation/BillingRowEditScreen.vue'),
    },
    {
      path: COMPANY_BILLING_ROW_EDIT_ROUTE,
      needsRecord: true,
      under: COMPANY_INVOICING_ROUTE,
      title: billingWords.form.editTitle,
      icon: 'i-lucide-calendar-cog',
      component: () => import('./billingPlan/presentation/BillingRowEditScreen.vue'),
    },
    {
      path: COMPANY_INVOICE_ROUTE,
      needsRecord: true,
      under: COMPANY_INVOICING_ROUTE,
      title: receivablesWords.page.invoice,
      icon: 'i-lucide-receipt-text',
      component: () => import('./receivables/presentation/InvoiceScreen.vue'),
    },
    {
      path: COMPANY_INVOICE_NEW_ROUTE,
      under: COMPANY_INVOICING_ROUTE,
      title: receivablesWords.form.addTitle,
      icon: 'i-lucide-file-plus',
      component: () => import('./receivables/presentation/InvoiceEditScreen.vue'),
    },
    {
      path: COMPANY_INVOICE_EDIT_ROUTE,
      needsRecord: true,
      under: COMPANY_INVOICING_ROUTE,
      title: receivablesWords.form.editTitle,
      icon: 'i-lucide-file-pen',
      component: () => import('./receivables/presentation/InvoiceEditScreen.vue'),
    },
    {
      path: COMPANY_CATEGORY_ROUTE,
      needsRecord: true,
      under: COMPANY_SORTING_ROUTE,
      title: categoryWords.page.category,
      icon: 'i-lucide-folder',
      component: () => import('./categories/presentation/CategoryScreen.vue'),
    },
    {
      path: COMPANY_CATEGORY_NEW_ROUTE,
      under: COMPANY_SORTING_ROUTE,
      title: categoryWords.page.addTitle,
      icon: 'i-lucide-folder-plus',
      component: () => import('./categories/presentation/CategoryEditScreen.vue'),
    },
    {
      path: COMPANY_CATEGORY_EDIT_ROUTE,
      needsRecord: true,
      under: COMPANY_SORTING_ROUTE,
      title: categoryWords.page.editTitle,
      icon: 'i-lucide-folder-pen',
      component: () => import('./categories/presentation/CategoryEditScreen.vue'),
    },
    {
      path: COMPANY_LABEL_ROUTE,
      needsRecord: true,
      under: COMPANY_SORTING_ROUTE,
      title: labelWords.page.label,
      icon: 'i-lucide-tag',
      component: () => import('./labels/presentation/LabelScreen.vue'),
    },
    {
      path: COMPANY_LABEL_NEW_ROUTE,
      under: COMPANY_SORTING_ROUTE,
      title: labelWords.page.addTitle,
      icon: 'i-lucide-tag',
      component: () => import('./labels/presentation/LabelEditScreen.vue'),
    },
    {
      path: COMPANY_LABEL_EDIT_ROUTE,
      needsRecord: true,
      under: COMPANY_SORTING_ROUTE,
      title: labelWords.page.editTitle,
      icon: 'i-lucide-tag',
      component: () => import('./labels/presentation/LabelEditScreen.vue'),
    },
    {
      path: COMPANY_RULE_ROUTE,
      needsRecord: true,
      under: COMPANY_SORTING_ROUTE,
      title: ruleWords.page.rule,
      icon: 'i-lucide-list-ordered',
      component: () => import('./rules/presentation/RuleScreen.vue'),
    },
    {
      path: COMPANY_RULE_NEW_ROUTE,
      under: COMPANY_SORTING_ROUTE,
      title: ruleWords.page.addTitle,
      icon: 'i-lucide-list-plus',
      component: () => import('./rules/presentation/RuleEditScreen.vue'),
    },
    {
      path: COMPANY_RULE_EDIT_ROUTE,
      needsRecord: true,
      under: COMPANY_SORTING_ROUTE,
      title: ruleWords.page.editTitle,
      icon: 'i-lucide-list-ordered',
      component: () => import('./rules/presentation/RuleEditScreen.vue'),
    },
    ...hrDooPack.screens,
    ...hrDooPack.pages,
    SETTINGS,
    { path: ONBOARDING_ROUTE, title: onboardingWords.start, icon: 'i-lucide-door-open', component: () => import('./onboarding/presentation/OnboardingScreen.vue'), bare: true },
  ],
  menu: () => [...CORE_SCREENS, ...shownPack(settings.value).screens],
  settings: SETTINGS,
  moved: [...COMPANY_MOVED_SCREENS, ...hrDooPack.moved],
  // Transactions counts every row that waits for review, whatever the filters, since the queue has no period.
  menuCount: (screen) => {
    const count = screen.path === COMPANY_TRANSACTIONS_ROUTE ? reviewCount(state.workbook?.transactions ?? []) : 0
    return count === 0 ? null : { count, opens: REVIEW_LINK }
  },
  subtitle: () => state.workbook?.settings.companyName || null,
  moneyFormat: () => moneyFormatOf(settings.value),
  homeCard: COMPANY_HOME_CARD,
  hub: { counts: false, figures: () => homeCardFigures(state, companyHubFigures) },
  moneyWithOwner: () => homeCardFigures(state, publishedMoneyWithOwner),
  assistant: async () => {
    const [{ companyAssistant }, { HR_DOO_ASSISTANT }, { companyProposer, companyAcceptance }, { hrDooOperations }, { useStatementSync }, { gmailForDrafts }, { useMailSync }] = await Promise.all([
      import('./assistant/companyAssistant'),
      import('./packs/hr-doo/assistant/hrDooAssistant'),
      import('./assistant/operations/companyOperations'),
      import('./packs/hr-doo/assistant/operations/packOperations'),
      import('./imports/presentation/useStatementSync'),
      import('./invoicing/application/invoiceGoogle'),
      import('./mail/presentation/useMailSync'),
    ])
    const store = useWorkbook()
    const [{ browserFileOf }, { newCompanyBooks }] = await Promise.all([import('../../shared/app/browserFileCards'), import('./workbook/presentation/workbookFiles')])
    const file = browserFileOf(store, { id: 'company', name: words.name }, newCompanyBooks)
    const statementSync = useStatementSync()
    const { state: mailState } = useMailSync()
    const ports = {
      heldStatements: () => statementSync.waiting.value,
      // The answers are kept per file on this device, as the set-up card keeps them, so with no file open none is given.
      setUpAnswers: {
        given: (answer: string) => state.choice !== null && hasSetUpAnswer(state.choice.id, answer),
        give: (answer: string) => {
          if (state.choice !== null) keepSetUpAnswer(state.choice.id, answer)
        },
        takeBack: (answer: string) => {
          if (state.choice !== null) forgetSetUpAnswer(state.choice.id, answer)
        },
      },
      mailDrafts: {
        on: () => mailDraftsOn.value,
        switchTo: switchMailDrafts,
        gmail: () => gmailForDrafts(state.workbook?.source === 'drive'),
        askGmail: () => tokenFor('gmail.compose', null),
      },
      pack: hrDooOperations({ anonymising: anonymisingNow, rates: () => everydayRates(rates.value) }),
    }
    return companyAssistant(
      HR_DOO_ASSISTANT,
      {
        status: () => (state.workbook !== null ? 'open' : state.status === 'opening' ? 'opening' : 'none'),
        workbook: () => state.workbook,
        records: () => state.records,
        rates: () => everydayRates(rates.value),
        statementMail: () => ({ readAt: mailState.readAt, stopped: mailState.stopped !== null }),
      },
      () => [
        ...(state.records === null ? [] : installedPack().employees(state.records)),
        ...personSpellings(state.workbook?.settings.personPayees ?? [], state.workbook?.counterparties ?? []).map((name) => ({ name, employee: false, ibans: [] })),
      ],
      { proposer: companyProposer(store, ports, file), acceptance: companyAcceptance(store, ports, file) },
    )
  },
  // Nothing chosen and nothing kept: onboarding takes it, whatever screen the address names.
  setUpLines: () => (state.workbook === null ? [] : gettingSetUp(state.workbook, categoriesLookRight.value, deliveryOffered.value)),
  data: companyData,
  firstRun: () => isFirstRun(state),
  startPath: ONBOARDING_ROUTE,
  syncGroup: companySyncGroup,
  ratesDemand: () => (state.workbook === null ? null : installedPack().ratesDemand(state.workbook)),
  // Written inline so the production build folds it away with the gallery's chunk.
  ...(import.meta.env.DEV || import.meta.env.VITE_FAKE_WORKBOOK === 'true' ? { gallery: async () => (await import('./gallery/CompanyGallery.vue')).default } : {}),
  booksKeptIn: () => loadWorkbookChoice(COMPANY_APP)?.source ?? null,
  start(router, googleReturn) {
    const unbindFilters = bindFiltersToRouter(router)
    void useGoogleReturn(googleReturn).then(async (opened) => {
      await router.isReady()
      // A find onboarding left for ends on Overview, as the find step's own tap does.
      if (opened && router.currentRoute.value.path === ONBOARDING_ROUTE) await router.push('/company')
    })
    return unbindFilters
  },
}
