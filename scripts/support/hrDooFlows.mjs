/**
 * The Croatian d.o.o. pack's flows that the visual and the touch check share: advances, assets, employees, pay scenarios,
 * the plan, the owner's net, salaries and build-ups. `press` clicks or taps an element handle, and `shoot` takes a
 * screenshot under a name. Each flow starts on its screen and leaves the workbook as it found it. A failure throws with what was missing.
 */

import { en as packEnglish } from '../../src/apps/company/packs/hr-doo/presentation/words.ts'
import { longNamedAsset } from '../../src/apps/company/workbook/infrastructure/fake/fakeWorkbook.ts'
import { formatMoney } from '../../src/shared/money/moneyFormat.ts'
import { delay, pressSelector } from './pressing.mjs'
import { eurosIn, fieldIn, percentIn, rowGone, rowNamed } from './companyFlows.mjs'
import { closesWithWordsHeld } from './dialogWordsHeld.mjs'
import {
  MONEY_FORMATS,
  SCREEN_WORDS,
  choose,
  chooseCategory,
  countedIn,
  dialogGone,
  dismissToasts,
  elementSays,
  goToRoute,
  openCard,
  pressButton,
  ringSitsInside,
  screenTitled,
  setField,
  shootAt,
  syncAndSettle,
  toast,
  undoIn,
} from './flowHelpers.mjs'
import { PLACEHOLDER, fragmentsAround } from './flowText.mjs'

/** Waits until an advance's add or edit page has left for an address holding `route`. */
async function advanceFormLeftFor(page, route) {
  await page
    .waitForFunction((wanted) => !document.querySelector('[data-testid="advance-form"]') && window.location.hash.includes(wanted), { timeout: 10_000 }, route)
    .catch(() => {
      throw new Error(`the advance's edit page left for ${page.url()}, not ${route}`)
    })
  await delay(300)
}

/** Opens the newest advance's page from its row on Owner, Who owes whom. */
async function openNewestAdvance(page, press) {
  await pressSelector(page, press, '[data-testid="advance-list"] [data-testid="advance-open"]')
  await page.waitForSelector('[data-testid="advance-page"] [data-testid="advance-details"]', { visible: true, timeout: 10_000 }).catch(() => {
    throw new Error('the newest advance opened no page')
  })
  await delay(300)
}

/** Opens the edit page from an advance's page. */
async function editAdvance(page, press) {
  await pressSelector(page, press, '[data-testid="advance-page-edit"]')
  await page.waitForSelector('[data-testid="advance-form"] [data-testid="advance-category"]', { visible: true, timeout: 10_000 }).catch(() => {
    throw new Error("Edit on an advance's page opened no edit page")
  })
  await delay(400)
}

/** The owner share typed on an advance's edit page. */
async function advanceShare(page) {
  return page.$eval('[data-testid="advance-owner-share"] [data-testid="owner-share-input"]', (input) => input.value).catch(() => 'no owner share field')
}

/**
 * Owner: the newest advance's row opens its page, whose reimbursements each open their bank row's page. Its Edit opens the edit
 * page: change the description, and move it to AI services, which fills in that category's 50% share, typed over as 40%. The
 * category's default button puts 50% back, and 40% is typed again. Save leads back to the advance's page with the new description and
 * an owner share of 40%, and the edit page reopens on 40%. Delete it from the edit page, which leads to the list, and Undo the delete.
 * Moved to Payroll tax, which takes no share, the edit page offers none and the saved page shows none until Undo. An address that names no advance says so.
 */
export function advanceFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const said = words.pack.advanceForm
  return async (page, { press, shoot: shootAs }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    const first = async () => (await page.waitForSelector('[data-testid="advance-list"] li', { visible: true, timeout: 10_000 })).evaluate((element) => element.textContent ?? '')
    const listed = await page.$$eval('[data-testid="advance-list"] [data-testid="advance-open"]', (links) => links.map((link) => link.getAttribute('href') ?? ''))
    if (listed.length === 0 || !listed.every((target) => target.includes('/company/advance?advance='))) throw new Error(`the advances open ${listed.join(', ')}, not their pages`)
    if ((await page.$('[data-testid="advance-list"] ol a')) !== null) throw new Error("an advance's row links a reimbursement, so the row has two targets")
    await openNewestAdvance(page, press)
    const reimbursements = await page.$$eval('[data-testid="advance-page"] a[data-testid="advance-reimbursement-open"]', (links) => links.map((link) => link.getAttribute('href') ?? ''))
    if (!reimbursements.every((target) => target.includes('/company/transaction?transaction='))) throw new Error(`the reimbursements open ${reimbursements.join(', ')}, not their bank rows`)
    await shoot('advance-page')
    await editAdvance(page, press)
    const description = await page.waitForSelector(`[data-testid="advance-form"] input[placeholder="${said.forWhatPlaceholder}"]`)
    await setField(description, 'Train tickets, changed')
    await chooseCategory(page, press, await page.$('[data-testid="advance-category"]'), words.categoryName('ai-services'))
    const share = '[data-testid="advance-owner-share"] [data-testid="owner-share-input"]'
    await page.waitForSelector(share, { visible: true, timeout: 5_000 }).catch(() => {
      throw new Error("the advance's edit page offers no owner share for an operating cost")
    })
    if ((await advanceShare(page)) !== '50') throw new Error(`AI services, whose default is 50%, filled the owner share with "${await advanceShare(page)}"`)
    await setField(await page.$(share), '40')
    const useDefault = await page.waitForSelector('[data-testid="advance-owner-share"] [data-testid="owner-share-default"]', { visible: true, timeout: 5_000 }).catch(() => {
      throw new Error("the advance's edit page offers no default button for AI services, whose default is 50%")
    })
    if (!(await useDefault.evaluate((button, label) => button.textContent?.trim() === label && !button.disabled, words.ownerShare.shareField.useDefault))) {
      throw new Error(`the default button for AI services does not read "${words.ownerShare.shareField.useDefault}" or is disabled while the share is 40`)
    }
    await press(useDefault)
    await page
      .waitForFunction((input) => document.querySelector(input)?.value === '50', { timeout: 5_000 }, share)
      .catch(async () => {
        throw new Error(`the default button for AI services set the owner share to "${await advanceShare(page)}", not 50`)
      })
    await setField(await page.$(share), '40')
    await elementSays(page, '[data-testid="advance-owner-share"] [data-testid="owner-share-split"]', [words.ownerShare.shareField.youTake], "the advance's owner share does not show the owner's part")
    await delay(200)
    await shoot('advance-edit')
    await pressSelector(page, press, '[data-testid="advance-save"]')
    await toast(page, said.changed)
    await advanceFormLeftFor(page, '#/company/advance?advance=')
    await elementSays(page, '[data-testid="advance-page"]', ['Train tickets, changed'], "the changed advance's page does not show its new description")
    await elementSays(
      page,
      '[data-testid="advance-details"]',
      [words.ownerShare.shareField.share, percentIn(words, 40)],
      "the changed advance's page does not show its owner share of 40% among its details",
    )
    await dismissToasts(page)

    await editAdvance(page, press)
    if ((await advanceShare(page)) !== '40') throw new Error(`the advance's edit page reopened on an owner share of "${await advanceShare(page)}", not the 40 saved`)
    await pressSelector(page, press, '[data-testid="advance-delete"]')
    await toast(page, said.deleted)
    await advanceFormLeftFor(page, '#/company/owner')
    if ((await first()).includes('Train tickets, changed')) throw new Error('the deleted advance is still listed')
    await undoIn(page, press, words)
    await page
      .waitForFunction(() => document.querySelector('[data-testid="advance-list"] li')?.textContent?.includes('Train tickets, changed') ?? false, { timeout: 10_000 })
      .catch(() => {
        throw new Error('Undo did not bring the advance back')
      })
    await dismissToasts(page)

    await openNewestAdvance(page, press)
    await editAdvance(page, press)
    await chooseCategory(page, press, await page.$('[data-testid="advance-category"]'), words.categoryName('payroll-tax'))
    await page
      .waitForFunction(() => !document.querySelector('[data-testid="advance-owner-share"]'), { timeout: 5_000 })
      .catch(() => {
        throw new Error("the advance's edit page still offers an owner share once the advance is a tax, which takes none")
      })
    await pressSelector(page, press, '[data-testid="advance-save"]')
    await toast(page, said.changed)
    await advanceFormLeftFor(page, '#/company/advance?advance=')
    await page
      .waitForFunction((label) => !(document.querySelector('[data-testid="advance-details"]')?.textContent?.includes(label) ?? true), { timeout: 10_000 }, words.ownerShare.shareField.share)
      .catch(() => {
        throw new Error('the page of an advance filed as a tax shows an owner share among its details, though a tax takes none')
      })
    await undoIn(page, press, words)
    await elementSays(page, '[data-testid="advance-details"]', [words.ownerShare.shareField.share, percentIn(words, 40)], "Undo did not bring back the owner share of 40% on the advance's page")
    await dismissToasts(page)

    await page.evaluate(() => (window.location.hash = '#/company/advance?advance=no-such-advance'))
    await page.waitForSelector('[data-testid="details-missing"]', { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error('an address that names no advance does not say so')
    })
    await shoot('advance-page-missing')
    await goToRoute(page, '#/company/owner?tab=owed', '[data-testid="advance-list"]')
  }
}

