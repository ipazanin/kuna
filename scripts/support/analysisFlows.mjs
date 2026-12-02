/**
 * The flows of Spending's Analysis on the fake `years` set: each tab draws its charts, a breakdown grouped by payee keeps its
 * grouping in the address and a row opens that payee's page, and a growing category opens its page.
 */

import { en as analysisEnglish, hr as analysisCroatian } from '../../src/apps/spending/analytics/presentation/words.ts'
import { openTab } from './flowHelpers.mjs'

const WORDS = { en: analysisEnglish.analysis, hr: analysisCroatian.analysis }

async function waitForQuery(page, key, wanted, what) {
  await page
    .waitForFunction((name, value) => new URLSearchParams(window.location.hash.split('?')[1] ?? '').get(name) === value, { timeout: 5_000 }, key, wanted)
    .catch(() => {
      throw new Error(`${what} left the address at ${page.url()}`)
    })
}

async function chartsDrawn(page, selector) {
  await page.waitForSelector(`${selector} canvas`, { visible: true, timeout: 10_000 }).catch(() => {
    throw new Error(`${selector} drew no chart`)
  })
}

export function spendingAnalysisFlowIn(language) {
  const words = WORDS[language]
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await page.waitForSelector('[data-testid="spending-analysis-table"]', { visible: true, timeout: 10_000 })
    await chartsDrawn(page, '[data-testid="spending-analysis-chart"]')
    await inspect?.('Analysis, Breakdown by category')
    await shoot('spending-analysis')

    const payee = await page.waitForSelector('[data-testid="spending-analysis-grouping"] button[data-value="payee"]', { visible: true, timeout: 5_000 })
    await press(payee)
    await waitForQuery(page, 'grouping', 'payee', words.breakdown.groupings.payee)
    await page.waitForFunction((title) => document.querySelector('[data-testid="spending-analysis-table"]')?.textContent?.includes(title), { timeout: 5_000 }, words.breakdown.tableTitles.payee)
    await inspect?.('Analysis, Breakdown by payee')
    await shoot('spending-analysis-payees')

    const row = await page.waitForSelector('[data-testid="spending-analysis-row"][data-spent]:not([data-spent="0"])', { visible: true, timeout: 5_000 })
    const shown = await row.evaluate((element) => ({ name: element.querySelector('th')?.textContent?.trim() ?? '' }))
    await row.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    const cell = await row.$('td:last-of-type')
    await press(cell ?? row)
    await page
      .waitForFunction(
        (name) => window.location.hash.includes('/spending/payee?payee=') && document.querySelector('[data-testid="screen-title"]')?.textContent?.includes(name),
        { timeout: 10_000 },
        shown.name,
      )
      .catch(() => {
        throw new Error(`the row of ${shown.name} opened ${page.url()}, not the payee's page`)
      })
    await page.goBack()
    await page.waitForSelector('[data-testid="spending-analysis-table"]', { visible: true, timeout: 10_000 })

    await openTab(page, press, words.tabs.overTime)
    await waitForQuery(page, 'tab', 'over-time', words.tabs.overTime)
    await page.waitForSelector('[data-testid="spending-analysis-average"]', { visible: true, timeout: 10_000 })
    await chartsDrawn(page, '[data-testid="spending-analysis-over-time-chart"]')
    await inspect?.('Analysis, Over time')
    await shoot('spending-analysis-over-time')

    await openTab(page, press, words.tabs.year)
    await waitForQuery(page, 'tab', 'year', words.tabs.year)
    await chartsDrawn(page, '[data-testid="spending-analysis-year-chart"]')
    await inspect?.('Analysis, Year against year')
    await shoot('spending-analysis-year')

    await openTab(page, press, words.tabs.savings)
    await waitForQuery(page, 'tab', 'savings', words.tabs.savings)
    await chartsDrawn(page, '[data-testid="spending-analysis-flow"]')
    await chartsDrawn(page, '[data-testid="spending-analysis-went"]')
    await inspect?.('Analysis, Savings and trends')
    await shoot('spending-analysis-savings')

    const trend = await page.waitForSelector('[data-testid="spending-analysis-growing"] [data-testid="spending-analysis-trend"]', { visible: true, timeout: 5_000 }).catch(() => {
      throw new Error('the years set shows no growing category')
    })
    const category = await trend.evaluate((element) => element.querySelector('.list-row-title')?.textContent?.trim() ?? '')
    await trend.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await press(trend)
    await page
      .waitForFunction(
        (name) => window.location.hash.includes('/spending/category?category=') && document.querySelector('[data-testid="screen-title"]')?.textContent?.includes(name),
        { timeout: 10_000 },
        category,
      )
      .catch(() => {
        throw new Error(`the trend of ${category} opened ${page.url()}, not the category's page`)
      })
  }
}
