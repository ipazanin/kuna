/**
 * The Trips screen and a travel order's pages in the one-employee fake, shared by the visual and the touch check. `press`
 * clicks or taps an element handle, and `shoot` takes a screenshot under a name. Each dialog and edit page closes without
 * saving, except where a flow adds an order and deletes it again. A failure throws with what was missing.
 */

import { en as tripsEnglish, hr as tripsCroatian } from '../../src/apps/company/packs/hr-doo/presentation/trips/words.ts'
import { SCREEN_WORDS, dismissToasts, setField, toast, undoIn } from './flowHelpers.mjs'
import { delay, pressSelector } from './pressing.mjs'

const TRIP_WORDS = { en: tripsEnglish, hr: tripsCroatian }

async function shows(page, selector, failure) {
  await page.waitForSelector(selector, { visible: true, timeout: 10_000 }).catch(() => {
    throw new Error(failure)
  })
  // A dialog grows in, and its controls reach their size once it has.
  await delay(400)
}

/** Closes the open dialog with Escape and waits for its overlay to go, which would take the next press. */
async function closeDialog(page) {
  await page.keyboard.press('Escape')
  await page
    .waitForFunction(() => !document.querySelector('[role="dialog"]'), { timeout: 10_000 })
    .catch(() => {
      throw new Error('Escape did not close the dialog')
    })
  await delay(400)
}

async function pressTab(page, press, label) {
  const tab = await page
    .waitForFunction(
      (wanted) => [...document.querySelectorAll('[data-testid="trip-tabs"] [role="tab"]')].find((element) => element.textContent?.trim().startsWith(wanted)) ?? null,
      { timeout: 10_000 },
      label,
    )
    .then((handle) => handle.asElement())
    .catch(() => {
      throw new Error(`no tab "${label}" on the trip's page`)
    })
  await press(tab)
}

/** Waits for an edit page of a travel order to show what `selector` names, at an address that holds `path`. */
async function editPageOpen(page, selector, path, what) {
  await shows(page, selector, `${what} does not open a page with the fields`)
  if (!page.url().includes(path)) throw new Error(`${what} opened ${page.url()}, not ${path}`)
}

/** Presses Cancel on an edit page, saying Leave when it asks about changes not saved. */
async function cancelEditPage(page, press, testId) {
  await pressSelector(page, press, `[data-testid="${testId}-cancel"]`)
  const asked = await page.waitForSelector('[data-testid="edit-page-leave"]', { visible: true, timeout: 1_500 }).catch(() => null)
  if (asked !== null) await press(asked)
  await page
    .waitForFunction((selector) => !document.querySelector(selector), { timeout: 10_000 }, `[data-testid="${testId}-cancel"]`)
    .catch(() => {
      throw new Error(`Cancel did not leave the page of ${testId}`)
    })
  await delay(300)
}

/**
 * The list of 2026 with the order waiting for its settlement, New travel order opening the page that adds one, the Zadar trip's
 * page with its order and Edit opening the order's edit page with Delete, its settlement with its per diems and payout, the
 * settlement's Change opening its edit page, which asks before leaving with a change not saved, the dialogs of a leg and of a
 * new cost on the trip's page, and the London flight's settlement edit page with its take-off and landing filled. Nothing is saved.
 */
