import { afterEach, describe, expect, it, vi } from 'vitest'

import type { AppScreen } from '../src/shared/app/appContribution'
import { pinLanguage, unpinLanguage } from './support/pinnedLanguage'

// The specs run without the Vue compiler or Nuxt UI's app, which each app's export control and the toasts need.
vi.mock('../src/apps/company/workbook-files/presentation/LocalWorkbookStatus.vue', () => ({ default: {} }))
vi.mock('../src/apps/loans/workbook/presentation/LocalLoansStatus.vue', () => ({ default: {} }))
vi.mock('../src/apps/investments/workbook/presentation/LocalInvestmentsStatus.vue', () => ({ default: {} }))
vi.mock('../src/apps/assets/workbook/presentation/LocalAssetsStatus.vue', () => ({ default: {} }))
vi.mock('../src/apps/spending/workbook/presentation/LocalSpendingStatus.vue', () => ({ default: {} }))
vi.mock('@nuxt/ui/composables/useToast', () => ({ useToast: () => ({ add: () => undefined }) }))

/** The most characters of a title the phone top bar shows whole at 360 px, beside the menu button, the app's mark and Sync. */
const TOP_BAR_CHARACTERS = 20

/** The names the phone top bar, or with `title` the menu and the browser tab, show for the pages that add or edit a record, as the language on screen gives them, each after its app's name. */
async function addAndEditTitles(language: 'en' | 'hr', pages: RegExp = /\/(new|edit)$/, shown: 'top bar' | 'title' = 'top bar'): Promise<readonly string[]> {
  await pinLanguage(language)
  const [spending, company, investments, loans, assets, pack] = await Promise.all([
    import('../src/apps/spending/app').then((module) => module.spendingApp),
    import('../src/apps/company/app').then((module) => module.companyApp),
    import('../src/apps/investments/app').then((module) => module.investmentsApp),
    import('../src/apps/loans/app').then((module) => module.loansApp),
    import('../src/apps/assets/app').then((module) => module.assetsApp),
    import('../src/apps/company/packs/hr-doo/hrDooPack').then((module) => module.hrDooPack),
  ])
  const titled = (app: string, screens: readonly AppScreen[]) =>
    screens.filter((screen) => pages.test(screen.path)).map((screen) => `${app}: ${shown === 'title' ? screen.title : (screen.topBarTitle ?? screen.title)}`)
  return [...[spending, company, investments, loans, assets].flatMap((app) => titled(app.name, app.screens)), ...titled(company.name, [...pack.screens, ...pack.pages])]
}

afterEach(() => {
  unpinLanguage()
})

describe('the title of a page that adds or edits a record', () => {
  it.each(['en', 'hr'] as const)('fits the phone top bar whole in %s, so the page is never named by its first words and an ellipsis', async (language) => {
    const titles = await addAndEditTitles(language)
    expect(titles.length).toBeGreaterThan(40)
    expect(titles.filter((title) => title.slice(title.indexOf(': ') + 2).length > TOP_BAR_CHARACTERS)).toEqual([])
  })

  it('starts with Uredi on every edit page in Croatian, the short imperative its button says', async () => {
    const titles = await addAndEditTitles('hr', /\/edit$/)
    expect(titles.length).toBeGreaterThan(20)
    expect(titles.filter((title) => !title.includes(': Uredi '))).toEqual([])
  })

  it.each([
    ['en', 'Add', 'Edit'],
    ['hr', 'Dodaj', 'Uredi'],
  ] as const)('reads %s: %s X on a page that adds and %s X on one that edits, in the menu and the browser tab', async (language, add, edit) => {
    const adding = await addAndEditTitles(language, /\/new$/, 'title')
    const editing = await addAndEditTitles(language, /\/edit$/, 'title')

    expect(adding.length).toBeGreaterThan(15)
    expect(editing.length).toBeGreaterThan(20)
    expect([...adding.filter((title) => !title.includes(`: ${add} `)), ...editing.filter((title) => !title.includes(`: ${edit} `))]).toEqual([])
  })
})