export const advanceFlow = advanceFlowIn('en')

/** Owner: the newest loan's row opens its page, whose repayments each open their bank row's page, and no row links a repayment of its own. */
export function loanFlowIn(language) {
  return async (page, { press, shoot: shootAs }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await page.waitForSelector('[data-testid="loan-list"]', { visible: true, timeout: 10_000 })
    if ((await page.$('[data-testid="loan-list"] ol a')) !== null) throw new Error("a loan's row links a repayment, so the row has two targets")
    await pressSelector(page, press, '[data-testid="loan-list"] [data-testid="loan-row"]:has([data-testid="loan-trail"]) [data-testid="loan-open"]')
    await page.waitForSelector('[data-testid="loan-page"] [data-testid="loan-details"]', { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error("a loan's row opened no page")
    })
    const repayments = await page.$$eval('[data-testid="loan-page"] a[data-testid="loan-repayment-open"]', (links) => links.map((link) => link.getAttribute('href') ?? ''))
    if (repayments.length === 0 || !repayments.every((target) => target.includes('/company/transaction?transaction='))) {
      throw new Error(`the repayments open ${repayments.join(', ')}, not their bank rows`)
    }
    await delay(300)
    await shoot('loan-page')
  }
}

/**
 * To review: add the cost of the payment to the owner no cost accounts for. The page that adds it starts with that payment as what
 * paid the cost back, its menu lists it, and the save leads back to To review with the payment off the card until Undo.
 */
export function advancePaidBackFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const said = words.pack.advanceForm
  return async (page, { press, shoot: shootAs }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    const unaccounted = () => page.evaluate(() => document.querySelectorAll('[data-testid="unaccounted-reimbursement"]').length)
    await page.waitForSelector('[data-testid="unaccounted-reimbursement"]', { visible: true, timeout: 10_000 })
    const before = await unaccounted()
    await pressSelector(page, press, '[data-testid="add-unaccounted-cost"]')
    await page.waitForSelector('[data-testid="advance-form"] [data-testid="advance-category"]', { visible: true, timeout: 10_000 })
    if (!page.url().includes('#/company/advance/new?payment=')) throw new Error(`Add the cost opened ${page.url()}, not the page that adds an advance`)
    await delay(400)
    await elementSays(page, '[data-testid="advance-paid-back-by"]', ['Refund of a parking fee'], 'Add the cost did not start with its payment as what paid it back')
    await chooseCategory(page, press, await page.$('[data-testid="advance-category"]'), words.categoryName('travel'))
    await shoot('advance-paid-back')
    await pressSelector(page, press, '[data-testid="advance-paid-back-by"]')
    await page.waitForSelector('[role="listbox"] [role="option"]', { visible: true, timeout: 5_000 })
    await delay(300)
    await shoot('advance-paid-back-menu')
    await page.keyboard.press('Escape')
    await page.waitForFunction(() => !document.querySelector('[role="listbox"]'), { timeout: 5_000 })
    await pressSelector(page, press, '[data-testid="advance-save"]')
    await toast(page, said.added)
    await advanceFormLeftFor(page, '#/company/transactions')
    await page
      .waitForFunction((count) => document.querySelectorAll('[data-testid="unaccounted-reimbursement"]').length === count, { timeout: 10_000 }, before - 1)
      .catch(() => {
        throw new Error('the payment is still on the card once its cost is on file')
      })
    await undoIn(page, press, words)
    await page
      .waitForFunction((count) => document.querySelectorAll('[data-testid="unaccounted-reimbursement"]').length === count, { timeout: 10_000 }, before)
      .catch(() => {
        throw new Error('Undo did not put the payment back on the card')
      })
    await dismissToasts(page)
  }
}

