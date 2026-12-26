import { FAKE_HOME_LOAN } from '../../src/shared/storage/infrastructure/fake/fakeLoanKeys.ts'
import { collapseAndExpand } from './cardFlows.mjs'
import { openScreen } from './openScreen.mjs'
import { delay, typeDay } from './pressing.mjs'
import { settleCharts } from './settleCharts.mjs'
import { expect, inspect, stepList, tapChart, waitForText, waitForTitle } from './touchHelpers.mjs'

/** The ids of the sample Loans file's informal loan you owe and its informal loan owed to you whose borrower is behind on the plan, `?loans=sample`. */
const SAMPLE_INFORMAL_LOAN = 'fa4e0000-0000-4000-8000-000000000006'
const SAMPLE_PLANNED_LOAN = 'fa4e0000-0000-4000-8000-000000000040'

/** The sample Loans file's screens, a bank loan's payments table, plan row, what-if amount, extra payment and chart span, and an informal loan's dot. */
export function loansTouchSteps({ page, width, shoot, BASE }) {
  const { steps, step } = stepList()

  // The sample Loans file, ?loans=sample: its Overview with Completed opened and closed again, and both loan pages with a card collapsed on each, each card forgotten after, the payments chart as a table, then an extra payment entered and undone.
  for (const [name, hash, title, ready] of [
    ['loans-overview', '#/loans', 'Overview', '[data-testid="loan-cards"]'],
    ['loans-bank-loan', `#/loans/bank-loan?loan=${FAKE_HOME_LOAN}`, 'Home loan', '[data-testid="loan-plan"]'],
    ['loans-informal-loan', `#/loans/informal-loan?loan=${SAMPLE_INFORMAL_LOAN}`, 'From Marko', '[data-testid="movement-list"]'],
  ]) {
    step(name, hash, async () => {
      await openScreen(page, `${BASE}?theme=dark&loans=sample&load=${Date.now()}${hash}`, { waitUntil: 'networkidle0' })
      await waitForTitle(page, title)
      await page.waitForSelector(ready)
      await inspect(page, `${width}px ${name}`)
      await shoot(name)
      if ((await page.$('[data-card]')) !== null) {
        await collapseAndExpand(
          page,
          (handle) => handle.tap(),
          async () => {
            await inspect(page, `${width}px ${name} card collapsed`)
            await shoot(`${name}-card-collapsed`)
          },
        )
        await page.evaluate(() =>
          Object.keys(localStorage)
            .filter((key) => key.startsWith('kuna.card.loans.'))
            .forEach((key) => localStorage.removeItem(key)),
        )
      }
    })
  }

  step('loans-payments-table', '#/loans/bank-loan', async () => {
    await openScreen(page, `${BASE}?theme=dark&loans=sample&load=${Date.now()}#/loans/bank-loan?loan=${FAKE_HOME_LOAN}`, { waitUntil: 'networkidle0' })
    await waitForTitle(page, 'Home loan')
    const toggle = await page.waitForSelector('[data-testid="loan-payments-chart"] [data-testid="chart-table-toggle"]', { visible: true })
    await toggle.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await delay(200)
    await toggle.tap()
    await waitForText(page, '[data-testid="loan-payments-chart"] [data-testid="chart-table"] thead th', 'Interest you pay')
    await inspect(page, `${width}px the payments chart as a table`)
    await shoot('loans-payments-table')
  })

  step('loans-plan-row', '#/loans/bank-loan', async () => {
    await openScreen(page, `${BASE}?theme=dark&loans=sample&load=${Date.now()}#/loans/bank-loan?loan=${FAKE_HOME_LOAN}`, { waitUntil: 'networkidle0' })
    await waitForTitle(page, 'Home loan')
    const toggle = await page.waitForSelector('[data-testid="plan-row-toggle"]', { visible: true })
    await toggle.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await delay(200)
    await toggle.tap()
    await waitForText(page, '[data-testid="plan-row-detail"]', 'Instalment')
    await inspect(page, `${width}px a plan row opened`)
    await shoot('loans-plan-row')
  })

  // Puppeteer types a k whatever the inputmode, so this step cannot show that a phone's decimal keypad has no k.
  step('loans-money-input', '#/loans/bank-loan', async () => {
    await openScreen(page, `${BASE}?theme=dark&loans=sample&load=${Date.now()}#/loans/bank-loan?loan=${FAKE_HOME_LOAN}`, { waitUntil: 'networkidle0' })
    await waitForTitle(page, 'Home loan')
    const field = await page.waitForSelector('[data-testid="what-if-amount"]', { visible: true })
    await field.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await delay(200)
    await field.tap()
    const shown = () => field.evaluate((element) => element.value)
    await page.keyboard.type('3k')
    await expect(shown(), (text) => text === '3,000', '3k typed did not show 3,000')
    await page.keyboard.type('5')
    await expect(shown(), (text) => text === '30,005', 'a digit after 3k did not regroup')
    await field.evaluate((element) => element.select())
    await page.keyboard.type('1.255m')
    await expect(shown(), (text) => text === '1,255,000', '1.255m typed did not show 1,255,000')
    await field.evaluate((element) => element.select())
    await page.keyboard.type('0.2k')
    await expect(shown(), (text) => text === '200', '0.2k typed did not show 200')
    await page.keyboard.type('-x')
    await expect(shown(), (text) => text === '200', 'a minus or a letter typed changed the amount')
    await field.evaluate((element) => element.blur())
    await expect(shown(), (text) => text === '200.00', 'leaving the field did not show its cents')
    await page.waitForSelector('[data-testid="what-if-outcomes"]', { visible: true })
    await inspect(page, `${width}px the what-if amount typed with a k`)
    await shoot('loans-money-input')
  })

  step('loans-extra-payment-undo', '#/loans/bank-loan', async () => {
    await openScreen(page, `${BASE}?theme=dark&loans=sample&load=${Date.now()}#/loans/bank-loan?loan=${FAKE_HOME_LOAN}`, { waitUntil: 'networkidle0' })
    await waitForTitle(page, 'Home loan')
    const payments = () => page.evaluate(() => document.querySelectorAll('[data-testid="extra-payments"] [data-testid="change-line"]').length)
    const before = await payments()
    const add = await page.waitForSelector('[data-testid="extra-payments"] [data-testid="change-add"]')
    await add.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await delay(200)
    await add.tap()
    await page.waitForSelector('[data-testid="extra-payment-form"]')
    await delay(300)
    await typeDay(await page.$('[data-testid="extra-payment-date"]'), '2026-11-25')
    await page.tap('[data-testid="extra-payment-amount"]')
    await page.type('[data-testid="extra-payment-amount"]', '3000')
    await (await waitForText(page, '[data-testid="extra-payment-effect"] label', 'Shorter term')).tap()
    await inspect(page, `${width}px extra payment form`)
    await shoot('loans-extra-payment')
    await page.tap('[data-testid="extra-payment-save"]')
    await waitForText(page, '[data-slot="title"]', 'Extra payment added')
    await expect(payments(), (count) => count === before + 1, 'the extra payment is not listed')
    await delay(700)
    await (await waitForText(page, 'button', 'Undo')).tap()
    await waitForText(page, '[data-slot="title"]', 'Undone')
    await expect(payments(), (count) => count === before, 'Undo did not take the extra payment off the list')
  })

  // To Petra's balance chart: a tap near its October dot reads the repayment in kind with its note, apart from the repayments of July and August.
  step('loans-informal-loan-dot', '#/loans/informal-loan', async () => {
    const canvas = '[data-testid="loan-balance-chart"] .chart-body canvas'
    await openScreen(page, `${BASE}?theme=dark&loans=sample&load=${Date.now()}#/loans/informal-loan?loan=${SAMPLE_PLANNED_LOAN}`, { waitUntil: 'networkidle0' })
    await waitForTitle(page, 'To Petra')
    await page.waitForSelector(canvas)
    await settleCharts(page)
    const tooltip = () => page.evaluate(() => document.querySelector('.chart-tooltip')?.textContent ?? '')
    // The scan runs from the right, where the newest months sit.
    for (let column = 0.99; column > 0.05; column -= 0.01) {
      await tapChart(page, { row: 0.5, column }, canvas)
      await delay(150)
      if ((await tooltip()).includes('Paid for the ferry tickets')) break
    }
    await expect(
      tooltip(),
      (text) => text.includes('5 Oct · Repaid in kind €500.00 · Paid for the ferry tickets') && !text.includes('3 Jul') && !text.includes('2 Aug'),
      'a tap near the October dot does not read its repayment alone',
    )
    await inspect(page, `${width}px a movement's dot on the balance chart`)
    await shoot('loans-informal-loan-dot')
  })

  // The Home loan's two charts share one span: 1Y on Owed over time keeps its last 13 month ends, drops the dashed plan from its
  // subtitle, presses 1Y on Where the payments go too and goes into the address, and All takes it out again with the plan.
  step('loans-chart-range', '#/loans/bank-loan', async () => {
    await openScreen(page, `${BASE}?theme=dark&loans=sample&load=${Date.now()}#/loans/bank-loan?loan=${FAKE_HOME_LOAN}`, { waitUntil: 'networkidle0' })
    await waitForTitle(page, 'Home loan')
    const pressed = (card) => page.$eval(`[data-testid="${card}"] [data-testid="chart-range"] [aria-pressed="true"]`, (button) => button.textContent?.trim() ?? '')
    const rangeButton = (label) => waitForText(page, '[data-testid="loan-balance-chart"] [data-testid="chart-range"] button', label)
    const months = async () => {
      const toggle = await page.waitForSelector('[data-testid="loan-balance-chart"] [data-testid="chart-table-toggle"]', { visible: true })
      await toggle.tap()
      const row = '[data-testid="loan-balance-chart"] [data-testid="chart-table"] tbody tr'
      await page.waitForSelector(row)
      const showAll = await page.$('[data-testid="loan-balance-chart"] [data-testid="show-all"][aria-expanded="false"]')
      if (showAll !== null) {
        await showAll.evaluate((element) => element.scrollIntoView({ block: 'center' }))
        await delay(200)
        await showAll.tap()
        await delay(200)
      }
      const rows = await page.$$eval(row, (found) => found.length)
      await toggle.tap()
      return rows
    }
    const all = await months()
    const lastYear = await rangeButton('1Y')
    await lastYear.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await delay(200)
    await lastYear.tap()
    await page.waitForFunction(() => location.hash.includes('range=1y'))
    await expect(months(), (rows) => rows === 13 && rows < all, '1Y does not keep the last 13 month ends of Owed over time')
    const subtitle = () => page.$eval('[data-testid="loan-balance-chart"]', (card) => card.textContent ?? '')
    await expect(subtitle(), (text) => !text.includes('dashed brass line'), 'Owed over time names the plan still to come while the last year shows none of it')
    await expect(pressed('loan-payments-chart'), (label) => label === '1Y', 'Where the payments go does not follow the range picked on Owed over time')
    await settleCharts(page)
    await inspect(page, `${width}px the last year of a bank loan's charts`)
    await shoot('loans-chart-range')
    await (await rangeButton('All')).tap()
    await page.waitForFunction(() => !location.hash.includes('range='))
    await expect(pressed('loan-balance-chart'), (label) => label === 'All', 'All is not pressed after it is picked')
    await expect(subtitle(), (text) => text.includes('dashed brass line'), 'Owed over time does not name the plan still to come under All')
  })

  return steps
}
