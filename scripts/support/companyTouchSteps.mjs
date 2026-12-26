import { hr as analysisCroatian } from '../../src/apps/company/analysis/presentation/words.ts'
import { en as billingEnglish, hr as billingCroatian } from '../../src/apps/company/billingPlan/presentation/words.ts'
import { en as invoicingEnglish, hr as invoicingCroatian } from '../../src/apps/company/invoicing/presentation/words.ts'
import { en as overviewEnglish, hr as overviewCroatian } from '../../src/apps/company/overview/presentation/words.ts'
import { en as transactionsEnglish, hr as transactionsCroatian } from '../../src/apps/company/transactions/presentation/words.ts'
import { en as writesEnglish, hr as writesCroatian } from '../../src/shared/storage/presentation/words.ts'
import { en as settingsEnglish, hr as settingsCroatian } from '../../src/shell/settings/words.ts'
import { floatPhoneScrollbars } from './browsers.mjs'
import { collapseAndExpand } from './cardFlows.mjs'
import {
  accessClosedFlow,
  browserMailFlow,
  heldStatementFlow,
  heldStatementFlowIn,
  mailAccessFlow,
  mailFailedFlow,
  mailFiledFlow,
  mailListFlowIn,
  mailNothingNewFlow,
  mailOffFlow,
  mailPlanSpecimenFlow,
  mailRateLimitedFlow,
  mailSaveAsksFlow,
  mailWindowFlow,
  saveFailsFlow,
  savesWaitingFlow,
  statementSyncFlow,
  syncRunningFlow,
} from './companyBooksFlows.mjs'
import {
  cardSettlementIbansFlow,
  cardSettlementIbansFlowIn,
  changeCategoryFlow,
  changeCategoryFlowIn,
  clientEditPageFlowIn,
  clientIbansFlow,
  clientIbansFlowIn,
  counterpartyEditFlowIn,
  counterpartyPageFlowIn,
  importCamtFlow,
  importCamtLookAlikeFlowIn,
  importTableFlow,
  importTableFlowIn,
  invoiceFlow,
  invoiceFlowIn,
  invoiceRunFlow,
  invoiceRunFlowIn,
  itemsMoveBlockedFlowIn,
  ownerShareFlow,
  ownerShareFlowIn,
  ownerShareMenuFlowIn,
  placedRefileFlowIn,
  placedSplitFlowIn,
  placePaymentFlowIn,
  refusedSplitFlowIn,
  reviewSplitFlow,
  reviewSplitFlowIn,
  rowIdsFlow,
  rowIdsFlowIn,
  rowsDialogsFlowIn,
  shareFillFlow,
  shareFillFlowIn,
  splitFlow,
  splitFlowIn,
  transactionPageFlowIn,
} from './companyFlows.mjs'
import {
  categoryFiltersFlow,
  categoryFiltersFlowIn,
  categoryFlow,
  categoryFlowIn,
  dismissFlow,
  dismissFlowIn,
  missingCategoryFlowIn,
  newerClassFlow,
  newerClassFlowIn,
  ruleLabelsFlowIn,
  rulesEditorFlow,
  rulesEditorFlowIn,
} from './companySortingFlows.mjs'
import { shootAt } from './flowHelpers.mjs'
import {
  advanceFlow,
  advanceFlowIn,
  advancePaidBackFlowIn,
  advancePaidBackTwiceFlowIn,
  assetFlow,
  assetFlowIn,
  employeeFlow,
  employeeFlowIn,
  ownerNetFlow,
  ownerNetUnregisteredFlow,
  planFlow,
  planFlowIn,
  planOwnerPayCountedFlow,
  planOwnerPayCountedFlowIn,
  planTabFlow,
  planTabFlowIn,
  salariesFlow,
  scenarioFlow,
  scenarioFlowIn,
  startingScenariosFlow,
  startingScenariosFlowIn,
} from './hrDooFlows.mjs'
import { savesWaitingBenchmarkFlow } from './investmentsFlows.mjs'
import { heldPassOverFlowIn, kunaMailFlowIn } from './mailFlows.mjs'
import { openScreen } from './openScreen.mjs'
import { onSampleDay } from './pageClock.mjs'
import { pageTabsFlow, yearTabLinkFlow } from './pageTabFlows.mjs'
import { delay } from './pressing.mjs'
import { settleCharts } from './settleCharts.mjs'
import { spendingCategoryColourFlowIn } from './spendingSortingFlows.mjs'
import { expect, hashOf, inspect, stepList, tapChart, topBarTitle, touchOpeners, waitForText, waitForTitle } from './touchHelpers.mjs'
import { tripAddDeleteFlowIn, tripDriveFilingFlowIn, tripsFlow, tripsFlowIn } from './tripFlows.mjs'
import { screenshotWholePage } from './wholePage.mjs'

/**
 * `ready` appears once the screen drew the fake workbook. `name` names the step of a screen with tabs. `p=all` resets the filters the drills left
 * behind. A screen collapses and expands its first collapsible card, unless `cards: false` says it has none.
 */
const SCREENS = [
  { hash: '#/company/transactions?tab=import', title: 'Transactions', ready: '[data-testid="import-file"]', cards: false },
  { hash: '#/company/analysis?p=all', title: 'Analysis', ready: '[data-testid="cost-line"]' },
  { name: 'analysis-croatian', hash: '&lang=hr#/company/analysis?p=all', title: 'Analiza', ready: '[data-testid="cost-line"]' },
  { name: 'analysis-compare-croatian', hash: '&lang=hr#/company/analysis?tab=compare&p=all', title: 'Analiza', ready: '.data-table' },
  { hash: '#/company/invoicing?p=all', title: 'Invoicing', ready: '[data-testid="invoice-list"]' },
  { name: 'year-accountant', hash: '#/company/year?year=2025&p=all', title: 'Year', ready: '[data-testid="line-statuses"]' },
  { name: 'year-statements', hash: '#/company/year?year=2025&tab=statements&p=all', title: 'Year', ready: '[data-testid="comparison-pl"]' },
  { name: 'year-taxes', hash: '#/company/year?tab=taxes&p=all', title: 'Year', ready: '[data-testid="corporate-tax"]' },
  { name: 'year-assets', hash: '#/company/year?tab=assets&p=all', title: 'Year', ready: '[data-testid="asset-register"]' },
  { name: 'year-forecast', hash: '#/company/year?p=all', title: 'Year', ready: '[data-testid="forecast-tiles"]', cards: false },
  { name: 'year-plan', hash: '#/company/year?tab=plan&p=all', title: 'Year', ready: '[data-testid="plan-editor"]', cards: false },
  { name: 'year-pay', hash: '#/company/year?year=2027&tab=pay&p=all', title: 'Year', ready: '[data-testid="scenario-editor"]' },
  { hash: '#/company/owner?tab=owed&p=all', title: 'Owner', ready: '[data-testid="loan-list"]' },
  { name: 'transactions-review', hash: '#/company/transactions?tab=review&p=all', title: 'Transactions', ready: '[data-testid="open-filters"]' },
  { name: 'company-sorting-labels', hash: '#/company/sorting?tab=labels', title: 'Sorting', ready: '[data-testid="company-labels"]', cards: false },
  {
    name: 'transactions-labelled',
    hash: '#/company/transactions?p=all&lb=label:00000000-0000-4000-8000-000900000001',
    title: 'Transactions',
    ready: '[data-testid="company-row-labels"]',
    cards: false,
  },
  { name: 'company-settings', hash: '#/company/settings', title: 'Settings', ready: '[data-testid="settings-tabs"]' },
  { name: 'company-sorting-rules', hash: '#/company/sorting?tab=rules', title: 'Sorting', ready: '[data-testid="company-rules"]' },
  { name: 'company-settings-tax-rules', hash: '#/company/settings?tab=tax-rules', title: 'Settings', ready: '[data-testid="rule-row"]' },
  { name: 'company-settings-books', hash: '#/company/settings?tab=books', title: 'Settings', ready: '[data-testid="data-source-card"]', cards: false },
  { name: 'kuna-settings', hash: '#/settings', title: settingsEnglish.menu, ready: '[data-testid="sync-card"]', cards: false },
]

/**
 * Overview's waiting card, the filter sheet, grouping and a card purchase's merchant on Transactions, a payee's breakdown, the drills from charts and figures on Overview,
 * Salaries, Year and Owner, Owner's tabs and advances, and the billing plan and pay scenarios.
 */
