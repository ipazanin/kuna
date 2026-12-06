import type { AppContribution, AppScreen } from '../../shared/app/appContribution'
import { LOCAL_INVESTMENTS_TITLE } from './workbook/domain/investmentsBooks'
import { isFirstRun } from '../../shared/app/isFirstRun'
import { investmentsData } from './workbook/presentation/investmentsData'
import { DEFAULT_MONEY_FORMAT } from '../../shared/money/moneyFormat'
import { loadWorkbookChoice } from '../../shared/storage/infrastructure/workbookChoice'
import { INVESTMENTS_HOME_CARD } from './home/presentation/investmentsHomeCard'
import { investmentsHubFigures } from './home/presentation/investmentsHubFigures'
import { shownPortfolio } from './home/presentation/shownPortfolio'
import { INVESTMENTS_OVERVIEW_ROUTE, INVESTMENTS_SETTINGS_ROUTE, INVESTMENTS_START_ROUTE } from './overview/presentation/investmentLinks'
import { ACCOUNT_EDIT_ROUTE, ACCOUNT_NEW_ROUTE, ACCOUNT_ROUTE } from './accounts/presentation/accountLinks'
import { words as accountWords } from './accounts/presentation/words'
import { HOLDING_EDIT_ROUTE, HOLDING_NEW_ROUTE, HOLDING_ROUTE, HOLDINGS_ROUTE } from './holdings/presentation/holdingLinks'
import { TRANSACTION_EDIT_ROUTE, TRANSACTION_NEW_ROUTE, TRANSACTION_ROUTE } from './transactions/presentation/transactionPages'
import { usePortfolio } from './holdings/presentation/usePortfolio'
import { useMailReports } from './mail/presentation/useMailReports'
import { TRANSACTIONS_ROUTE } from './transactions/domain/transactionLinks'
import { words as transactionWords } from './transactions/presentation/words'
import { words as holdingsWords } from './holdings/presentation/words'
import { investmentsSetUp } from './overview/presentation/investmentsSetUp'
import { words as overviewWords } from './overview/presentation/words'
import { PERFORMANCE_ROUTE } from './performance/presentation/performanceLinks'
import { words as performanceWords } from './performance/presentation/words'
import { words as settingsWords } from './settings/presentation/words'
import { TAX_ROUTE } from './tax/presentation/taxLinks'
import { confirmHistoryComplete, forgetHistoryComplete, useTaxShown } from './tax/presentation/useTaxShown'
import { words as taxWords } from './tax/presentation/words'
import { publishedCashMovements } from './transactions/application/publishedCashMovements'
import { RECORD_NOTES_OF_EVERY_LANGUAGE } from './imports/application/recordNotes'
import { investmentsSyncGroup } from './sync/presentation/investmentsSyncGroup'
import { words } from './words'
import { useInvestmentsBooks } from './workbook/application/investmentsStore'
import { INVESTMENTS_APP } from './workbook/domain/investmentsApp'
import { resumeFileLookup } from '../../shared/storage/presentation/resumeFileLookup'
import { words as fileWords } from './workbook/presentation/words'
import { pageRequestCounts, startPrices, usePrices } from './prices/presentation/usePrices'
import type { InvestmentsPorts } from './assistant/operations/investmentsOperations'
import { PRICE_VENDORS } from './prices/infrastructure/vendors/priceVendors'
import { storedKeyTest, storedSecret } from '../../shared/secrets/infrastructure/browserSecrets'

const OVERVIEW: AppScreen = { path: INVESTMENTS_OVERVIEW_ROUTE, title: overviewWords.title, icon: 'i-lucide-layout-dashboard', component: () => import('./overview/presentation/OverviewScreen.vue') }
const HOLDINGS: AppScreen = { path: HOLDINGS_ROUTE, title: holdingsWords.title, icon: 'i-lucide-layers', component: () => import('./holdings/presentation/HoldingsScreen.vue') }
const TRANSACTIONS: AppScreen = {
  path: TRANSACTIONS_ROUTE,
  title: transactionWords.title,
  icon: 'i-lucide-arrow-left-right',
  component: () => import('./transactions/presentation/TransactionsScreen.vue'),
}
const PERFORMANCE: AppScreen = {
  path: PERFORMANCE_ROUTE,
  title: performanceWords.title,
  icon: 'i-lucide-chart-spline',
  component: () => import('./performance/presentation/PerformanceScreen.vue'),
}
const TAX: AppScreen = { path: TAX_ROUTE, title: taxWords.title, icon: 'i-lucide-landmark', component: () => import('./tax/presentation/TaxScreen.vue') }
const SETTINGS: AppScreen = { path: INVESTMENTS_SETTINGS_ROUTE, title: settingsWords.title, icon: 'i-lucide-settings', component: () => import('./settings/presentation/SettingsScreen.vue') }