/**
 * Owner: the newest advance names the payment that paid it back. On its edit page, choosing the payment no cost accounts for as
 * well shows two payments in the field, lowering the amount below the one it names shows the amount's error, and a save in
 * between is undone. Cancel then asks before it leaves the change not saved.
 */
export function advancePaidBackTwiceFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const said = words.pack.advanceForm
  return async (page, { press, shoot: shootAs }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await openNewestAdvance(page, press)
    await editAdvance(page, press)
    const amount = await page.waitForSelector(`[data-testid="advance-form"] input[placeholder="${said.amountPlaceholder}"]`)
    await setField(amount, '60')
    await pressSelector(page, press, '[data-testid="advance-paid-back-by"]')
    const parking = await page
      .waitForFunction(() => [...document.querySelectorAll('[role="listbox"] [role="option"]')].find((option) => option.textContent?.includes('Refund of a parking fee')) ?? null, { timeout: 5_000 })
      .catch(() => {
        throw new Error('the payment no cost accounts for is not on offer')
      })
    await press(parking.asElement())
    await page.keyboard.press('Escape')
    await page.waitForFunction(() => !document.querySelector('[role="listbox"]'), { timeout: 5_000 })
    await elementSays(page, '[data-testid="advance-paid-back-by"]', ['Refund of a parking fee'], 'the field does not show the payment chosen')
    await shootAt(page, shoot, '[data-testid="advance-paid-back-by"]', 'advance-paid-back-two')
    await pressSelector(page, press, '[data-testid="advance-save"]')
    await toast(page, said.changed)
    await advanceFormLeftFor(page, '#/company/advance?advance=')
    await undoIn(page, press, words)
    await dismissToasts(page)

    await editAdvance(page, press)
    await setField(await page.waitForSelector(`[data-testid="advance-form"] input[placeholder="${said.amountPlaceholder}"]`), '20')
    await pressSelector(page, press, '[data-testid="advance-save"]')
    await elementSays(
      page,
      '[data-testid="advance-form"]',
      said
        .repaidMore('|')
        .split('|')
        .map((part) => part.trim()),
      'a lowered amount does not say the payments add up to more',
    )
    await shootAt(page, shoot, `[data-testid="advance-form"] input[placeholder="${said.amountPlaceholder}"]`, 'advance-repaid-more')
    await pressSelector(page, press, '[data-testid="advance-cancel"]')
    await pressSelector(page, press, '[data-testid="edit-page-leave"]')
    await advanceFormLeftFor(page, '#/company/advance?advance=')
  }
}

/**
 * Assets: Add asset opens the page that adds one, which says a missing cost under its field after Add, and whose Add writes the
 * monitor and leads back to Year. The monitor's name on its row opens its page, whose Edit opens the page that edits it. A note
 * saved there leads back to its page, and the rows still edit a cell in place, which a sync on Drive keeps as typed. Delete on the edit page leads back to Year, and Undo
 * brings the monitor back. A grant's name on the Assets tab opens its page, whose Edit opens the page that edits it.
 */
export function assetFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const columns = words.pack.assetColumns
  const said = words.assets.assetForm
  const rows = '#asset-rows [data-testid="fact-row"]'
  const reached = async (page, selector, route, how) => {
    await page.waitForSelector(selector, { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error(`${how} opened no ${selector}`)
    })
    if (!page.url().includes(route)) throw new Error(`${how} opened ${page.url()}, not ${route}`)
    await delay(400)
  }
  const backOnYear = (page, how) =>
    page
      .waitForFunction(() => window.location.hash.startsWith('#/company/year'), { timeout: 10_000 })
      .catch(() => {
        throw new Error(`${how} left ${page.url()}, not Year`)
      })
  const ASSET_PAGE = '[data-testid="asset-page"] [data-testid="asset-details"]'
  const openEdit = async (page, press) => {
    await pressSelector(page, press, '[data-testid="asset-page-edit"]')
    await reached(page, '[data-testid="asset-form"] [data-testid="asset-note"]', '#/company/asset/edit?asset=', 'Edit on the monitor’s page')
  }
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await pressSelector(page, press, '#asset-rows [data-testid="add-row"]')
    await reached(page, '[data-testid="asset-form"] [data-testid="asset-name"]', '#/company/asset/new', 'Add asset')
    await setField(await page.$('[data-testid="asset-name"]'), 'Monitor')
    await setField(await page.$('[data-testid="asset-bought"]'), '2026-10-01')
    await pressSelector(page, press, '[data-testid="asset-save"]')
    await page
      .waitForFunction(
        (selector) => document.querySelector(selector)?.closest('[data-testid="asset-form"] > *')?.querySelector('[aria-invalid="true"]') != null,
        { timeout: 5_000 },
        '[data-testid="asset-cost-net"]',
      )
      .catch(() => {
        throw new Error('a missing cost is not said under its field')
      })
    await inspect?.('the page that adds an asset, refusing a missing cost')
    await shoot('asset-new-page-refused')
    await setField(await page.$('[data-testid="asset-cost-net"]'), '420')
    await shoot('asset-new-page')
    await pressSelector(page, press, '[data-testid="asset-save"]')
    await toast(page, said.added)
    await backOnYear(page, 'adding an asset')
    await dismissToasts(page)

    const nameLink = await (await rowNamed(page, rows, 'Monitor')).$('[data-testid="open-row"]')
    await nameLink.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await delay(200)
    await press(nameLink)
    await reached(page, ASSET_PAGE, '#/company/asset?asset=', 'the name Monitor')
    await inspect?.("an asset's page")
    await shoot('asset-page')

    await openEdit(page, press)
    await setField(await page.$('[data-testid="asset-note"]'), 'Second screen')
    await inspect?.("an asset's edit page")
    await shoot('asset-edit-page')
    await pressSelector(page, press, '[data-testid="asset-save"]')
    await toast(page, said.saved)
    await reached(page, ASSET_PAGE, '#/company/asset?asset=', 'Save on the monitor’s edit page')
    await dismissToasts(page)

    await openEdit(page, press)
    await pressSelector(page, press, '[data-testid="asset-delete"]')
    await toast(page, said.deleted)
    await backOnYear(page, 'deleting an asset')
    await rowGone(page, rows, 'Monitor')
    await undoIn(page, press, words)
    await rowNamed(page, rows, 'Monitor')
    await dismissToasts(page)

    const collapsedRows = '[data-card="year.asset-rows"][data-collapsed="true"] [data-testid="card-toggle"]'
    if ((await page.$(collapsedRows)) !== null) await pressSelector(page, press, collapsedRows)
    await setField(await fieldIn(await rowNamed(page, rows, 'Monitor'), columns.note), 'Spare screen')
    if (!page.url().includes('fake=browser')) {
      await syncAndSettle(page, press)
      const noteAfterSync = await (await fieldIn(await rowNamed(page, rows, 'Monitor'), columns.note)).evaluate((input) => input.value)
      if (noteAfterSync !== 'Spare screen') throw new Error(`a sync reset the note being typed on the monitor's row to "${noteAfterSync}"`)
    }
    await pressSelector(page, press, '#asset-rows [data-testid="save-rows"]')
    await toast(page, words.assets.panel.assetsSaved)
    await dismissToasts(page)

    const grantName = await page.waitForSelector('[data-testid="grant-panel"] [data-testid="grant-open"]', { visible: true, timeout: 5_000 }).catch(() => {
      throw new Error('the Assets tab names no grant that opens its page')
    })
    await grantName.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await delay(200)
    await press(grantName)
    await reached(page, '[data-testid="grant-page"] [data-testid="grant-details"]', '#/company/grant?grant=', 'a grant’s name on the Assets tab')
    await inspect?.("a grant's page")
    await shoot('grant-page')
    await pressSelector(page, press, '[data-testid="grant-page-edit"]')
    await reached(page, '[data-testid="grant-form"] [data-testid="grant-name"]', '#/company/grant/edit?grant=', 'Edit on a grant’s page')
    await inspect?.("a grant's edit page")
    await shoot('grant-edit-page')
    await pressSelector(page, press, '[data-testid="grant-cancel"]')
    await reached(page, '[data-testid="grant-page"] [data-testid="grant-details"]', '#/company/grant?grant=', 'Cancel on a grant’s edit page')
  }
}