export function companyDrillTouchSteps({ page, width, shoot, shots, BASE }) {
  const { steps, step } = stepList()
  const { open, openFreshBrowser } = touchOpeners(BASE)

  for (const [suffix, words] of [
    ['', { overview: overviewEnglish, transactions: transactionsEnglish, query: '' }],
    ['-croatian', { overview: overviewCroatian, transactions: transactionsCroatian, query: '&lang=hr' }],
  ]) {
    step(`waiting-review${suffix}`, '#/company', async () => {
      await open(page, `${words.query}#/company`, words.overview.title)
      await page.waitForSelector('[data-testid="waiting-for-you"]')
      await shoot(`overview-waiting${suffix}`)
      await waitForText(page, '[data-testid="waiting-for-you"] [data-job="review"] a .list-row-caption', words.overview.waiting.links.review)
      const reviewLink = await page.waitForSelector('[data-testid="waiting-for-you"] [data-job="review"] a')
      await reviewLink.evaluate((element) => element.scrollIntoView({ block: 'center' }))
      await delay(200)
      await reviewLink.tap()
      await waitForTitle(page, words.transactions.title)
      await expect(reviewCount(page), (count) => count === 2, 'the waiting line did not open the queue with its two rows')
    })
  }

  step('waiting-corporate-tax', '#/company', async () => {
    await openFreshBrowser(page, '#/company', 'Overview')
    await waitForText(page, '[data-testid="waiting-for-you"] [data-job="corporate-tax"] a .list-row-caption', 'Year, Taxes')
    const taxLink = await page.waitForSelector('[data-testid="waiting-for-you"] [data-job="corporate-tax"] a')
    await taxLink.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await delay(200)
    await taxLink.tap()
    await waitForTitle(page, 'Year')
    await expect(hashOf(page), (hash) => hash.includes('tab=taxes') && hash.endsWith('#corporate-tax'), 'the waiting line did not open the Taxes tab at the corporate tax')
    await page.waitForSelector('[data-testid="corporate-tax-overdue"]', { visible: true })
    await inspect(page, `${width}px year taxes from the waiting card`)
    await shoot('year-taxes-overdue')
  })

  step('filter-sheet', '#/company/transactions', async () => {
    await open(page, '#/company/transactions?p=all&review=1', 'Transactions')
    await expect(filterCount(page), (count) => count === '1', 'the filter button does not count one active filter')
    await page.waitForSelector('[data-testid="transaction-card"]')
    await shoot('transactions-cards')
    await page.tap('[data-testid="open-filters"]')
    await waitForText(page, '[role="dialog"] [aria-label="Active filters"]', 'Needs review')
    await delay(300)
    await inspect(page, `${width}px filter sheet open`)
    await shoot('filter-sheet')
    const before = await totalOf(page)
    const lastThree = await waitForText(page, '[role="dialog"] button[aria-pressed]', 'Last 3 months')
    await lastThree.tap()
    await page.waitForFunction(() => window.location.hash.includes('p=l3'))
    const clearAll = await waitForText(page, '[role="dialog"] button', 'Clear')
    await clearAll.tap()
    await page.waitForFunction(() => !window.location.hash.includes('review=1'))
    await page.waitForFunction(() => !document.querySelector('[role="dialog"] [aria-label="Active filters"]'))
    const done = await waitForText(page, '[role="dialog"] button', 'Show results')
    await done.tap()
    await page.waitForFunction(() => !document.querySelector('[role="dialog"]'))
    await expect(filterCount(page), (count) => count === null, 'the filter button still counts a filter after Clear all')
    await expect(totalOf(page), (after) => after !== before, 'the total did not change with the period and the chips')
  })

  step('add-filter', '#/company/transactions', async () => {
    await open(page, '#/company/transactions?p=l12', 'Transactions')
    await page.tap('[data-testid="open-filters"]')
    await page.waitForSelector('[role="dialog"] [data-testid="add-filter"]')
    await delay(300)
    await page.tap('[role="dialog"] [data-testid="add-filter"]')
    await page.waitForSelector('[role="listbox"] [role="option"]')
    await page.keyboard.type('travel')
    const travel = await waitForText(page, '[role="option"]', 'Travel')
    await inspect(page, `${width}px suggestions open`, '[role="listbox"]')
    await travel.tap()
    await page.waitForFunction(() => window.location.hash.includes('travel'))
    await page.keyboard.press('Escape')
    const chip = await waitForText(page, '[role="dialog"] [data-testid="filter-chip"]', 'Category: Travel')
    await expect(filterCount(page), (count) => count === '1', 'the filter button does not count the added filter')
    await delay(300)
    await inspect(page, `${width}px filter added`)
    await shoot('filter-added')
    await chip.tap()
    await page.waitForFunction(() => !window.location.hash.includes('travel'))
    await page.waitForFunction(() => !document.querySelector('[role="dialog"] [data-testid="filter-chip"]'))
    await expect(filterCount(page), (count) => count === null, 'the filter button still counts the removed filter')
    const done = await waitForText(page, '[role="dialog"] button', 'Show results')
    await done.tap()
    await page.waitForFunction(() => !document.querySelector('[role="dialog"]'))
  })

  step('grouping', '#/company/transactions', async () => {
    await open(page, '#/company/transactions?p=all', 'Transactions')
    await page.tap('[aria-label="Group rows"]')
    const byCategory = await waitForText(page, '[role="option"]', 'By category')
    await inspect(page, `${width}px grouping open`, '[role="listbox"]')
    await byCategory.tap()
    await page.waitForSelector('[data-testid="transaction-group"]')
    // The option list fades out. A tap before it is gone lands on it.
    await delay(400)
    const firstCategory = await page.evaluate(() => document.querySelector('[data-testid="transaction-group"] [data-testid="group-name"]')?.textContent?.trim() ?? '')
    await page.tap('[data-testid="transaction-group"] [data-testid="group-toggle"]')
    await expect(groupState(page, firstCategory), (state) => state?.expanded === false && state.cards === 0, `tapping "${firstCategory}" did not collapse it`)
    await inspect(page, `${width}px grouped, one collapsed`)
    await delay(200)
    await shoot('grouped-collapsed')

    await page.tap('[data-testid="collapse-all"]')
    await expect(cardCount(page), (count) => count === 0, 'Collapse all left cards showing')
    await page.tap('[data-testid="expand-all"]')
    await expect(groupState(page, firstCategory), (state) => state?.expanded === true && state.cards > 0, 'Expand all did not open the groups')

    await page.tap('[data-testid="transaction-group"] [data-testid="group-toggle"]')
    await page.evaluate(() => {
      window.location.hash = '#/company/transactions?p=l12'
    })
    await page.waitForFunction(() => window.location.hash.includes('p=l12'))
    await delay(300)
    await expect(groupState(page, firstCategory), (state) => state?.expanded === false, `"${firstCategory}" opened again when the period changed`)
    await page.tap('[data-testid="expand-all"]')
  })

  step('transactions-card-merchant', '#/company/transactions', async () => {
    await open(page, '#/company/transactions?p=all&q=BISTRO', 'Transactions')
    await page.waitForSelector('[data-testid="transaction-card"]')
    const titles = () =>
      page.evaluate(() =>
        [...document.querySelectorAll('[data-testid="transaction-card"] .list-row-title, [data-testid="split-heading-link"]')].map((title) => ({
          text: title.textContent.trim(),
          whole: [title, ...title.querySelectorAll('*')].every((part) => part.scrollWidth <= part.clientWidth),
        })),
      )
    await expect(titles(), (shown) => shown.some((title) => title.text === 'BISTRO HARBOUR' && title.whole), 'no card purchase names its merchant BISTRO HARBOUR as its whole title')
    await expect(titles(), (shown) => shown.every((title) => !title.text.includes('EXAMPLE BANK')), 'a card purchase still names the bank in its title')
    await shoot('transactions-card-merchant')
  })

  for (const [suffix, words] of [
    ['', { analysis: 'Analysis', transactions: 'Transactions', query: '' }],
    ['-croatian', { analysis: analysisCroatian.title, transactions: transactionsCroatian.title, query: '&lang=hr' }],
  ]) {
    step(`payee-breakdown${suffix}`, '#/company/analysis', async () => {
      await open(page, `${words.query}#/company/analysis?p=l12`, words.analysis)
      const payeesToggle = await page.waitForSelector('[data-testid="top-payees"] [data-testid="card-toggle"]')
      if ((await payeesToggle.evaluate((toggle) => toggle.getAttribute('aria-expanded'))) === 'false') {
        await payeesToggle.evaluate((toggle) => toggle.scrollIntoView({ block: 'center' }))
        await delay(200)
        await payeesToggle.tap()
      }
      const several = await page.waitForFunction(() => [...document.querySelectorAll('[data-testid="payee-categories"]')].find((trigger) => trigger.textContent?.includes('+')) ?? null, {
        timeout: 10_000,
      })
      await several.asElement().evaluate((trigger) => trigger.scrollIntoView({ block: 'center' }))
      await several.asElement().tap()
      await page.waitForSelector('[data-testid="payee-breakdown"] a')
      await delay(300)
      await expect(
        several.asElement().evaluate((trigger) => {
          const panel = document.querySelector('[data-testid="payee-breakdown"]').getBoundingClientRect()
          const row = trigger.closest('tr').getBoundingClientRect()
          const inside = panel.left >= 0 && panel.right <= window.innerWidth && panel.top >= 0 && panel.bottom <= window.innerHeight
          return inside && (panel.top >= row.bottom - 1 || panel.bottom <= row.top + 1)
        }),
        (placed) => placed,
        'the breakdown leaves the window or covers the row it belongs to',
      )
      await shoot(`payee-breakdown${suffix}`)
      await inspect(page, `${width}px payee breakdown open${suffix}`)
      // Measuring the links of the cost headings scrolls the page, which closes the breakdown, so it opens again.
      await delay(500)
      if ((await page.$('[data-testid="payee-breakdown"] a')) === null) {
        await several.asElement().evaluate((trigger) => trigger.scrollIntoView({ block: 'center' }))
        await several.asElement().tap()
        await delay(300)
      }
      await page.tap('[data-testid="payee-breakdown"] a')
      await waitForTitle(page, words.transactions)
      await expect(filterCount(page), (count) => Number(count) >= 2, 'the breakdown line did not narrow to its counterparty and category')
    })
  }

  step('chart-drill', '#/company', async () => {
    await open(page, '#/company', 'Overview')
    await settleCharts(page)
    await tapUntilDrillOffered(page)
    await expect(hashOf(page), (hash) => hash.startsWith('#/company?') || hash === '#/company', 'one tap left the screen')
    await page.waitForFunction(() => {
      const tooltip = document.querySelector('.chart-tooltip')
      return tooltip !== null && getComputedStyle(tooltip).display !== 'none' && getComputedStyle(tooltip).visibility !== 'hidden'
    })
    await shoot('chart-tooltip')
    const viewRows = await waitForText(page, '[data-testid="chart-drill"] button', 'View rows')
    await viewRows.tap()
    await waitForTitle(page, 'Transactions')
    await expect(filterCount(page), (count) => Number(count) >= 1, 'the chart drill opened Transactions without its filters')

    await open(page, '#/company', 'Overview')
    await settleCharts(page)
    // The second tap on the same mark drills too, without "View rows".
    await tapChart(page, await tapUntilDrillOffered(page))
    await waitForTitle(page, 'Transactions')
  })

  step('salaries-drill', '#/company/salaries', async () => {
    await open(page, '&fake=five-employees#/company/salaries', 'Salaries')
    await settleCharts(page)
    await tapUntilDrillOffered(page, '[data-testid="salaries-bridge"] .chart-body canvas')
    await expect(hashOf(page), (hash) => hash.startsWith('#/company/salaries'), 'one tap on the gross to net chart left the screen')
    await shoot('salaries-bridge-tooltip')
    const viewRows = await waitForText(page, '[data-testid="salaries-bridge"] [data-testid="chart-drill"] button', 'View rows')
    await viewRows.tap()
    await waitForTitle(page, 'Transactions')
    await expect(filterCount(page), (count) => Number(count) >= 1, 'the gross to net drill opened Transactions without its filters')
  })

  step('taxes-cadence-drill', '#/company/year', async () => {
    await open(page, '#/company/year?tab=taxes&p=all#payroll-cadence', 'Year')
    await settleCharts(page)
    await page.waitForSelector('[data-testid="cadence-paid"]')
    await screenshotWholePage(page, shots.path(`${width}-taxes.png`))
    await page.tap('[data-testid="cadence-paid"]')
    await waitForTitle(page, 'Transactions')
    await expect(filterCount(page), (count) => Number(count) >= 1, 'the cadence cell opened Transactions without its filters')
  })

  step('assets-doubled-and-drill', '#/company/year', async () => {
    await open(page, '#/company/year?tab=assets&p=all', 'Year')
    await settleCharts(page)
    await screenshotWholePage(page, shots.path(`${width}-assets.png`))
    await page.tap('[role="switch"][data-testid="doubled-rates-switch"]')
    await page.waitForSelector('[data-testid="doubled-rates-changes"]')
    await expect(hashOf(page), (hash) => hash.includes('rates=doubled'), 'the switch did not put the doubled rates in the address')
    await inspect(page, `${width}px assets at doubled rates`)
    await screenshotWholePage(page, shots.path(`${width}-assets-doubled.png`))
    const years = await page.waitForSelector('[data-card="year.depreciation"] [data-testid="card-toggle"][aria-expanded="false"]')
    await years.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await delay(200)
    await years.tap()
    const year = await page.waitForSelector('[data-testid="depreciation-year-toggle"][aria-expanded="false"]')
    await year.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await delay(200)
    await year.tap()
    await page.waitForFunction(() => document.querySelectorAll('[data-testid="depreciation-year-toggle"][aria-expanded="true"]').length >= 2)
    await inspect(page, `${width}px assets, a year opened`)
    const asset = await page.waitForSelector('[data-testid="asset-register"] a[aria-label$="open the asset"]')
    await asset.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await delay(200)
    await asset.tap()
    await page.waitForSelector('[data-testid="asset-page"] [data-testid="asset-details"]', { visible: true, timeout: 10_000 })
    await expect(hashOf(page), (hash) => hash.startsWith('#/company/asset?asset='), 'an asset in the register did not open its page')
    const payment = await page.waitForSelector('[data-testid="asset-payment"] [data-testid="asset-payment-open"]')
    await payment.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await delay(200)
    await payment.tap()
    await page
      .waitForFunction(() => window.location.hash.startsWith('#/company/transaction?transaction='), { timeout: 10_000 })
      .catch(() => {
        throw new Error("the asset's payment did not open its row's page")
      })
  })

  step('year-end-build-up-and-drill', '#/company/year', async () => {
    await open(page, '#/company/year?year=2025&tab=statements&p=all', 'Year')
    await page.waitForSelector('[data-testid="comparison-pl"]')
    await screenshotWholePage(page, shots.path(`${width}-year-end.png`))
    const toggle = await page.waitForSelector('[data-testid="comparison-pl"] [data-testid="comparison-toggle"][aria-expanded="false"]')
    await toggle.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await delay(200)
    await toggle.tap()
    const buildUp = await page.waitForSelector('[data-testid="comparison-pl"] [data-testid="line-build-up"]')
    await inspect(page, `${width}px year end, a line opened`)
    await shootAt(page, shoot, buildUp, 'year-end-line')
    const rows = await page.waitForSelector('[data-testid="comparison-pl"] [data-testid="line-build-up"] a[aria-label$="open the rows"]')
    await rows.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await delay(200)
    await rows.tap()
    await waitForTitle(page, 'Transactions')
    await expect(filterCount(page), (count) => Number(count) >= 1, 'the line opened Transactions without its filters')
  })

  step('forecast-build-up-and-switch', '#/company/year', async () => {
    await openFreshBrowser(page, '#/company/year?year=2026&p=all', 'Year')
    await settleCharts(page)
    await page.waitForSelector('[data-testid="forecast-tiles"]')
    await screenshotWholePage(page, shots.path(`${width}-forecast.png`))
    const card = await page.waitForSelector('[data-card="year.forecast-pl"] [data-testid="card-toggle"]')
    await card.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await delay(200)
    if ((await card.evaluate((element) => element.getAttribute('aria-expanded'))) === 'false') await card.tap()
    const toggle = await page.waitForSelector('[data-testid="forecast-profit-and-loss"] [data-testid="build-up-toggle"][aria-expanded="false"]')
    await toggle.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await delay(200)
    await toggle.tap()
    await page.waitForSelector('[data-testid="forecast-profit-and-loss"] [data-testid="build-up-detail"]')
    await inspect(page, `${width}px forecast, a line opened`)
    await shoot('forecast-line')
    await (await waitForText(page, '[role="tab"]', 'Pay')).tap()
    await expect(hashOf(page), (hash) => hash.includes('tab=pay'), 'the Pay tab did not put itself in the address')
    const keptNow = await waitForText(page, '[data-testid="payout-switch"] button', 'Kept profit paid out now')
    await keptNow.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await delay(200)
    await keptNow.tap()
    await expect(hashOf(page), (hash) => hash.includes('payout=kept-now'), 'the payout switch did not put the kept profit in the address')
    await waitForText(page, '[data-testid="dividend-capacity"] p', 'Kept profit of the years before 2026, paid out now')
    await inspect(page, `${width}px pay, kept profit paid out now`)
    await shoot('pay-kept-now')
    const interim = await waitForText(page, '[data-testid="payout-switch"] button', 'Interim payout now')
    await interim.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await delay(200)
    await interim.tap()
    await expect(hashOf(page), (hash) => hash.includes('payout=interim'), 'the payout switch did not put the option in the address')
    await waitForText(page, '[data-testid="dividend-capacity"] p', 'An interim payout in 2026')
    await inspect(page, `${width}px pay, interim payout`)
    await shoot('pay-interim')
    const next = await waitForText(page, '[data-testid="year-picker"] button', '2027')
    await next.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await delay(200)
    await next.tap()
    await expect(hashOf(page), (hash) => hash.includes('year=2027') && hash.includes('tab=pay'), 'the year picker did not keep the Pay tab for the next year')
    await waitForText(page, '[data-testid="dividend-capacity"] p', 'An interim payout in 2027')
    await (await waitForText(page, '[role="tab"]', 'Plan')).tap()
    await waitForText(page, '[data-testid="plan-editor"] h2', 'Plan for 2027')
    await inspect(page, `${width}px plan for 2027`)
    await screenshotWholePage(page, shots.path(`${width}-plan-2027.png`))
  })

  step('taxes-corporate-tax-drill', '#/company/year', async () => {
    await openFreshBrowser(page, '#/company/year?tab=taxes&p=all', 'Year')
    await settleCharts(page)
    await page.waitForSelector('[data-testid="corporate-tax-2026"]')
    await screenshotWholePage(page, shots.path(`${width}-taxes-corporate-tax.png`))
    const paid = await page.waitForSelector('[data-testid="corporate-tax-2026"] a[aria-label$="paid, open the rows"]')
    await paid.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await delay(200)
    await paid.tap()
    await waitForTitle(page, 'Transactions')
    await expect(filterCount(page), (count) => Number(count) >= 1, 'the paid advance opened Transactions without its filters')
  })

  step('owner-loan-drill', '#/company/owner', async () => {
    await open(page, '#/company/owner?tab=owed&p=all', 'Owner')
    await settleCharts(page)
    await page.waitForSelector('[data-testid="loan-list"]')
    await screenshotWholePage(page, shots.path(`${width}-owner.png`))
    await page.tap('[data-testid="loan-list"] [data-testid="loan-row"]:has([data-testid="loan-trail"]) [data-testid="loan-remaining"]')
    await page.waitForSelector('[data-testid="loan-page"] [data-testid="loan-repayments"]', { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error("a tap on a loan's row did not open its page")
    })
    await screenshotWholePage(page, shots.path(`${width}-owner-loan.png`))
    await page.tap('[data-testid="loan-page"] [data-testid="loan-repayment-open"]')
    await page.waitForSelector('[data-testid="company-transaction-details"]', { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error("the repayment on a loan's page did not open its row's page")
    })
  })

  step('owner-period', '#/company/owner', async () => {
    await open(page, '#/company/owner?tab=owed&p=all', 'Owner')
    await page.waitForSelector('[data-testid="owner-owed-tiles"]')
    await expect(
      page.evaluate(() => {
        const button = document.querySelector('[data-testid="page-tab-actions"] [data-testid="open-filters"]')
        const word = button?.querySelector('[data-testid="filters-word"]')?.getBoundingClientRect()
        return button !== null && word !== undefined && word.width <= 1
      }),
      (onTabRow) => onTabRow,
      'the Filters button is not on the tab row as an icon alone',
    )
    await shoot('owner-tab-row')
    await delay(300)
    await page.tap('[data-testid="page-tab-actions"] [data-testid="open-filters"]')
    // The sheet slides up, so its buttons are tapped once it has landed.
    const year = await waitForText(page, '[role="dialog"] button[aria-pressed]', 'Year')
    await delay(400)
    await year.tap()
    await page.waitForFunction(() => window.location.hash.includes('p=2026'))
    await (await waitForText(page, '[role="dialog"] button', 'Show results')).tap()
    await page.waitForFunction(() => !document.querySelector('[role="dialog"]'))
    // 2026 runs past the newest booking, so its balances stand on that day.
    await waitForText(page, '[data-testid="owner-owed-tiles"] p', 'The owner owes the company on 8 Oct 2026')
    await (await waitForText(page, '[role="tab"]', 'Taken')).tap()
    await waitForText(page, '[data-testid="period-range"]', 'Jan – Dec 2026')
    await inspect(page, `${width}px owner, the period on both tabs`)
  })

  step('owner-taken', '#/company/owner', async () => {
    await open(page, '#/company/owner?p=all', 'Owner')
    await settleCharts(page)
    await page.waitForSelector('[data-testid="owner-take-total"]')
    await expect(
      page.$eval('[data-testid="owner-taken-tiles"]', (tiles) => tiles.textContent ?? ''),
      (tiles) => tiles.includes('Net share of gross cost') && tiles.includes('Monthly net pay'),
      'the Taken tab, the default one, lacks the net share or the monthly net pay tile',
    )
    await expect(
      page.evaluate(() => [
        document.querySelector('[data-testid="owner-taken-tiles"] .text-figure-lg')?.textContent?.trim(),
        document.querySelector('[data-testid="owner-take-total"]')?.textContent?.trim(),
      ]),
      ([tile, ring]) => tile !== undefined && tile === ring,
      'the owner take under the ring does not add up to the Owner take tile',
    )
    await inspect(page, `${width}px owner, taken`)
    await screenshotWholePage(page, shots.path(`${width}-owner-taken.png`))
  })

  step('owner-taken-loan-balance', '#/company/owner', async () => {
    await open(page, '#/company/owner?p=all', 'Owner')
    await settleCharts(page)
    const plot = '[data-testid="owner-loan-balance"] .chart-body canvas'
    await tapUntilDrillOffered(page, plot)
    await expect(hashOf(page), (hash) => hash.startsWith('#/company/owner'), 'one tap on the loan balance left the screen')
    await shoot('owner-loan-balance')
    const viewRows = await waitForText(page, '[data-testid="owner-loan-balance"] [data-testid="chart-drill"] button', 'View rows')
    await viewRows.tap()
    await waitForTitle(page, 'Transactions')
    await expect(filterCount(page), (count) => Number(count) >= 1, 'the loan balance opened Transactions without its filters')
  })

  step('owner-taken-dividend', '#/company/owner', async () => {
    await openFreshBrowser(page, '#/company/owner?p=all', 'Owner')
    const avoided = await page.waitForSelector('[data-testid="owner-benefits-dividend"] [data-testid="build-up-button"]')
    await avoided.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await delay(200)
    await avoided.tap()
    await page.waitForSelector('[data-testid="figure-detail"]')
    await delay(400)
    await expect(
      page.evaluate(() => {
        const dialog = document.querySelector('[role="dialog"]')?.getBoundingClientRect()
        const fills = dialog !== undefined && dialog.width >= window.innerWidth - 1 && dialog.height >= window.innerHeight - 1
        return { fills, steps: document.querySelector('[data-testid="figure-detail"]')?.textContent ?? '' }
      }),
      (shown) => shown.fills && shown.steps.includes('Corporate tax at') && shown.steps.includes('Dividend tax at'),
      'the tax avoided against a dividend did not open full screen on its corporate and dividend tax',
    )
    await inspect(page, `${width}px owner, taken, tax avoided against a dividend`)
    await shoot('owner-taken-dividend')
    await page.keyboard.press('Escape')
    await page.waitForFunction(() => !document.querySelector('[data-testid="figure-detail"]'))
  })

  step('invoices-payment-drill', '#/company/invoicing', async () => {
    await open(page, '#/company/invoicing?p=all', 'Invoicing')
    await settleCharts(page)
    await page.waitForSelector('[data-testid="invoice-list"]')
    await screenshotWholePage(page, shots.path(`${width}-invoicing.png`))
    await page.tap('[data-testid="invoice-list"] [data-testid="invoice-row"]:has(.invoice-trail) .invoice-timing')
    await page.waitForSelector('[data-testid="invoice-page"] [data-testid="invoice-payments"]', { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error("a tap on an invoice's row did not open its page")
    })
    await page.tap('[data-testid="invoice-page"] [data-testid="invoice-payment-open"]')
    await page.waitForSelector('[data-testid="company-transaction-details"]', { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error("the payment on an invoice's page did not open its row's page")
    })
  })

  step('owner-pay-mixes', '#/company/owner', async () => {
    await openFreshBrowser(page, '#/company/owner?p=all', 'Owner')
    await page.tap('[data-testid="owner-pay-scenarios"]')
    await waitForTitle(page, 'Year')
    await expect(hashOf(page), (hash) => hash.includes('tab=pay') && hash.includes('year=2027'), 'Compare pay mixes did not open Year, Pay for the next year')
    await page.waitForSelector('[data-testid="scenario-picker"]')
  })

  step('owner-advance-undo', '#/company/owner', async () => {
    await openFreshBrowser(page, '#/company/owner?tab=owed&p=all', 'Owner')
    const advances = () => page.evaluate(() => document.querySelectorAll('[data-testid="advance-list"] > li').length)
    const before = await advances()
    const opener = await page.$('[data-testid="open-add-advance"]')
    await opener.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await delay(200)
    await opener.tap()
    await page.waitForSelector('[data-testid="advance-form"]')
    await expect(hashOf(page), (hash) => hash.includes('/company/advance/new'), 'Add advance did not open the page that adds one')
    await delay(300)
    await page.type('[data-testid="advance-form"] input[inputmode="decimal"]', '48.50')
    await page.tap('[data-testid="advance-category"]')
    await page.waitForSelector('[role="listbox"] [role="option"]')
    await page.keyboard.type('travel')
    await (await waitForText(page, '[role="option"]', 'Travel')).tap()
    await delay(200)
    await inspect(page, `${width}px add advance page`)
    await shoot('owner-add-advance')
    await page.tap('[data-testid="advance-save"]')
    await waitForText(page, '[data-slot="title"]', 'Advance added')
    await page.waitForSelector('[data-testid="advance-list"]', { visible: true, timeout: 10_000 })
    await expect(advances(), (count) => count === before + 1, 'the advance is not on the list')
    await delay(700)
    await (await waitForText(page, 'button', 'Undo')).tap()
    await waitForText(page, '[data-slot="title"]', 'Undone')
    await expect(advances(), (count) => count === before, 'Undo did not take the advance off the list')
  })

  step('owner-advance-outside', '#/company/owner', async () => {
    // Add advance starts on the newest booking, 8 Oct 2026, so under 2025 the toast says the list does not show it and opens its page.
    await openFreshBrowser(page, '#/company/owner?tab=owed&p=2025', 'Owner')
    const opener = await page.$('[data-testid="open-add-advance"]')
    await opener.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await delay(200)
    await opener.tap()
    await page.waitForSelector('[data-testid="advance-form"]')
    await delay(300)
    await page.type('[data-testid="advance-form"] input[inputmode="decimal"]', '48.50')
    await page.tap('[data-testid="advance-category"]')
    await page.waitForSelector('[role="listbox"] [role="option"]')
    await page.keyboard.type('travel')
    await (await waitForText(page, '[role="option"]', 'Travel')).tap()
    await delay(200)
    await page.tap('[data-testid="advance-save"]')
    await waitForText(page, '[data-slot="title"]', 'Advance added')
    await expect(
      page.$eval('li[data-slot="base"] [data-slot="description"]', (element) => element.textContent ?? ''),
      (said) => said.includes('Outside the period in view, Jan – Dec 2025'),
      'the toast does not say the advance is outside the period in view',
    )
    await delay(700)
    await shoot('owner-advance-outside')
    await (await waitForText(page, 'li[data-slot="base"] button', 'Open it')).tap()
    await page.waitForSelector('[data-testid="advance-page"] [data-testid="advance-details"]', { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error("Open it did not open the advance's page")
    })
    await waitForText(page, '[data-testid="advance-details"] dd', '8 Oct 2026')
  })

  for (const [screen, hash, title] of [['review', '#/company/transactions?tab=review&p=all', 'Transactions']]) {
    step(`${screen}-unaccounted-cost`, hash, async () => {
      await openFreshBrowser(page, hash, title)
      const unaccounted = () => page.evaluate(() => document.querySelectorAll('[data-testid="unaccounted-reimbursement"]').length)
      await expect(unaccounted(), (count) => count === 1, 'the reimbursement with no cost on file is not listed')
      const adder = await page.$('[data-testid="add-unaccounted-cost"]')
      await adder.evaluate((element) => element.scrollIntoView({ block: 'center' }))
      await delay(200)
      await adder.tap()
      await page.waitForSelector('[data-testid="advance-form"]')
      await delay(300)
      await expect(
        page.$eval('[data-testid="advance-form"] input[inputmode="decimal"]', (input) => input.value),
        (amount) => amount === '38.50',
        'Add the cost did not start on the amount left unaccounted',
      )
      await page.tap('[data-testid="advance-category"]')
      await page.waitForSelector('[role="listbox"] [role="option"]')
      await page.keyboard.type('travel')
      await (await waitForText(page, '[role="option"]', 'Travel')).tap()
      await delay(200)
      await inspect(page, `${width}px add the cost on ${title}`)
      await shoot(`${screen}-add-unaccounted-cost`)
      await page.tap('[data-testid="advance-save"]')
      await waitForText(page, '[data-slot="title"]', 'Advance added')
      await page.waitForSelector('[data-testid="advance-form"]', { hidden: true, timeout: 10_000 })
      await expect(unaccounted(), (count) => count === 0, 'the reimbursement is still listed once its cost is on file')
      await delay(700)
      await (await waitForText(page, 'button', 'Undo')).tap()
      await waitForText(page, '[data-slot="title"]', 'Undone')
      await expect(unaccounted(), (count) => count === 1, 'Undo did not list the reimbursement again')
    })
  }

  step('billing-month-link', '#/company/invoicing', async () => {
    await open(page, '#/company/invoicing?tab=plan&p=all', 'Invoicing')
    await page.waitForSelector('[data-testid="billing-rows"]')
    await screenshotWholePage(page, shots.path(`${width}-invoicing-plan.png`))
    await open(page, '#/company/invoicing?p=all', 'Invoicing')
    await (await waitForText(page, '[data-testid="invoicing-tiles"] .kpi-link', 'Next invoice')).tap()
    await page.waitForFunction(() => window.location.hash.includes('tab=plan') && window.location.hash.includes('month='))
    await page.waitForSelector('[data-testid="billing-months"] li[data-selected] [data-testid="billing-month-toggle"][aria-expanded="true"]')
    await delay(300)
    await expect(
      page.evaluate(() => {
        const box = document.querySelector('[data-testid="billing-months"] li[data-selected]').getBoundingClientRect()
        const band = Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sticky-band')) || 0
        const atFoot = window.scrollY >= document.documentElement.scrollHeight - window.innerHeight - 1
        return box.top >= band && (box.top <= band + 40 || (atFoot && box.top < window.innerHeight))
      }),
      (inView) => inView,
      'the tile did not bring its month to just below the tab row',
    )
    await shoot('billing-month')
  })

  step('billing-client-plain', '#/company/invoicing', async () => {
    await open(page, '#/company/invoicing?tab=plan&p=all', 'Invoicing')
    await page.waitForSelector('[data-testid="billing-rows"]')
    await openBillingRow(page, 'Subscription')
    await page.tap('[data-testid="billing-row-page-edit"]')
    await page.waitForSelector('[data-testid="billing-row-form"]')
    await delay(300)
    await (await waitForText(page, '[data-testid="billing-row-form"] [role="combobox"]', 'Northwind')).tap()
    await (await waitForText(page, '[role="option"]', 'Lumen Labs')).tap()
    await delay(300)
    await page.tap('[data-testid="billing-row-save"]')
    await waitForText(page, '[data-slot="title"]', 'Plan row saved')
    await waitForText(page, '[data-slot="description"]', 'Subscription for Lumen Labs')
    await page.waitForSelector('[data-testid="billing-row-details"] a[href*="client=lumen"]', { timeout: 10_000 })
    await open(page, '#/company/invoicing?tab=plan&p=all', 'Invoicing')
    await page.waitForFunction(() => [...document.querySelectorAll('[data-testid="billing-row"]')].some((row) => row.textContent?.includes('Lumen Labs')), { timeout: 10_000 })
    await expect(
      page.evaluate(() =>
        [...document.querySelectorAll('[data-testid="billing-row"]')].flatMap((row) =>
          [...(row.matches('a') ? [row] : row.querySelectorAll('a[href]'))].map((link) => link.getAttribute('href') ?? ''),
        ),
      ),
      (links) => links.length > 0 && links.every((target) => target.includes('/company/billing-row?row=')),
      "a plan row links something other than its own page, though its client's link belongs on that page",
    )
    await page.evaluate(() => {
      window.location.hash = '#/company/invoicing?tab=plan&p=all&month=2026-10'
    })
    await page.waitForSelector('[data-testid="billing-months"] li[data-selected] [data-testid="billing-month-toggle"][aria-expanded="true"]', { timeout: 10_000 })
    await waitForText(page, '[data-testid="billing-months"] li[data-selected] [data-testid="billing-month-row"]', 'Subscription')
    await expect(
      page.evaluate(() =>
        [...document.querySelectorAll('[data-testid="billing-months"] li[data-selected] [data-testid="billing-month-row"]')].some((line) => line.textContent?.includes('Lumen Labs')),
      ),
      (named) => named,
      'the month does not name the client of its lines once the plan holds two clients',
    )
    await expect(
      page.evaluate(() => [...document.querySelectorAll('a[data-testid="billing-month-row"], [data-testid="billing-month-row"] a[href]')].map((link) => link.getAttribute('href') ?? '')),
      (links) => links.length > 0 && links.every((target) => target.includes('/company/billing-row?row=')),
      'a line of the month links something other than its plan row',
    )
    await inspect(page, `${width}px plan rows of two clients`)
  })

  for (const [suffix, words] of [
    ['', { billing: billingEnglish, invoicing: invoicingEnglish, writes: writesEnglish, locale: 'en-GB', query: '' }],
    ['-croatian', { billing: billingCroatian, invoicing: invoicingCroatian, writes: writesCroatian, locale: 'hr-HR', query: '&lang=hr' }],
  ]) {
    step(`billing-fill-write-undo${suffix}`, '#/company/invoicing', async () => {
      await openFreshBrowser(page, '#/company/invoicing?tab=plan&p=all', words.invoicing.title, words.query)
      await page.waitForSelector('[data-testid="billing-rows"]')
      const rows = () => page.evaluate(() => document.querySelectorAll('[data-testid="billing-row"]').length)
      const before = await rows()
      const fill = await page.$('[data-testid="billing-fill"]')
      await fill.evaluate((element) => element.scrollIntoView({ block: 'center' }))
      await delay(200)
      await fill.tap()
      await page.waitForSelector('[data-testid="fill-row"]')
      await delay(300)
      const previewed = await page.evaluate(() => document.querySelectorAll('[data-testid="fill-row"]').length)
      await expect(Promise.resolve(previewed), (count) => count > 0, 'the preview lists no rows to fill')
      await page.$eval('[data-testid="fill-description"]', (input) => input.select())
      await page.type('[data-testid="fill-description"]', 'Fee for the last sprint')
      await inspect(page, `${width}px fill preview${suffix}`)
      await shoot(`billing-fill-preview${suffix}`)
      await page.tap('[data-testid="fill-write"]')
      const added = words.billing.fill.added(previewed)
      await waitForText(page, '[data-slot="title"]', added[new Intl.PluralRules(words.locale).select(previewed)] ?? added.other)
      await expect(rows(), (count) => count === before + previewed, 'the filled rows are not on the list')
      await waitForText(page, '[data-testid="billing-row"] :is(td, .list-row-details > *)', 'Fee for the last sprint')
      await delay(700)
      await (await waitForText(page, 'button', words.writes.undo)).tap()
      await waitForText(page, '[data-slot="title"]', words.writes.undone)
      await expect(rows(), (count) => count === before, 'Undo did not take the filled rows off the list')
    })
  }

  step('billing-edit-delete', '#/company/invoicing', async () => {
    await openFreshBrowser(page, '#/company/invoicing?tab=plan&p=all', 'Invoicing')
    await page.waitForSelector('[data-testid="billing-rows"]')
    const rows = () => page.evaluate(() => document.querySelectorAll('[data-testid="billing-row"]').length)
    const before = await rows()
    const editLastRow = async () => {
      await openBillingRow(page, '')
      await page.tap('[data-testid="billing-row-page-edit"]')
      await page.waitForSelector('[data-testid="billing-row-form"]')
      await delay(300)
    }
    await editLastRow()
    await page.$eval('[data-testid="billing-row-description"]', (input) => input.select())
    await page.type('[data-testid="billing-row-description"]', 'Seat for the model API, adjusted')
    await inspect(page, `${width}px edit a plan row`)
    await shoot('billing-row-edit')
    await page.tap('[data-testid="billing-row-save"]')
    await waitForText(page, '[data-slot="title"]', 'Plan row saved')
    await waitForText(page, '[data-testid="billing-row-details"] dd', 'Seat for the model API, adjusted')
    // A fresh load drops the toast, so the Undo below is the deletion's own.
    await openFreshBrowser(page, '#/company/invoicing?tab=plan&p=all', 'Invoicing')
    await page.waitForSelector('[data-testid="billing-rows"]')
    await editLastRow()
    await page.tap('[data-testid="billing-row-delete"]')
    const toastSaying = (title) =>
      page.$$eval(
        'li[data-slot="base"]',
        (toasts, wanted) =>
          toasts
            .find((shown) => shown.querySelector('[data-slot="title"]')?.textContent?.trim() === wanted)
            ?.querySelector('[data-slot="description"]')
            ?.textContent?.trim() ?? '',
        title,
      )
    await waitForText(page, '[data-slot="title"]', 'Plan row deleted')
    const deleted = await toastSaying('Plan row deleted')
    await expect(Promise.resolve(deleted), (said) => said !== '', 'the Delete toast names no row')
    await page.waitForSelector('[data-testid="billing-rows"]', { timeout: 10_000 })
    await expect(rows(), (count) => count === before - 1, 'the deleted row is still on the list')
    await delay(700)
    await (await waitForText(page, 'button', 'Undo')).tap()
    await waitForText(page, '[data-slot="title"]', 'Undone')
    await expect(toastSaying('Undone'), (said) => said === deleted, `Undo does not name the row as Delete did, "${deleted}"`)
    await expect(rows(), (count) => count === before, 'Undo did not bring the row back')
  })

  step('billing-row-new-client', '#/company/invoicing', async () => {
    await openFreshBrowser(page, '#/company/invoicing?tab=plan&p=all', 'Invoicing')
    await page.waitForSelector('[data-testid="billing-rows"]')
    await page.tap('[data-testid="billing-add"]')
    await page.waitForSelector('[data-testid="billing-row-form"]')
    await delay(300)
    await page.type('[data-testid="billing-row-amount"]', '640.00')
    const amount = () => page.$eval('[data-testid="billing-row-amount"]', (input) => input.value)
    const typed = await amount()
    await page.tap('[data-testid="billing-row-client-new"]')
    await page.waitForSelector('[data-testid="client-form"] [data-testid="client-client"]', { visible: true, timeout: 10_000 })
    await expect(
      page.evaluate(() => document.querySelector('[data-testid="edit-page-leave"]') === null),
      (none) => none,
      'New client asks before it leaves the plan row, though the row is held',
    )
    await delay(300)
    await inspect(page, `${width}px add a client for a plan row`)
    await shoot('billing-row-new-client')
    await page.type('[data-testid="client-client"]', 'kvarner')
    await page.type('[data-testid="client-name"]', 'Kvarner d.o.o.')
    await page.tap('[data-testid="client-ibans"]')
    await page.keyboard.type('GB82WEST12345698765432,')
    await page.tap('[data-testid="client-save"]')
    await waitForText(page, '[data-slot="title"]', invoicingEnglish.clientPage.added)
    await waitForText(page, '[data-testid="billing-row-client"]', 'Kvarner d.o.o.')
    await expect(amount(), (kept) => kept === typed, `the amount typed before New client did not come back as "${typed}"`)
    await inspect(page, `${width}px a plan row back from adding a client`)
  })

  step('billing-start-browser', '#/company/invoicing', async () => {
    await openScreen(page, `${BASE}?theme=dark&fake=browser-no-billing-plan&load=${Date.now()}#/company/invoicing?tab=plan`, { waitUntil: 'networkidle0' })
    await waitForTitle(page, 'Invoicing')
    await page.waitForSelector('[data-testid="billing-empty"]')
    await shoot('billing-empty')
    await page.tap('[data-testid="billing-start"]')
    await page.waitForSelector('[data-testid="billing-row-form"]')
    await delay(300)
    await page.tap('[data-testid="billing-row-item"]')
    await (await waitForText(page, '[role="option"]', 'Monthly Fee')).tap()
    await page.waitForFunction(() => !document.querySelector('[role="listbox"]'))
    await delay(500)
    await page.type('[data-testid="billing-row-amount"]', '7200')
    await inspect(page, `${width}px add the first plan row`)
    await page.tap('[data-testid="billing-row-save"]')
    await waitForText(page, '[data-slot="title"]', 'Plan row added')
    await page.waitForSelector('[data-testid="billing-rows"]')
    await delay(300)
  })

  step('pay-scenarios-figures', '#/company/year', async () => {
    await openFreshBrowser(page, '#/company/year?year=2027&tab=pay&p=all', 'Year')
    await settleCharts(page)
    await inspect(page, `${width}px pay`)
    const badge = await page.waitForSelector('[data-testid="scenario-warning-badge"]')
    await badge.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await delay(200)
    await badge.tap()
    // The popover holds text only, and it can lie over a link the size check scrolls to, so the page is checked before it opens.
    await page.waitForSelector('[data-testid="scenario-warning-list"]', { visible: true })
    await delay(300)
    await shoot('pay-scenario-warnings')
    await page.keyboard.press('Escape')
    await page.waitForFunction(() => !document.querySelector('[data-testid="scenario-warning-list"]'))
    const comparison = await page.waitForSelector('[data-card="year.comparison"] [data-testid="card-toggle"]')
    await comparison.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await delay(200)
    if ((await comparison.evaluate((element) => element.getAttribute('aria-expanded'))) === 'false') await comparison.tap()
    await page.waitForSelector('[data-testid="scenario-comparison"]')
    const cards = await page.$$eval('[data-testid="scenario-comparison"] section[data-column]', (sections) => sections.length)
    await expect(cards, (count) => count >= 2, 'the phone comparison does not draw one card for each scenario')
    await inspect(page, `${width}px pay scenarios`)
    await shoot('pay-scenarios')
    const figure = await page.waitForSelector('[data-line="net"] button')
    await figure.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await delay(200)
    await figure.tap()
    await page.waitForSelector('[data-testid="figure-detail"]')
    await delay(400)
    await inspect(page, `${width}px pay scenarios build-up`)
    await shoot('pay-scenarios-build-up')
    await page.keyboard.press('Escape')
    await page.waitForFunction(() => !document.querySelector('[data-testid="figure-detail"]'))
    const starting = await page.waitForSelector('[data-testid="open-starting-figures"]')
    await starting.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await delay(200)
    await starting.tap()
    await page.waitForSelector('[data-testid="starting-figures"]')
    await delay(400)
    await inspect(page, `${width}px what the scenarios start from`)
    await shoot('pay-starting-figures')
    await (await page.waitForSelector('[data-testid="starting-figures"] [data-testid="build-up-button"]')).tap()
    await page.waitForSelector('[data-testid="figure-detail"]')
    await page
      .waitForFunction(() => !document.querySelector('[data-testid="starting-figures"]'), { timeout: 5_000 })
      .catch(() => {
        throw new Error('the starting figures stayed open under the build-up')
      })
    await page.keyboard.press('Escape')
    await page.waitForFunction(() => !document.querySelector('[data-testid="figure-detail"]'))
  })

  return steps
}