const { state } = useInvestmentsBooks()
const { figures, sources, gaps } = usePortfolio()
const taxShown = useTaxShown()

/** The investments kept in a file of their own: every trade, income, deposit, exchange and transfer of the brokers' accounts. */
export const investmentsApp: AppContribution = {
  id: INVESTMENTS_APP,
  name: words.name,
  colour: '--app-investments',
  async install() {
    // Inline, not hoisted into a constant, so a production build folds it away with the fixture.
    if (import.meta.env.VITE_FAKE_WORKBOOK === 'true') {
      const { seedFakeInvestments } = await import('./workbook/infrastructure/fake/seedFakeInvestments')
      const { registerFakeInvestmentsChat } = await import('./assistant/infrastructure/fake/fakeInvestmentsChat')
      registerFakeInvestmentsChat()
      const query = new URLSearchParams(window.location.search)
      await seedFakeInvestments(query.get('investments'), query.get('prices'), query.get('keys'))
    }
    // The real books of `npm run dev:real`, inline for the same reason.
    if (import.meta.env.DEV && import.meta.env.VITE_REAL_BOOKS === 'true') {
      const { seedRealInvestments } = await import('./workbook/infrastructure/real/seedRealInvestments')
      await seedRealInvestments()
    }
  },
  screens: [
    OVERVIEW,
    HOLDINGS,
    TRANSACTIONS,
    PERFORMANCE,
    TAX,
    { path: HOLDING_ROUTE, needsRecord: true, under: HOLDINGS_ROUTE, title: holdingsWords.holding, icon: 'i-lucide-chart-line', component: () => import('./holdings/presentation/HoldingScreen.vue') },
    {
      path: HOLDING_NEW_ROUTE,
      under: HOLDINGS_ROUTE,
      title: holdingsWords.instrumentDialog.addTitle,
      icon: 'i-lucide-chart-line',
      component: () => import('./holdings/presentation/HoldingEditScreen.vue'),
    },
    {
      path: HOLDING_EDIT_ROUTE,
      needsRecord: true,
      under: HOLDINGS_ROUTE,
      title: holdingsWords.instrumentDialog.changeTitle,
      icon: 'i-lucide-chart-line',
      component: () => import('./holdings/presentation/HoldingEditScreen.vue'),
    },
    {
      path: TRANSACTION_ROUTE,
      needsRecord: true,
      under: TRANSACTIONS_ROUTE,
      title: transactionWords.page.title,
      icon: 'i-lucide-arrow-left-right',
      component: () => import('./transactions/presentation/TransactionScreen.vue'),
    },
    {
      path: TRANSACTION_NEW_ROUTE,
      under: TRANSACTIONS_ROUTE,
      title: transactionWords.dialog.addTitle,
      icon: 'i-lucide-arrow-left-right',
      component: () => import('./transactions/presentation/TransactionEditScreen.vue'),
    },
    {
      path: TRANSACTION_EDIT_ROUTE,
      needsRecord: true,
      under: TRANSACTIONS_ROUTE,
      title: transactionWords.dialog.changeTitle,
      icon: 'i-lucide-arrow-left-right',
      component: () => import('./transactions/presentation/TransactionEditScreen.vue'),
    },
    {
      path: ACCOUNT_ROUTE,
      needsRecord: true,
      under: INVESTMENTS_SETTINGS_ROUTE,
      title: accountWords.page.title,
      icon: 'i-lucide-wallet',
      component: () => import('./accounts/presentation/AccountScreen.vue'),
    },
    {
      path: ACCOUNT_NEW_ROUTE,
      under: INVESTMENTS_SETTINGS_ROUTE,
      title: settingsWords.accountDialog.addTitle,
      icon: 'i-lucide-wallet',
      component: () => import('./accounts/presentation/AccountEditScreen.vue'),
    },
    {
      path: ACCOUNT_EDIT_ROUTE,
      needsRecord: true,
      under: INVESTMENTS_SETTINGS_ROUTE,
      title: settingsWords.accountDialog.changeTitle,
      icon: 'i-lucide-wallet',
      component: () => import('./accounts/presentation/AccountEditScreen.vue'),
    },
    SETTINGS,
    { path: INVESTMENTS_START_ROUTE, title: words.start, icon: 'i-lucide-door-open', component: () => import('./onboarding/presentation/StartScreen.vue'), bare: true },
  ],
  menu: () => [OVERVIEW, HOLDINGS, TRANSACTIONS, PERFORMANCE, TAX],
  settings: SETTINGS,
  subtitle: () => null,
  // Every figure leaves the app in euros, so it shows them in the language's format.
  moneyFormat: () => DEFAULT_MONEY_FORMAT,
  assistant: async () => {
    const [{ investmentsAssistant }, { investmentsProposer, investmentsAcceptance }, { askAgainInBackground, fetchAddedInBackground }, { useSymbolSearch }] = await Promise.all([
      import('./assistant/investmentsAssistant'),
      import('./assistant/operations/investmentsOperations'),
      import('./prices/presentation/pricesStep'),
      import('./prices/presentation/useSymbolSearch'),
    ])
    const store = useInvestmentsBooks()
    const [{ browserFileOf }, { newInvestmentsFileContents }] = await Promise.all([import('../../shared/app/browserFileCards'), import('./workbook/presentation/investmentsFile')])
    const file = browserFileOf(store, { id: 'investments', name: words.name }, () => ({ contents: newInvestmentsFileContents(store), title: LOCAL_INVESTMENTS_TITLE }))
    const prices = usePrices()
    const { reading, reader: mailReader, state: mailState } = useMailReports()
    const ports: InvestmentsPorts = {
      rates: () => sources.value?.rates ?? null,
      fetchAddedPrices: () => fetchAddedInBackground(prices),
      askPricesAgain: (keys) => askAgainInBackground(prices, keys),
      listings: useSymbolSearch(),
      gaps: () => gaps.value,
      prices,
      pricesFile: () => prices.state.copy?.file ?? null,
      now: () => new Date().toISOString(),
      mailReport: () => reading.value,
      history: { file: () => state.choice?.id ?? null, given: () => taxShown.value, give: confirmHistoryComplete, takeBack: forgetHistoryComplete },
      requestCounts: pageRequestCounts,
    }
    return investmentsAssistant(
      {
        status: () => (state.workbook !== null ? 'open' : state.status === 'opening' ? 'opening' : 'none'),
        book: () => state.workbook?.book ?? null,
        sources: () => sources.value,
        taxShown: () => taxShown.value,
        mailReport: () => reading.value,
        vendors: () =>
          PRICE_VENDORS.map((vendor) => ({
            id: vendor.id,
            name: vendor.name,
            needsKey: vendor.needsKey,
            perDay: vendor.limits.perDay,
            keyKept: storedSecret(vendor.id) !== null,
            keyTest: storedKeyTest(vendor.id),
            requestsToday: pageRequestCounts.today(vendor.id),
          })),
        prices: () => prices.state.copy?.file ?? null,
        mailReader: () => (mailReader.value === null ? null : { on: mailReader.value.on, readAt: mailState.readAt, stopped: mailState.stopped !== null }),
        gaps: () => gaps.value,
        importNotes: RECORD_NOTES_OF_EVERY_LANGUAGE,
      },
      { proposer: investmentsProposer(store, ports, file), acceptance: investmentsAcceptance(store, ports, file) },
    )
  },
  homeCard: INVESTMENTS_HOME_CARD,
  hub: { counts: true, figures: () => shownPortfolio(({ figures, gaps }) => investmentsHubFigures(figures, gaps)) },
  setUpLines: () => (state.workbook === null ? [] : investmentsSetUp(state.workbook.book, figures.value, taxShown.value)),
  data: investmentsData,
  firstRun: () => isFirstRun(state),
  startPath: INVESTMENTS_START_ROUTE,
  syncGroup: investmentsSyncGroup,
  cashMovements: publishedCashMovements,
  // Written inline so the production build folds it away with the gallery's chunk.
  ...(import.meta.env.DEV || import.meta.env.VITE_FAKE_WORKBOOK === 'true' ? { gallery: async () => (await import('./gallery/InvestmentsGallery.vue')).default } : {}),
  booksKeptIn: () => loadWorkbookChoice(INVESTMENTS_APP)?.source ?? null,
  // The shell hands over only a find or a pick the Investments file asked Google for. The page's sync resumes a sync.
  // The prices of the file on screen come on screen with it, and a file kept in this browser fetches the day's prices once it is read.
  start(router, googleReturn) {
    const stopPrices = startPrices()
    resumeFileLookup({ store: useInvestmentsBooks(), words: fileWords, startRoute: INVESTMENTS_START_ROUTE, overviewRoute: INVESTMENTS_OVERVIEW_ROUTE }, router, googleReturn)
    return stopPrices
  },
}