export function tripsFlowIn(language) {
  const words = TRIP_WORDS[language]
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await shows(page, '[data-testid="trip-row"][data-trip="3/2026"]', 'the list of 2026 does not show travel order 3/2026')
    const rowsWithTwoLinks = await page.$$eval('[data-testid="trip-row"]', (rows) => rows.filter((row) => row.querySelectorAll('a[href]').length > 1).map((row) => row.dataset.trip))
    if (rowsWithTwoLinks.length > 0) throw new Error(`the rows of travel orders ${rowsWithTwoLinks.join(', ')} hold a second link beside the one that opens the order`)
    await inspect?.('the travel orders of 2026')
    await shoot('trips-list')

    await pressSelector(page, press, '[data-testid="trips-new"]')
    await editPageOpen(page, '[data-testid="trip-order-edit-page"] [data-testid="trip-number"]', '#/company/trip/new', 'New travel order')
    const number = await page.$eval('input[data-testid="trip-number"], [data-testid="trip-number"] input', (input) => input.value).catch(() => '')
    if (!/^\d+\/\d{4}$/.test(number)) throw new Error(`the new order proposes "${number}", not a number of its issue year`)
    await inspect?.('the page that adds a travel order')
    await shoot('trips-new-order')
    await cancelEditPage(page, press, 'trip-order')
    await shows(page, '[data-testid="trip-row"][data-trip="3/2026"]', 'Cancel on the page that adds a travel order did not go back to the list')

    await pressSelector(page, press, '[data-testid="trip-row"][data-trip="3/2026"] td:last-child')
    await shows(page, '[data-testid="trip-order"]', 'a press on the payout of travel order 3/2026 did not open its order')
    if (!page.url().includes('#/company/trip?trip=')) throw new Error(`travel order 3/2026 opened ${page.url()}, not its own page`)
    await page.goBack()
    await shows(page, '[data-testid="trip-row"][data-trip="3/2026"]', 'Back from travel order 3/2026 did not return to the list')

    await pressSelector(page, press, '[data-testid="trip-row"][data-trip="1/2026"] a')
    await shows(page, '[data-testid="trip-order"]', 'travel order 1/2026 did not open on its order')
    if ((await page.$('[data-testid="trip-order"] a[href*="#/company/employee?employee="]')) === null) throw new Error("travel order 1/2026's page does not link its traveller to the employee's page")
    await inspect?.('the order of a trip')
    await shoot('trips-order')

    await pressSelector(page, press, '[data-testid="trip-edit"]')
    await editPageOpen(page, '[data-testid="trip-order-edit-page"] [data-testid="trip-destination"]', '#/company/trip/edit?trip=', "Edit on travel order 1/2026's page")
    if ((await page.$('[data-testid="trip-order-delete"]')) === null) throw new Error("the order's edit page offers no Delete")
    await inspect?.("the order's edit page")
    await shoot('trips-order-edit-page')
    await cancelEditPage(page, press, 'trip-order')
    await shows(page, '[data-testid="trip-order"]', "Cancel on the order's edit page did not go back to the trip's page")

    await pressTab(page, press, words.trip.settlement)
    await shows(page, '[data-testid="trip-per-diems"]', 'the settlement of 1/2026 shows no per diems')
    await shows(page, '[data-testid="trip-payout"]', 'the settlement of 1/2026 shows no payout')
    await inspect?.('the settlement of a trip')
    await shoot('trips-settlement')

    await pressSelector(page, press, '[data-testid="trip-settlement-edit"]')
    await editPageOpen(page, '[data-testid="trip-settlement-edit-page"] [data-testid="trip-left"]', '#/company/trip/settlement?trip=', "The settlement's Change")
    await inspect?.("the settlement's edit page")
    await shoot('trips-settlement-edit-page')
    const clock = await page.$eval('[data-testid="trip-left"]', (field) => ({
      hours: field.querySelector('[data-segment="hour"]') !== null,
      period: field.querySelector('[data-segment="dayPeriod"]') !== null,
    }))
    if (!clock.hours || clock.period) throw new Error("the settlement's Left time is not typed as hours and minutes on a 24-hour clock")
    const unnamedDays = await page.$$eval(
      '[data-testid="trip-settlement-edit-page"] [role="group"]:has([data-segment="day"])',
      (groups) =>
        groups.filter((group) => {
          const ids = group.getAttribute('aria-labelledby')?.split(' ') ?? []
          return ids.map((id) => document.getElementById(id)?.textContent?.trim() ?? '').join('') === ''
        }).length,
    )
    if (unnamedDays > 0) throw new Error(`${unnamedDays} day fields on the settlement's edit page are not named by their field's label`)
    const report = await page.$('[data-testid="trip-report"] textarea, textarea[data-testid="trip-report"]')
    await press(report)
    await page.keyboard.type(' More.')
    await pressSelector(page, press, '[data-testid="details-back"]')
    await shows(page, '[data-testid="edit-page-keep"]', "leaving the settlement's edit page with a change not saved asks nothing")
    await pressSelector(page, press, '[data-testid="edit-page-keep"]')
    if (!page.url().includes('#/company/trip/settlement?trip=')) throw new Error(`Keep editing left the settlement's edit page for ${page.url()}`)
    await cancelEditPage(page, press, 'trip-settlement')
    await shows(page, '[data-testid="trip-per-diems"]', "Leave on the settlement's edit page did not go back to the trip's settlement")

    await pressSelector(page, press, '[data-testid="trip-leg-edit"]')
    await shows(page, '[data-testid="trip-leg-form"]', 'a leg did not open its dialog')
    await inspect?.('the leg dialog')
    await shoot('trips-leg-dialog')
    await closeDialog(page)

    await pressSelector(page, press, '[data-testid="trip-cost-add"]')
    await shows(page, '[data-testid="trip-cost-form"]', 'Add cost did not open its dialog')
    await inspect?.('the cost dialog')
    await shoot('trips-cost-dialog')
    await closeDialog(page)

    await page.evaluate(() => {
      window.location.hash = '#/company/trips'
    })
    await pressSelector(page, press, '[data-testid="trip-row"][data-trip="2/2026"] a')
    await shows(page, '[data-testid="trip-order"]', 'travel order 2/2026 did not open on its order')
    await pressTab(page, press, words.trip.settlement)
    await pressSelector(page, press, '[data-testid="trip-settlement-edit"]')
    await editPageOpen(page, '[data-testid="trip-settlement-edit-page"] [data-testid="trip-border-out"]', '#/company/trip/settlement?trip=', "The London settlement's Change")
    const flight = await page.$eval(
      '[data-testid="trip-settlement-form"]',
      (form, takeOff, landing) => {
        const labels = [...form.querySelectorAll('label')].map((label) => label.textContent?.trim() ?? '')
        const hour = (testId) => form.querySelector(`[data-testid="${testId}"] [data-segment="hour"]`)?.textContent?.trim() ?? ''
        return { takeOff: labels.includes(takeOff), landing: labels.includes(landing), out: hour('trip-border-out'), in: hour('trip-border-in') }
      },
      words.settlementPage.takeOff,
      words.settlementPage.landing,
    )
    if (!flight.takeOff || !flight.landing) throw new Error(`the settlement of a flight abroad does not name its border times ${words.settlementPage.takeOff} and ${words.settlementPage.landing}`)
    if (flight.out !== '07' || flight.in !== '21') throw new Error(`the settlement of a flight abroad shows take-off at hour ${flight.out} and landing at hour ${flight.in}, not 07 and 21`)
    await inspect?.("the settlement's edit page of a flight abroad")
    await shoot('trips-abroad-settlement-edit-page')
    await cancelEditPage(page, press, 'trip-settlement')
  }
}