/** Each record editor of Company and its Croatian twin, first on the fake file on Drive and then on books kept in this browser. */
export function companyRecordTouchSteps({ page, width, shots, BASE, IMPORT_SAMPLES }) {
  const { steps, step } = stepList()

  for (const [mode, query] of [
    ['drive', ''],
    ['browser', '&fake=browser'],
  ]) {
    for (const [name, hash, title, run, variant] of [
      ['categories', '#/company/sorting', 'Sorting', categoryFlow],
      ['categories-filters', '#/company/sorting', 'Sorting', categoryFiltersFlow],
      ['spending-sorting-category-colour', '#/spending/sorting', 'Sorting', spendingCategoryColourFlowIn('en'), `${query}&spending=sample`],
      ['spending-sorting-category-colour-croatian', '#/spending/sorting', 'Razvrstavanje', spendingCategoryColourFlowIn('hr'), `${query}&spending=sample&lang=hr`],
      ['settings-card-ibans', '#/company/settings', 'Settings', cardSettlementIbansFlow],
      ['clients-ibans', '#/company/invoicing?tab=clients', 'Invoicing', clientIbansFlow],
      ['company-invoicing-client-page', '#/company/invoicing?tab=clients', 'Invoicing', clientEditPageFlowIn('en')],
      ['assets', '#/company/year?tab=assets#asset-rows', 'Year', assetFlow],
      ['employees', '#/company/salaries#employee-rows', 'Salaries', employeeFlow],
      ['advances', '#/company/owner?tab=owed', 'Owner', advanceFlow],
      ['advance-paid-back', '#/company/transactions?tab=review&p=all', 'Transactions', advancePaidBackFlowIn('en')],
      ['advance-paid-back-twice', '#/company/owner?tab=owed', 'Owner', advancePaidBackTwiceFlowIn('en')],
      ['invoices', '#/company/invoicing?p=all', 'Invoicing', invoiceFlow],
      ['invoice-run', '#/company/invoicing?p=all', 'Invoicing', invoiceRunFlow],
      ['scenarios', '#/company/year?year=2027&tab=pay', 'Year', scenarioFlow],
      ['starting-scenarios', '#/company/year?year=2027&tab=pay', 'Year', startingScenariosFlow, mode === 'drive' ? '&fake=no-scenarios' : '&fake=browser-no-scenarios'],
      ['plan', '#/company/year?year=2027&tab=plan', 'Year', planFlow],
      ['plan-tab', '#/company/year?year=2027&tab=plan', 'Year', planTabFlow, mode === 'drive' ? '&fake=no-plan' : '&fake=browser-no-plan'],
      ['plan-owner-pay-counted', '#/company/year?year=2027&tab=plan', 'Year', planOwnerPayCountedFlow, mode === 'drive' ? '&fake=owner-pay-counted' : '&fake=browser-owner-pay-counted'],
      ['split', '#/company/transactions?p=all&q=GADGET', 'Transactions', splitFlow],
      ['company-transactions-row-page', '#/company/transactions?p=2026-04-04..2026-04-04&q=Northwind', 'Transactions', transactionPageFlowIn('en')],
      ['company-analysis-counterparty-page', '#/company/analysis?p=l12', 'Analysis', counterpartyPageFlowIn('en')],
      ['company-counterparty-edit', '#/company/counterparty/edit?counterparty=name:BISTRO%20HARBOUR', 'Edit a counterparty', counterpartyEditFlowIn('en')],
      ['split-review', '#/company/transactions?tab=review', 'Transactions', reviewSplitFlow],
      [
        'split-refused',
        '#/company/transactions?p=2026-03-16..2026-03-16&q=Pixel%20Studio',
        'Transactions',
        refusedSplitFlowIn('en', 'refused'),
        mode === 'drive' ? '&fake=refused-splits' : '&fake=browser-refused-splits',
      ],
      [
        'split-refused-croatian',
        '#/company/transactions?p=2026-03-16..2026-03-16&q=Pixel%20Studio',
        'Transakcije',
        refusedSplitFlowIn('hr', 'refused'),
        mode === 'drive' ? '&fake=refused-splits&lang=hr' : '&fake=browser-refused-splits&lang=hr',
      ],
      [
        'split-unreadable',
        '#/company/transactions?p=2026-05-10..2026-05-10&q=BISTRO',
        'Transactions',
        refusedSplitFlowIn('en', 'unreadable'),
        mode === 'drive' ? '&fake=refused-splits' : '&fake=browser-refused-splits',
      ],
      [
        'split-unreadable-croatian',
        '#/company/transactions?p=2026-05-10..2026-05-10&q=BISTRO',
        'Transakcije',
        refusedSplitFlowIn('hr', 'unreadable'),
        mode === 'drive' ? '&fake=refused-splits&lang=hr' : '&fake=browser-refused-splits&lang=hr',
      ],
      ['split-placed', '#/company/transactions?p=2026-04-04..2026-04-04&q=Northwind', 'Transactions', placedSplitFlowIn('en')],
      ['split-placed-croatian', '#/company/transactions?p=2026-04-04..2026-04-04&q=Northwind', 'Transakcije', placedSplitFlowIn('hr'), `${query}&lang=hr`],
      ['placed-refile', '#/company/transactions?p=2026-04-04..2026-04-04&q=Northwind', 'Transactions', placedRefileFlowIn('en')],
      ['placed-refile-croatian', '#/company/transactions?p=2026-04-04..2026-04-04&q=Northwind', 'Transakcije', placedRefileFlowIn('hr'), `${query}&lang=hr`],
      ['place-payment', '#/company/invoicing?p=all', 'Invoicing', placePaymentFlowIn('en'), mode === 'drive' ? '&fake=unplaced' : '&fake=browser-unplaced'],
      ['place-payment-croatian', '#/company/invoicing?p=all', 'Računi', placePaymentFlowIn('hr'), mode === 'drive' ? '&fake=unplaced&lang=hr' : '&fake=browser-unplaced&lang=hr'],
      ['row-ids', '#/company', 'Overview', rowIdsFlow, mode === 'drive' ? '&fake=no-row-ids' : '&fake=browser-no-row-ids'],
      ['items-move-blocked', '#/company/settings?tab=books', 'Settings', itemsMoveBlockedFlowIn('en'), mode === 'drive' ? '&fake=refused-splits' : '&fake=browser-refused-splits'],
      [
        'items-move-blocked-croatian',
        '#/company/settings?tab=books',
        'Postavke',
        itemsMoveBlockedFlowIn('hr'),
        mode === 'drive' ? '&fake=refused-splits&lang=hr' : '&fake=browser-refused-splits&lang=hr',
      ],
      ['change-category', '#/company/transactions?p=all&q=CODE%20HOST', 'Transactions', changeCategoryFlow],
      ['owner-share', '#/company/transactions?p=all&q=purchase%2C%20laptop', 'Transactions', ownerShareFlow],
      ['share-fill', '#/company/sorting', 'Sorting', shareFillFlow],
      ['owner-share-croatian', '#/company/transactions?p=all&q=purchase%2C%20laptop', 'Transakcije', ownerShareFlowIn('hr'), `${query}&lang=hr`],
      ['company-transactions-owner-share', '#/company/transactions?p=all&q=Design%20tool', 'Transactions', ownerShareMenuFlowIn('en')],
      ['company-transactions-owner-share-croatian', '#/company/transactions?p=all&q=Design%20tool', 'Transakcije', ownerShareMenuFlowIn('hr'), `${query}&lang=hr`],
      ['share-fill-croatian', '#/company/sorting', 'Razvrstavanje', shareFillFlowIn('hr'), `${query}&lang=hr`],
      ['dismiss', '#/company/sorting?tab=rules', 'Sorting', dismissFlow],
      ['newer-class', '#/company/sorting', 'Sorting', newerClassFlow, mode === 'drive' ? '&fake=older-interest' : '&fake=browser-older-interest'],
      ['rules-editor', '#/company/sorting?tab=rules', 'Sorting', rulesEditorFlow],
      ['rule-labels', '#/company/sorting?tab=rules', 'Sorting', ruleLabelsFlowIn('en')],
      ['missing-category', '#/company/sorting', 'Sorting', missingCategoryFlowIn('en')],
      ['import-camt', '#/company/transactions?tab=import', 'Transactions', importCamtFlow(IMPORT_SAMPLES.camt)],
      ['import-camt-lookalike', '#/company/transactions?tab=import', 'Transactions', importCamtLookAlikeFlowIn('en', IMPORT_SAMPLES.camt), mode === 'drive' ? '&fake=copied' : '&fake=browser-copied'],
      ['import-table', '#/company/transactions?tab=import', 'Transactions', importTableFlow(IMPORT_SAMPLES.table)],
      ['import-table-croatian', '#/company/transactions?tab=import', 'Transakcije', importTableFlowIn('hr', IMPORT_SAMPLES.table), `${query}&lang=hr`],
      ['clients-ibans-croatian', '#/company/invoicing?tab=clients', 'Računi', clientIbansFlowIn('hr'), `${query}&lang=hr`],
      ['company-invoicing-client-page-croatian', '#/company/invoicing?tab=clients', 'Računi', clientEditPageFlowIn('hr'), `${query}&lang=hr`],
      ['invoices-croatian', '#/company/invoicing?p=all', 'Računi', invoiceFlowIn('hr'), `${query}&lang=hr`],
      ['invoice-run-croatian', '#/company/invoicing?p=all', 'Računi', invoiceRunFlowIn('hr'), `${query}&lang=hr`],
      ['settings-card-ibans-croatian', '#/company/settings', 'Postavke', cardSettlementIbansFlowIn('hr'), `${query}&lang=hr`],
      ['categories-croatian', '#/company/sorting', 'Razvrstavanje', categoryFlowIn('hr'), `${query}&lang=hr`],
      ['categories-filters-croatian', '#/company/sorting', 'Razvrstavanje', categoryFiltersFlowIn('hr'), `${query}&lang=hr`],
      ['split-croatian', '#/company/transactions?p=all&q=GADGET', 'Transakcije', splitFlowIn('hr'), `${query}&lang=hr`],
      ['company-transactions-row-page-croatian', '#/company/transactions?p=2026-04-04..2026-04-04&q=Northwind', 'Transakcije', transactionPageFlowIn('hr'), `${query}&lang=hr`],
      ['company-analysis-counterparty-page-croatian', '#/company/analysis?p=l12', 'Analiza', counterpartyPageFlowIn('hr'), `${query}&lang=hr`],
      ['company-counterparty-edit-croatian', '#/company/counterparty/edit?counterparty=name:BISTRO%20HARBOUR', 'Uredi partnera', counterpartyEditFlowIn('hr'), `${query}&lang=hr`],
      ['split-review-croatian', '#/company/transactions?tab=review', 'Transakcije', reviewSplitFlowIn('hr'), `${query}&lang=hr`],
      ['row-ids-croatian', '#/company', 'Pregled', rowIdsFlowIn('hr'), mode === 'drive' ? '&fake=no-row-ids&lang=hr' : '&fake=browser-no-row-ids&lang=hr'],
      ['change-category-croatian', '#/company/transactions?p=all&q=CODE%20HOST', 'Transakcije', changeCategoryFlowIn('hr'), `${query}&lang=hr`],
      ['dismiss-croatian', '#/company/sorting?tab=rules', 'Razvrstavanje', dismissFlowIn('hr'), `${query}&lang=hr`],
      ['newer-class-croatian', '#/company/sorting', 'Razvrstavanje', newerClassFlowIn('hr'), mode === 'drive' ? '&fake=older-interest&lang=hr' : '&fake=browser-older-interest&lang=hr'],
      ['rules-editor-croatian', '#/company/sorting?tab=rules', 'Razvrstavanje', rulesEditorFlowIn('hr'), `${query}&lang=hr`],
      ['rule-labels-croatian', '#/company/sorting?tab=rules', 'Razvrstavanje', ruleLabelsFlowIn('hr'), `${query}&lang=hr`],
      ['missing-category-croatian', '#/company/sorting', 'Razvrstavanje', missingCategoryFlowIn('hr'), `${query}&lang=hr`],
      ['dialogs-rows-croatian', '#/company/transactions?p=all&q=GADGET', 'Transakcije', rowsDialogsFlowIn('hr'), `${query}&lang=hr`],
      ['assets-croatian', '#/company/year?tab=assets#asset-rows', 'Godina', assetFlowIn('hr'), `${query}&lang=hr`],
      ['employees-croatian', '#/company/salaries#employee-rows', 'Plaće', employeeFlowIn('hr'), `${query}&lang=hr`],
      ['advances-croatian', '#/company/owner?tab=owed', 'Vlasnik', advanceFlowIn('hr'), `${query}&lang=hr`],
      ['advance-paid-back-croatian', '#/company/transactions?tab=review&p=all', 'Transakcije', advancePaidBackFlowIn('hr'), `${query}&lang=hr`],
      ['advance-paid-back-twice-croatian', '#/company/owner?tab=owed', 'Vlasnik', advancePaidBackTwiceFlowIn('hr'), `${query}&lang=hr`],
      ['scenarios-croatian', '#/company/year?year=2027&tab=pay', 'Godina', scenarioFlowIn('hr'), `${query}&lang=hr`],
      [
        'starting-scenarios-croatian',
        '#/company/year?year=2027&tab=pay',
        'Godina',
        startingScenariosFlowIn('hr'),
        mode === 'drive' ? '&fake=no-scenarios&lang=hr' : '&fake=browser-no-scenarios&lang=hr',
      ],
      ['plan-croatian', '#/company/year?year=2027&tab=plan', 'Godina', planFlowIn('hr'), `${query}&lang=hr`],
      [
        'plan-owner-pay-counted-croatian',
        '#/company/year?year=2027&tab=plan',
        'Godina',
        planOwnerPayCountedFlowIn('hr'),
        mode === 'drive' ? '&fake=owner-pay-counted&lang=hr' : '&fake=browser-owner-pay-counted&lang=hr',
      ],
      ['plan-tab-croatian', '#/company/year?year=2027&tab=plan', 'Godina', planTabFlowIn('hr'), mode === 'drive' ? '&fake=no-plan&lang=hr' : '&fake=browser-no-plan&lang=hr'],
    ]) {
      step(`${name}-${mode}`, hash, async () => {
        await openScreen(page, `${BASE}?theme=dark${variant ?? query}&load=${Date.now()}${hash}`, { waitUntil: 'networkidle0' })
        await waitForTitle(page, title)
        await run(page, {
          press: (handle) => handle.tap(),
          shoot: async (shot) => {
            await inspect(page, `${width}px ${mode} ${shot}`)
            await page.screenshot({ path: shots.path(`${width}-${mode}-${shot}.png`), fullPage: false })
          },
          inspect: (when) => inspect(page, `${width}px ${mode} ${when}`),
        })
      })
    }
  }

  return steps
}

