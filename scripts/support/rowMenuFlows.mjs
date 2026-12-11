/**
 * A long press on a row opens its actions in a sheet from the bottom, and Pick there starts picking on that row, after which a tap
 * picks more rows: a payee on Payees, an entry on Entries and a row on Company's Transactions. A press that drifts, as a scroll
 * does, opens nothing, a row on a touch screen selects no text, and a split payment's heading offers its page and its split.
 */

import { LONG_PRESS } from '../../src/shared/ui/rowMenu.ts'
import { delay } from './pressing.mjs'

const MENU = '[data-testid="row-menu"]'

/** Holds a finger on the row's middle past a long press, optionally drifting by `drift` px down first, and lifts it. */
async function holdOn(page, row, drift = 0) {
  await row.evaluate((element) => element.scrollIntoView({ block: 'center' }))
  await delay(200)
  const box = await row.boundingBox()
  const x = box.x + box.width / 2
  const y = box.y + Math.min(box.height / 2, 22)
  await page.touchscreen.touchStart(x, y)
  if (drift > 0) await page.touchscreen.touchMove(x, y + drift)
  await delay(LONG_PRESS + 250)
  await page.touchscreen.touchEnd()
}

/** Opens a row's menu as a person does: a long press on a touch screen and a right click with a mouse. `what` names the row in the error. */
export async function openRowMenu(page, row, what) {
  if (await page.evaluate(() => navigator.maxTouchPoints > 0)) {
    await holdOn(page, row)
  } else {
    await row.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await delay(200)
    await row.click({ button: 'right' })
  }
  await page.waitForSelector(MENU, { visible: true, timeout: 3_000 }).catch(() => {
    throw new Error(`a long press or a right click on ${what} opened no menu`)
  })
}

async function pickedCount(page, expected, what) {
  await page
    .waitForFunction((count) => document.querySelector('[data-testid="selection-bar-count"]')?.textContent?.trim().startsWith(`${count} `) === true, { timeout: 5_000 }, expected)
    .catch(async () => {
      const shown = await page.evaluate(() => document.querySelector('[data-testid="selection-bar-count"]')?.textContent?.trim() ?? 'no selection bar')
      throw new Error(`${what} left ${JSON.stringify(shown)}, not ${expected} picked`)
    })
}

/**
 * On the list's rows: a drifting press opens nothing, a long press opens the menu without leaving the page or selecting the row's
 * words, Pick picks that row, and a tap on another row picks it too. Cancel ends the picking.
 */
async function longPressPicks(page, rows, shoot, name) {
  await page.waitForSelector(rows, { visible: true, timeout: 10_000 })
  const [first, second] = await page.$$(rows)
  if (second === undefined) throw new Error(`${name} has fewer than two rows to pick`)
  const before = await page.evaluate(() => window.location.hash)

  await holdOn(page, first, 40)
  await delay(200)
  if ((await page.$(MENU)) !== null) throw new Error(`a press that drifted like a scroll opened a menu on ${name}`)

  await holdOn(page, first)
  await page.waitForSelector(MENU, { visible: true, timeout: 3_000 }).catch(() => {
    throw new Error(`a long press on a row of ${name} opened no menu`)
  })
  const hash = await page.evaluate(() => window.location.hash)
  if (hash !== before) throw new Error(`a long press on a row of ${name} also opened ${hash}`)
  const selectable = await first.evaluate((element) => getComputedStyle(element).userSelect || getComputedStyle(element).webkitUserSelect)
  if (selectable !== 'none') throw new Error(`a row of ${name} lets a long press select its words (user-select ${selectable})`)
  const selected = await page.evaluate(() => window.getSelection()?.toString() ?? '')
  if (selected !== '') throw new Error(`a long press on a row of ${name} selected ${JSON.stringify(selected)}`)
  await shoot(`row-menu-${name}`)

  await (await page.$(`${MENU} [data-testid="row-menu-pick"]`)).tap()
  await page.waitForSelector(MENU, { hidden: true, timeout: 3_000 })
  await pickedCount(page, 1, `Pick in the menu on ${name}`)
  const [, next] = await page.$$(rows)
  await next.evaluate((element) => element.scrollIntoView({ block: 'center' }))
  await delay(200)
  await next.tap()
  await pickedCount(page, 2, `a tap on a second row of ${name} while picking`)
  await shoot(`row-menu-${name}-picking`)
  await (await page.$('[data-testid="selection-bar-cancel"]')).tap()
  await page.waitForSelector('[data-testid="selection-bar"]', { hidden: true, timeout: 3_000 })
}

/** Runs the long press on Payees, Entries and Company's Transactions, each opened by `open` at its address and title. */
export async function rowMenuTouchStep(page, open, shoot) {
  await open(page, `&spending=sample&load=${Date.now()}#/spending/payees?period=all`, 'Payees')
  await longPressPicks(page, '[data-testid="spending-payees-all-row"]', shoot, 'payees')

  await open(page, `&spending=sample&load=${Date.now()}#/spending/transactions`, 'Entries')
  await longPressPicks(page, '[data-testid="spending-transactions-list"] [data-testid="spending-row"]', shoot, 'entries')

  await open(page, `&load=${Date.now()}#/company/transactions?p=all`, 'Transactions')
  await longPressPicks(page, '[data-testid="transaction-card"]', shoot, 'company-transactions')

  // A split payment's heading offers its page and its split but no Pick, which its parts carry, and Open opens the payment.
  await open(page, `&load=${Date.now()}#/company/transactions?p=2026-04-04..2026-04-04&q=Northwind`, 'Transactions')
  const heading = await page.waitForSelector('[data-testid="split-heading"]', { visible: true, timeout: 10_000 })
  await holdOn(page, heading)
  await page.waitForSelector(MENU, { visible: true, timeout: 3_000 }).catch(() => {
    throw new Error("a long press on a split payment's heading opened no menu")
  })
  const offered = await page.$$eval(`${MENU} [data-testid^="row-menu-"]`, (buttons) => buttons.map((button) => button.getAttribute('data-testid')))
  if (offered.join(',') !== 'row-menu-open,row-menu-split') throw new Error(`a split payment's heading offers ${offered.join(', ')}, not Open and Edit the split`)
  await shoot('row-menu-split-heading')
  await (await page.$(`${MENU} [data-testid="row-menu-open"]`)).tap()
  await page.waitForSelector('[data-testid="company-transaction-page"]', { visible: true, timeout: 10_000 }).catch(() => {
    throw new Error("Open in a split payment's menu did not open the payment's page")
  })
}
