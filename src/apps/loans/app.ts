import type { AppContribution, AppScreen } from '../../shared/app/appContribution'
import { loansData } from './workbook/presentation/loansData'
import { publishedLoanTargets } from './facts'
import { homeCardFigures } from '../../shared/app/homeCardFigures'
import { isFirstRun } from '../../shared/app/isFirstRun'
import { today } from '../../shared/calendar/civilDate'
import { DEFAULT_MONEY_FORMAT } from '../../shared/money/moneyFormat'
import { loadWorkbookChoice } from '../../shared/storage/infrastructure/workbookChoice'
import { readStatementsThrough, statementPayments, statementPaymentsFrom } from './bankLoans/application/statementPayments'
import { words as bankLoanWords } from './bankLoans/presentation/words'
import { LOANS_HOME_CARD } from './home/presentation/loansHomeCard'
import { loansHubFigures } from './home/presentation/loansHubFigures'
import { movementEntriesFrom, readMovementEntriesThrough } from './informalLoans/application/movementEntries'
import { words as informalLoanWords } from './informalLoans/presentation/words'
import {
  BANK_LOAN_EDIT_ROUTE,
  BANK_LOAN_NEW_ROUTE,
  BANK_LOAN_ROUTE,
  INFORMAL_LOAN_EDIT_ROUTE,
  INFORMAL_LOAN_NEW_ROUTE,
  INFORMAL_LOAN_ROUTE,
  LOANS_OVERVIEW_ROUTE,
  LOANS_SETTINGS_ROUTE,
  LOANS_START_ROUTE,
  MOVEMENT_EDIT_ROUTE,
  MOVEMENT_NEW_ROUTE,
  MOVEMENT_ROUTE,
  SCENARIO_EDIT_ROUTE,
  SCENARIO_NEW_ROUTE,
  SCENARIO_ROUTE,
  SCENARIOS_ROUTE,
  newInformalLoanLink,
} from './overview/presentation/loanLinks'
import { loansSetUp } from './overview/presentation/loansSetUp'
import { words as overviewWords } from './overview/presentation/words'
import { words as scenarioWords } from './scenarios/presentation/words'
import { words as settingsWords } from './settings/presentation/words'
import { loansSyncGroup } from './sync/presentation/loansSyncGroup'
import { words } from './words'
import { useLoansBooks } from './workbook/application/loansStore'
import { LOANS_APP } from './workbook/domain/loansApp'
import { resumeFileLookup } from '../../shared/storage/presentation/resumeFileLookup'
import { words as fileWords } from './workbook/presentation/words'

const OVERVIEW: AppScreen = { path: LOANS_OVERVIEW_ROUTE, title: overviewWords.title, icon: 'i-lucide-layout-dashboard', component: () => import('./overview/presentation/OverviewScreen.vue') }
const SCENARIOS: AppScreen = { path: SCENARIOS_ROUTE, title: scenarioWords.title, icon: 'i-lucide-scale', component: () => import('./scenarios/presentation/ScenariosScreen.vue') }
const SETTINGS: AppScreen = { path: LOANS_SETTINGS_ROUTE, title: settingsWords.title, icon: 'i-lucide-settings', component: () => import('./settings/presentation/SettingsScreen.vue') }

const { state } = useLoansBooks()