/** Statement mail and sync on each fake world that shows a state of it, saves that wait or fail, Salaries, travel orders and Owner's net. */
export function companyBooksTouchSteps({ page, width, shots, BASE }) {
  const { steps, step } = stepList()

  for (const [name, variant, run, hash = '#/company', title = 'Overview', within = null] of [
    ['statements-sync', '&fake=mail', statementSyncFlow],
    ['statements-held', '&fake=held-statement', heldStatementFlow],
    ['statements-held-croatian', '&fake=held-statement&lang=hr', heldStatementFlowIn('hr'), '#/company', overviewCroatian.title],
    ['statements-held-pass-over', '&fake=held-statement', heldPassOverFlowIn('en')],
    ['statements-held-pass-over-croatian', '&fake=held-statement&lang=hr', heldPassOverFlowIn('hr'), '#/company', overviewCroatian.title],
    ['kuna-mail', '&investments=sample', kunaMailFlowIn('en'), '#/settings', settingsEnglish.menu],
    ['kuna-mail-croatian', '&investments=sample&lang=hr', kunaMailFlowIn('hr'), '#/settings', settingsCroatian.menu],
    ['sync-running', '&fake=slow-statements', syncRunningFlow],
    ['saves-waiting', '&fake=slow-writes', savesWaitingFlow, '#/company/settings', 'Settings'],
    ['saves-waiting-benchmark', '&fake=slow-writes&investments=sample', savesWaitingBenchmarkFlow, '#/investments/settings', 'Settings'],
    ['save-fails', '&fake=save-fails', saveFailsFlow, '#/company/settings', 'Settings'],
    ['mail-off', '&fake=mail-off', mailOffFlow],
    ['mail-filed', '&fake=mail', mailFiledFlow],
    ['mail-list-croatian', '&fake=mail&lang=hr', mailListFlowIn('hr'), '#/company', overviewCroatian.title],
    ['mail-nothing-new', '&fake=mail-nothing-new', mailNothingNewFlow],
    ['mail-failed', '&fake=mail-failed', mailFailedFlow],
    ['mail-access', '&fake=mail', mailAccessFlow],
    ['mail-browser-books', '&fake=browser-mail', browserMailFlow],
    ['mail-save-asks', '&fake=mail-off', mailSaveAsksFlow],
    ['mail-plan-specimen', '', mailPlanSpecimenFlow, '#/gallery', 'Gallery', '[data-testid="gallery-mail-plan"], [data-testid="gallery-mail-stopped"]'],
    ['mail-rate-limited', '&fake=mail-rate-limited', mailRateLimitedFlow],
    ['mail-window', '&fake=mail-nothing-new', mailWindowFlow],
    ['sync-access-closed', '&fake=google-closed', accessClosedFlow],
    ['salaries', '&fake=five-employees', salariesFlow, '#/company/salaries', 'Salaries'],
    ['company-trips', '&fake=one-employee', tripsFlow, '#/company/trips', 'Trips'],
    ['company-trips-croatian', '&fake=one-employee&lang=hr', tripsFlowIn('hr'), '#/company/trips', 'Putni nalozi'],
    ['company-trips-add-delete', '&fake=one-employee', tripAddDeleteFlowIn('en'), '#/company/trips', 'Trips'],
    ['company-trip-drive-filing', '&fake=one-employee', tripDriveFilingFlowIn('en'), '#/company/trip?trip=00000000-0000-4000-8000-002000000001', 'Travel order 1/2026'],
    ['owner-net', '&fake=browser', ownerNetFlow, '#/company/owner?p=2026', 'Owner'],
    ['owner-net-unregistered', '&fake=unregistered', ownerNetUnregisteredFlow, '#/company/owner?p=2026', 'Owner'],
  ]) {
    step(
      name,
      hash,
      async () => {
        await openScreen(page, `${BASE}?theme=dark${variant}&load=${Date.now()}${hash}`, { waitUntil: 'networkidle0' })
        await waitForTitle(page, title)
        await run(page, {
          press: (handle) => handle.tap(),
          shoot: async (shot) => {
            await inspect(page, `${width}px ${shot}`, within)
            await page.screenshot({ path: shots.path(`${width}-${shot}.png`), fullPage: false })
          },
          inspect: (when) => inspect(page, `${width}px ${when}`, within),
        })
      },
      { within },
    )
  }

  return steps
}

