import { returnFill } from '../../src/apps/investments/performance/presentation/returnFill.ts'
import { closesWithWordsHeld } from './dialogWordsHeld.mjs'
import { focusIsIn, shootAt } from './flowHelpers.mjs'
import { busyMonthHeadingOffsets, headingHeld, inKeyField } from './investmentsFlows.mjs'
import { openScreen } from './openScreen.mjs'
import { delay, typeDay } from './pressing.mjs'
import { settleCharts } from './settleCharts.mjs'
import { expect, inspect, stepList, tapChart, waitForText, waitForTitle } from './touchHelpers.mjs'

/** Example Tech of the sample Investments file, `?investments=sample`, bought three times in September 2026. */
export const SAMPLE_SHARE_A = 'fa4e1000-0000-4000-8000-000000000010'
/** The sample Investments file's Index Fund, never bought and with no mix by sector or country. */
const SAMPLE_INDEX_FUND = 'fa4e1000-0000-4000-8000-000000000015'
/** The sample Investments file's World ETF, with its own country mix typed and an empty fund profile from Alpha Vantage, which the fake Alpha Vantage now answers. */
const SAMPLE_WORLD_ETF = 'fa4e1000-0000-4000-8000-000000000012'

/** The sample Investments file's Holdings and a holding's page and edit page, its cards, Checks, Performance's periods and tabs, a dollar buy and sale, and Tax. */
export function investmentsTouchSteps({ page, width, shoot, BASE }) {
  const { steps, step } = stepList()

  // The sample Investments file: a phone row on Holdings opens its holding's page, and the link at its top leads back.
  step('investments-holdings-row', '#/investments/holdings', async () => {
    await openScreen(page, `${BASE}?theme=dark&investments=sample&load=${Date.now()}#/investments/holdings`, { waitUntil: 'networkidle0' })
    await waitForTitle(page, 'Holdings')
    const row = await page.waitForSelector('[data-testid="holdings-rows"] a[data-testid="holding-row"]', { visible: true })
    await inspect(page, `${width}px Holdings`)
    await shoot('investments-holdings')
    const name = await row.evaluate((element) => element.querySelector('.list-row-title')?.textContent?.trim() ?? '')
    await row.tap()
    await waitForTitle(page, name)
    await page.waitForSelector('[data-testid="holding-hero"]')
    await page.waitForSelector('[data-testid="holding-price-chart"] .chart-body canvas')
    await inspect(page, `${width}px the page of ${name}`)
    await shoot('investments-holding')
    await (await page.waitForSelector('[data-testid="back-to-holdings"]', { visible: true })).tap()
    await waitForTitle(page, 'Holdings')
    await page.waitForSelector('[data-testid="holdings-rows"] a[data-testid="holding-row"]', { visible: true })
    await inspect(page, `${width}px Holdings again`)
  })

  // Example Tech's daily price chart: a tap near its 8 Sep dot reads that day's buy, its units, price and amount, apart from the buys of 15 and 22 Sep at their own prices.
  step('investments-holding-dot', '#/investments/holding', async () => {
    const canvas = '[data-testid="holding-price-chart"] .chart-body canvas'
    await openScreen(page, `${BASE}?theme=dark&investments=sample&load=${Date.now()}#/investments/holding?instrument=${SAMPLE_SHARE_A}`, { waitUntil: 'networkidle0' })
    await page.waitForSelector(canvas)
    await settleCharts(page)
    const tooltip = () => page.evaluate(() => document.querySelector('.chart-tooltip')?.textContent ?? '')
    // A tap moves onto a dot only near the dot itself, at its price, and September sits near the right end of the axis.
    const found = async () => (await tooltip()).includes('Bought 3 units at $155.40')
    for (const row of [0.5, 0.4, 0.6, 0.3, 0.7, 0.2, 0.8]) {
      for (let column = 0.99; column > 0.85 && !(await found()); column -= 0.004) {
        await tapChart(page, { row, column }, canvas)
        await delay(150)
      }
      if (await found()) break
    }
    await expect(
      tooltip(),
      (text) => text.includes('Bought 3 units at $155.40 · €') && !text.includes('Bought 5 units at $158.00') && !text.includes('Bought 2 units at $160.10') && !text.includes('more,'),
      'a tap near the 8 Sep dot does not read its buy alone',
    )
    await shoot('investments-holding-dot')
  })

  // On Holdings listed without groups, By class picked in the Mix card's select shows the class ring, whose Stocks part lists the holdings grouped by class with the ring kept, and By currency picked beside Find groups them by currency.
  step('investments-holdings-class-part', '#/investments/holdings', async () => {
    await openScreen(page, `${BASE}?theme=dark&investments=sample&load=${Date.now()}#/investments/holdings?group=none`, { waitUntil: 'networkidle0' })
    await waitForTitle(page, 'Holdings')
    await page.waitForSelector('[data-testid="holdings-rows"] a[data-testid="holding-row"]', { visible: true })
    await expect(
      page.$$eval('[data-testid="holdings-rows"] h2', (headings) => headings.length),
      (count) => count === 0,
      'Holdings opened with ?group=none still grouped',
    )
    await (await page.waitForSelector('[data-testid="holdings-split"]', { visible: true })).tap()
    await (await waitForText(page, '[role="option"]', 'By class')).tap()
    await page.waitForFunction(() => !document.querySelector('[role="listbox"]') && window.location.hash.includes('split=class'), { timeout: 5_000 })
    const part = await waitForText(page, '[data-mix="class"] [data-testid="donut-legend"] a', 'Stocks')
    await inspect(page, `${width}px Holdings with the class ring`)
    await shoot('investments-holdings-class-ring')
    await part.tap()
    await page.waitForFunction(() => window.location.hash.includes('group=class') && window.location.hash.includes('split=class'), { timeout: 5_000 })
    await waitForText(page, '[data-testid="holdings-rows"] h2', 'Stocks')
    await page.waitForSelector('[data-mix="class"] [data-testid="donut-legend"]', { visible: true })
    await inspect(page, `${width}px Holdings grouped by class`)
    const groupBy = await page.waitForSelector('[data-testid="holdings-group-by"]', { visible: true })
    await groupBy.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await delay(300)
    await groupBy.tap()
    await (await waitForText(page, '[role="option"]', 'By currency')).tap()
    await page.waitForFunction(() => !document.querySelector('[role="listbox"]') && window.location.hash.includes('group=currency'), { timeout: 5_000 })
    await waitForText(page, '[data-testid="holdings-rows"] h2', 'USD')
    await page.evaluate(() => {
      const section = document.querySelector('[data-testid="holdings-rows"] section')
      const band = Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sticky-band')) || 0
      window.scrollBy(0, section.getBoundingClientRect().top - band + 40)
    })
    await delay(200)
    await expect(
      page.evaluate(() => {
        const section = document.querySelector('[data-testid="holdings-rows"] section')
        const band = Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sticky-band')) || 0
        return { section: section.getBoundingClientRect().top - band, heading: section.querySelector('h2').getBoundingClientRect().top - band }
      }),
      (offsets) => offsets.section <= -30 && Math.abs(offsets.heading) <= 1,
      'a group heading on the phone does not stay below the top bar while its group scrolls under it',
    )
    await inspect(page, `${width}px Holdings grouped by currency`)
    await shoot('investments-holdings-by-currency')
  })

  // A month of more than ten records on Investments Transactions, more than one run of rows: its heading stays below the top bar while every one of its records scrolls under it.
  step('investments-transactions-month-heading', '#/investments/transactions', async () => {
    await openScreen(page, `${BASE}?theme=dark&investments=busy-month&load=${Date.now()}#/investments/transactions`, { waitUntil: 'networkidle0' })
    await waitForTitle(page, 'Transactions')
    await waitForText(page, '[data-testid="transactions-rows"] [data-testid="transactions-month"]', 'Oct 2026')
    await expect(page.evaluate(busyMonthHeadingOffsets), headingHeld, 'a month heading on the phone left the top before its month ended')
    await inspect(page, `${width}px Transactions scrolled into a busy month`)
    await shoot('investments-transactions-busy-month')
  })

  /** Leaves the holding's edit page by Cancel, tapping Leave when it asks about changes not saved. */
  const cancelHoldingEdit = async () => {
    await (await page.waitForSelector('[data-testid="instrument-cancel"]', { visible: true })).tap()
    const leave = await page.waitForSelector('[data-testid="edit-page-leave"]', { visible: true, timeout: 2_000 }).catch(() => null)
    if (leave !== null) await leave.tap()
    await page.waitForFunction(() => !document.querySelector('[data-testid="instrument-form"]'), { timeout: 5_000 })
  }

  // A fund with no mix by sector or country offers Type its mix on its Details card, which opens its edit page.
  step('investments-holding-type-mix', '#/investments/holding', async () => {
    await openScreen(page, `${BASE}?theme=dark&investments=sample&load=${Date.now()}#/investments/holding?instrument=${SAMPLE_INDEX_FUND}`, { waitUntil: 'networkidle0' })
    await waitForTitle(page, 'Example Index Fund')
    const typeMix = await page.waitForSelector('[data-testid="holding-type-mix"]', { visible: true })
    await shootAt(page, shoot, typeMix, 'investments-holding-no-mix', { inspected: () => inspect(page, `${width}px a fund with no mix`) })
    await typeMix.tap()
    await page.waitForSelector('[data-testid="instrument-form"]', { visible: true })
    await page.waitForSelector('[data-testid="instrument-distribution"]', { visible: true })
    await delay(400)
    await inspect(page, `${width}px the edit page of a fund`)
    await shoot('investments-holding-change-fund')
    await cancelHoldingEdit()
  })

  // On the edit page of a fund, Paste from factsheet reads a pasted country table in English and Croatian, flags the line it cannot read, and fills the country mix only on Fill. Cancel leaves the file as it was.
  step('investments-holding-paste-factsheet', '#/investments/holding', async () => {
    await openScreen(page, `${BASE}?theme=dark&investments=sample&load=${Date.now()}#/investments/holding?instrument=${SAMPLE_WORLD_ETF}`, { waitUntil: 'networkidle0' })
    await waitForTitle(page, 'Example World ETF')
    await (await page.waitForSelector('[data-testid="holding-change"]', { visible: true })).tap()
    await page.waitForSelector('[data-testid="instrument-form"]', { visible: true })
    await delay(400)
    await (await waitForText(page, '[data-testid="instrument-mix-pick"] button', 'By country')).tap()
    const typedLines = await page.$$eval('[data-testid="instrument-mix-line"]', (lines) => lines.length)
    const open = await page.waitForSelector('[data-testid="instrument-mix-paste-open"]', { visible: true })
    await open.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await delay(200)
    await open.tap()
    const area = await page.waitForSelector('[data-testid="instrument-mix-paste-text"] textarea, textarea[data-testid="instrument-mix-paste-text"]', { visible: true })
    await area.tap()
    // A tab typed by the keyboard would leave the field, so the table goes in as a paste would put it.
    await area.evaluate((element) => {
      element.value = 'Country\tWeight\nUnited States 62.1%\nJapan\t5,4 %\nUjedinjeno Kraljevstvo 3,2%\nDE;2.5%\nNowhere Land 1.0%'
      element.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await page.waitForFunction(() => document.querySelectorAll('[data-testid="instrument-mix-paste-line"]').length === 6, { timeout: 5_000 })
    await expect(
      page.$$eval('[data-testid="instrument-mix-paste-line"]', (lines) => lines.map((line) => line.dataset.read)),
      (read) => read.join(',') === 'false,true,true,true,true,false',
      'Paste from factsheet does not flag the header and the unknown country alone',
    )
    await expect(
      page.$$eval('[data-testid="instrument-mix-line"]', (lines) => lines.length),
      (count) => count === typedLines,
      'Paste from factsheet changed the mix before Fill',
    )
    await inspect(page, `${width}px Paste from factsheet on the edit page`)
    await shoot('investments-holding-paste-factsheet')
    const fill = await page.waitForSelector('[data-testid="instrument-mix-paste-fill"]', { visible: true })
    await expect(
      fill.evaluate((element) => element.textContent ?? ''),
      (label) => label.includes('4 lines'),
      'Fill does not offer the four lines read',
    )
    await fill.tap()
    await page.waitForFunction(() => !document.querySelector('[data-testid="instrument-mix-paste"]') && document.querySelectorAll('[data-testid="instrument-mix-line"]').length === 4, {
      timeout: 5_000,
    })
    await cancelHoldingEdit()
  })

  // A fund whose fund profile came back empty warns on its Details card, naming Alpha Vantage and its symbol there. Without its key the warning's Prices settings puts the cursor in the Alpha Vantage key field. Ask again asks for it at once, with a made-up key this step removes, and the fake Alpha Vantage's answer clears the warning and shows the fund's size.
  step('investments-holding-ask-again', '#/investments/holding', async () => {
    await openScreen(page, `${BASE}?theme=dark&investments=sample&load=${Date.now()}#/investments/holding?instrument=${SAMPLE_WORLD_ETF}`, { waitUntil: 'networkidle0' })
    await waitForTitle(page, 'Example World ETF')
    await (await page.waitForSelector('[data-testid="holding-fact-problem-key"]', { visible: true })).tap()
    await inKeyField(page, 'alphavantage', `${width}px the keyless warning’s Prices settings`)
    await page.evaluate(() => localStorage.setItem('kuna.secret.alphavantage', 'made-up-alpha-vantage-key-7311'))
    try {
      await openScreen(page, `${BASE}?theme=dark&investments=sample&load=${Date.now()}#/investments/holding?instrument=${SAMPLE_WORLD_ETF}`, { waitUntil: 'networkidle0' })
      await waitForTitle(page, 'Example World ETF')
      const warning = await waitForText(page, '[data-testid="holding-fact-problem"]', 'Alpha Vantage sent no fund profile for XYZ.DEX')
      await shootAt(page, shoot, warning, 'investments-holding-fact-problem', { inspected: () => inspect(page, `${width}px a fund with an empty fund profile`) })
      await (await waitForText(page, '[data-testid="holding-fact-problem"] button', 'Ask again')).tap()
      await page.waitForFunction(() => !document.querySelector('[data-testid="holding-fact-problem"]'), { timeout: 15_000 })
      await page.waitForFunction(() => document.querySelector('[data-testid="holding-details"]')?.textContent?.includes('Fund size') === true, { timeout: 5_000 })
      await inspect(page, `${width}px the fund after Ask again`)
    } finally {
      await page.evaluate(() => ['kuna.secret.alphavantage', 'kuna.secret-changed.alphavantage', 'kuna.price-vendor-usage.alphavantage'].forEach((key) => localStorage.removeItem(key)))
    }
  })

  // Don't fetch facts, focused and on the screen as the fund's fetched-facts warning opens its edit page, tapped on and saved, takes the warning of its empty fund profile off its Details card, and the card's typed-only line opens Change at the switch again, where the save's toast leaves Cancel in reach.
  step('investments-typed-facts', '#/investments/holding', async () => {
    await openScreen(page, `${BASE}?theme=dark&investments=sample&load=${Date.now()}#/investments/holding?instrument=${SAMPLE_WORLD_ETF}`, { waitUntil: 'networkidle0' })
    await waitForTitle(page, 'Example World ETF')
    await waitForText(page, '[data-testid="holding-fact-problem"]', 'Alpha Vantage sent no fund profile for XYZ.DEX')
    await (await page.waitForSelector('[data-testid="holding-fact-problem-change"]', { visible: true })).tap()
    await page.waitForSelector('[data-testid="instrument-form"]', { visible: true })
    const switchSelector = ':is([data-testid="instrument-typed-facts-only"][role="switch"], [data-testid="instrument-typed-facts-only"] [role="switch"])'
    await focusIsIn(page, switchSelector, `${width}px the warning’s Change does not open the edit page at Don’t fetch facts, focused and on the screen`)
    const toggle = await page.waitForSelector(switchSelector, { visible: true })
    await toggle.tap()
    await page.waitForFunction((element) => element.getAttribute('aria-checked') === 'true', { timeout: 5_000 }, toggle)
    await inspect(page, `${width}px the holding’s edit page with Don’t fetch facts on`)
    await shoot('investments-typed-facts')
    await (await page.waitForSelector('[data-testid="instrument-save"]', { visible: true })).tap()
    await page.waitForFunction(() => !document.querySelector('[data-testid="instrument-form"]') && !document.querySelector('[data-testid="holding-fact-problem"]'), { timeout: 10_000 })
    const change = await page.waitForSelector('[data-testid="holding-typed-facts-change"]', { visible: true })
    await change.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await delay(200)
    await change.tap()
    await page.waitForSelector('[data-testid="instrument-form"]', { visible: true, timeout: 5_000 })
    await focusIsIn(page, switchSelector, `${width}px the typed-only line’s Change does not open the edit page at Don’t fetch facts`)
    await inspect(page, `${width}px the holding’s edit page under the save’s toast`)
    await cancelHoldingEdit()
  })

  // A closed position's row opens its holding's page, and the link at its top leads back to Holdings.
  step('investments-closed-row', '#/investments/holdings', async () => {
    await openScreen(page, `${BASE}?theme=dark&investments=sample&load=${Date.now()}#/investments/holdings`, { waitUntil: 'networkidle0' })
    await waitForTitle(page, 'Holdings')
    const row = await page.waitForSelector('[data-testid="closed-rows"] a[data-testid="closed-row"]', { visible: true })
    await shootAt(page, shoot, row, 'investments-holdings-closed', { inspected: () => inspect(page, `${width}px Holdings with its closed positions`) })
    const name = await row.evaluate((element) => element.querySelector('.list-row-title')?.textContent?.trim() ?? '')
    await row.tap()
    await waitForTitle(page, name)
    await page.waitForSelector('[data-testid="holding-hero"]')
    await (await page.waitForSelector('[data-testid="back-to-holdings"]', { visible: true })).tap()
    await waitForTitle(page, 'Holdings')
    await page.waitForSelector('[data-testid="closed-rows"] a[data-testid="closed-row"]', { visible: true })
  })

  // A day picked in On shows the holdings at that close and keeps it in the address, and Today goes back to now.
  step('investments-holdings-on-date', '#/investments/holdings', async () => {
    await openScreen(page, `${BASE}?theme=dark&investments=sample&load=${Date.now()}#/investments/holdings`, { waitUntil: 'networkidle0' })
    await waitForTitle(page, 'Holdings')
    await page.waitForSelector('[data-testid="holdings-rows"] a[data-testid="holding-row"]', { visible: true })
    await typeDay(await page.waitForSelector('[data-testid="holdings-on"]', { visible: true }), '2025-12-31')
    await page.waitForFunction(() => window.location.hash.includes('on=2025-12-31'), { timeout: 5_000 })
    await waitForText(page, 'header p', 'Holdings at the close of')
    const today = await page.waitForSelector('[data-testid="holdings-today"]', { visible: true })
    await inspect(page, `${width}px Holdings on 31 Dec 2025`)
    await shoot('investments-holdings-on-date')
    await today.tap()
    await page.waitForFunction(() => !window.location.hash.includes('on='), { timeout: 5_000 })
    await expect(
      page.$eval('[data-testid="screen-title"] + p', (line) => line.textContent ?? ''),
      (line) => !line.startsWith('Holdings at the close of'),
      'Today kept the past close',
    )
    await expect(page.$('[data-testid="holdings-today"]'), (button) => button === null, 'Today stayed after going back to today')
  })

  // A card opened on the phone is remembered on this device, so each step below forgets the cards it opened before the next step.
  const openCard = async (card) => {
    const toggle = await page.waitForSelector(`[data-card="${card}"] [data-testid="card-toggle"]`, { visible: true })
    if ((await page.$eval(`[data-card="${card}"]`, (element) => element.dataset.collapsed)) === 'true') await toggle.tap()
    await page.waitForSelector(`[data-card="${card}"][data-collapsed="false"]`)
  }
  const forgetCards = (cards) => page.evaluate((names) => names.forEach((name) => localStorage.removeItem(`kuna.card.${name}`)), cards).catch(() => {})
  const retype = async (selector, text) => {
    const input = await page.waitForSelector(selector, { visible: true })
    await input.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    // In Chrome's touch emulation, a tap within about 200 ms of a scroll focuses the field but places no caret, so its keys insert nothing.
    await delay(700)
    await input.tap()
    await input.evaluate((element) => element.select())
    await page.keyboard.type(text)
    return input
  }

  // The map of holdings, opened on the phone: a tap on its largest tile opens that holding's page, and Back returns to Holdings.
  step('investments-holdings-map', '#/investments/holdings', async () => {
    try {
      await openScreen(page, `${BASE}?theme=dark&investments=sample&load=${Date.now()}#/investments/holdings`, { waitUntil: 'networkidle0' })
      await waitForTitle(page, 'Holdings')
      await openCard('holdings.map')
      const canvas = '[data-testid="holdings-map"] .chart-body canvas'
      await page.waitForSelector(canvas)
      await settleCharts(page)
      await inspect(page, `${width}px Holdings with its map open`)
      await shoot('investments-holdings-map')
      // The largest holding takes the map's top left.
      await tapChart(page, { row: 0.2, column: 0.15 }, canvas)
      await page.waitForFunction(() => window.location.hash.includes('/investments/holding?instrument='), { timeout: 5_000 })
      await page.waitForSelector('[data-testid="holding-hero"]')
      await (await page.waitForSelector('[data-testid="back-to-holdings"]', { visible: true })).tap()
      await waitForTitle(page, 'Holdings')
    } finally {
      await forgetCards(['holdings.map'])
    }
  })

  // Targets set to 60, 30 and 10 save with a toast, 2k typed into If you put in fills the Buy column with €2,000.00 in all, and Undo puts back 70, 20 and 10.
  step('investments-holdings-targets', '#/investments/holdings', async () => {
    try {
      await openScreen(page, `${BASE}?theme=dark&investments=sample&load=${Date.now()}#/investments/holdings`, { waitUntil: 'networkidle0' })
      await waitForTitle(page, 'Holdings')
      await openCard('holdings.targets')
      const targets = () => page.$$eval('[data-testid="targets-line"] td:nth-of-type(2)', (cells) => cells.map((cell) => cell.textContent?.trim() ?? ''))
      await expect(targets(), (shown) => shown.slice(0, 3).join() === '70.0%,20.0%,10.0%', 'the sample does not show its targets of 70, 20 and 10%')
      await (await page.waitForSelector('[data-testid="targets-set"]', { visible: true })).tap()
      await page.waitForSelector('[data-testid="targets-form"]', { visible: true })
      await delay(300)
      await retype('[data-testid="targets-percent"][data-group="stocks"]', '60')
      await retype('[data-testid="targets-percent"][data-group="money-market"]', '30')
      await waitForText(page, '[data-testid="targets-sum"]', 'Adds up to 100%')
      await inspect(page, `${width}px the targets dialog`)
      await shoot('investments-targets-dialog')
      await page.tap('[data-testid="targets-save"]')
      await waitForText(page, '[data-slot="title"]', 'Targets saved')
      await expect(targets(), (shown) => shown.slice(0, 3).join() === '60.0%,30.0%,10.0%', 'the saved targets are not listed')
      await retype('[data-testid="targets-put-in"]', '2k')
      const euros = (text) => Number(text.replace(/[^\d.]/g, ''))
      const buys = () => page.$$eval('[data-testid="targets-buy"]', (cells) => cells.map((cell) => cell.textContent?.trim() ?? ''))
      await expect(buys(), (shown) => shown.length >= 3 && Math.round(shown.reduce((sum, text) => sum + euros(text), 0) * 100) === 200_000, '2k typed into If you put in does not buy €2,000.00 in all')
      await inspect(page, `${width}px the target mix with what 2k buys`)
      await shoot('investments-targets-buy')
      await delay(700)
      await (await waitForText(page, 'button', 'Undo')).tap()
      await waitForText(page, '[data-slot="title"]', 'Undone')
      await expect(targets(), (shown) => shown.slice(0, 3).join() === '70.0%,20.0%,10.0%', 'Undo did not put back the targets of 70, 20 and 10%')
    } finally {
      await forgetCards(['holdings.targets'])
    }
  })

  // On a young book with no targets, Targets opens with Add, and the first save keeps Add and no Remove while the dialog closes.
  step('investments-holdings-targets-first', '#/investments/holdings', async () => {
    try {
      await openScreen(page, `${BASE}?theme=dark&investments=young&load=${Date.now()}#/investments/holdings`, { waitUntil: 'networkidle0' })
      await waitForTitle(page, 'Holdings')
      await openCard('holdings.targets')
      await page.waitForSelector('[data-testid="targets-none"]', { visible: true })
      await (await page.waitForSelector('[data-testid="targets-set"]', { visible: true })).tap()
      await page.waitForSelector('[data-testid="targets-form"]', { visible: true })
      await delay(300)
      await expect(
        page.$eval('[data-testid="targets-save"]', (button) => button.textContent?.trim() ?? ''),
        (label) => label === 'Add',
        'Targets on a book without targets does not say Add',
      )
      await retype('[data-testid="targets-percent"][data-group="stocks"]', '100')
      await waitForText(page, '[data-testid="targets-sum"]', 'Adds up to 100%')
      await inspect(page, `${width}px the first targets`)
      await closesWithWordsHeld(page, '[data-testid="targets-form"]', () => page.tap('[data-testid="targets-save"]'))
      await waitForText(page, '[data-slot="title"]', 'Targets saved')
      await page.waitForSelector('[data-testid="targets-table"]', { visible: true })
    } finally {
      await forgetCards(['holdings.targets'])
    }
  })

  // The largest holding's threshold changed to 25 on the Checks tab saves with a toast, and Undo puts back 20.
  step('investments-settings-checks', '#/investments/settings', async () => {
    await openScreen(page, `${BASE}?theme=dark&investments=sample&load=${Date.now()}#/investments/settings?tab=checks`, { waitUntil: 'networkidle0' })
    await waitForTitle(page, 'Settings')
    const field = '[data-check="holding"] input'
    const shown = () => page.$eval(field, (input) => input.value)
    await expect(shown(), (text) => text === '20', 'the largest holding check does not start at 20')
    const input = await retype(field, '25')
    await input.evaluate((element) => element.blur())
    await waitForText(page, '[data-slot="title"]', 'Largest holding: threshold changed')
    await expect(shown(), (text) => text === '25', 'the changed threshold is not shown')
    await inspect(page, `${width}px the Checks tab`)
    await shoot('investments-settings-checks')
    await delay(700)
    await (await waitForText(page, 'button', 'Undo')).tap()
    await waitForText(page, '[data-slot="title"]', 'Undone')
    await expect(shown(), (text) => text === '20', 'Undo did not put back the threshold of 20')
  })

  // The sample's Performance: a tap on 1Y, a year picked in the dropdown and a quarter of it change the period and keep it in the address,
  // another year keeps the quarter, and All takes it out again. On All, Returns by year tints Yours and Difference only.
  step('investments-performance-period', '#/investments/performance', async () => {
    await openScreen(page, `${BASE}?theme=dark&investments=sample&load=${Date.now()}#/investments/performance`, { waitUntil: 'networkidle0' })
    await waitForTitle(page, 'Performance')
    await page.waitForSelector('[data-testid="performance-growth"] .chart-body canvas')
    const header = () => page.$eval('[data-testid="screen-title"] + p', (element) => element.textContent?.trim() ?? '')
    const pressed = () => page.$eval('[data-testid="performance-periods"] [aria-pressed="true"]', (element) => element.textContent?.trim() ?? '')
    const periodInAddress = () => page.evaluate(() => new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('period'))
    await expect(pressed(), (label) => label === 'All', 'Performance does not open on All')
    const allHeader = await header()
    await inspect(page, `${width}px Performance on All`)
    await yearTintsMatch(page)
    await (await waitForText(page, '[data-testid="performance-periods"] button', '1Y')).tap()
    await page.waitForFunction(() => document.querySelector('[data-testid="performance-periods"] [aria-pressed="true"]')?.textContent?.trim() === '1Y', { timeout: 5_000 })
    await expect(periodInAddress(), (period) => period === '1y', '1Y is not kept in the address')
    await expect(header(), (text) => text !== allHeader && text.startsWith('From '), 'the header still names the days of All')
    await page.waitForSelector('[data-testid="performance-growth"] .chart-body canvas')
    await inspect(page, `${width}px Performance on 1Y`)
    await shoot('investments-performance-1y')
    await expect(
      page.$eval('[data-testid="performance-year"]', (element) => element.textContent?.trim() ?? ''),
      (label) => label === 'Year',
      'the year dropdown does not offer Year while 1Y is the period',
    )
    await page.tap('[data-testid="performance-year"]')
    await (await waitForText(page, '[role="option"]', '2024')).tap()
    await page.waitForFunction(() => !document.querySelector('[role="listbox"]'), { timeout: 5_000 })
    await page.waitForFunction(() => document.querySelector('[data-testid="performance-year"]')?.textContent?.trim() === '2024', { timeout: 5_000 })
    await expect(
      page.evaluate(() => document.querySelector('[data-testid="performance-periods"] [aria-pressed="true"]')?.textContent?.trim() ?? null),
      (label) => label === null,
      'a rolling period stays pressed while 2024 is the period',
    )
    await expect(periodInAddress(), (period) => period === '2024', '2024 is not kept in the address')
    await expect(header(), (text) => text.includes('31 Dec 2023') && text.includes('31 Dec 2024'), 'the header does not run from the close of 2023 to the end of 2024')
    await inspect(page, `${width}px Performance on 2024`)
    await shoot('investments-performance-2024')
    const part = () => page.$eval('[data-testid="performance-part"]', (element) => element.textContent?.trim() ?? '')
    await expect(part(), (label) => label === 'Whole year', 'the part of the year does not offer Whole year once 2024 is picked')
    await page.tap('[data-testid="performance-part"]')
    await (await waitForText(page, '[role="option"]', 'Q2')).tap()
    await page.waitForFunction(() => !document.querySelector('[role="listbox"]'), { timeout: 5_000 })
    await page.waitForFunction(() => document.querySelector('[data-testid="performance-part"]')?.textContent?.trim() === 'Q2', { timeout: 5_000 })
    await expect(periodInAddress(), (period) => period === '2024q2', 'the second quarter of 2024 is not kept in the address')
    await expect(header(), (text) => text.includes('From 31 Mar to 30 Jun 2024.'), 'the header does not run from the close of March to the end of June 2024')
    await page.waitForSelector('[data-testid="performance-growth"] .chart-body canvas')
    await inspect(page, `${width}px Performance on the second quarter of 2024`)
    await shoot('investments-performance-2024q2')
    await page.tap('[data-testid="performance-year"]')
    await (await waitForText(page, '[role="option"]', '2025')).tap()
    await page.waitForFunction(() => !document.querySelector('[role="listbox"]'), { timeout: 5_000 })
    await page
      .waitForFunction(() => new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('period') === '2025q2', { timeout: 5_000 })
      .catch(() => {
        throw new Error('another year does not keep the second quarter')
      })
    await expect(part(), (label) => label === 'Q2', 'the part of the year does not stay on Q2 in 2025')
    await (await waitForText(page, '[data-testid="performance-periods"] button', 'All')).tap()
    await page.waitForFunction(() => document.querySelector('[data-testid="performance-periods"] [aria-pressed="true"]')?.textContent?.trim() === 'All', { timeout: 5_000 })
    await expect(periodInAddress(), (period) => period === null, 'All stays in the address')
    await expect(header(), (text) => text === allHeader, 'All does not name its days again')
    await expect(
      page.evaluate(() => document.querySelector('[data-testid="performance-part"]') === null),
      (hidden) => hidden,
      'the part of the year stays on All',
    )
  })

  // Performance's Months tab: a tap on the tab keeps it in the address and hides the period bar, and Against the index turns each return into its gap to the index.
  step('investments-performance-months', '#/investments/performance', async () => {
    await openScreen(page, `${BASE}?investments=sample&load=${Date.now()}#/investments/performance`, { waitUntil: 'networkidle0' })
    await waitForTitle(page, 'Performance')
    await page.waitForSelector('[data-testid="performance-periods"]', { visible: true })
    await (await waitForText(page, '[role="tab"]', 'Months')).tap()
    await page.waitForSelector('[data-testid="performance-months-view"]', { visible: true })
    const tabInAddress = () => page.evaluate(() => new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('tab'))
    const firstCell = () => page.$eval('[data-testid="performance-months-year"] td', (element) => element.textContent?.trim() ?? '')
    await expect(tabInAddress(), (tab) => tab === 'months', 'Months is not kept in the address')
    await expect(
      page.evaluate(() => document.querySelector('[data-testid="performance-periods"]') === null),
      (hidden) => hidden,
      'the period bar shows on Months',
    )
    const yours = await firstCell()
    await expect(yours, (text) => text.endsWith('%'), 'Your return does not show percent')
    await (await waitForText(page, '[data-testid="performance-months-view"] button', 'Against the index')).tap()
    await page.waitForFunction(() => document.querySelector('[data-testid="performance-months-view"] [aria-pressed="true"]')?.textContent?.trim() === 'Against the index', { timeout: 5_000 })
    await expect(firstCell(), (text) => text.endsWith('%') && text !== yours, 'Against the index still shows your return')
    await inspect(page, `${width}px Performance, Months against the index`)
    await shoot('investments-performance-months-against')
  })

  // Performance's Sources tab: a tap on 1Y changes the period on the tab, keeps both in the address, and the currency effect follows it.
  step('investments-performance-sources-period', '#/investments/performance', async () => {
    await openScreen(page, `${BASE}?investments=sample&load=${Date.now()}#/investments/performance?tab=sources`, { waitUntil: 'networkidle0' })
    await waitForTitle(page, 'Performance')
    await page.waitForSelector('[data-testid="performance-bridge"] .chart-body canvas')
    const query = () => page.evaluate(() => Object.fromEntries(new URLSearchParams(window.location.hash.split('?')[1] ?? '')))
    const total = () => page.$eval('[data-testid="performance-currency"] tfoot', (element) => element.textContent?.trim() ?? '')
    const allTotal = await total()
    await (await waitForText(page, '[data-testid="performance-periods"] button', '1Y')).tap()
    await page.waitForFunction(() => document.querySelector('[data-testid="performance-periods"] [aria-pressed="true"]')?.textContent?.trim() === '1Y', { timeout: 5_000 })
    await expect(query(), (kept) => kept.tab === 'sources' && kept.period === '1y', 'the tab and the period are not both kept in the address')
    await expect(total(), (text) => text !== allTotal, 'the currency effect did not follow the period')
    await page.waitForSelector('[data-testid="performance-bridge"] .chart-body canvas')
    await inspect(page, `${width}px Performance, Sources on 1Y`)
    await shoot('investments-performance-sources-1y')
  })

  // The sample's Overview: the Income tile opens Performance on its Income tab, which has no period bar, and the Coming and Returns tabs follow from the tab row.
  step('investments-income-tile', '#/investments', async () => {
    await openScreen(page, `${BASE}?theme=dark&investments=sample&load=${Date.now()}#/investments`, { waitUntil: 'networkidle0' })
    await waitForTitle(page, 'Overview')
    const tabInAddress = () => page.evaluate(() => new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('tab'))
    await (await page.waitForSelector('[data-testid="investments-income"] a.kpi-link', { visible: true })).tap()
    await waitForTitle(page, 'Performance')
    await page.waitForSelector('[data-testid="income-by-year"]', { visible: true })
    await page.waitForSelector('[data-testid="income-by-month"] .chart-body canvas')
    await expect(tabInAddress(), (tab) => tab === 'income', 'the Income tile does not open the Income tab')
    await expect(
      page.evaluate(() => document.querySelector('[data-testid="performance-periods"]') === null),
      (hidden) => hidden,
      'the period bar shows on the Income tab',
    )
    await inspect(page, `${width}px Performance on Income`)
    await shoot('investments-performance-income')
    await (await waitForText(page, '[data-testid="performance-tabs"] [role="tab"]', 'Coming')).tap()
    await page.waitForSelector('[data-testid="coming-list"]', { visible: true })
    await expect(tabInAddress(), (tab) => tab === 'coming', 'Coming is not kept in the address')
    await inspect(page, `${width}px Performance on Coming`)
    await shoot('investments-performance-coming')
    await (await waitForText(page, '[data-testid="performance-tabs"] [role="tab"]', 'Returns')).tap()
    await page.waitForSelector('[data-testid="performance-periods"]', { visible: true })
    await expect(tabInAddress(), (tab) => tab === null, 'Returns stays in the address')
  })

  // The sample's Saving tab: 1k typed into Each month over one year at 0% ends twelve thousand euros above today's value.
  step('investments-saving-projection', '#/investments/performance', async () => {
    await openScreen(page, `${BASE}?theme=dark&investments=sample&load=${Date.now()}#/investments/performance?tab=saving`, { waitUntil: 'networkidle0' })
    await waitForTitle(page, 'Performance')
    await page.waitForSelector('[data-testid="projection-chart"] .chart-body canvas')
    const retype = async (field, text) => {
      const input = await page.waitForSelector(`[data-testid="${field}"]`, { visible: true })
      await input.evaluate((element) => element.scrollIntoView({ block: 'center' }))
      // In Chrome's touch emulation, a tap within about 200 ms of a scroll focuses the field but places no caret, so its keys insert nothing.
      await delay(700)
      await input.tap()
      await input.evaluate((element) => element.select())
      await page.keyboard.type(text)
      return input
    }
    await retype('projection-years', '1')
    await retype('projection-rate', '0')
    const eachMonth = await retype('projection-each-month', '1k')
    await expect(
      eachMonth.evaluate((element) => element.value),
      (text) => text === '1,000',
      '1k typed into Each month did not show 1,000',
    )
    const euros = (text) => Number(text.replace(/[^\d.]/g, ''))
    const facts = () => page.$$eval('[data-testid="projection-facts"] dd', (elements) => elements.map((element) => element.textContent?.trim() ?? ''))
    await expect(facts(), ([end = '', start = '']) => Math.round(euros(end) * 100) === Math.round((euros(start) + 12_000) * 100), "the end value is not today's value and twelve savings of €1,000.00")
    await inspect(page, `${width}px Performance on Saving`)
    await shoot('investments-performance-saving')
  })

  step('investments-usd-buy', '#/investments/transactions', async () => {
    await openScreen(page, `${BASE}?theme=dark&investments=sample&load=${Date.now()}#/investments/transactions`, { waitUntil: 'networkidle0' })
    await waitForTitle(page, 'Transactions')
    const rows = () => page.evaluate(() => document.querySelectorAll('[data-testid="transaction-row"]').length)
    const before = await rows()
    await (await page.waitForSelector('[data-testid="transactions-add"]', { visible: true })).tap()
    await page.waitForSelector('[data-testid="transaction-form"]', { visible: true })
    await delay(300)
    await page.tap('[data-testid="transaction-instrument"]')
    await (await waitForText(page, '[role="option"]', 'Example Tech')).tap()
    await page.waitForFunction(() => !document.querySelector('[role="listbox"]'), { timeout: 5_000 })
    await page.tap('[data-testid="transaction-account"]')
    await (await waitForText(page, '[role="option"]', 'Broker One')).tap()
    await page.waitForFunction(() => !document.querySelector('[role="listbox"]'), { timeout: 5_000 })
    await delay(200)
    for (const [field, text] of [
      ['transaction-quantity', '2,5'],
      ['transaction-price', '158.96'],
    ]) {
      await page.tap(`[data-testid="${field}"]`)
      await page.type(`[data-testid="${field}"]`, text)
    }
    const fees = await page.waitForSelector('[data-testid="transaction-fees"]')
    await fees.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    // In Chrome's touch emulation, a tap within about 200 ms of the page scrolling focuses the field but places no caret, so its keys insert nothing.
    await delay(700)
    await fees.tap()
    await page.keyboard.type('10')
    await expect(
      fees.evaluate((element) => element.value),
      (text) => text === '10',
      '10 typed into the fees did not show 10',
    )
    await expect(
      page.$eval('[data-testid="transaction-rate"]', (element) => element.value),
      (text) => /^1\.\d+$/.test(text),
      'the rate did not start at the ECB rate of the day',
    )
    const summary = await waitForText(page, '[data-testid="transaction-summary"] dt', 'You pay')
    await summary.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await expect(
      page.$eval('[data-testid="transaction-summary"]', (element) => element.textContent ?? ''),
      (text) => text.includes('$407.40') && text.includes('€') && text.includes('Afterwards you hold'),
      'the summary does not say the buy pays $407.40 and its euros',
    )
    await inspect(page, `${width}px a USD buy typed`)
    await shoot('investments-usd-buy')
    await page.tap('[data-testid="transaction-save"]')
    await waitForText(page, '[data-slot="title"]', 'Buy added')
    await page.waitForSelector('[data-testid="transactions"]', { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error('Save on the add page does not go back to Transactions')
    })
    await expect(rows(), (count) => count === before + 1, 'the buy is not listed')
    await delay(700)
    await (await waitForText(page, 'button', 'Undo')).tap()
    await waitForText(page, '[data-slot="title"]', 'Undone')
    await expect(rows(), (count) => count === before, 'Undo did not take the buy off the list')
  })

  // A dollar sale typed today. Its tax line reads about while the settlement day's rate is not out, which depends on
  // the day the check runs: on a weekend the sale settles on Monday, whose rate is Friday's and already in the file.
  // Nothing is saved.
  step('investments-usd-sell', '#/investments/transactions', async () => {
    await openScreen(page, `${BASE}?theme=dark&investments=sample&load=${Date.now()}#/investments/transactions`, { waitUntil: 'networkidle0' })
    await waitForTitle(page, 'Transactions')
    await (await page.waitForSelector('[data-testid="transactions-add"]', { visible: true })).tap()
    await page.waitForSelector('[data-testid="transaction-form"]', { visible: true })
    await delay(300)
    await (await waitForText(page, '[data-testid="transaction-happened"] button', 'Sell')).tap()
    await delay(300)
    await page.tap('[data-testid="transaction-instrument"]')
    await (await waitForText(page, '[role="option"]', 'Example Tech')).tap()
    await page.waitForFunction(() => !document.querySelector('[role="listbox"]'), { timeout: 5_000 })
    await page.tap('[data-testid="transaction-account"]')
    await (await waitForText(page, '[role="option"]', 'Broker One')).tap()
    await page.waitForFunction(() => !document.querySelector('[role="listbox"]'), { timeout: 5_000 })
    await delay(200)
    for (const [field, text] of [
      ['transaction-quantity', '2'],
      ['transaction-price', '160'],
    ]) {
      await page.tap(`[data-testid="${field}"]`)
      await page.type(`[data-testid="${field}"]`, text)
    }
    const tax = await waitForText(page, '[data-testid="transaction-summary"] dt', 'Tax on this sale')
    await tax.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await expect(
      tax.evaluate((element) => [element.nextElementSibling?.textContent?.trim() ?? '', element.parentElement?.textContent ?? '']),
      ([value, fact]) => /^(About )?€[\d,.]+$/.test(value) && /\d{4} comes to €[\d,.]+ with it/.test(fact),
      'the summary does not say how much tax the sale adds and the year with it',
    )
    await inspect(page, `${width}px a USD sale typed`)
    await shoot('investments-usd-sell')
    await (await page.waitForSelector('[data-testid="transaction-cancel"]', { visible: true })).tap()
    await (await page.waitForSelector('[data-testid="edit-page-leave"]', { visible: true, timeout: 5_000 })).tap()
    await page.waitForFunction(() => !document.querySelector('[data-testid="transaction-form"]'), { timeout: 5_000 })
  })

  // The Tax screen's Sales tab on a phone: each sale heads its lots, and Download for Porezna hands over the year's register.
  step('investments-tax-sales', '#/investments/tax', async () => {
    await openScreen(page, `${BASE}?theme=dark&investments=sample&load=${Date.now()}#/investments/tax?year=2026`, { waitUntil: 'networkidle0' })
    await waitForTitle(page, 'Tax')
    await (await waitForText(page, '[data-testid="tax-tabs"] [role="tab"]', 'Sales')).tap()
    await page.waitForSelector('[data-testid="tax-sales"]', { visible: true })
    await expect(
      page.$$eval('[data-testid="tax-sale"]', (sales) => sales.map((sale) => sale.querySelectorAll('[data-testid="tax-sale-line"]').length)),
      (lines) => lines.length >= 2 && lines[0] === 2,
      'the sales do not list the Example Tech sale with its two lots',
    )
    await inspect(page, `${width}px Tax on Sales`)
    await shoot('investments-tax-sales')
    // The browser's own save is out of reach of a check, so the link the download clicks is caught instead.
    await page.evaluate(() => {
      window.kunaDownloads = []
      HTMLAnchorElement.prototype.click = function () {
        window.kunaDownloads.push(this.download)
      }
    })
    const download = await page.waitForSelector('[data-testid="tax-download"]', { visible: true })
    await download.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await delay(300)
    await download.tap()
    await page.waitForFunction(() => window.kunaDownloads.length === 1, { timeout: 10_000 })
    await expect(
      page.evaluate(() => window.kunaDownloads[0]),
      (name) => name === 'kuna-porez-2026.xlsx',
      'Download for Porezna did not hand over kuna-porez-2026.xlsx',
    )
  })

  return steps
}

/** The percent a cell shows as a share, such as −12.34% as −0.1234, or null for a dash. */
function shownShare(text) {
  const match = /^([+−-])?([\d.,]+)%$/.exec(text.replace(/\s/g, ''))
  if (match === null) return null
  const share = Number(match[2].replace(/,/g, '')) / 100
  return match[1] === '−' || match[1] === '-' ? -share : share
}

/**
 * Returns by year tints Yours and Difference with the Months tab's fills at its yearly steps, and leaves Gain, Benchmark, its
 * caption, Largest fall and Volatility plain. A figure shown rounded may sit on a step, so either side of it passes.
 */
async function yearTintsMatch(page) {
  const rows = await page.$$eval('[data-testid="performance-years"] tbody tr', (rows) =>
    rows
      .map((row) => [...row.querySelectorAll('td')])
      .filter((cells) => cells.length === 6)
      .map((cells) => {
        const fills = (element) => [element, ...element.querySelectorAll('*')].flatMap((inner) => [...inner.classList].filter((name) => /^bg-(gain|loss)-\d$/.test(name)))
        return {
          yours: { text: cells[0].textContent?.trim() ?? '', fills: fills(cells[0]) },
          difference: { text: cells[3].textContent?.trim() ?? '', fills: fills(cells[3]) },
          plain: [cells[1], cells[2], cells[4], cells[5]].flatMap(fills),
        }
      }),
  )
  if (rows.length === 0) throw new Error('Returns by year shows no year with figures')
  const tinted = rows.flatMap((row) => [row.yours, row.difference]).filter((cell) => cell.fills.length > 0)
  if (tinted.length === 0) throw new Error('Returns by year tints no cell')
  for (const row of rows) {
    if (row.plain.length > 0) throw new Error(`Gain, Benchmark, Largest fall or Volatility carries a tint: ${row.plain.join(', ')}`)
    for (const cell of [row.yours, row.difference]) {
      const share = shownShare(cell.text)
      const allowed = share === null ? [null] : [returnFill(share - 0.00005, 'year'), returnFill(share, 'year'), returnFill(share + 0.00005, 'year')]
      if (cell.fills.length > 1 || !allowed.includes(cell.fills[0] ?? null))
        throw new Error(`${cell.text} is tinted ${cell.fills.join(', ') || 'with nothing'}, not ${allowed.map((fill) => fill ?? 'nothing').join(' or ')}`)
    }
  }
}
