import type { AppContribution, AppScreen } from '../../shared/app/appContribution'
import { assetsData } from './workbook/presentation/assetsData'
import { homeCardFigures } from '../../shared/app/homeCardFigures'
import { isFirstRun } from '../../shared/app/isFirstRun'
import { today } from '../../shared/calendar/civilDate'
import { DEFAULT_MONEY_FORMAT } from '../../shared/money/moneyFormat'
import { loadWorkbookChoice } from '../../shared/storage/infrastructure/workbookChoice'
import { resumeFileLookup } from '../../shared/storage/presentation/resumeFileLookup'
import { words as assetWords } from './asset/presentation/words'
import { ASSETS_HOME_CARD } from './home/presentation/assetsHomeCard'
import { assetsHubFigures } from './home/presentation/assetsHubFigures'
import { startHouseIndex, useHouseIndex } from './houseIndex/presentation/useHouseIndex'
import { assetLoans } from './loans/application/assetLoans'
import { publishedAssets } from './asset/application/publishedAssets'
import { assetRows, assetRowsFrom, readAssetRowsThrough } from './rows/application/linkedRows'
import { ASSET_ROUTE } from './overview/domain/assetRoute'
import { ASSET_EDIT_ROUTE, ASSET_NEW_ROUTE, ASSETS_OVERVIEW_ROUTE, ASSETS_SETTINGS_ROUTE, ASSETS_START_ROUTE } from './overview/presentation/assetLinks'
import { assetsSetUp } from './overview/presentation/assetsSetUp'
import { words as overviewWords } from './overview/presentation/words'
import { words as settingsWords } from './settings/presentation/words'
import { assetsSyncGroup } from './sync/presentation/assetsSyncGroup'
import { words } from './words'
import { useAssetsBooks } from './workbook/application/assetsStore'
import { ASSETS_APP } from './workbook/domain/assetsApp'
import { words as fileWords } from './workbook/presentation/words'

const OVERVIEW: AppScreen = { path: ASSETS_OVERVIEW_ROUTE, title: overviewWords.title, icon: 'i-lucide-layout-dashboard', component: () => import('./overview/presentation/OverviewScreen.vue') }
const SETTINGS: AppScreen = { path: ASSETS_SETTINGS_ROUTE, title: settingsWords.title, icon: 'i-lucide-settings', component: () => import('./settings/presentation/SettingsScreen.vue') }

const { state } = useAssetsBooks()
const index = useHouseIndex()

/** What you own, kept in a file of its own: each asset with its valuations, the flat carried by the house price index and the car by the customs table. */
export const assetsApp: AppContribution = {
  id: ASSETS_APP,
  name: words.name,
  colour: '--app-assets',
  async install(shell) {
    readAssetRowsThrough(() => assetRowsFrom(shell.linkedRows(), ASSETS_APP))
    // Inline, not hoisted into a constant, so a production build folds it away with the fixture.
    if (import.meta.env.VITE_FAKE_WORKBOOK === 'true') {
      const { seedFakeAssets } = await import('./workbook/infrastructure/fake/seedFakeAssets')
      const { registerFakeAssetsChat } = await import('./assistant/infrastructure/fake/fakeAssetsChat')
      registerFakeAssetsChat()
      await seedFakeAssets(new URLSearchParams(window.location.search).get('assets'))
    }
    // The real books of `npm run dev:real`, inline for the same reason.
    if (import.meta.env.DEV && import.meta.env.VITE_REAL_BOOKS === 'true') {
      const { seedRealBook } = await import('../../shared/storage/infrastructure/real/realBooks')
      await seedRealBook(ASSETS_APP)
    }
  },
  screens: [
    OVERVIEW,
    { path: ASSET_ROUTE, needsRecord: true, under: ASSETS_OVERVIEW_ROUTE, title: assetWords.asset, icon: 'i-lucide-house', component: () => import('./asset/presentation/AssetScreen.vue') },
    { path: ASSET_NEW_ROUTE, under: ASSETS_OVERVIEW_ROUTE, title: assetWords.assetForm.addTitle, icon: 'i-lucide-house-plus', component: () => import('./asset/presentation/AssetEditScreen.vue') },
    {
      path: ASSET_EDIT_ROUTE,
      needsRecord: true,
      under: ASSETS_OVERVIEW_ROUTE,
      title: assetWords.assetForm.editTitle,
      icon: 'i-lucide-house',
      component: () => import('./asset/presentation/AssetEditScreen.vue'),
    },
    SETTINGS,
    { path: ASSETS_START_ROUTE, title: words.start, icon: 'i-lucide-door-open', component: () => import('./onboarding/presentation/StartScreen.vue'), bare: true },
  ],
  menu: () => [OVERVIEW],
  settings: SETTINGS,
  subtitle: () => null,
  // Every figure is in euros, so it shows them in the language's format.
  moneyFormat: () => DEFAULT_MONEY_FORMAT,
  assistant: async () => {
    const [{ assetsAssistant }, { assetsProposer, assetsAcceptance }] = await Promise.all([import('./assistant/assetsAssistant'), import('./assistant/operations/assetsOperations')])
    const store = useAssetsBooks()
    const [{ browserFileOf }, { newAssetsFileContents, LOCAL_ASSETS_TITLE }] = await Promise.all([import('../../shared/app/browserFileCards'), import('./workbook/presentation/assetsFile')])
    const file = browserFileOf(store, { id: 'assets', name: words.name }, () => ({ contents: newAssetsFileContents(store), title: LOCAL_ASSETS_TITLE }))
    const loansToday = () => assetLoans(today())
    return assetsAssistant(
      { status: () => (state.workbook !== null ? 'open' : state.status === 'opening' ? 'opening' : 'none'), book: () => state.workbook, index: () => index.value, loans: assetLoans, rows: assetRows },
      { proposer: assetsProposer(store, loansToday, file), acceptance: assetsAcceptance(store, loansToday, file) },
    )
  },
  homeCard: ASSETS_HOME_CARD,
  hub: { counts: true, figures: () => homeCardFigures(state, (book) => assetsHubFigures(book, today(), index.value, assetLoans(today()))) },
  setUpLines: () => (state.workbook === null ? [] : assetsSetUp(state.workbook)),
  data: assetsData,
  firstRun: () => isFirstRun(state),
  startPath: ASSETS_START_ROUTE,
  setUpOrder: { after: 'loans', why: words.setUpAfterLoans },
  syncGroup: assetsSyncGroup,
  assets: publishedAssets,
  booksKeptIn: () => loadWorkbookChoice(ASSETS_APP)?.source ?? null,
  // The shell hands over only a find or a pick the Assets file asked Google for. The page's sync resumes a sync.
  start(router, googleReturn) {
    const stopIndex = startHouseIndex()
    resumeFileLookup({ store: useAssetsBooks(), words: fileWords, startRoute: ASSETS_START_ROUTE, overviewRoute: ASSETS_OVERVIEW_ROUTE }, router, googleReturn)
    return stopIndex
  },
}