export const assetFlow = assetFlowIn('en')

/** While the asset register shows its cards, each row of cards spans the list, so an odd last card leaves no empty half beside it. */
async function assetCardRowsSpanTheList(page) {
  const gaps = await page.$eval('[data-card="year.asset-register"]', (card) => {
    const list = card.querySelector('ul[data-testid="asset-register"]')
    if (list === null) return []
    const listBox = list.getBoundingClientRect()
    const rows = []
    for (const asset of list.children) {
      const box = asset.getBoundingClientRect()
      const row = rows.find((candidate) => Math.abs(candidate.top - box.top) <= 1)
      if (row === undefined) rows.push({ top: box.top, left: box.left, right: box.right, cards: 1 })
      else Object.assign(row, { left: Math.min(row.left, box.left), right: Math.max(row.right, box.right), cards: row.cards + 1 })
    }
    return rows
      .filter((row) => Math.abs(row.left - listBox.left) > 1 || Math.abs(row.right - listBox.right) > 1)
      .map((row) => `a row of ${row.cards} card(s) runs from ${Math.round(row.left - listBox.left)} to ${Math.round(row.right - listBox.left)} px of a ${Math.round(listBox.width)} px list`)
  })
  if (gaps.length > 0) throw new Error(`the asset register's cards leave part of their row empty: ${gaps.join(', ')}`)
}

/**
 * Assets on the `long-asset` books, whose third asset has a name too long for a phone card's line: the register lists it, and its
 * card or row opens its page at the same address on every run, whose title carries the whole name. While the register shows
 * cards, each row of them spans the list. Each shot's page checks fail a card or a page the name pushes wider than the screen.
 */
export function longAssetNameFlowIn(language) {
  const asset = longNamedAsset()
  const name = String(asset.asset)
  const route = `#/company/asset?asset=${asset.id}`
  return async (page, { press, shoot: shootAs }) => {
    const shoot = (shot) => shootAs(language === 'en' ? shot : `${shot}-${language}`)
    const collapsedRegister = '[data-card="year.asset-register"][data-collapsed="true"] [data-testid="card-toggle"]'
    await page.waitForSelector('[data-card="year.asset-register"]', { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error('the Assets tab shows no asset register')
    })
    if ((await page.$(collapsedRegister)) !== null) await pressSelector(page, press, collapsedRegister)
    await elementSays(page, '[data-testid="asset-register"]', [name], 'the asset register does not list the asset with the long name')
    await assetCardRowsSpanTheList(page)
    await shootAt(page, shoot, '[data-card="year.asset-register"]', 'asset-register-long-name', { block: 'start' })

    const opener = await page.evaluateHandle((wanted) => [...document.querySelectorAll('[data-testid="asset-register"] a')].find((link) => link.textContent?.trim() === wanted) ?? null, name)
    if (opener.asElement() === null) throw new Error('the asset with the long name has no link in the register')
    await opener.evaluate((link) => link.scrollIntoView({ block: 'center' }))
    await delay(200)
    await press(opener)
    await page.waitForSelector('[data-testid="asset-page"] [data-testid="asset-details"]', { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error('the long name in the register opened no asset page')
    })
    if (!page.url().endsWith(route)) throw new Error(`the long name in the register opened ${page.url()}, not ${route}`)
    await screenTitled(page, name)
    await shootAt(page, shoot, '[data-testid="asset-page"]', 'asset-page-long-name', { block: 'start' })
  }
}

/** On Year's Assets tab, the depreciation card's first year, reached by Tab, draws its focus ring inside its edge, where the rows beside it cannot cover it. */
export async function depreciationYearFocusFlow(page, { press, shoot }) {
  const card = '[data-card="year.depreciation"]'
  const cardToggle = await page.waitForSelector(`${card} [data-testid="card-toggle"]`, { visible: true, timeout: 10_000 })
  if ((await cardToggle.evaluate((element) => element.getAttribute('aria-expanded'))) === 'false') {
    await cardToggle.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await delay(200)
    await press(cardToggle)
  }
  const year = await page.waitForSelector(`${card} [data-testid="depreciation-year-toggle"]`, { visible: true, timeout: 10_000 }).catch(() => {
    throw new Error('the depreciation card lists no year')
  })
  await ringSitsInside(page, year, "a depreciation year's row")
  await shoot('year-depreciation-row-focus')
}

/**
 * Salaries: Add employee opens the page that adds one, whose Add writes it and leads back to the employees table. A city the
 * ruleset does not know is said under its field after Add. The new employee's name on their row opens their page, whose Edit opens
 * the page that edits them. A dependants change on it is saved and leads back to their page, and the table still edits a row's
 * cells in place. Delete on the edit page leads back to the table, and Undo brings the employee back.
 */