/** The loans kept in a file of their own beside the company's books: bank loans with the plan their terms give, and informal loans between people. */
export const loansApp: AppContribution = {
  id: LOANS_APP,
  name: words.name,
  colour: '--app-loans',
  async install(shell) {
    readStatementsThrough(() => statementPaymentsFrom(shell.linkedRows(), LOANS_APP))
    readMovementEntriesThrough(() => movementEntriesFrom(shell.linkedRows(), LOANS_APP))
    // Inline, not hoisted into a constant, so a production build folds it away with the fixture.
    if (import.meta.env.VITE_FAKE_WORKBOOK === 'true') {
      const { seedFakeLoans } = await import('./workbook/infrastructure/fake/seedFakeLoans')
      const { registerFakeLoansChat } = await import('./assistant/infrastructure/fake/fakeLoansChat')
      registerFakeLoansChat()
      await seedFakeLoans(new URLSearchParams(window.location.search).get('loans'))
    }
    // The real books of `npm run dev:real`, inline for the same reason.
    if (import.meta.env.DEV && import.meta.env.VITE_REAL_BOOKS === 'true') {
      const { seedRealBook } = await import('../../shared/storage/infrastructure/real/realBooks')
      await seedRealBook(LOANS_APP)
    }
  },
  screens: [
    OVERVIEW,
    SCENARIOS,
    {
      path: BANK_LOAN_ROUTE,
      needsRecord: true,
      under: LOANS_OVERVIEW_ROUTE,
      title: bankLoanWords.bankLoan,
      icon: 'i-lucide-landmark',
      component: () => import('./bankLoans/presentation/BankLoanScreen.vue'),
    },
    {
      path: BANK_LOAN_NEW_ROUTE,
      under: LOANS_OVERVIEW_ROUTE,
      title: bankLoanWords.loanForm.addTitle,
      icon: 'i-lucide-landmark',
      component: () => import('./bankLoans/presentation/BankLoanEditScreen.vue'),
    },
    {
      path: BANK_LOAN_EDIT_ROUTE,
      needsRecord: true,
      under: LOANS_OVERVIEW_ROUTE,
      title: bankLoanWords.loanForm.editTitle,
      icon: 'i-lucide-landmark',
      component: () => import('./bankLoans/presentation/BankLoanEditScreen.vue'),
    },
    {
      path: INFORMAL_LOAN_ROUTE,
      needsRecord: true,
      under: LOANS_OVERVIEW_ROUTE,
      title: informalLoanWords.informalLoan,
      icon: 'i-lucide-handshake',
      component: () => import('./informalLoans/presentation/InformalLoanScreen.vue'),
    },
    {
      path: INFORMAL_LOAN_NEW_ROUTE,
      under: LOANS_OVERVIEW_ROUTE,
      title: informalLoanWords.loanForm.addTitle,
      icon: 'i-lucide-handshake',
      component: () => import('./informalLoans/presentation/InformalLoanEditScreen.vue'),
    },
    {
      path: INFORMAL_LOAN_EDIT_ROUTE,
      needsRecord: true,
      under: LOANS_OVERVIEW_ROUTE,
      title: informalLoanWords.loanForm.editTitle,
      topBarTitle: informalLoanWords.editInformalLoanTopBar,
      icon: 'i-lucide-handshake',
      component: () => import('./informalLoans/presentation/InformalLoanEditScreen.vue'),
    },
    {
      path: MOVEMENT_ROUTE,
      needsRecord: true,
      under: LOANS_OVERVIEW_ROUTE,
      title: informalLoanWords.movementPage.title,
      icon: 'i-lucide-handshake',
      component: () => import('./informalLoans/presentation/MovementScreen.vue'),
    },
    {
      path: MOVEMENT_NEW_ROUTE,
      needsRecord: true,
      under: LOANS_OVERVIEW_ROUTE,
      title: informalLoanWords.movementForm.addTitle,
      icon: 'i-lucide-handshake',
      component: () => import('./informalLoans/presentation/MovementEditScreen.vue'),
    },
    {
      path: MOVEMENT_EDIT_ROUTE,
      needsRecord: true,
      under: LOANS_OVERVIEW_ROUTE,
      title: informalLoanWords.movementForm.changeTitle,
      icon: 'i-lucide-handshake',
      component: () => import('./informalLoans/presentation/MovementEditScreen.vue'),
    },
    {
      path: SCENARIO_ROUTE,
      needsRecord: true,
      under: SCENARIOS_ROUTE,
      title: scenarioWords.page.title,
      icon: 'i-lucide-scale',
      component: () => import('./scenarios/presentation/ScenarioScreen.vue'),
    },
    {
      path: SCENARIO_NEW_ROUTE,
      under: SCENARIOS_ROUTE,
      title: scenarioWords.editor.addTitle,
      icon: 'i-lucide-scale',
      component: () => import('./scenarios/presentation/ScenarioEditScreen.vue'),
    },
    {
      path: SCENARIO_EDIT_ROUTE,
      needsRecord: true,
      under: SCENARIOS_ROUTE,
      title: scenarioWords.editor.editTitle,
      icon: 'i-lucide-scale',
      component: () => import('./scenarios/presentation/ScenarioEditScreen.vue'),
    },
    SETTINGS,
    { path: LOANS_START_ROUTE, title: words.start, icon: 'i-lucide-door-open', component: () => import('./onboarding/presentation/StartScreen.vue'), bare: true },
  ],
  menu: () => [OVERVIEW, SCENARIOS],
  settings: SETTINGS,
  subtitle: () => null,
  // Until Loans has settings of its own, it shows euros in the language's format.
  moneyFormat: () => DEFAULT_MONEY_FORMAT,
  assistant: async () => {
    const [{ loansAssistant }, { loansProposer, loansAcceptance }] = await Promise.all([import('./assistant/loansAssistant'), import('./assistant/operations/loansOperations')])
    const store = useLoansBooks()
    const [{ browserFileOf }, { newLoansFileContents, LOCAL_LOANS_TITLE }] = await Promise.all([import('../../shared/app/browserFileCards'), import('./workbook/presentation/loansFile')])
    const file = browserFileOf(store, { id: 'loans', name: words.name }, () => ({ contents: newLoansFileContents(store), title: LOCAL_LOANS_TITLE }))
    return loansAssistant(
      { status: () => (state.workbook !== null ? 'open' : state.status === 'opening' ? 'opening' : 'none'), book: () => state.workbook, statementPayments },
      { proposer: loansProposer(store, file), acceptance: loansAcceptance(store, file) },
    )
  },
  homeCard: LOANS_HOME_CARD,
  hub: { counts: true, figures: () => homeCardFigures(state, (book) => loansHubFigures(book, today())) },
  setUpLines: () => (state.workbook === null ? [] : loansSetUp(state.workbook)),
  data: loansData,
  firstRun: () => isFirstRun(state),
  startPath: LOANS_START_ROUTE,
  syncGroup: loansSyncGroup,
  loanTargets: publishedLoanTargets,
  newInformalLoan: newInformalLoanLink(),
  booksKeptIn: () => loadWorkbookChoice(LOANS_APP)?.source ?? null,
  // The shell hands over only a find or a pick the Loans file asked Google for. The page's sync resumes a sync.
  start(router, googleReturn) {
    resumeFileLookup({ store: useLoansBooks(), words: fileWords, startRoute: LOANS_START_ROUTE, overviewRoute: LOANS_OVERVIEW_ROUTE }, router, googleReturn)
    return () => {}
  },
}