/**
 * New travel order adds one to Zadar on its add page, which then opens the new order's page in its place with Undo. Edit
 * there opens the order's edit page, whose Delete goes to the list without it, and Undo brings it back.
 */
export function tripAddDeleteFlowIn(language) {
  const words = TRIP_WORDS[language]
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await shows(page, '[data-testid="trips-list"]', 'Trips shows no list of travel orders')
    await pressSelector(page, press, '[data-testid="trips-new"]')
    await editPageOpen(page, '[data-testid="trip-order-edit-page"] [data-testid="trip-destination"]', '#/company/trip/new', 'New travel order')
    const number = await page.$eval('input[data-testid="trip-number"], [data-testid="trip-number"] input', (input) => input.value)
    await setField(await page.$('[data-testid="trip-destination"] input, input[data-testid="trip-destination"]'), 'Zadar')
    await pressSelector(page, press, '[data-testid="trip-order-save"]')
    await toast(page, words.orderPage.added).catch(async (failure) => {
      const refused = await page.$eval('[data-testid="trip-order-refusal"]', (alert) => alert.textContent?.trim() ?? '').catch(() => '')
      throw refused === '' ? failure : new Error(`Add on the page that adds a travel order was refused: ${refused}`)
    })
    await page
      .waitForFunction((title) => document.querySelector('[data-testid="screen-title"]')?.textContent?.trim() === title, { timeout: 10_000 }, words.trip.title(number))
      .catch(() => {
        throw new Error(`Add does not open the page of travel order ${number}`)
      })
    if (!page.url().includes('#/company/trip?trip=')) throw new Error(`Add on the page that adds a travel order went to ${page.url()}, not the new order's page`)
    await inspect?.('the page of a travel order just added')
    await shoot('trips-added')
    await dismissToasts(page)

    const row = `[data-testid="trip-row"][data-trip="${number}"]`
    await pressSelector(page, press, '[data-testid="trip-edit"]')
    await editPageOpen(page, '[data-testid="trip-order-delete"]', '#/company/trip/edit?trip=', "Edit on the new order's page")
    await pressSelector(page, press, '[data-testid="trip-order-delete"]')
    await toast(page, words.orderPage.deleted)
    await shows(page, '[data-testid="trips-list"]', 'Delete on the edit page did not go to the list')
    if (!page.url().includes('#/company/trips')) throw new Error(`Delete on the order's edit page went to ${page.url()}, not the list`)
    if ((await page.$(row)) !== null) throw new Error(`the list still shows travel order ${number} once it is deleted`)
    await undoIn(page, press, SCREEN_WORDS[language])
    await shows(page, row, `Undo of the delete does not bring travel order ${number} back on the list`)
    await dismissToasts(page)
  }
}