export function employeeFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const columns = words.pack.employeeColumns
  const said = words.salaries.employeeForm
  const rows = '#employee-rows [data-testid="fact-row"]'
  const form = '[data-testid="employee-form"]'
  const reached = async (page, selector, route, how) => {
    await page.waitForSelector(selector, { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error(`${how} opened no ${selector}`)
    })
    if (!page.url().includes(route)) throw new Error(`${how} opened ${page.url()}, not ${route}`)
    await delay(400)
  }
  const backOnSalaries = (page, how) =>
    page
      .waitForFunction(() => window.location.hash.startsWith('#/company/salaries'), { timeout: 10_000 })
      .catch(() => {
        throw new Error(`${how} left ${page.url()}, not Salaries`)
      })
  const PAGE = '[data-testid="employee-page"] [data-testid="employee-details"]'
  const openEdit = async (page, press) => {
    await pressSelector(page, press, '[data-testid="employee-page-edit"]')
    await reached(page, `${form} [data-testid="employee-dependants"]`, '#/company/employee/edit?employee=sam', "Edit on sam's page")
  }
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await pressSelector(page, press, '#employee-rows [data-testid="add-row"]')
    await reached(page, `${form} [data-testid="employee-employee"]`, '#/company/employee/new', 'Add employee')
    await setField(await page.$('[data-testid="employee-employee"]'), 'sam')
    await setField(await page.$('[data-testid="employee-residence-city"]'), 'Atlantida')
    await setField(await page.$('[data-testid="employee-from"]'), '2026-03-02')
    await pressSelector(page, press, '[data-testid="employee-save"]')
    await page
      .waitForFunction(
        (selector) => document.querySelector(selector)?.closest(`[data-testid="employee-form"] > *`)?.querySelector('[aria-invalid="true"]') != null,
        { timeout: 5_000 },
        '[data-testid="employee-residence-city"]',
      )
      .catch(() => {
        throw new Error('a city the ruleset does not know is not said under its field')
      })
    await inspect?.('the page that adds an employee, refusing a city')
    await shoot('employee-new-page-refused')
    await setField(await page.$('[data-testid="employee-residence-city"]'), 'Rijeka')
    await shoot('employee-new-page')
    await pressSelector(page, press, '[data-testid="employee-save"]')
    await toast(page, said.added)
    await backOnSalaries(page, 'adding an employee')
    await dismissToasts(page)

    const nameLink = await (await rowNamed(page, rows, 'sam')).$('[data-testid="open-row"]')
    await nameLink.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await delay(200)
    await press(nameLink)
    await reached(page, PAGE, '#/company/employee?employee=sam', 'the name sam')
    await inspect?.("an employee's page")
    await shoot('employee-page')

    await openEdit(page, press)
    await setField(await page.$('[data-testid="employee-dependants"]'), '1')
    await inspect?.("an employee's edit page")
    await shoot('employee-edit-page')
    await pressSelector(page, press, '[data-testid="employee-save"]')
    await toast(page, said.saved)
    await reached(page, PAGE, '#/company/employee?employee=sam', "Save on sam's edit page")
    await dismissToasts(page)

    await openEdit(page, press)
    await pressSelector(page, press, '[data-testid="employee-delete"]')
    await toast(page, said.deleted)
    await backOnSalaries(page, 'deleting an employee')
    await rowGone(page, rows, 'sam')
    await undoIn(page, press, words)
    await rowNamed(page, rows, 'sam')
    await dismissToasts(page)

    await setField(await fieldIn(await rowNamed(page, rows, 'sam'), columns.dependants), '2')
    await pressSelector(page, press, '#employee-rows [data-testid="save-rows"]')
    await toast(page, words.salaries.screen.employeesSaved)
    await dismissToasts(page)
  }
}

export const employeeFlow = employeeFlowIn('en')

/** The component button of a scenario whose text, with its spaces read as plain ones, starts with `text`, or null. */
function componentIn(page, scenario, text) {
  return page.evaluateHandle(
    (slug, wanted) =>
      [...document.querySelectorAll(`[data-scenario="${slug}"] [data-testid="scenario-component"]`)].find((button) => button.textContent?.replace(/\s+/g, ' ').trim().startsWith(wanted)) ?? null,
    scenario,
    text,
  )
}

async function waitForComponent(page, scenario, text, shown) {
  await page
    .waitForFunction(
      (slug, wanted, present) =>
        [...document.querySelectorAll(`[data-scenario="${slug}"] [data-testid="scenario-component"]`)].some((button) => button.textContent?.replace(/\s+/g, ' ').trim().startsWith(wanted)) === present,
      { timeout: 10_000 },
      scenario,
      text,
      shown,
    )
    .catch(() => {
      throw new Error(`"${text}" is ${shown ? 'not' : 'still'} in ${scenario}`)
    })
}

async function openComponent(page, press, scenario, text) {
  const button = (await componentIn(page, scenario, text)).asElement()
  if (button === null) throw new Error(`no "${text}" in ${scenario}`)
  await button.evaluate((element) => element.scrollIntoView({ block: 'center' }))
  await delay(200)
  await press(button)
  await page.waitForSelector('[data-testid="scenario-component-form"]')
  await delay(400)
}