/** Every Company screen and Kuna settings with a card collapsed, the Tax rules search, a rule's page and its local rates, and Books file in this browser. */
export function companyScreenTouchSteps({ page, width, shoot, BASE }) {
  const { steps, step } = stepList()
  const { open } = touchOpeners(BASE)

  for (const screen of SCREENS) {
    const name = screen.name ?? screen.title.toLowerCase().replace(' ', '-')
    step(name, screen.hash, async () => {
      await open(page, screen.hash, screen.title)
      await page.waitForSelector(screen.ready)
      await expect(topBarTitle(page), (title) => title === screen.title, 'the top bar does not name the screen')
      if (screen.title === 'Settings') await shoot(name)
      if (screen.cards !== false) {
        await collapseAndExpand(
          page,
          (handle) => handle.tap(),
          async () => {
            await inspect(page, `${width}px ${name} card collapsed`)
            await shoot(`${name}-card-collapsed`)
          },
        )
      }
    })
  }

  step('tax-rules-deep-link', '#/company/settings', async () => {
    // Back must have another address to leave for, whichever step ran before this one.
    await open(page, '#/company/settings?tab=books', 'Settings')
    await open(page, '#/company/settings?tab=tax-rules', 'Settings')
    await page.waitForSelector('[data-testid="rule-row"]')
    const ruleRows = () => page.evaluate(() => document.querySelectorAll('[data-testid="rule-row"]').length)
    const everyRule = await ruleRows()
    await page.tap('input[data-testid="ruleset-search"]')
    await page.keyboard.type('director floor')
    await expect(ruleRows(), (shown) => shown >= 1 && shown < everyRule, 'the search did not narrow the rules')
    await inspect(page, `${width}px tax rules search`)
    await shoot('tax-rules-search')
    await page.tap('[data-testid="ruleset-bar"] button[aria-label="Clear the search"]')
    await expect(ruleRows(), (shown) => shown === everyRule, 'clearing the search did not bring every rule back')

    const watchToggle = await page.waitForSelector('[data-testid="watch-list"] [data-testid="card-toggle"]')
    if ((await watchToggle.evaluate((toggle) => toggle.getAttribute('aria-expanded'))) === 'false') await watchToggle.tap()
    const link = await page.waitForSelector('[data-testid="watch-rule-link"]', { visible: true })
    const ruleId = await link.evaluate((element) => new URLSearchParams(element.getAttribute('href').split('?')[1]).get('rule'))
    await link.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await delay(200)
    await link.tap()
    await page
      .waitForFunction(
        (wanted) =>
          window.location.hash.includes(`/company/tax-rule?rule=${wanted}`) &&
          document.querySelector('[data-testid="tax-rule-page"] [data-testid="rule-detail"]') !== null &&
          document.querySelector('[data-testid="tax-rule-details"]')?.textContent?.includes(wanted) === true,
        { timeout: 5_000 },
        ruleId,
      )
      .catch(() => {
        throw new Error(`the watch list link did not open the page of ${ruleId}`)
      })
    await delay(400)
    await inspect(page, `${width}px tax rule page`)
    await shoot('tax-rule-page')
    await page.tap('[data-testid="details-back"]')
    await page
      .waitForFunction(() => window.location.hash.includes('tab=tax-rules') && document.querySelector('[data-testid="rule-row"]') !== null, { timeout: 5_000 })
      .catch(() => {
        throw new Error('All tax rules on the page did not go back to the Tax rules tab')
      })
  })

  step('tax-rules-local-rates', '#/company/tax-rule', async () => {
    await open(page, '#/company/tax-rule?rule=hr.pit.local-rates', 'Local income tax rates by city and municipality')
    const card = '[data-testid="tax-rule-page"] [data-testid="rule-detail"]'
    const tableCount = () => page.$eval(`${card} [data-testid="table-count"]`, (element) => element.textContent.trim())
    const rowsShown = (text) => Number(text.split(' ')[0])
    await page.waitForSelector(`${card} [data-testid="table-count"]`)
    await delay(400)
    await expect(tableCount(), (text) => rowsShown(text) <= 8, "the local rates opened on more than the owner's unit")
    await inspect(page, `${width}px local rates, folded`)
    await shoot('tax-rules-local-rates')
    const search = await page.$(`${card} input[data-testid="table-search"]`)
    await search.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await delay(200)
    await search.tap()
    await page.keyboard.type('rijeka')
    await expect(tableCount(), (text) => rowsShown(text) >= 4 && !text.startsWith('All'), 'the table search did not find Rijeka')
    await inspect(page, `${width}px local rates search`)
    await shoot('tax-rules-local-rates-search')
    await page.tap(`${card} [data-testid="search-clear"]`)
    await page.tap(`${card} [data-testid="table-show-all"]`)
    await expect(tableCount(), (text) => text.startsWith('All'), 'Show all did not show every row')
    await inspect(page, `${width}px local rates, all rows`)
    await page.tap(`${card} [data-testid="table-show-all"]`)
    await expect(tableCount(), (text) => !text.startsWith('All'), 'Show fewer did not fold the table back')
  })

  step('settings-browser', '#/company/settings', async () => {
    await openScreen(page, `${BASE}?theme=dark&fake=browser#/company/settings?tab=books`, { waitUntil: 'networkidle0' })
    await waitForTitle(page, 'Settings')
    await waitForText(page, 'button', 'Import a file')
  })

  return steps
}