/** The overpaid fake's London payout on its trip's Settlement tab before and after a person files it, each showing what it pays outside the travel order. */
export function overpaidFilingFlowIn(language) {
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await shows(page, '[data-testid="trip-bank-outside"]', 'the payout shows nothing outside the travel order')
    await inspect?.('a payout that pays more than its trip')
    await shoot('trips-overpaid-unfiled')

    await pressSelector(page, press, '[data-testid="trip-bank-file"]')
    await page
      .waitForFunction(() => document.querySelector('[data-testid="trip-bank-file"]') === null, { timeout: 10_000 })
      .catch(() => {
        throw new Error('File by the settlement did not file the payout')
      })
    await shows(page, '[data-testid="trip-bank-outside"]', 'the filed payout no longer shows what it pays outside the travel order')
    await inspect?.('a filed payout that pays more than its trip')
    await shoot('trips-overpaid-filed')
  }
}

/**
 * Zadar's order filed on the fake Drive: the fake Picker, the browser's confirm, picks the travel orders folder and then every
 * folder inside it, and the toast names the PDF and the xlsx filed in the folder of 2026.
 */
export function tripDriveFilingFlowIn(language) {
  const words = TRIP_WORDS[language]
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    const asked = []
    const answer = async (dialog) => {
      asked.push(dialog.message())
      await dialog.accept()
    }
    page.on('dialog', answer)
    try {
      await shows(page, '[data-testid="trip-file-drive"]', 'the order of 1/2026 offers no Save to Drive')
      await inspect?.('the order with Save to Drive')
      await shoot('trips-drive-button')
      await pressSelector(page, press, '[data-testid="trip-file-drive"]')
      // Node joins a list in English whatever the words, so the toast is matched by the words around one file and by both files.
      const files = ['putni-nalog-1-2026.pdf', 'putni-nalog-1-2026.xlsx']
      const wanted = [...words.downloads.filed([files[0]]).split(files[0]), ...files]
      await page
        .waitForFunction((parts) => parts.every((part) => document.body.innerText.includes(part)), { timeout: 20_000 }, wanted)
        .catch(() => {
          throw new Error(`Save to Drive did not say ${wanted.map((part) => `"${part}"`).join(', ')}. The Picker asked: ${asked.join(' | ')}`)
        })
      if (!asked.some((message) => message.includes(words.downloads.pickFolder))) throw new Error('Save to Drive did not ask for the travel orders folder')
      await delay(400)
      await inspect?.('the order filed on Drive')
      await shoot('trips-drive-filed')
    } finally {
      page.off('dialog', answer)
    }
  }
}

export const tripsFlow = tripsFlowIn('en')