/** Year, Pay: open the scenarios, add rent to the floor salary scenario, raise it, delete it, Undo the delete, then copy the scenario and Undo the copy. */
export function scenarioFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const said = words.payScenarios
  const rentOf = (amount) => said.components.rent(amount).replace(/\s+/g, ' ')
  const anyRent = fragmentsAround(rentOf(PLACEHOLDER))[0]
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    const scenario = 'floor-salary'
    await openCard(page, press, 'scenario-editor')
    await pressSelector(page, press, `[data-scenario="${scenario}"] [data-testid="scenario-add-component"]`)
    await page.waitForSelector('[data-testid="scenario-component-form"]')
    await delay(400)
    await choose(page, press, await page.$('[data-testid="component-kind"]'), said.componentDialog.kinds.rent_monthly)
    await setField(await page.waitForSelector('[data-testid="component-amount"]'), '300')
    await setField(await page.$('[data-testid="component-from"]'), '2027-07-01')
    await inspect?.('add a component')
    await shoot('scenario-add')
    await pressSelector(page, press, '[data-testid="component-save"]')
    await toast(page, said.componentDialog.added)
    await dialogGone(page, '[data-testid="scenario-component-form"]')
    await waitForComponent(page, scenario, anyRent, true)
    await shoot('scenario-added')
    await dismissToasts(page)

    await openComponent(page, press, scenario, anyRent)
    await setField(await page.$('[data-testid="component-amount"]'), '320')
    await inspect?.('edit a component')
    await shoot('scenario-edit')
    await pressSelector(page, press, '[data-testid="component-save"]')
    await toast(page, said.componentDialog.saved)
    await dialogGone(page, '[data-testid="scenario-component-form"]')
    await waitForComponent(page, scenario, rentOf(eurosIn(words, 320)), true)
    await dismissToasts(page)

    await openComponent(page, press, scenario, anyRent)
    await pressSelector(page, press, '[data-testid="component-delete"]')
    await toast(page, said.componentDialog.deleted)
    await dialogGone(page, '[data-testid="scenario-component-form"]')
    await waitForComponent(page, scenario, anyRent, false)
    await undoIn(page, press, words)
    await waitForComponent(page, scenario, rentOf(eurosIn(words, 320)), true)
    await dismissToasts(page)

    await pressSelector(page, press, `[data-scenario="${scenario}"] [data-testid="scenario-copy"]`)
    await page.waitForSelector('[data-testid="scenario-name-form"]')
    await delay(400)
    await inspect?.('copy a scenario')
    await pressSelector(page, press, '[data-testid="scenario-name-save"]')
    await toast(page, said.nameDialog.copied)
    await page.waitForSelector('[data-scenario="floor-salary-copy"]')
    await undoIn(page, press, words)
    await page.waitForFunction(() => !document.querySelector('[data-scenario="floor-salary-copy"]'), { timeout: 10_000 })
    await dismissToasts(page)

    await openComponent(page, press, scenario, anyRent)
    await pressSelector(page, press, '[data-testid="component-delete"]')
    await toast(page, said.componentDialog.deleted)
    await dialogGone(page, '[data-testid="scenario-component-form"]')
    await dismissToasts(page)
  }
}

export const scenarioFlow = scenarioFlowIn('en')

/** Year, Pay with no scenarios yet, where the scenarios card opens itself: add the starting four, and Undo them. */
export function startingScenariosFlowIn(language) {
  const words = SCREEN_WORDS[language]
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await page.waitForSelector('[data-testid="scenario-editor"]')
    if (await page.$('[data-scenario]')) throw new Error('a scenario is on the screen before the flow adds the starting ones')
    await pressSelector(page, press, '[data-testid="add-starting-scenarios"]')
    await page.waitForSelector('[data-testid="starting-scenarios-form"]')
    await delay(400)
    await setField(await page.$('[data-testid="starting-rent"]'), '300')
    await inspect?.('add the starting scenarios')
    await shoot('starting-scenarios')
    await pressSelector(page, press, '[data-testid="starting-scenarios-save"]')
    await toast(page, words.payScenarios.startingDialog.added)
    await dialogGone(page, '[data-testid="starting-scenarios-form"]')
    await page.waitForSelector('[data-scenario="floor-salary-2027"]')
    await shoot('starting-added')
    await undoIn(page, press, words)
    await page
      .waitForFunction(() => !document.querySelector('[data-scenario]'), { timeout: 10_000 })
      .catch(() => {
        throw new Error('Undo left starting scenarios on the screen')
      })
    await dismissToasts(page)
  }
}

export const startingScenariosFlow = startingScenariosFlowIn('en')

/** The text of a category's row in the plan editor, with its spaces read as plain ones, once it holds `wanted`. */
async function waitForPlanCategory(page, slug, wanted) {
  await page
    .waitForFunction(
      (category, text) => document.querySelector(`[data-testid="plan-category"][data-category="${category}"]`)?.textContent?.replace(/\s+/g, ' ').includes(text) ?? false,
      { timeout: 10_000 },
      slug,
      wanted,
    )
    .catch(() => {
      throw new Error(`the plan of ${slug} does not say "${wanted}"`)
    })
}

async function openPlanCategory(page, press, slug) {
  await pressSelector(page, press, `[data-testid="plan-category"][data-category="${slug}"]`)
  await page.waitForSelector('[data-testid="category-plan-form"]')
  await delay(400)
}

/** Year, Plan for 2027: plan a category for every month and one month of its own, raise it, clear it, Undo the clear, then clear it again. The first save and the first clear keep the dialog's title and buttons while it closes. */
export function planFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const plan = words.forecast.plan
  const dialog = words.forecast.planDialogs.category
  const noPlanRow = plan.noPlanRow('').trim()
  const plannedAt = (amount) => plan.plannedAt(eurosIn(words, amount), countedIn(words, plan.ownMonths(1), 1)).replace(/\s+/g, ' ')
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await page.waitForSelector('[data-testid="plan-editor"]')
    const slug = await page.evaluate(
      (text) => [...document.querySelectorAll('[data-testid="plan-category"]:not([disabled])')].find((button) => button.textContent?.includes(text))?.getAttribute('data-category') ?? null,
      noPlanRow,
    )
    if (slug === null) throw new Error('no category without a plan row to plan')

    await openPlanCategory(page, press, slug)
    await elementSays(page, '[data-testid="plan-save"]', [words.saveButton.add], 'the plan of a category with no plan row does not say Add')
    await setField(await page.$('[data-testid="plan-every-month"]'), '120')
    await setField(await page.$('[data-testid="plan-month-1"]'), '300')
    await inspect?.('plan a category')
    await shoot('plan-category')
    await closesWithWordsHeld(page, '[data-testid="category-plan-form"]', () => pressSelector(page, press, '[data-testid="plan-save"]'))
    await toast(page, dialog.saved)
    await waitForPlanCategory(page, slug, plannedAt(120))
    await shoot('plan-category-saved')
    await dismissToasts(page)

    await openPlanCategory(page, press, slug)
    await elementSays(page, '[data-testid="plan-save"]', [words.saveButton.save], 'the plan of a category with a plan row does not say Save')
    await setField(await page.$('[data-testid="plan-every-month"]'), '130')
    await inspect?.('edit a plan')
    await pressSelector(page, press, '[data-testid="plan-save"]')
    await toast(page, dialog.saved)
    await dialogGone(page, '[data-testid="category-plan-form"]')
    await waitForPlanCategory(page, slug, plannedAt(130))
    await dismissToasts(page)

    await openPlanCategory(page, press, slug)
    await closesWithWordsHeld(page, '[data-testid="category-plan-form"]', () => pressSelector(page, press, '[data-testid="plan-clear"]'))
    await toast(page, dialog.cleared)
    await waitForPlanCategory(page, slug, noPlanRow)
    await undoIn(page, press, words)
    await waitForPlanCategory(page, slug, plannedAt(130))
    await dismissToasts(page)

    await openPlanCategory(page, press, slug)
    await pressSelector(page, press, '[data-testid="plan-clear"]')
    await toast(page, dialog.cleared)
    await dialogGone(page, '[data-testid="category-plan-form"]')
    await dismissToasts(page)
  }
}