/**
 * Company's settings tabs, Accounts, Year's editors and Clients in this browser, page tabs, the To review queue with Undo, saves that wait and
 * warn, the session panel, rules made, split and edited, and a category moved and deleted.
 */
export function companyEditTouchSteps({ page, context, width, shoot, BASE, classicScrollbars }) {
  const { steps, step } = stepList()
  const { open, openFreshBrowser } = touchOpeners(BASE)

  step('settings-tabs', '#/company/settings', async () => {
    await openScreen(page, `${BASE}?theme=dark&fake=browser#/company/settings`, { waitUntil: 'networkidle0' })
    await waitForTitle(page, 'Settings')
    await waitForText(page, 'button', 'Save settings')
    await shoot('settings-general')
    for (const [label, query, ready] of [['Books file', 'tab=books', 'Import a file']]) {
      const tab = await waitForText(page, '[role="tab"]', label)
      await tab.tap()
      await page.waitForFunction((wanted) => window.location.hash.includes(wanted), {}, query)
      await waitForText(page, 'button', ready)
      await inspect(page, `${width}px settings ${label.toLowerCase()}`)
    }
    await shoot('settings-books')
  })

  step('settings-tabs-croatian', '#/company/settings', async () => {
    await openScreen(page, `${BASE}?theme=dark&fake=browser&lang=hr#/company/settings`, { waitUntil: 'networkidle0' })
    await waitForTitle(page, 'Postavke')
    await waitForText(page, 'button', 'Spremi postavke')
    await inspect(page, `${width}px settings general in Croatian`)
    await shoot('settings-general-croatian')
    for (const [label, query, ready] of [['Datoteka', 'tab=books', 'Uvezi datoteku']]) {
      const tab = await waitForText(page, '[role="tab"]', label)
      await tab.tap()
      await page.waitForFunction((wanted) => window.location.hash.includes(wanted), {}, query)
      await waitForText(page, 'button', ready)
      await inspect(page, `${width}px settings ${query} in Croatian`)
    }
    await shoot('settings-books-croatian')
  })

  step('company-accounts', '#/company/accounts', async () => {
    await openScreen(page, `${BASE}?theme=dark&fake=browser#/company/accounts`, { waitUntil: 'networkidle0' })
    await waitForTitle(page, 'Accounts')
    const add = await waitForText(page, 'a', 'Add account')
    await inspect(page, `${width}px accounts`)
    await shoot('company-accounts')
    await add.tap()
    await page.waitForSelector('[data-testid="company-account-edit-page"] [data-testid="company-account-name"]', { visible: true, timeout: 10_000 })
    await delay(300)
    await inspect(page, `${width}px page that adds an account`)
    await shoot('company-account-new')
  })

  step('year-editors', '#/company/year', async () => {
    for (const [hash, ready, name] of [
      ['#/company/year?year=2025&tab=statements#accountant-lines', 'Save year-end lines', 'year-accountant-lines'],
      ['#/company/year?tab=assets#asset-rows', 'Save assets', 'year-asset-rows'],
      ['#/company/year?tab=assets#grant-rows', 'Save grants', 'year-grant-rows'],
    ]) {
      await openScreen(page, `${BASE}?theme=dark&fake=browser&load=${Date.now()}${hash}`, { waitUntil: 'networkidle0' })
      await waitForTitle(page, 'Year')
      await waitForText(page, 'button', ready)
      await inspect(page, `${width}px ${name}`)
      await shoot(name)
    }
  })

  step('invoicing-clients', '#/company/invoicing', async () => {
    await openScreen(page, `${BASE}?theme=dark&fake=browser#/company/invoicing?tab=clients`, { waitUntil: 'networkidle0' })
    await waitForTitle(page, 'Invoicing')
    await waitForText(page, 'button', 'Save clients')
    await inspect(page, `${width}px invoicing clients`)
    const termsToggle = await page.waitForSelector('[data-testid="invoicing-terms-card"] [data-testid="card-toggle"]')
    await termsToggle.evaluate((toggle) => toggle.scrollIntoView({ block: 'center' }))
    await delay(200)
    if ((await termsToggle.evaluate((toggle) => toggle.getAttribute('aria-expanded'))) === 'false') await termsToggle.tap()
    await page.waitForSelector('[data-testid="terms-save"]', { visible: true })
    await inspect(page, `${width}px invoicing terms`)
    await shoot('invoicing-terms')
  })

  step('page-tabs', '#/company/settings', async () => {
    await open(page, '#/company/settings', 'Settings')
    await pageTabsFlow(page, { press: (handle) => handle.tap(), shoot })
  })

  step('year-tab-link', '#/company/year', async () => {
    await open(page, '#/company/year?tab=statements', 'Year')
    await yearTabLinkFlow(page, { press: (handle) => handle.tap(), shoot })
  })

  step('review-confirm-undo', '#/company/transactions', async () => {
    await openFreshBrowser(page, '#/company/transactions?tab=review', 'Transactions')
    await expect(reviewCount(page), (count) => count === 2, 'the queue does not hold the two fake rows')
    await (await reviewRow(page, 'GADGET CORNER')).tap()
    await page.waitForSelector('[data-testid="review-details"]')
    await delay(200)
    await inspect(page, `${width}px review row open`)
    await shoot('review-expanded')
    await (await waitForText(page, '[data-testid="review-details"] button', 'Confirm')).tap()
    await waitForText(page, '[data-slot="title"]', 'Confirmed')
    await expect(reviewCount(page), (count) => count === 1, 'the confirmed row is still waiting')
    // The toast rises into place. A tap before it settles lands where it was.
    await delay(700)
    await (await waitForText(page, 'button', 'Undo')).tap()
    await waitForText(page, '[data-slot="title"]', 'Undone')
    await expect(reviewCount(page), (count) => count === 2, 'Undo did not bring the row back')
  })

  step('write-leaving-warns', '#/company/transactions', async () => {
    const leaving = await context.newPage()
    await onSampleDay(leaving)
    if (classicScrollbars) await floatPhoneScrollbars(leaving)
    await leaving.setViewport({ width, height: 800, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
    const dialogs = []
    leaving.on('dialog', async (dialog) => {
      dialogs.push(dialog.type())
      await dialog.dismiss()
    })
    await openScreen(leaving, `${BASE}?theme=dark&fake=slow-writes&load=${Date.now()}#/company/transactions?tab=review`, { waitUntil: 'networkidle0' })
    await waitForTitle(leaving, 'Transactions')
    await (await reviewRow(leaving, 'GADGET CORNER')).tap()
    await leaving.waitForSelector('[data-testid="review-details"]')
    await leaving.tap('[data-testid="review-details"] [data-testid="confirm-row"]')
    await leaving.waitForSelector('[data-testid="write-progress"]')
    await leaving.close({ runBeforeUnload: true })
    await delay(300)
    await expect(Promise.resolve(dialogs), (seen) => seen.join() === 'beforeunload', 'closing the page during a save brings up no warning')
    await waitForText(leaving, '[data-slot="title"]', 'Confirmed')
    await leaving.waitForSelector('[data-testid="write-progress"]', { hidden: true })
    await leaving.close({ runBeforeUnload: true })
    await delay(300)
    await expect(Promise.resolve(dialogs), (seen) => seen.length === 1 && leaving.isClosed(), 'closing the page after the save landed still warns')
  })

  step('write-in-progress', '#/company/transactions', async () => {
    await openScreen(page, `${BASE}?theme=dark&fake=slow-writes&load=${Date.now()}#/company/transactions?tab=review`, { waitUntil: 'networkidle0' })
    await waitForTitle(page, 'Transactions')
    await (await reviewRow(page, 'GADGET CORNER')).tap()
    await page.waitForSelector('[data-testid="review-details"]')
    await page.tap('[data-testid="review-details"] [data-testid="confirm-row"]')
    await page.waitForSelector('[data-testid="write-progress"]', { timeout: 5_000 }).catch(() => {
      throw new Error('no progress bar shows while the write runs')
    })
    await expect(
      page.evaluate(() => ({
        spinning: document.querySelector('[data-testid="confirm-row"] .animate-spin') !== null,
        sync: document.querySelector('[data-testid="sync-button"]')?.textContent?.trim() ?? null,
      })),
      ({ spinning, sync }) => spinning && sync === 'Saving…',
      'the control that started the write does not spin, or the sync control does not say Saving',
    )
    await inspect(page, `${width}px write in progress`)
    await shoot('write-in-progress')
    await (await reviewRow(page, 'SNACK KIOSK')).tap()
    const picker = await page.waitForSelector('[data-testid="review-details"] [data-testid="recategorise-row"]:not(:disabled)', { timeout: 5_000 }).catch(() => {
      throw new Error('another row stays disabled while the first row saves')
    })
    await picker.tap()
    await (await page.waitForSelector('[role="option"]', { visible: true, timeout: 5_000 })).tap()
    await page.waitForSelector('[data-testid="review-details"] .animate-spin', { timeout: 2_000 }).catch(() => {
      throw new Error('the second row does not spin while its save waits')
    })
    await page.waitForSelector('[data-testid="review-row-saving"]', { timeout: 2_000 }).catch(() => {
      throw new Error('a row saving shows no spinner in its summary')
    })
    await waitForText(page, '[data-slot="title"]', 'Confirmed')
    await page
      .waitForFunction(() => document.querySelectorAll('[data-testid="review-row"]').length === 0, { timeout: 15_000 })
      .catch(() => {
        throw new Error('the two rows tapped in a row did not both land')
      })
    await expect(
      page.evaluate(() => document.querySelector('[data-testid="write-progress"]') === null),
      (gone) => gone,
      'the progress bar stays after the write is done',
    )
  })

  step('review-recategorise-undo', '#/company/transactions', async () => {
    await openFreshBrowser(page, '#/company/transactions?tab=review', 'Transactions')
    await (await reviewRow(page, 'SNACK KIOSK')).tap()
    await page.waitForSelector('[data-testid="recategorise-row"]')
    await page.tap('[data-testid="review-details"] [data-testid="recategorise-row"]')
    await page.waitForSelector('[role="listbox"] [role="option"]')
    await page.keyboard.type('travel')
    await (await waitForText(page, '[role="option"]', 'Travel')).tap()
    await waitForText(page, '[data-slot="title"]', 'Filed as Travel')
    await expect(reviewCount(page), (count) => count === 1, 'the recategorised row is still waiting')
    await delay(300)
    await inspect(page, `${width}px toast with Undo`)
    await shoot('review-recategorised-toast')
    // The toast rises into place. A tap before it settles lands where it was.
    await delay(700)
    await (await waitForText(page, 'button', 'Undo')).tap()
    await waitForText(page, '[data-slot="title"]', 'Undone')
    await expect(reviewCount(page), (count) => count === 2, 'Undo did not bring the row back')
  })

  step('session-panel-undo', '#/company/transactions', async () => {
    await openFreshBrowser(page, '#/company/transactions?tab=review', 'Transactions')
    await (await reviewRow(page, 'GADGET CORNER')).tap()
    await (await waitForText(page, '[data-testid="review-details"] button', 'Confirm')).tap()
    await waitForText(page, '[data-slot="title"]', 'Confirmed')
    await expect(reviewCount(page), (count) => count === 1, 'the confirmed row is still waiting')
    await expect(
      page.evaluate(() => document.querySelector('[data-testid="session-count"]')?.textContent?.trim() ?? null),
      (count) => count === '1',
      'the session panel does not count the write',
    )
    const toggle = await page.$('[data-testid="session-changes"] [data-testid="card-toggle"]')
    await toggle.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await delay(200)
    await toggle.tap()
    await page.waitForSelector('[data-testid="session-write"]')
    await expect(
      page.evaluate(() => document.querySelector('[data-testid="session-write"]')?.textContent ?? ''),
      (text) => text.includes('Confirmed a row') && text.includes('GADGET CORNER') && text.includes('human'),
      'the session entry does not say what changed',
    )
    await expect(
      page.evaluate(() => document.querySelector('[data-testid="session-verdict"] a')?.getAttribute('href') ?? ''),
      (target) => target.includes('/company/transaction?'),
      "the confirmed row in the session panel does not open the bank row's page",
    )
    await shootAt(page, shoot, '[data-testid="session-changes"]', 'session-panel', { inspected: () => inspect(page, `${width}px session panel open`) })
    await page.tap('[data-testid="session-undo"]')
    await waitForText(page, '[data-slot="title"]', 'Undone')
    await expect(reviewCount(page), (count) => count === 2, 'Undo from the session panel did not bring the row back')
    await expect(
      page.evaluate(() => ({
        entries: [...document.querySelectorAll('[data-testid="session-write"]')].map((entry) => entry.textContent ?? ''),
        undoOffered: document.querySelector('[data-testid="session-undo"]') !== null,
      })),
      ({ entries, undoOffered }) => entries.length === 2 && entries[0].includes('Undid a change') && entries[1].includes('Undone') && !undoOffered,
      'the session panel does not show the undo beside the write it undid',
    )
    await inspect(page, `${width}px session panel after undo`)
  })

  step('make-rule-apply', '#/company/transactions', async () => {
    await openFreshBrowser(page, '#/company/transactions?tab=review', 'Transactions')
    await (await reviewRow(page, 'GADGET CORNER')).tap()
    await page.tap('[data-testid="review-details"] [data-testid="make-rule"]')
    await page.waitForSelector('[data-testid="rule-backtest"]')
    await delay(400)
    await inspect(page, `${width}px rule form`)
    await shoot('rule-form')
    await expect(
      page.evaluate(() => document.querySelector('[data-testid="backtest-settled"]')?.textContent ?? ''),
      (text) => text.includes('GADGET CORNER'),
      'the back-test does not list the row the rule settles',
    )
    await expect(
      page.evaluate(() => document.querySelector('[data-testid="backtest-settled"] [data-testid="backtest-row"] a')?.getAttribute('href') ?? ''),
      (target) => target.includes('/company/transaction?'),
      "the row the rule settles does not open the bank row's page",
    )
    await shootAt(page, shoot, '[data-testid="backtest-conflicts"]', 'rule-backtest')
    await page.evaluate(() => document.querySelector('[data-testid="rule-files-waiting"]').scrollIntoView({ block: 'center' }))
    await waitForText(page, '[data-testid="rule-files-waiting"]', 'Saving files them')
    await delay(300)
    await inspect(page, `${width}px rule files waiting`)
    await page.tap('[data-testid="company-rule-form-save"]')
    await waitForText(page, '[data-slot="description"]', 'Filed 1 row by')
    await page.waitForFunction(() => !document.querySelector('[data-testid="company-rule-edit-page"]'))
    await expect(reviewCount(page), (count) => count === 1, 'the row the new rule settles is still waiting')
  })

  step('coverage-split', '#/company/sorting', async () => {
    await openFreshBrowser(page, '#/company/sorting?tab=rules', 'Sorting')
    await openCoverage(page)
    const split = await waitForText(page, '[data-testid="coverage-gap"]', 'STATE BUDGET')
    await expect(
      split.evaluate((group) => group.textContent ?? ''),
      (text) => text.includes('2 categories'),
      'a group filed in two categories does not say so',
    )
    await split.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await delay(200)
    await (await split.$('[data-testid="coverage-make-rule"]')).tap()
    await page.waitForSelector('[data-testid="rule-split"]')
    await delay(400)
    await inspect(page, `${width}px rule form from a split group`)
    await shoot('rule-split')
    await page.tap('[data-testid="company-rule-form-cancel"]')
    await page.waitForFunction(() => !document.querySelector('[data-testid="company-rule-edit-page"]'))

    // A rule by the fragment Steady files the Steady Health Plans policy as equipment, against the person's health insurance, so that
    // row turns into an exception. The row is not split, since a split row stays out of rules.
    const laptop = await waitForText(page, '[data-testid="coverage-gap"]', 'Laptop Store')
    await laptop.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await delay(200)
    await (await laptop.$('[data-testid="coverage-make-rule"]')).tap()
    const fragment = await page.waitForSelector('[data-testid="rule-condition"] input[aria-label="Counterparty contains"]')
    await fragment.evaluate((input) => input.select())
    await page.keyboard.type('Steady')
    const accept = await page.waitForSelector('[data-testid="accept-backtest"][role="checkbox"], [data-testid="accept-backtest"] [role="checkbox"]')
    await accept.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await delay(300)
    await accept.tap()
    await page.tap('[data-testid="company-rule-form-save"]')
    await page.waitForFunction(() => !document.querySelector('[data-testid="company-rule-edit-page"]'))
    await waitForText(page, '[data-slot="title"]', 'Added merchant-laptop-store')

    const exception = await waitForText(page, '[data-testid="coverage-exception"]', 'Steady Health Plans')
    await expect(
      exception.evaluate((group) => group.textContent ?? ''),
      (text) => text.includes('merchant-laptop-store files them as') && !text.includes('Make this a rule'),
      'the exception does not name the rule that files it, or still offers a rule',
    )
    await shootAt(page, shoot, '[data-testid="coverage-exceptions"]', 'coverage-split', { block: 'end', inspected: () => inspect(page, `${width}px coverage with exceptions`) })
    await (await exception.$('[data-testid="coverage-open-rule"]')).tap()
    await page.waitForFunction(() => window.location.hash.includes('/company/rule?rule=merchant-laptop-store'))
    await page.waitForSelector('[data-testid="company-rule-page"] [data-testid="company-rule-rows"]')
    await delay(300)
    await inspect(page, `${width}px rule page`)
    await shoot('rule-page')
  })

  step('category-move-delete', '#/company/sorting', async () => {
    await openFreshBrowser(page, '#/company/sorting', 'Sorting')
    const row = await page.waitForFunction(() => [...document.querySelectorAll('[data-testid="category-row"]')].find((candidate) => candidate.querySelector('input')?.value === 'bank-fees') ?? null)
    await row.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await delay(200)
    await (await row.asElement().$('[data-testid="remove-category"]')).tap()
    await page.waitForSelector('[role="dialog"] [data-testid="category-move"]')
    await delay(300)
    await inspect(page, `${width}px category move`)
    await shoot('category-move')
    await page.tap('[data-testid="category-move-into"]')
    await page.waitForSelector('[role="listbox"] [role="option"]')
    await (await waitForText(page, '[role="option"]', 'Software')).tap()
    await delay(300)
    await shoot('category-move-picked')
    await page.tap('[data-testid="confirm-category-move"]')
    await page.waitForFunction(() => !document.querySelector('[role="dialog"]'))
    await waitForText(page, '[data-slot="title"]', 'Deleted Bank fees, moved into')
    await shoot('category-moved')
    await expect(
      page.evaluate(() => [...document.querySelectorAll('[data-testid="category-row"] input')].some((input) => input.value === 'bank-fees')),
      (present) => !present,
      'the deleted category is still on the tab',
    )
    await (await waitForText(page, 'button', 'Undo')).tap()
    await page.waitForFunction(() => [...document.querySelectorAll('[data-testid="category-row"] input')].some((input) => input.value === 'bank-fees'), { timeout: 10_000 })
    await shoot('category-move-undone')
  })

  step('rules-tab-edit', '#/company/sorting', async () => {
    await openFreshBrowser(page, '#/company/sorting?tab=rules', 'Sorting')
    await page.waitForSelector('[data-testid="rule-row"]')
    await inspect(page, `${width}px rules tab`)
    await shoot('rules-tab')
    await page.tap('[data-testid="rule-row"] a[href]')
    await page.waitForSelector('[data-testid="company-rule-page-edit"]')
    await inspect(page, `${width}px rule page`)
    await page.tap('[data-testid="company-rule-page-edit"]')
    await page.waitForSelector('[data-testid="rule-form"] textarea')
    await page.tap('[data-testid="rule-form"] textarea')
    // A tap puts the caret where the finger lands, so the note gains its sentence at the end.
    await page.keyboard.down('Control')
    await page.keyboard.press('End')
    await page.keyboard.up('Control')
    await page.keyboard.type(' Checked on the phone.')
    await delay(300)
    await inspect(page, `${width}px rule edit`)
    await page.tap('[data-testid="company-rule-form-save"]')
    await page
      .waitForFunction(() => [...document.querySelectorAll('[data-testid="company-rule-details"] dd')].some((value) => value.textContent?.trim().endsWith('Checked on the phone.')), {
        timeout: 10_000,
      })
      .catch(() => {
        throw new Error('the rule page does not show the note ending in "Checked on the phone."')
      })
    await waitForText(page, '[data-slot="title"]', 'Edited own-account: note')
    await page.tap('[data-testid="details-back"]')
    await page.waitForSelector('[data-testid="rule-row"]')
    await expect(
      page.evaluate(() => document.querySelector('[data-testid="rule-row"]')?.textContent ?? ''),
      (text) => text.includes('Checked on the phone.'),
      'the edited note did not reach the rules tab',
    )
    await page.tap('[data-testid="rule-row"] [role="switch"]')
    // Switching off own-account hands the two transfer legs to review, so the change needs an explicit yes.
    const accept = await page.waitForSelector('[data-testid="accept-backtest"][role="checkbox"], [data-testid="accept-backtest"] [role="checkbox"]')
    await shootAt(page, shoot, accept, 'rule-switch-off', { inspected: () => inspect(page, `${width}px rule switch-off back-test`) })
    await accept.tap()
    await (await waitForText(page, '[data-testid="save-rules-change"]', 'Switch off')).tap()
    await waitForText(page, '[data-slot="title"]', 'Switched off own-account')
    await page.waitForFunction(() => !document.querySelector('[role="dialog"]'))
    await expect(
      page.evaluate(() => [...document.querySelectorAll('[data-testid="rule-row"] [role="switch"]')].some((toggle) => toggle.getAttribute('aria-checked') === 'false')),
      (off) => off,
      'the rule did not switch off',
    )
  })

  return steps
}

/** The notice on Books file for a file a newer Kuna saved. */
export function newerFileTouchSteps({ page, width, shoot, BASE }) {
  const { steps, step } = stepList()

  step('newer-file', '#/company/settings', async () => {
    await openScreen(page, `${BASE}?theme=dark&fake=newer-file&load=${Date.now()}#/company/settings?tab=books`, { waitUntil: 'networkidle0' })
    await waitForTitle(page, 'Settings')
    await waitForText(page, '[data-testid="newer-file-notice"]', 'A newer version of Kuna saved this file')
    await inspect(page, `${width}px newer file`)
    await shoot('newer-file')
  })

  return steps
}

/** Taps across the first chart, or the one `canvas` names, until a mark answers with the drill offer, and returns where it hit, as fractions of the plot. */
async function tapUntilDrillOffered(page, canvas = '.chart-body canvas') {
  for (const row of [0.3, 0.45, 0.6, 0.2, 0.7]) {
    for (const column of [0.9, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3]) {
      const spot = { row, column }
      await tapChart(page, spot, canvas)
      await delay(150)
      if (await page.$('[data-testid="chart-drill"]')) return spot
    }
  }
  throw new Error(`no tap on ${canvas} offered "View rows"`)
}

/** Whether the group of one category is expanded, and how many cards it shows between its heading and the next one. */
function groupState(page, category) {
  return page.evaluate((wanted) => {
    const group = [...document.querySelectorAll('[data-testid="transaction-group"]')].find((heading) => heading.querySelector('[data-testid="group-name"]')?.textContent?.trim() === wanted)
    if (!group) return null
    let cards = 0
    for (let next = group.nextElementSibling; next !== null && next.getAttribute('data-testid') !== 'transaction-group'; next = next.nextElementSibling) {
      if (next.matches('[data-testid="transaction-card"]')) cards += 1
    }
    return { expanded: group.querySelector('[data-testid="group-toggle"]')?.getAttribute('aria-expanded') === 'true', cards }
  }, category)
}

/** Opens the collapsed list of confirmed rows no rule repeats. */
async function openCoverage(page) {
  const toggle = await page.waitForSelector('[data-testid="rule-coverage"] [data-testid="card-toggle"]')
  if ((await toggle.evaluate((element) => element.getAttribute('aria-expanded'))) === 'true') return
  await toggle.evaluate((element) => element.scrollIntoView({ block: 'center' }))
  await delay(200)
  await toggle.tap()
  await delay(300)
}

function reviewCount(page) {
  return page.evaluate(() => document.querySelectorAll('[data-testid="review-row"]').length)
}

/** A queue row's summary, scrolled to the middle and settled, so the tap meets it where it stands. */
async function reviewRow(page, counterparty) {
  const row = await waitForText(page, '[data-testid="review-row"] > button', counterparty)
  await row.evaluate((element) => element.scrollIntoView({ block: 'center' }))
  await delay(300)
  return row
}

function cardCount(page) {
  return page.evaluate(() => document.querySelectorAll('[data-testid="transaction-card"]').length)
}

/** Opens the page of the first plan row whose text holds `text`, or of the last row for no text, by a tap on its link: the row itself on a phone, its item in the table. */
async function openBillingRow(page, text) {
  const link = await page.waitForFunction(
    (wanted) => {
      const rows = [...document.querySelectorAll('[data-testid="billing-row"]')]
      const row = wanted === '' ? rows.at(-1) : rows.find((candidate) => candidate.textContent?.includes(wanted))
      return row === undefined ? null : row.matches('a') ? row : row.querySelector('[data-testid="billing-row-open"]')
    },
    { timeout: 10_000 },
    text,
  )
  await link.asElement().evaluate((element) => element.scrollIntoView({ block: 'center' }))
  await delay(200)
  await link.asElement().tap()
  await page.waitForSelector('[data-testid="billing-row-details"]', { timeout: 10_000 })
  await delay(300)
}

function filterCount(page) {
  return page.evaluate(() => document.querySelector('[data-testid="filter-count"]')?.textContent?.trim() ?? null)
}

function totalOf(page) {
  return page.evaluate(() => document.querySelector('[data-testid="transaction-total"]')?.textContent?.trim() ?? '')
}