export const planFlow = planFlowIn('en')

/** Year, Plan for 2027 with no plan rows: plan a purchase, and Undo it. */
export function planTabFlowIn(language) {
  const words = SCREEN_WORDS[language]
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await page.waitForSelector('[data-testid="plan-editor"]')
    if (await page.$('[data-testid="plan-purchase"]')) throw new Error('a purchase is planned before the flow adds one')
    await pressSelector(page, press, '[data-testid="plan-add-purchase"]')
    await page.waitForSelector('[data-testid="purchase-plan-form"]')
    await delay(400)
    await setField(await page.$('[data-testid="purchase-name"]'), 'Replacement laptop')
    await setField(await page.$('[data-testid="purchase-date"]'), '2027-03-10')
    await setField(await page.$('[data-testid="purchase-amount"]'), '1600')
    await inspect?.('plan a purchase')
    await shoot('plan-purchase')
    await pressSelector(page, press, '[data-testid="purchase-save"]')
    await toast(page, words.forecast.planDialogs.purchase.planned)
    await dialogGone(page, '[data-testid="purchase-plan-form"]')
    await page.waitForSelector('[data-testid="plan-purchase"]')
    await shoot('plan-purchase-added')
    await undoIn(page, press, words)
    await page
      .waitForFunction(() => !document.querySelector('[data-testid="plan-purchase"]'), { timeout: 10_000 })
      .catch(() => {
        throw new Error('Undo left the planned purchase on the screen')
      })
    await dismissToasts(page)
  }
}

export const planTabFlow = planTabFlowIn('en')

/** Year, Plan for 2027 with every owner pay scenario counted: each owner pay category row is disabled and says the scenario sets it, and pressing one opens nothing. */
export function planOwnerPayCountedFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const setByScenario = words.forecast.plan.setByScenario
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await page.waitForSelector('[data-testid="plan-editor"]')
    const rows = await page.$$eval('[data-testid="plan-category"]', (buttons) =>
      buttons.map((button) => ({ slug: button.getAttribute('data-category'), disabled: button.disabled, text: button.textContent?.replace(/\s+/g, ' ') ?? '' })),
    )
    const counted = rows.filter((row) => row.disabled)
    if (counted.length === 0) throw new Error('no plan category is disabled while an owner pay scenario counts')
    const unexplained = counted.filter((row) => !row.text.includes(setByScenario))
    if (unexplained.length > 0) throw new Error(`a disabled plan category does not say "${setByScenario}": ${unexplained.map((row) => row.slug).join(', ')}`)
    const enabledButSet = rows.filter((row) => !row.disabled && row.text.includes(setByScenario))
    if (enabledButSet.length > 0) throw new Error(`a plan category that says "${setByScenario}" is not disabled: ${enabledButSet.map((row) => row.slug).join(', ')}`)
    await inspect?.('owner pay categories set by the scenario')
    await shoot('plan-owner-pay-counted')
    await pressSelector(page, press, `[data-testid="plan-category"][data-category="${counted[0].slug}"]`)
    await delay(400)
    if (await page.$('[data-testid="category-plan-form"]')) throw new Error('a disabled owner pay category opened its plan dialog')
  }
}

export const planOwnerPayCountedFlow = planOwnerPayCountedFlowIn('en')

/**
 * Owner, Taken on 2026 in the workbook kept in this browser: "Monthly net, profit included" beside
 * Monthly net pay splits into pay and profit a month, its figure opens the build-up with each part,
 * the taxes and what is left in the company, and the year's profit opens Year on that year.
 */
export async function ownerNetFlow(page, { press, shoot, inspect }) {
  const tile = '[data-testid="owner-net-with-profit"]'
  await page.waitForSelector(`${tile} [data-testid="build-up-button"]`, { visible: true, timeout: 10_000 }).catch(() => {
    throw new Error('the monthly net with the profit included has no figure that opens its build-up')
  })
  const caption = await page.$eval(tile, (element) => element.textContent ?? '')
  if (!/€[\d,]+\.\d{2} pay and €[\d,]+\.\d{2} from profit, a month/.test(caption)) throw new Error(`the tile does not split into pay and profit a month, it says: ${caption.trim()}`)
  const tiles = await page.$eval('[data-testid="owner-taken-tiles"]', (element) => element.textContent ?? '')
  if (!tiles.includes('Monthly net pay')) throw new Error('Monthly net pay is gone from beside the new tile')
  await inspect?.('owner net')
  await shoot('owner-net')

  await pressSelector(page, press, `${tile} [data-testid="build-up-button"]`)
  await page.waitForSelector('[data-testid="figure-detail"]', { visible: true, timeout: 10_000 })
  await delay(400)
  const detail = await page.$eval('[data-testid="figure-detail"]', (element) => element.textContent ?? '')
  const profitOf2026 = packEnglish.ownerNet.profitBeforeTax('Jan – Sep 2026')
  for (const line of [
    'Pay without loans and dividends, 10 months',
    'Rent tax the owner pays the tax office',
    'Pay after the rent tax',
    profitOf2026,
    'Corporate tax at',
    'Dividend tax at',
    'Profit after both taxes, 9 months',
    'Left in the company',
  ]) {
    if (!detail.includes(line)) throw new Error(`the build-up lacks "${line}", it says: ${detail.slice(0, 300)}`)
  }
  await inspect?.('owner net build-up')
  await shoot('owner-net-build-up')

  await pressSelector(page, press, `[data-testid="figure-detail"] a[aria-label^="${profitOf2026}"]`)
  await screenTitled(page, 'Year')
  if (!(await page.evaluate(() => window.location.hash)).includes('year=2026')) throw new Error('the profit of 2026 did not open Year on 2026')
}

/** Owner, Taken in the fake file on Drive without its registration day: the tile reads – and its link opens the setting. */
export function ownerNetUnregisteredFlowIn(language) {
  const words = SCREEN_WORDS[language]
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    const note = '[data-testid="owner-net-unregistered"]'
    await page.waitForSelector(note, { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error('the tile does not say the profit needs the registration day')
    })
    const value = await page.$eval('[data-testid="owner-net-with-profit"] .text-figure-lg', (element) => element.textContent?.trim() ?? '')
    if (value !== '–') throw new Error(`the tile reads "${value}" without the registration day, not –`)
    await inspect?.('owner net unregistered')
    await shoot('owner-net-unregistered')
    await pressSelector(page, press, `${note} a`)
    await screenTitled(page, words.companySettings)
  }
}

export const ownerNetUnregisteredFlow = ownerNetUnregisteredFlowIn('en')

const SALARIES_TABS = '[data-testid="salaries-tabs"] [role="tab"]'

/**
 * Salaries with the five made-up employees: the newest payday's health insurance row 10.00 short
 * is the one problem, its build-up opens and its bank figure opens the rows, a person's row on the
 * People tab opens their page, whose newest payday opens their month, and a month of the Over time
 * table opens on the Month tab.
 */
export function salariesFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const salaries = words.salaries
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    const short = salaries.bankDifference(formatMoney(1000, 'negative', MONEY_FORMATS[language]), false)
    await elementSays(page, '[data-testid="salaries-tiles"]', [short], `the state tile does not say "${short}"`)
    const healthShort = fragmentsAround(salaries.problems.differsForEveryone(salaries.lines.health, PLACEHOLDER))[0]
    await elementSays(page, '[data-testid="salaries-problem"]', [healthShort], 'the problems do not name the health insurance row 10.00 short')
    const problems = await page.$$('[data-testid="salaries-problem"]')
    if (problems.length !== 1) throw new Error(`the payday shows ${problems.length} problems, not the one row 10.00 short`)
    await inspect?.('the month of five employees')
    await shoot('salaries-month')

    await pressButton(page, press, '[data-testid="salaries-problem"] button', salaries.problemList.howWorkedOut)
    await page.waitForSelector('[data-testid="figure-detail"]', { visible: true, timeout: 10_000 })
    // The dialog grows in, and its controls reach their size once it has.
    await delay(400)
    await inspect?.('the build-up of the line that differs')
    await shoot('salaries-build-up')
    await page.keyboard.press('Escape')
    await page.waitForFunction(() => !document.querySelector('[data-testid="figure-detail"]') && !document.querySelector('[role="dialog"]'), { timeout: 10_000 })
    // The dialog's overlay fades out after its content, and would take the next press.
    await delay(400)

    await pressSelector(page, press, '[data-testid="salaries-reconciliation"] [data-section="contributions"] [data-verdict="differs"] a')
    await screenTitled(page, words.transactions.title)
    await inspect?.('the bank rows of the line that differs')
    await shoot('salaries-bank-rows')
    await page.goBack()
    await screenTitled(page, words.pack.screens.salaries)

    await pressButton(page, press, SALARIES_TABS, salaries.screen.tabs.people)
    await elementSays(page, '[data-testid="salaries-people"]', ['Mia Primjer', salaries.everyone], 'the People tab does not list everyone paid')
    await inspect?.('the People tab')
    await shoot('salaries-people')
    const employeePage = async (how) => {
      await page.waitForSelector('[data-testid="employee-page"] [data-testid="employee-details"]', { visible: true, timeout: 10_000 }).catch(() => {
        throw new Error(`${how} opened no employee's page`)
      })
      if (!page.url().includes('#/company/employee?employee=mia')) throw new Error(`${how} opened ${page.url()}, not Mia's page`)
      await delay(400)
    }
    await pressSelector(page, press, '[data-testid="salaries-people"] [data-person="mia"] :is(td:last-child, dd:last-of-type)')
    await employeePage('a press on a figure of a person’s row on the People tab')
    await page.goBack()
    await screenTitled(page, words.pack.screens.salaries)
    await pressButton(page, press, SALARIES_TABS, salaries.screen.tabs.people)
    await pressSelector(page, press, '[data-testid="salaries-people"] [data-person="mia"] a')
    await employeePage('a name on the People tab')
    await page.waitForSelector('[data-testid="employee-pay-month"]', { visible: true, timeout: 5_000 }).catch(() => {
      throw new Error("Mia's page lists no payday")
    })
    const payments = await page.$$eval('a[data-testid="employee-payment-open"]', (links) => links.map((link) => link.getAttribute('href') ?? ''))
    if (payments.length === 0 || !payments.every((target) => target.includes('/company/transaction?transaction=')))
      throw new Error(`Mia's payments open ${payments.join(', ') || 'nothing'}, not their bank rows`)
    await inspect?.('one employee’s page')
    await shoot('salaries-employee-page')
    await pressSelector(page, press, '[data-testid="employee-pay-month"]')
    await elementSays(page, '[data-testid="salaries-strip"]', ['Mia Primjer'], 'a payday on an employee’s page did not open that employee’s month')
    await inspect?.('one employee’s month')
    await shoot('salaries-employee')

    await pressButton(page, press, SALARIES_TABS, salaries.screen.tabs.overTime)
    await page.waitForSelector('[data-testid="salaries-over-time"] canvas', { visible: true, timeout: 10_000 })
    await inspect?.('the Over time tab')
    await shoot('salaries-over-time')
    await pressSelector(page, press, '[data-testid="salaries-months"] [data-payday="2026-04"] a')
    await page.waitForSelector('[data-testid="salaries-paydays"] [data-value="2026-04"][aria-pressed="true"]', { timeout: 10_000 }).catch(() => {
      throw new Error('a month of the Over time table did not open on the Month tab')
    })
    await elementSays(page, '[data-testid="salaries-strip"]', ['Mia Primjer'], 'the month opened without the employee picked')
  }
}

export const salariesFlow = salariesFlowIn('en')

/**
 * A figure's build-up in a language: the button under `opener` opens it, it is looked at, and
 * Escape closes it again.
 */
export function buildUpFlowIn(language, opener) {
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(`${name}-${language}`)
    await pressSelector(page, press, opener)
    await page.waitForSelector('[data-testid="figure-detail"]', { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error(`${opener} opened no build-up`)
    })
    // The dialog grows in, and its controls reach their size once it has.
    await delay(400)
    await inspect?.('the build-up')
    await shoot('build-up')
    await page.keyboard.press('Escape')
    await page.waitForFunction(() => !document.querySelector('[data-testid="figure-detail"]'), { timeout: 10_000 })
  }
}
