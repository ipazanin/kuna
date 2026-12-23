/**
 * Spending's flows that the visual and the touch check share: entries, splits, shared costs, accounts, links, payees
 * and shortcuts. `press` clicks or taps an element handle, and `shoot` takes a screenshot under a name. Each flow starts
 * on its screen and leaves the workbook as it found it. A failure throws with what was missing.
 */

import { en as writesEnglish, hr as writesCroatian } from '../../src/shared/storage/presentation/words.ts'
import { en as quickAddEnglish, hr as quickAddCroatian } from '../../src/apps/spending/shortcuts/presentation/words.ts'
import { en as uiEnglish, hr as uiCroatian } from '../../src/shared/ui/words.ts'
import { en as spendingEnglish, hr as spendingCroatian } from '../../src/apps/spending/words.ts'
import { en as spendingPayeesEnglish, hr as spendingPayeesCroatian } from '../../src/apps/spending/payees/presentation/words.ts'
import { addDays, parseCivilDate } from '../../src/shared/calendar/civilDate.ts'
import { dayLabel } from '../../src/shared/calendar/dayLabel.ts'
import { monthOf } from '../../src/shared/calendar/monthKey.ts'
import { MADE_UP_ANTHROPIC_KEY } from './chatFlows.mjs'
import { delay, pressSelector, typeDay } from './pressing.mjs'
import { en as sharedCostEnglish, hr as sharedCostCroatian } from '../../src/apps/spending/sharedCosts/presentation/words.ts'
import {
  SCREEN_WORDS,
  SPENDING_ENTRY_EDIT_PAGE,
  TOAST,
  choose,
  chooseStartingWith,
  dialogGone,
  dismissToasts,
  elementSays,
  cancelEntryEdit,
  entryEditDone,
  fill,
  focusIsIn,
  goTo,
  goToRoute,
  pickLabel,
  pressButton,
  scrollIntoDialogView,
  shootAt,
  toast,
  undoIn,
  waitForTextIn,
  editOpenedEntry,
  SPENDING_ENTRY_PAGE,
} from './flowHelpers.mjs'
import { SAMPLE_DAY } from './pageClock.mjs'

/** The labels the Entries row of this payee and amount names in its caption, or blank. */
export async function rowLabels(page, title, cents) {
  return page.$$eval(
    SPENDING_ROW,
    (rows, wanted, amount) =>
      rows
        .find((row) => row.dataset.amount === String(amount) && row.textContent?.includes(wanted))
        ?.querySelector('[data-testid="spending-row-labels"]')
        ?.textContent?.trim() ?? '',
    title,
    cents,
  )
}

/**
 * On the receipts Spending file's Entries: the receipt's groceries line, whose labels fold behind More while it holds none, opened and
 * labelled Garden on the entry's edit page while its other line keeps New flat in sight, and a new entry given a label typed into its
 * labels field, each saved and undone.
 */
export function spendingEntryLabelsFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const { edit } = words.spendingEntries
  const garden = language === 'en' ? 'Garden' : 'Vrt'
  const flat = language === 'en' ? 'New flat' : 'Novi stan'
  const typed = language === 'en' ? 'Weekend away' : 'Vikend'
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await openSpendingRow(page, press, 'Corner market', -6120)
    const lines = await page.$$('[data-testid="spending-entry-lines"] [data-testid="split-part"]')
    if (lines.length !== 2) throw new Error(`the edit page of the receipt's entry shows ${lines.length} lines, not its two`)
    const shownLabels = await page.$$('[data-testid="spending-entry-part-labels"]')
    if (shownLabels.length !== 1) throw new Error(`the edit page of the receipt's entry shows ${shownLabels.length} labels fields, not only the one of the line that holds a label`)
    if ((await page.$$(`${SPENDING_ENTRY_EDIT_PAGE} [data-testid="spending-entry-labels"]`)).length > 0) throw new Error('a split entry shows a labels field for the whole entry beside its parts')
    const held = await lines[1].$eval('[data-testid="spending-entry-part-labels"]', (element) => element.textContent ?? '').catch(() => '')
    if (!held.includes(flat)) throw new Error(`the receipt's second line shows "${held.trim()}" in its labels field, not its label ${flat}`)
    if ((await lines[1].$('[data-testid="split-part-more"]')) !== null) throw new Error("the receipt's second line folds its labels behind More though it holds one")
    const more = await lines[0].$('[data-testid="split-part-more"]')
    if (more === null || (await more.evaluate((button) => button.getAttribute('aria-expanded'))) !== 'false')
      throw new Error("the receipt's first line, which holds no label, does not fold its labels behind More")
    await shootAt(page, shoot, lines[0], 'spending-entry-part-labels', {
      inspected: () => inspect?.("the edit page of a receipt's row, the first line's labels folded behind More and the labelled line's open"),
    })
    await more.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await press(more)
    const opened = await lines[0].waitForSelector('[data-testid="spending-entry-part-labels"]', { visible: true, timeout: 5_000 }).catch(() => {
      throw new Error("More shows no labels field on the receipt's first line")
    })
    if ((await more.evaluate((button) => button.getAttribute('aria-expanded'))) !== 'true') throw new Error('More does not say it is open once pressed')
    await pickLabel(page, press, opened, garden, false)
    await delay(300)
    await inspect?.("a receipt line labelled on the entry's edit page")
    await shoot('spending-entry-part-labelled')
    await pressSelector(page, press, '[data-testid="spending-entry-save"]')
    await toast(page, edit.saved)
    await entryEditDone(page)
    const labelled = await rowLabels(page, 'Corner market', -6120)
    if (!labelled.includes(garden) || !labelled.includes(flat)) throw new Error(`the receipt's row names "${labelled}", not ${garden} and ${flat}`)
    await undoIn(page, press, words)
    if ((await rowLabels(page, 'Corner market', -6120)).includes(garden)) throw new Error(`Undo left ${garden} on the receipt's row`)
    await dismissToasts(page)

    await typeMoneyOut(page, press, words)
    const whole = await page.$$(`${SPENDING_ENTRY_EDIT_PAGE} [data-testid="spending-entry-labels"]`)
    if (whole.length !== 1) throw new Error(`a new entry shows ${whole.length} labels fields, not one`)
    await pickLabel(page, press, whole[0], typed, true)
    await delay(300)
    await inspect?.('a new entry with a label typed into its labels field')
    await shoot('spending-entry-labels')
    await pressSelector(page, press, '[data-testid="spending-entry-save"]')
    await toast(page, edit.added)
    if (!(await rowLabels(page, SPENDING_PAYEE, -2500)).includes(typed)) throw new Error(`the new entry's row does not name ${typed}`)
    await undoIn(page, press, words)
    await spendingRowShown(page, SPENDING_PAYEE, -2500, false)
    await dismissToasts(page)
  }
}

/** The payee the Spending flows type, as anyone might. */
export const SPENDING_PAYEE = 'Bakery by the port'

export const SPENDING_ROW = '[data-testid="spending-row"]'

/** Taps an amount field, checks it opens the phone's number pad, and types the amount over what it holds. */
export async function typeAmount(page, press, testId, amount) {
  const field = await pressSelector(page, press, `[data-testid="${testId}"]`)
  const pad = await field.evaluate((element) => element.getAttribute('inputmode'))
  if (pad !== 'decimal') throw new Error(`${testId} opens no number pad on a phone, its inputmode is ${pad}`)
  await field.evaluate((element) => element.select())
  await page.keyboard.type(amount)
}

/** Waits until Transactions lists a row reading `title` with this amount in cents, or until it no longer does. */
export async function spendingRowShown(page, title, cents, shown) {
  await page
    .waitForFunction(
      (selector, wanted, amount, expected) => [...document.querySelectorAll(selector)].some((row) => row.dataset.amount === String(amount) && row.textContent?.includes(wanted)) === expected,
      { timeout: 10_000 },
      SPENDING_ROW,
      title,
      cents,
      shown,
    )
    .catch(() => {
      throw new Error(shown ? `Transactions lists no "${title}" row of ${cents} cents` : `Transactions still lists the "${title}" row of ${cents} cents`)
    })
}

/** Taps the row reading `title` with this amount in cents on Entries, and opens its dialog through Edit on the entry's page. */
export async function openSpendingRow(page, press, title, cents) {
  const row = await page
    .waitForFunction(
      (selector, wanted, amount) => [...document.querySelectorAll(selector)].find((element) => element.dataset.amount === String(amount) && element.textContent?.includes(wanted)) ?? null,
      { timeout: 10_000 },
      SPENDING_ROW,
      title,
      cents,
    )
    .then((handle) => handle.asElement())
  await row.evaluate((element) => element.scrollIntoView({ block: 'center' }))
  await delay(200)
  await press(row)
  await editOpenedEntry(page, press, cents)
}

/** Opens a new entry on Transactions and picks its kind by the label of its button. */
export async function newSpendingEntry(page, press, words, kind) {
  await pressSelector(page, press, '[data-testid="spending-add-entry"]')
  await page.waitForSelector(SPENDING_ENTRY_EDIT_PAGE, { visible: true, timeout: 10_000 })
  await delay(300)
  await pressButton(page, press, '[data-testid="spending-entry-kind"] button', words.spendingEntries.edit.kinds[kind])
}

/** Money out of 25 on Groceries to the checks' payee, typed into a new entry. */
async function typeMoneyOut(page, press, words) {
  await newSpendingEntry(page, press, words, 'out')
  await typeMoneyOutFields(page, press, words)
}

async function typeMoneyOutFields(page, press, words) {
  await typeAmount(page, press, 'spending-entry-amount', '25')
  await choose(page, press, await page.$('[data-testid="spending-entry-category"]'), words.spendingStarter.Groceries)
  await fill(page, 'spending-entry-payee', SPENDING_PAYEE)
}

/** A move of 100 euros from OTP current that reaches Revolut USD as 108 dollars, typed into a new entry. */
async function typeTransfer(page, press, words) {
  await newSpendingEntry(page, press, words, 'transfer')
  await typeAmount(page, press, 'spending-entry-amount', '100')
  await chooseStartingWith(page, press, '[data-testid="spending-entry-account"]', 'OTP current')
  await chooseStartingWith(page, press, '[data-testid="spending-entry-to-account"]', 'Revolut USD')
  await typeAmount(page, press, 'spending-entry-to-amount', '108')
}

export async function saveSpendingEntry(page, press, title) {
  await pressSelector(page, press, '[data-testid="spending-entry-save"]')
  await toast(page, title)
  await entryEditDone(page)
}

/** What the sample Spending file's entry edit page lists for `ex`: the text as typed, then the known payees most recently paid first. */
const SPENDING_PAYEES_EX = ['ex', 'Example Studio d.o.o.', 'Example Broker', 'Example Bank']

/** The payee options the open list shows, once it shows `count` of them. */
async function payeeOptions(page, count) {
  return page
    .waitForFunction(
      (wanted) => {
        const shown = [...document.querySelectorAll('[role="listbox"] [role="option"]')].map((option) => option.textContent?.trim() ?? '')
        return shown.length === wanted ? shown : null
      },
      { timeout: 5_000 },
      count,
    )
    .then((handle) => handle.jsonValue())
    .catch(() => {
      throw new Error(`the payee field lists no ${count} known payees`)
    })
}

/** Types into the payee field of the entry's edit page from blank, key by key as a person does, which opens the list of known payees. */
export async function typePayee(page, press, text) {
  const field = await pressSelector(page, press, '[data-testid="spending-entry-payee"]')
  await field.evaluate((element) => element.select())
  await page.keyboard.type(text)
  return field
}

async function payeeTyped(field, wanted, after) {
  const shown = await field.evaluate((element) => element.value)
  if (shown !== wanted) throw new Error(`${after} left "${shown}" in the payee field, not "${wanted}"`)
}

export async function payeeListGone(page) {
  await page
    .waitForFunction(() => !document.querySelector('[role="listbox"]'), { timeout: 5_000 })
    .catch(() => {
      throw new Error('the payee list stays open')
    })
}

/** The parts an entry is split into on its edit page. */
const SPENDING_SPLIT_PARTS = '[data-testid="spending-entry-split-parts"]'

/** The part at `place` of the split on the entry's edit page, from 0. */
async function splitPart(page, place) {
  const parts = await page.$$(`${SPENDING_SPLIT_PARTS} [data-testid="split-part"]`)
  const part = parts[place]
  if (part === undefined) throw new Error(`the split has no part ${place + 1}`)
  return part
}

async function typePartAmount(page, press, place, amount) {
  const field = await (await splitPart(page, place)).$('[data-testid="split-part-amount"]')
  if (field === null) throw new Error(`part ${place + 1} of the split has no amount to type`)
  const pad = await field.evaluate((element) => element.getAttribute('inputmode'))
  if (pad !== 'decimal') throw new Error(`the amount of part ${place + 1} opens no number pad on a phone, its inputmode is ${pad}`)
  await field.evaluate((element) => element.scrollIntoView({ block: 'center' }))
  await press(field)
  await field.evaluate((element) => element.select())
  await page.keyboard.type(amount)
}

async function choosePartCategory(page, press, place, name) {
  const picker = await (await splitPart(page, place)).$('[data-testid="split-part-category"]')
  if (picker === null) throw new Error(`part ${place + 1} of the split has no category to pick`)
  await choose(page, press, picker, name)
}

/**
 * Fails unless Save on an entry whose part 3 has no category kept the edit page open and put the category error under part 3's
 * Category. Where a part lays its Amount beside its Category, the two labels must share a top line while the error shows.
 */
async function categoryErrorOnPart(page, press, place, words, ui) {
  await pressSelector(page, press, '[data-testid="spending-entry-save"]')
  const part = await splitPart(page, place)
  const message = words.spendingEntries.split.refusals['unknown-category']
  await page
    .waitForFunction((element, wanted) => element.textContent?.includes(wanted) ?? false, { timeout: 5_000 }, part, message)
    .catch(() => {
      throw new Error(`Save before part ${place + 1} has a category does not say "${message}" on that part`)
    })
  if ((await page.$(SPENDING_ENTRY_EDIT_PAGE)) === null) throw new Error('Save with a part without a category left the entry edit page')
  const tops = await part.evaluate(
    (element, labels) => labels.map((text) => [...element.querySelectorAll('label')].find((label) => label.textContent?.trim() === text)?.getBoundingClientRect().top ?? null),
    [ui.split.amount, ui.split.category],
  )
  if (tops.includes(null)) throw new Error(`part ${place + 1} shows no ${ui.split.amount} or ${ui.split.category} label`)
  const sideBySide = await page.evaluate(() => window.innerWidth >= 640)
  if (sideBySide && Math.abs(tops[0] - tops[1]) > 1)
    throw new Error(`with the category error showing, part ${place + 1}'s ${ui.split.amount} label sits ${Math.abs(tops[0] - tops[1])} px from its ${ui.split.category} label`)
}

/**
 * On the sample Spending file's Transactions: the Corner market row of this month split by hand into three parts, one of
 * them For the company, one the rest and one given a label typed on the entry's edit page, lands as three parts on the row with
 * that label in one Save. Its edit page then opens on the same parts to type, and Remove the split, with a part typed, asks
 * first, Keep editing keeps the parts, and once agreed to it takes them off until Undo brings
 * them back. A part's amount typed there moves the entry's amount with it, and the parts open again with the whole following them.
 */
export function spendingSplitFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const { split } = words.spendingEntries
  const starter = words.spendingStarter
  const treat = language === 'en' ? 'Birthday treat' : 'Rođendanska čast'
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await openSpendingRow(page, press, 'Corner market', -4530)
    await page.waitForSelector(SPENDING_ENTRY_EDIT_PAGE, { visible: true, timeout: 10_000 })
    await pressSelector(page, press, '[data-testid="spending-entry-split"]')
    await page.waitForSelector(SPENDING_SPLIT_PARTS, { visible: true, timeout: 10_000 })
    if ((await page.$(`${SPENDING_SPLIT_PARTS} [data-testid="split-two-parts"]`)) === null) throw new Error('a split of two parts says nowhere on screen why a part cannot be removed')
    await typePartAmount(page, press, 0, '20')
    await choosePartCategory(page, press, 1, starter['Eating out'])
    const labels = await (await splitPart(page, 1)).$('[data-testid="split-part-labels"]')
    if (labels === null) throw new Error('part 2 of the split has no labels field')
    await pickLabel(page, press, labels, treat, true)
    await page.waitForSelector(SPENDING_SPLIT_PARTS, { visible: true, timeout: 2_000 }).catch(() => {
      throw new Error('Escape on the labels list took the split off the page')
    })
    await pressSelector(page, press, '[data-testid="split-add-part"]')
    if ((await page.$(`${SPENDING_SPLIT_PARTS} [data-testid="split-two-parts"]`)) !== null) throw new Error('a split of three parts still says a split keeps at least two parts')
    await typePartAmount(page, press, 2, '15.3')
    await categoryErrorOnPart(page, press, 2, words, language === 'en' ? uiEnglish : uiCroatian)
    await choosePartCategory(page, press, 2, starter['For the company'])
    await page
      .waitForFunction((selector) => document.querySelector(selector)?.textContent?.includes('10') ?? false, { timeout: 5_000 }, '[data-testid="split-rest"]')
      .catch(() => {
        throw new Error('the rest does not show what the other parts leave')
      })
    await delay(300)
    await inspect?.('the split of an entry into three parts')
    await shoot('spending-split')

    await pressSelector(page, press, '[data-testid="spending-entry-save"]')
    await toast(page, words.spendingEntries.edit.saved)
    await entryEditDone(page)
    await dismissToasts(page)
    await rowLinesAre(page, 'Corner market', -4530, 3)
    if (!(await rowLabels(page, 'Corner market', -4530)).includes(treat)) throw new Error(`the split row does not name ${treat}, the label typed on its part`)
    await inspect?.('Transactions with the entry split by hand')
    await shoot('spending-split-done')

    await openSpendingRow(page, press, 'Corner market', -4530)
    await page.waitForSelector('[data-testid="spending-entry-remove-split"]', { visible: true, timeout: 10_000 })
    if (await page.$('[data-testid="spending-entry-remove-receipt"]')) throw new Error('a row split by hand offers to remove a receipt')
    if (!(await page.$eval('[data-testid="spending-entry-amount"] input, input[data-testid="spending-entry-amount"]', (input) => input.disabled))) throw new Error('a split row lets its amount change')
    const accountReason = await page.$eval('[data-testid="spending-entry-account"]', (select) => {
      const note = document.getElementById(select.getAttribute('aria-describedby') ?? '')
      return note?.dataset.testid === 'spending-entry-account-split' ? (note.textContent ?? '') : ''
    })
    if (accountReason !== words.spendingEntries.edit.splitKeepsAccount) throw new Error("a split row's account is off with no line under it, tied to it, saying why")
    await delay(300)
    await inspect?.("the entry's edit page of a row split by hand")
    await shoot('spending-split-entry')
    await typePartAmount(page, press, 0, '21')
    await pressSelector(page, press, '[data-testid="spending-entry-remove-split"]')
    const asked = await page.waitForSelector('[data-testid="edit-page-leave"]', { visible: true, timeout: 5_000 }).catch(() => {
      throw new Error('Remove the split drops a part typed on the page without asking first')
    })
    const confirm = await asked.evaluate((button) => button.textContent?.trim() ?? '')
    if (confirm !== split.remove) throw new Error(`the ask before Remove the split confirms with "${confirm}", not "${split.remove}"`)
    await delay(300)
    await inspect?.('Remove the split asking first, with a part typed')
    await shoot('spending-split-remove-ask')
    await pressSelector(page, press, '[data-testid="edit-page-keep"]')
    await dialogGone(page, '[data-testid="edit-page-keep"]')
    if ((await page.$(SPENDING_SPLIT_PARTS)) === null) throw new Error('Keep editing in the ask before Remove the split left the page')
    await pressSelector(page, press, '[data-testid="spending-entry-remove-split"]')
    await pressSelector(page, press, '[data-testid="edit-page-leave"]')
    await toast(page, split.removed)
    await entryEditDone(page)
    await rowLinesAre(page, 'Corner market', -4530, 0)
    await undoIn(page, press, words)
    await rowLinesAre(page, 'Corner market', -4530, 3)
    await dismissToasts(page)

    await openSpendingRow(page, press, 'Corner market', -4530)
    await page.waitForSelector(SPENDING_SPLIT_PARTS, { visible: true, timeout: 10_000 })
    if ((await page.$('[data-testid="spending-entry-change-split"]')) !== null) throw new Error('an entry split by hand still asks for Change the split before its parts can be typed')
    await typePartAmount(page, press, 0, '21')
    const total = language === 'en' ? '46.30' : '46,30'
    await page
      .waitForFunction((wanted) => document.querySelector('input[data-testid="spending-entry-amount"]')?.value === wanted, { timeout: 5_000 }, total)
      .catch(() => {
        throw new Error(`the entry's amount does not follow its part typed to 21, as ${total}`)
      })
    await delay(300)
    await inspect?.('a part of an entry split by hand changed, its total following')
    await shoot('spending-split-part-amount')
    await pressSelector(page, press, '[data-testid="spending-entry-save"]')
    await toast(page, words.spendingEntries.edit.saved)
    await entryEditDone(page)
    await rowLinesAre(page, 'Corner market', -4630, 3)
    await dismissToasts(page)

    await openSpendingRow(page, press, 'Corner market', -4630)
    await waitForTextIn(page, `${SPENDING_SPLIT_PARTS} [data-testid="split-whole"]`, total)
    if ((await page.$(`${SPENDING_SPLIT_PARTS} [data-testid="split-rest"]`)) !== null) throw new Error('changing the split of an entry typed by hand still gives one part the rest')
    await delay(300)
    await inspect?.('the split of an entry typed by hand, its whole following its parts')
    await shoot('spending-split-follows')
  }
}

/**
 * On the people Spending file's Entries: Half and half splits this month's Corner market row in two under its category, the
 * first part taking the odd cent and part 2's Counts under open, which Ana Horvat is picked for. The row then reads
 * "Corner market · Ana Horvat" with a part line under her, its edit page shows each part's Counts under, and Remove the split takes the parts off.
 */
export function spendingHalfAndHalfFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const { split } = words.spendingEntries
  const ana = 'Ana Horvat'
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await openSpendingRow(page, press, 'Corner market', -4530)
    const folded = await page.$$(`${SPENDING_ENTRY_EDIT_PAGE} [data-testid="counts-under"][data-folded="true"]`)
    if (folded.length !== 1) throw new Error("the entry's edit page shows no folded Counts under beside the category of an entry not split")
    await pressSelector(page, press, '[data-testid="spending-entry-split"]')
    await page.waitForSelector(SPENDING_SPLIT_PARTS, { visible: true, timeout: 10_000 })
    await pressSelector(page, press, '[data-testid="split-half-and-half"]')
    await delay(300)
    const parts = await page.$$(`${SPENDING_SPLIT_PARTS} [data-testid="split-part"]`)
    if (parts.length !== 2) throw new Error(`Half and half left ${parts.length} parts, not two`)
    const first = await parts[0].$eval('[data-testid="split-part-amount"] input, input[data-testid="split-part-amount"]', (input) => input.value)
    if (!first.includes('22') || !first.includes('65')) throw new Error(`Half and half gave part 1 "${first}", not 22.65 with the odd cent`)
    if ((await parts[0].$('[data-testid="counts-under"][data-folded="true"]')) === null) throw new Error("part 1 of Half and half does not count under the entry's payee, folded")
    const picker = await parts[1].$('[data-testid="counts-under-pick"]')
    if (picker === null) throw new Error("Half and half leaves part 2's Counts under folded")
    await inspect?.("Half and half, part 2's Counts under open")
    await shoot('spending-half-and-half')
    await choose(page, press, picker, ana)
    await delay(300)
    await inspect?.('part 2 of Half and half counting under Ana Horvat')
    await shoot('spending-half-and-half-picked')
    await pressSelector(page, press, '[data-testid="spending-entry-save"]')
    await toast(page, words.spendingEntries.edit.saved)
    await entryEditDone(page)
    await dismissToasts(page)
    await rowLinesAre(page, `Corner market · ${ana}`, -4530, 2)
    await inspect?.('Entries with a part counting under Ana Horvat')
    await shoot('spending-half-and-half-done')

    await openSpendingRow(page, press, `Corner market · ${ana}`, -4530)
    await page.waitForSelector(SPENDING_SPLIT_PARTS, { visible: true, timeout: 10_000 })
    const lineFields = await page.$$(`${SPENDING_SPLIT_PARTS} [data-testid="split-part"] [data-testid="counts-under"]`)
    if (lineFields.length !== 2) throw new Error(`the split entry's edit page shows ${lineFields.length} Counts under fields, not one per part`)
    await delay(300)
    await inspect?.("the edit page of the split entry, each part's Counts under")
    await shoot('spending-half-and-half-entry')
    await pressSelector(page, press, '[data-testid="spending-entry-remove-split"]')
    await toast(page, split.removed)
    await entryEditDone(page)
    await rowLinesAre(page, 'Corner market', -4530, 0)
    await dismissToasts(page)
  }
}

const SHARED_COST_PAGE = '[data-testid="spending-shared-cost-page"]'
const SHARED_COST_EDIT_PAGE = '[data-testid="spending-shared-cost-edit-page"]'

/** Opens the page of the one shared cost on Entries from its row, and fails unless the row links there. */
async function openSharedCostPage(page, press) {
  await pressSelector(page, press, '[data-testid="spending-shared-cost-open"] a')
  await page.waitForSelector(`${SHARED_COST_PAGE} [data-testid="spending-shared-cost-page-edit"]`, { visible: true, timeout: 10_000 }).catch(() => {
    throw new Error("a shared cost's row on Entries opened no page of the shared cost")
  })
  if (!page.url().includes('#/spending/shared-cost?cost=')) throw new Error(`a shared cost's row opened ${page.url()}, not its page`)
  await delay(300)
}

/** Opens the edit page of the shared cost whose page is on screen from its Edit. */
async function editSharedCostPage(page, press) {
  await pressSelector(page, press, `${SHARED_COST_PAGE} [data-testid="spending-shared-cost-page-edit"]`)
  await page.waitForSelector(`${SHARED_COST_EDIT_PAGE} [data-testid="spending-shared-cost-day"]`, { visible: true, timeout: 10_000 }).catch(() => {
    throw new Error("Edit on a shared cost's page opened no page to edit it")
  })
  if (!page.url().includes('#/spending/shared-cost/edit?cost=')) throw new Error(`Edit on a shared cost's page opened ${page.url()}, not its edit page`)
  await delay(300)
}

/** Waits for Entries' list after a shared cost's page or edit page left for it. */
async function backOnEntries(page) {
  await page.waitForSelector('[data-testid="spending-transactions-list"]', { visible: true, timeout: 10_000 }).catch(() => {
    throw new Error(`the shared cost's page left for ${page.url()}, not Entries`)
  })
  await delay(300)
}

/**
 * Presses Make a shared cost or Add to a shared cost in Entries' selection bar. Below 640 px, while the books hold a shared cost
 * to add to, both sit in one labelled Shared cost menu. Otherwise each is a button with its label.
 */
async function pressSharedCostAction(page, press, shared, action, { anyShared, shoot }) {
  const label = action === 'make' ? shared.make : shared.join.action
  if (!anyShared || !(await page.evaluate(() => window.innerWidth < 640))) {
    const button = await pressSelector(page, press, `[data-testid="${action === 'make' ? 'spending-selection-shared-cost' : 'spending-selection-join-shared-cost'}"]`)
    const named = await button.evaluate((element) => element.textContent?.trim() ?? '')
    if (named !== label) throw new Error(`the selection bar's ${label} button reads "${named}", not its label`)
    return
  }
  const menu = await pressSelector(page, press, '[data-testid="spending-selection-shared-cost-menu"]')
  const named = await menu.evaluate((element) => element.textContent?.trim() ?? '')
  if (named !== shared.menu) throw new Error(`the phone's shared cost menu reads "${named}", not "${shared.menu}"`)
  const choice = await page
    .waitForFunction(
      (text) => [...document.querySelectorAll('[role="menuitem"]')].find((item) => item.textContent?.trim() === text && item.getClientRects().length > 0) ?? null,
      { timeout: 5_000 },
      label,
    )
    .then((handle) => handle.asElement())
    .catch(() => {
      throw new Error(`the Shared cost menu offers no "${label}"`)
    })
  await delay(300)
  await shoot?.()
  await press(choice)
}

/** Opens the page that makes a shared cost of the entries picked on Entries, and fails unless who it counts under shows open. */
async function makeSharedCostPage(page, press, shared, anyShared) {
  await pressSharedCostAction(page, press, shared, 'make', { anyShared })
  await page.waitForSelector(`${SHARED_COST_EDIT_PAGE} [data-testid="spending-shared-cost-category"]`, { visible: true, timeout: 10_000 }).catch(() => {
    throw new Error('Make a shared cost opened no page to make one')
  })
  if (!page.url().includes('#/spending/shared-cost/new?entries=')) throw new Error(`Make a shared cost opened ${page.url()}, not the page that makes one`)
  await delay(300)
  if (!(await page.$(`${SHARED_COST_EDIT_PAGE} [data-testid="counts-under-pick"]`))) throw new Error('making a shared cost folds who it counts under, though that names it')
}

/** Picks the first `count` money-out entries on Entries while it is picking. */
async function pickMoneyOut(page, press, count) {
  const out = []
  for (const candidate of await page.$$(SPENDING_ROW)) {
    if (Number(await candidate.evaluate((element) => element.dataset.amount)) < 0) out.push(candidate)
    if (out.length === count) break
  }
  if (out.length < count) throw new Error(`Entries shows fewer than ${count} money-out entries to pick`)
  for (const picked of out) {
    await picked.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await press(picked)
    await delay(150)
  }
}

/**
 * On the sample Spending file's Entries of last month: the gift for Ana shows as one shared cost with its five entries under it,
 * Petra's repayment from this month among them. Its row opens its page, which lists the five with what each brings. Its edit page,
 * like the page that makes a shared cost, shows who it counts under open, and Settled marks it. Add entries on its page opens
 * Entries picking, and the money-out entry picked joins it, goes back to its page and opens it again, which Undo takes back. On
 * Entries the settled gift shows Settled, and Add to a shared cost, which a phone keeps with Make a shared cost in one labelled
 * Shared cost menu, lists it as settled, joins a picked entry and opens it again.
 * An entry's category picker offers it under Shared costs. Two money-out entries picked with Select, while the shared cost shows a
 * dashed box, then make a shared cost of their own on its page, which Undo takes back too. Delete on the edit page sends the gift's
 * entries to To review, leaves for Entries of its month, and Undo brings it back. Once deleted for good and a new one made, the
 * only one not settled, To review offers Petra's repayment to it and Put it in joins it.
 */
export function spendingSharedCostFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const shared = language === 'en' ? sharedCostEnglish : sharedCostCroatian
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    const sharedRows = async () => (await page.$$('[data-testid="spending-shared-cost"]')).length
    await page.evaluate(() => {
      const now = new Date()
      const back = new Date(now.getFullYear(), now.getMonth() - 1, 1)
      location.hash = `#/spending/transactions?month=${back.getFullYear()}-${String(back.getMonth() + 1).padStart(2, '0')}`
    })
    const row = await page.waitForSelector('[data-testid="spending-shared-cost"]', { visible: true, timeout: 10_000 })
    const members = await row.$$('[data-testid="spending-shared-cost-member"]')
    if (members.length !== 5) throw new Error(`the gift for Ana lists ${members.length} entries under it, not five`)
    if (!(await row.evaluate((element) => element.textContent ?? '')).includes('Petra')) throw new Error("the gift for Ana does not list Petra's repayment from this month under it")
    await shootAt(page, shoot, row, 'spending-shared-cost', { inspected: () => inspect?.('a shared cost on Entries with its entries under it') })

    await openSharedCostPage(page, press)
    const listed = (await page.$$(`${SHARED_COST_PAGE} [data-testid="spending-shared-cost-entry"]`)).length
    if (listed !== 5) throw new Error(`the page of the gift for Ana lists ${listed} entries, not five`)
    await inspect?.("a shared cost's page")
    await shoot('spending-shared-cost-page')
    await editSharedCostPage(page, press)
    if (!(await page.$(`${SHARED_COST_EDIT_PAGE} [data-testid="counts-under-pick"]`))) throw new Error("the shared cost's edit page folds who it counts under, though that names it")
    await inspect?.("the shared cost's edit page")
    await shoot('spending-shared-cost-edit')
    await pressSelector(page, press, '[data-testid="spending-shared-cost-settled"]')
    await pressSelector(page, press, '[data-testid="spending-shared-cost-save"]')
    await toast(page, shared.edit.saved)
    await page.waitForSelector(`${SHARED_COST_PAGE} [data-testid="spending-shared-cost-page-edit"]`, { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error("Save on a shared cost's edit page did not go back to its page")
    })
    await dismissToasts(page)

    const pageEntries = async () => (await page.$$(`${SHARED_COST_PAGE} [data-testid="spending-shared-cost-entry"]`)).length
    const pageSettled = () => page.$eval(SHARED_COST_PAGE, (element, settled) => (element.textContent ?? '').includes(settled), shared.page.settledYes)
    await pressSelector(page, press, `${SHARED_COST_PAGE} [data-testid="spending-shared-cost-page-add"]`)
    await page.waitForSelector('[data-testid="spending-selection-join"]', { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error("Add entries on a shared cost's page opened no picking on Entries")
    })
    if (!page.url().includes('join=')) throw new Error(`Add entries on a shared cost's page opened ${page.url()}, not Entries picking for it`)
    await pickMoneyOut(page, press, 1)
    await inspect?.("Entries picking an entry to join a settled shared cost from its page's Add entries")
    await shootAt(page, shoot, '[data-testid="selection-bar"]', 'spending-shared-cost-join-bar')
    await pressSelector(page, press, '[data-testid="spending-selection-join"]')
    await toast(page, shared.joined)
    await page.waitForSelector(`${SHARED_COST_PAGE} [data-testid="spending-shared-cost-page-edit"]`, { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error(`joining from Add entries went to ${page.url()}, not back to the shared cost's page`)
    })
    await delay(300)
    if ((await pageEntries()) !== 6) throw new Error(`the shared cost's page lists ${await pageEntries()} entries after one joined, not six`)
    if (await pageSettled()) throw new Error('a settled shared cost stayed settled once an entry joined it')
    await inspect?.("a settled shared cost's page, open again after an entry joined it")
    await shoot('spending-shared-cost-reopened')
    await undoIn(page, press, words)
    await page
      .waitForFunction((selector) => document.querySelectorAll(selector).length === 5, { timeout: 5_000 }, `${SHARED_COST_PAGE} [data-testid="spending-shared-cost-entry"]`)
      .catch(() => {
        throw new Error('Undo did not take the joined entry out of the shared cost again')
      })
    if (!(await pageSettled())) throw new Error('Undo of a join did not settle the shared cost again')
    await dismissToasts(page)

    await page.evaluate(() => {
      const now = new Date()
      const back = new Date(now.getFullYear(), now.getMonth() - 1, 1)
      location.hash = `#/spending/transactions?month=${back.getFullYear()}-${String(back.getMonth() + 1).padStart(2, '0')}`
    })
    await backOnEntries(page)
    await page.waitForSelector('[data-testid="spending-shared-cost"] [data-testid="spending-shared-cost-settled"]', { visible: true, timeout: 5_000 })
    await pressSelector(page, press, '[data-testid="spending-select"]')
    await pickMoneyOut(page, press, 1)
    await pressSharedCostAction(page, press, shared, 'join', { anyShared: true, shoot: () => shoot('spending-shared-cost-menu') })
    const choice = await page.waitForSelector('[data-testid="spending-shared-cost-join-choice"]', { visible: true, timeout: 5_000 }).catch(() => {
      throw new Error('Add to a shared cost on Entries listed no shared cost')
    })
    if (!(await choice.evaluate((element) => element.textContent ?? '')).includes(shared.row.settled)) throw new Error('Add to a shared cost does not mark the settled gift as settled')
    await delay(300)
    await inspect?.('Add to a shared cost on Entries, listing a settled shared cost')
    await shoot('spending-shared-cost-join')
    await press(choice)
    await toast(page, shared.joined)
    await page
      .waitForFunction(() => !document.querySelector('[data-testid="selection-bar"]'), { timeout: 5_000 })
      .catch(() => {
        throw new Error('joining from Add to a shared cost did not end the picking')
      })
    const joinedRow = await page.waitForSelector('[data-testid="spending-shared-cost"]', { visible: true, timeout: 5_000 })
    const joinedMembers = (await joinedRow.$$('[data-testid="spending-shared-cost-member"]')).length
    if (joinedMembers !== 6) throw new Error(`the gift for Ana lists ${joinedMembers} entries once one joined from Entries, not six`)
    if (await joinedRow.$('[data-testid="spending-shared-cost-settled"]')) throw new Error('the gift for Ana stayed settled once an entry joined it from Entries')
    await dismissToasts(page)

    await pressSelector(page, press, SPENDING_ROW)
    await editOpenedEntry(page, press)
    const entryCategory = await page.$(`${SPENDING_ENTRY_EDIT_PAGE} [data-testid="spending-entry-category"]`)
    await entryCategory.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await press(entryCategory)
    const group = await page
      .waitForFunction(
        (label) => [...document.querySelectorAll('[role="listbox"] *')].find((element) => element.children.length === 0 && element.textContent?.trim() === label) ?? null,
        { timeout: 5_000 },
        shared.sharedCosts,
      )
      .then((handle) => handle.asElement())
      .catch(() => {
        throw new Error("an entry's category picker offers no Shared costs group")
      })
    await shootAt(page, shoot, group, 'spending-shared-cost-picker', { inspected: () => inspect?.("an entry's category picker with its Shared costs group") })
    await page.keyboard.press('Escape')
    await page.waitForFunction(() => !document.querySelector('[role="listbox"]'), { timeout: 5_000 })
    await cancelEntryEdit(page, press)

    await pressSelector(page, press, '[data-testid="spending-select"]')
    await pickMoneyOut(page, press, 2)
    if (!(await page.$eval('[data-testid="spending-shared-cost-open"] [data-testid="list-row-pick"]', (element) => element.disabled)))
      throw new Error('the shared cost still opens while entries are being picked')
    await shootAt(page, shoot, '[data-testid="spending-shared-cost-open"]', 'spending-shared-cost-picking', { inspected: () => inspect?.('a shared cost on Entries while entries are being picked') })
    await shootAt(page, shoot, '[data-testid="selection-bar"]', 'spending-shared-cost-selection-bar')
    await makeSharedCostPage(page, press, shared, true)
    const trigger = await page.$(`${SHARED_COST_EDIT_PAGE} [data-testid="spending-shared-cost-category"]`)
    await trigger.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await press(trigger)
    const option = await page.waitForSelector('[role="option"]', { visible: true, timeout: 5_000 })
    await press(option)
    await page.waitForFunction(() => !document.querySelector('[role="listbox"]'), { timeout: 5_000 })
    await delay(300)
    await inspect?.('making a shared cost of two picked entries')
    await shoot('spending-shared-cost-make')
    await pressSelector(page, press, '[data-testid="spending-shared-cost-save"]')
    await toast(page, shared.edit.made)
    await backOnEntries(page)
    if ((await sharedRows()) !== 2) throw new Error('making a shared cost did not list a second one on Entries')
    await undoIn(page, press, words)
    if ((await sharedRows()) !== 1) throw new Error('Undo did not take back the shared cost just made')
    await dismissToasts(page)

    const deleteGift = async () => {
      await openSharedCostPage(page, press)
      await editSharedCostPage(page, press)
      await pressSelector(page, press, '[data-testid="spending-shared-cost-delete"]')
      await toast(page, shared.edit.deleted(6).other)
      await backOnEntries(page)
      if ((await sharedRows()) !== 0) throw new Error('Delete left the gift for Ana on Entries')
    }
    await deleteGift()
    await undoIn(page, press, words)
    if ((await sharedRows()) !== 1) throw new Error('Undo did not bring the deleted gift for Ana back')
    await dismissToasts(page)

    await deleteGift()
    await dismissToasts(page)
    await pressSelector(page, press, '[data-testid="spending-select"]')
    await pickMoneyOut(page, press, 2)
    await makeSharedCostPage(page, press, shared, false)
    const makeCategory = await page.$(`${SHARED_COST_EDIT_PAGE} [data-testid="spending-shared-cost-category"]`)
    await makeCategory.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await press(makeCategory)
    await press(await page.waitForSelector('[role="option"]', { visible: true, timeout: 5_000 }))
    await page.waitForFunction(() => !document.querySelector('[role="listbox"]'), { timeout: 5_000 })
    await pressSelector(page, press, '[data-testid="spending-shared-cost-save"]')
    await toast(page, shared.edit.made)
    await backOnEntries(page)
    await dismissToasts(page)

    await page.evaluate(() => {
      location.hash = '#/spending/transactions?tab=review'
    })
    const repayment = await page
      .waitForFunction(() => document.querySelector('[data-testid="spending-review-repayment"]')?.closest('li') ?? null, { timeout: 10_000 })
      .then((handle) => handle.asElement())
      .catch(() => {
        throw new Error('To review offers no repayment line once one shared cost is not settled')
      })
    if (!(await repayment.evaluate((element) => element.textContent ?? '')).includes('Petra')) throw new Error("To review's repayment line is not on Petra's repayment")
    await shootAt(page, shoot, repayment, 'spending-review-shared-cost-repayment', {
      inspected: () => inspect?.('a money-in row on To review that may be a repayment for the one shared cost not settled'),
    })
    await press(await repayment.$('[data-testid="spending-review-share"]'))
    await toast(page, shared.joined)
  }
}

const SPENDING_ACCOUNT_EDIT_PAGE = '[data-testid="spending-account-edit-page"]'
const PAYEE_EDIT_PAGE = '[data-testid="spending-payee-edit-page"]'

/** Opens the account's edit page from its own page and waits for it to settle. */
export async function openAccountEditPage(page, press) {
  await pressSelector(page, press, '[data-testid="spending-account-edit"]')
  await page.waitForSelector(`${SPENDING_ACCOUNT_EDIT_PAGE} [data-testid="spending-account-name"]`, { visible: true, timeout: 10_000 })
  if (!page.url().includes('#/spending/account/edit?account=')) throw new Error(`Edit on an account's page opened ${page.url()}, not its edit page`)
  await delay(300)
}

/** Leaves the account's edit page by Cancel, saying Leave when it asks about changes not saved. */
async function cancelAccountEditPage(page, press) {
  await pressSelector(page, press, '[data-testid="spending-account-cancel"]')
  const asked = await page.waitForSelector('[data-testid="edit-page-leave"]', { visible: true, timeout: 1_500 }).catch(() => null)
  if (asked !== null) await press(asked)
  await dialogGone(page, SPENDING_ACCOUNT_EDIT_PAGE)
}

/** The sample OTP account's edit page as it opens, the shot to compare a change of the page against. */
export function spendingAccountEditFlowIn(language) {
  return async (page, { shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await page.waitForSelector(`${SPENDING_ACCOUNT_EDIT_PAGE} [data-testid="spending-account-name"]`, { visible: true, timeout: 10_000 })
    await delay(300)
    await inspect?.("the account's edit page")
    await shoot('spending-account-edit')
  }
}

/**
 * The sample OTP account's cards: the edit page shows its card 3670, refuses a card that is not four digits with its reason under
 * the field, saves a second card, shows both once opened again, and clears them.
 */
export function spendingAccountCardsFlowIn(language) {
  const form = SCREEN_WORDS[language].spendingAccounts.form
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    const cards = () => page.$eval('[data-testid="spending-account-cards"]', (input) => input.value)
    await openAccountEditPage(page, press)
    if ((await cards()) !== '3670') throw new Error(`the cards field reads "${await cards()}" over the sample OTP card 3670`)
    await fill(page, 'spending-account-cards', '3670, 12')
    await pressSelector(page, press, '[data-testid="spending-account-save"]')
    await page
      .waitForFunction((selector, wanted) => document.querySelector(selector)?.textContent?.includes(wanted) ?? false, { timeout: 5_000 }, SPENDING_ACCOUNT_EDIT_PAGE, form.cardsError)
      .catch(() => {
        throw new Error('a card of two digits is not refused under the field')
      })
    await delay(300)
    await inspect?.("the account's edit page refusing a card that is not four digits")
    await shoot('spending-account-cards-refused')
    await fill(page, 'spending-account-cards', '3670, 1234')
    await pressSelector(page, press, '[data-testid="spending-account-save"]')
    await toast(page, form.saved)
    await dialogGone(page, SPENDING_ACCOUNT_EDIT_PAGE)
    await openAccountEditPage(page, press)
    if ((await cards()) !== '3670, 1234') throw new Error(`the cards field reads "${await cards()}" once saved with 3670, 1234`)
    await inspect?.("the account's edit page with two cards")
    await shoot('spending-account-cards')
    await fill(page, 'spending-account-cards', '')
    await pressSelector(page, press, '[data-testid="spending-account-save"]')
    await toast(page, form.saved)
    await dialogGone(page, SPENDING_ACCOUNT_EDIT_PAGE)
  }
}

/**
 * The sample OTP account's start day moved 30 days back from today: the edit page lists what goes and fills in the opening that
 * keeps today's balance, Delete and save writes it, and Undo puts the rows back. Then a start day moved a year earlier says
 * the bank sync reaches back only about 90 days.
 */
export function spendingAccountStartDayFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const form = words.spendingAccounts.form
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    const balance = () => page.$eval('[data-testid="spending-account-balance-today"]', (element) => element.textContent?.trim() ?? '')
    const before = await balance()
    await openAccountEditPage(page, press)
    const opening = () => page.$eval('[data-testid="spending-account-opening"]', (input) => input.value)
    const typedOpening = await opening()
    await fill(page, 'spending-account-opened-on', addDays(SAMPLE_DAY, -30))
    await page.waitForSelector('[data-testid="spending-account-cutover"]', { visible: true, timeout: 5_000 }).catch(() => {
      throw new Error('a later start day does not list what goes')
    })
    if ((await opening()) === typedOpening) throw new Error('a later start day leaves the opening as it was')
    const save = await page.$eval('[data-testid="spending-account-save"]', (button) => button.textContent?.trim() ?? '')
    if (save !== form.cutover.save) throw new Error(`the save button reads "${save}" over a start day that deletes rows`)
    await delay(300)
    await inspect?.("the account's edit page listing what a later start day deletes")
    await shoot('spending-account-cutover')

    await pressSelector(page, press, '[data-testid="spending-account-save"]')
    await toast(page, form.saved)
    await dialogGone(page, SPENDING_ACCOUNT_EDIT_PAGE)
    if ((await balance()) !== before) throw new Error(`today's balance moved from ${before} to ${await balance()} with the start day`)
    await shoot('spending-account-cutover-done')
    await undoIn(page, press, words)
    await dismissToasts(page)

    await openAccountEditPage(page, press)
    await fill(page, 'spending-account-opened-on', addDays(SAMPLE_DAY, -400))
    await page
      .waitForFunction((selector, wanted) => document.querySelector(selector)?.textContent?.includes(wanted) ?? false, { timeout: 5_000 }, SPENDING_ACCOUNT_EDIT_PAGE, form.earlierStart)
      .catch(() => {
        throw new Error('an earlier start day does not say how far back the bank reaches')
      })
    await delay(300)
    await inspect?.("the account's edit page over an earlier start day")
    await shoot('spending-account-earlier')
    await cancelAccountEditPage(page, press)
  }
}

/**
 * The entry's edit page opened on the sample Spending file's Transactions, as money out or as a move between two accounts in two currencies, and closed again.
 * Money out also lists the known payees after two typed letters. Escape closes the list and keeps the letters, so does Enter as the list opens, and Down then Enter picks the newest payee.
 */
export function spendingEntryEditFlowIn(language, kind) {
  const words = SCREEN_WORDS[language]
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    if (kind === 'transfer') await typeTransfer(page, press, words)
    else await typeMoneyOut(page, press, words)
    // The dialog grows into place, so it is measured once it settles.
    await delay(300)
    await inspect?.(kind === 'transfer' ? "the entry's edit page between two currencies" : "the entry's edit page")
    await shoot(kind === 'transfer' ? 'spending-transfer' : 'spending-entry')
    if (kind === 'out') {
      const offered = await page.$$eval('[role="listbox"] [role="option"]', (options) => options.map((option) => option.textContent?.trim() ?? ''))
      if (offered.some((option) => option !== SPENDING_PAYEE_WORDS[language].newPayee(SPENDING_PAYEE))) throw new Error(`the payee field lists ${offered.join(', ')} for a new payee`)
      const field = await typePayee(page, press, 'ex')
      const listed = await payeeOptions(page, SPENDING_PAYEES_EX.length)
      if (listed.join('|') !== [SPENDING_PAYEE_WORDS[language].newPayee('ex'), ...SPENDING_PAYEES_EX.slice(1)].join('|')) throw new Error(`the payee field lists ${listed.join(', ')} for ex`)
      await delay(250)
      await inspect?.('the payee list')
      await shoot('spending-entry-payees')
      await page.keyboard.press('Escape')
      await payeeListGone(page)
      await page.waitForSelector(SPENDING_ENTRY_EDIT_PAGE, { visible: true, timeout: 2_000 }).catch(() => {
        throw new Error("Escape on the payee list closed the entry's edit page")
      })
      await payeeTyped(field, 'ex', 'Escape on the payee list')
      await typePayee(page, press, 'ex')
      await payeeOptions(page, SPENDING_PAYEES_EX.length)
      await page.keyboard.press('Enter')
      await payeeListGone(page)
      await payeeTyped(field, 'ex', 'Enter on the payee list as it opens')
      await typePayee(page, press, 'ex')
      await payeeOptions(page, SPENDING_PAYEES_EX.length)
      await page.keyboard.press('ArrowDown')
      await page.keyboard.press('Enter')
      await payeeListGone(page)
      await payeeTyped(field, SPENDING_PAYEES_EX[1], 'Down and Enter on the payee list')
    }
    await cancelEntryEdit(page, press)
  }
}

/** On the sample Spending file's Transactions: two letters of a payee in a new entry list it, and picking it fills the field with its name as the books spell it. */
export async function spendingPayeePickFlow(page, { press, shoot, inspect }) {
  const words = SCREEN_WORDS.en
  await newSpendingEntry(page, press, words, 'out')
  const field = await typePayee(page, press, 'ca')
  const listed = await payeeOptions(page, 2)
  if (listed[1] !== 'Café on the square') throw new Error(`the payee field lists ${listed.join(', ')} for ca`)
  await inspect?.('the payee list')
  await shoot('spending-payee-list')
  const options = await page.$$('[role="listbox"] [role="option"]')
  await press(options[1])
  await payeeListGone(page)
  await payeeTyped(field, 'Café on the square', 'Picking a payee')
  await shoot('spending-payee-picked')
  await cancelEntryEdit(page, press)
}

/**
 * On the sample Spending file's Transactions: Split then Keep it whole on a blank new entry leaves nothing changed, so Cancel
 * asks nothing. Money out typed on the entry's edit page, its amount on the number pad, lands
 * on today's list. Changed, it shows its new amount, and deleted from its dialog it leaves the list until Undo brings
 * it back.
 */
export function spendingEntryFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const { edit } = words.spendingEntries
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await newSpendingEntry(page, press, words, 'out')
    await pressSelector(page, press, '[data-testid="spending-entry-split"]')
    await page.waitForSelector(SPENDING_SPLIT_PARTS, { visible: true, timeout: 10_000 })
    await delay(300)
    const redInSplit = () => page.$$eval(`${SPENDING_SPLIT_PARTS} [data-testid="split-refusal"], ${SPENDING_SPLIT_PARTS} [data-testid="split-rest"].text-error`, (found) => found.length)
    if ((await redInSplit()) !== 0) throw new Error('Split on a blank Add entry shows a refusal or a red rest before Save')
    await pressSelector(page, press, '[data-testid="spending-entry-save"]')
    await page.waitForSelector(`${SPENDING_SPLIT_PARTS} [data-testid="split-refusal"]`, { visible: true, timeout: 5_000 }).catch(() => {
      throw new Error('Save on a blank split shows no refusal under the parts')
    })
    await pressSelector(page, press, '[data-testid="spending-entry-keep-whole"]')
    await pressSelector(page, press, `${SPENDING_ENTRY_EDIT_PAGE} [data-testid$="-cancel"]`)
    if ((await page.waitForSelector('[data-testid="edit-page-leave"]', { visible: true, timeout: 1_000 }).catch(() => null)) !== null) {
      throw new Error('Split then Keep it whole leaves the blank entry edited, so Cancel asks before it leaves')
    }
    await entryEditDone(page)
    await newSpendingEntry(page, press, words, 'out')
    await typeMoneyOutFields(page, press, words)
    await saveSpendingEntry(page, press, edit.added)
    await dismissToasts(page)
    await spendingRowShown(page, SPENDING_PAYEE, -2500, true)
    await inspect?.('Transactions with the new entry')
    await shoot('spending-entry-added')

    await openSpendingRow(page, press, SPENDING_PAYEE, -2500)
    await typeAmount(page, press, 'spending-entry-amount', '30')
    await saveSpendingEntry(page, press, edit.saved)
    await dismissToasts(page)
    await spendingRowShown(page, SPENDING_PAYEE, -3000, true)

    await openSpendingRow(page, press, SPENDING_PAYEE, -3000)
    await pressSelector(page, press, '[data-testid="spending-entry-delete"]')
    await toast(page, edit.deleted)
    await spendingRowShown(page, SPENDING_PAYEE, -3000, false)
    await undoIn(page, press, words)
    await spendingRowShown(page, SPENDING_PAYEE, -3000, true)
    await inspect?.('Transactions after Undo')
    await shoot('spending-entry-undo-delete')
    await dismissToasts(page)
  }
}

/**
 * On the sample's Transactions: money in on OTP current, reopened and turned into a move between two accounts, stays money in
 * on OTP current, with the money out on the other account, and Undo takes that back.
 */
export function spendingCreditToTransferFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const { edit } = words.spendingEntries
  return async (page, { press, shoot: shootAs }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await newSpendingEntry(page, press, words, 'in')
    await typeAmount(page, press, 'spending-entry-amount', '25')
    await chooseStartingWith(page, press, '[data-testid="spending-entry-account"]', 'OTP current')
    await choose(page, press, await page.$('[data-testid="spending-entry-category"]'), words.spendingStarter.Salary)
    await fill(page, 'spending-entry-payee', SPENDING_PAYEE)
    await saveSpendingEntry(page, press, edit.added)
    await dismissToasts(page)
    await openSpendingRow(page, press, SPENDING_PAYEE, 2500)
    await pressButton(page, press, '[data-testid="spending-entry-kind"] button', edit.kinds.transfer)
    await delay(300)
    await shoot('spending-credit-to-transfer')
    await saveSpendingEntry(page, press, edit.saved)
    const betweenAccounts = words.spendingStarter['Between my accounts']
    await spendingRowShown(page, betweenAccounts, 2500, true)
    await spendingRowShown(page, betweenAccounts, -2500, true)
    await spendingRowShown(page, SPENDING_PAYEE, 2500, false)
    await spendingRowShown(page, 'OTP current', -2500, false)
    await undoIn(page, press, words)
    await spendingRowShown(page, SPENDING_PAYEE, 2500, true)
    await spendingRowShown(page, betweenAccounts, -2500, false)
    await dismissToasts(page)
  }
}

/**
 * A row linked to a Loans instalment, on Entries and in its dialog with the link to the loan's page and what it paid above the
 * plan, then a row whose instalment Loans no longer has, in `goneMonth`. That row's link comes off, and the row is linked again
 * from its dialog to the instalment due near its day, which splits it into the plan's interest, its principal under Loan principal
 * and the difference, each part's fixed category read as text. A key is kept, so each row carries its receipt camera as it does for a person with one.
 */
export function spendingLinkFlowIn(language, goneMonth) {
  const words = SCREEN_WORDS[language]
  const links = words.spendingLinks
  return async (page, { press, shoot: shootAs }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await page.evaluate((key) => localStorage.setItem('kuna.secret.anthropic', key), MADE_UP_ANTHROPIC_KEY)
    await page.reload({ waitUntil: 'networkidle0' })
    const shootLinked = async (state) => {
      await shootAt(page, shoot, '[data-testid="spending-row-link"]', state === 'there' ? 'spending-row-link' : 'spending-row-link-gone')
      await openSpendingRow(page, press, 'Example Bank', -65000)
      await shootAt(page, shoot, '[data-testid="spending-entry-link"]', state === 'there' ? 'spending-entry-link' : 'spending-entry-link-gone')
      await cancelEntryEdit(page, press)
    }
    await shootLinked('there')
    await page.evaluate((month) => (location.hash = `#/spending/transactions?month=${month}`), goneMonth)
    await page.waitForFunction(() => document.querySelector('[data-testid="spending-row-link"]')?.classList.contains('text-warning') === true, { timeout: 10_000 })
    await shootLinked('gone')

    await openSpendingRow(page, press, 'Example Bank', -65000)
    await press(await page.waitForSelector('[data-testid="spending-entry-link-remove"]', { visible: true }))
    await toast(page, links.removed)
    await entryEditDone(page)
    await dismissToasts(page)
    await openSpendingRow(page, press, 'Example Bank', -65000)
    const picker = await page.waitForSelector('[data-testid="spending-entry-link-target"]', { visible: true })
    await picker.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await press(picker)
    const nearest = await page.waitForSelector('[role="option"]', { visible: true, timeout: 5_000 })
    const offered = await nearest.evaluate((option) => option.textContent ?? '')
    if (!offered.startsWith('Home loan')) throw new Error(`the nearest record offered is not the home loan's instalment: ${offered}`)
    await press(nearest)
    await page.waitForFunction(() => !document.querySelector('[role="listbox"]'), { timeout: 5_000 })
    await page.waitForSelector('[data-testid="spending-entry-link-note"]', { visible: true, timeout: 10_000 })
    await shootAt(page, shoot, '[data-testid="spending-entry-link-pick"]', 'spending-entry-link-pick')
    await press(await page.waitForSelector('[data-testid="spending-entry-link-add"]:not([disabled])', { visible: true }))
    await toast(page, links.linked)
    await entryEditDone(page)
    await dismissToasts(page)
    await openSpendingRow(page, press, 'Example Bank', -65000)
    await waitForTextIn(page, '[data-testid="spending-entry-lines"]', words.spendingStarter['Loan principal'])
    if ((await page.$$('[data-testid="spending-entry-lines"] [data-testid="spending-entry-line-category"]')).length > 0)
      throw new Error("a loan part's fixed category shows as a select, not as text under its label")
    const fixed = await page.$$eval('[data-testid="spending-entry-lines"] [data-testid="split-part-fixed-category"]', (names) => names.map((name) => name.textContent?.trim() ?? ''))
    if (!fixed.includes(words.spendingStarter['Loan principal'])) throw new Error(`the loan parts read their categories as ${fixed.join(', ') || 'nothing'}, not Loan principal among them`)
    await page.waitForSelector('[data-testid="spending-entry-link"]', { visible: true, timeout: 10_000 })
    await shootAt(page, shoot, '[data-testid="spending-entry-link"]', 'spending-entry-linked')
    await shootAt(page, shoot, '[data-testid="spending-entry-lines"]', 'spending-entry-linked-split')
    await cancelEntryEdit(page, press)
  }
}

/**
 * The company set's rows paid by the fake Company with one employee: To review with the trip's payout offered as a payment
 * from Company and the card of rows filed already, September's salary linked to its ledger row, then the trip's payout linked
 * from its dialog, which files its per diems and kilometres under Travel allowances and its costs under For the company.
 */
export function spendingCompanyLinkFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const links = words.spendingLinks
  return async (page, { press, shoot: shootAs }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await page.waitForSelector('[data-testid="spending-review-offer"]', { visible: true, timeout: 10_000 })
    await shootAt(page, shoot, '[data-testid="spending-review"]', 'spending-review-company-offer')
    await shootAt(page, shoot, '[data-testid="spending-review-company-payments"]', 'spending-review-company-payments')
    await page.evaluate(() => (location.hash = '#/spending/transactions?month=2026-09'))
    await openSpendingRow(page, press, 'Example Studio', 103626)
    await shootAt(page, shoot, '[data-testid="spending-entry-link"]', 'spending-entry-company-link')
    await cancelEntryEdit(page, press)
    await page.evaluate(() => (location.hash = '#/spending/transactions?month=2026-03'))
    await openSpendingRow(page, press, 'Example Studio', 38340)
    const picker = await page.waitForSelector('[data-testid="spending-entry-link-target"]', { visible: true })
    await picker.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await press(picker)
    const payment = await page.waitForSelector('[role="option"]', { visible: true, timeout: 5_000 })
    await delay(300)
    await shoot('spending-entry-company-picker-open')
    await press(payment)
    await page.waitForFunction(() => !document.querySelector('[role="listbox"]'), { timeout: 5_000 })
    await waitForTextIn(page, '[data-testid="spending-entry-link-note"]', words.spendingStarter['For the company'])
    await shootAt(page, shoot, '[data-testid="spending-entry-link-pick"]', 'spending-entry-company-pick')
    await press(await page.waitForSelector('[data-testid="spending-entry-link-add"]:not([disabled])', { visible: true }))
    await toast(page, links.linked)
    await entryEditDone(page)
    await dismissToasts(page)
    await openSpendingRow(page, press, 'Example Studio', 38340)
    await waitForTextIn(page, '[data-testid="spending-entry-lines"]', words.spendingStarter['Travel allowances'])
    await shootAt(page, shoot, '[data-testid="spending-entry-lines"]', 'spending-entry-company-linked')
    await cancelEntryEdit(page, press)
  }
}

/**
 * The company set's office supplies of last month, money out the owner paid privately: Add to Company opens from the entry's link
 * field, adds the cost to Company as an owner advance in one write and links the entry under For the company in another, and one
 * Undo takes both back. Last, September's printer paper, linked to the cost Company keeps.
 */
export function spendingAddToCompanyFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const links = words.spendingLinks
  return async (page, { press, shoot: shootAs }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await openSpendingRow(page, press, 'Office supplies shop', -4500)
    await shootAt(page, shoot, '[data-testid="spending-entry-link-pick"]', 'spending-entry-company-cost-offer')
    await press(await page.waitForSelector('[data-testid="spending-entry-add-to-company"]:not([disabled])', { visible: true }))
    const category = await page.waitForSelector('[data-testid="spending-add-to-company-category"]', { visible: true })
    if (await page.$('[data-testid="spending-entry-save"]')) throw new Error("the entry's edit page still offers its own Save while it adds a cost to Company")
    await category.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await press(category)
    const option = await page.waitForSelector('[role="option"]', { visible: true, timeout: 5_000 })
    await press(option)
    await page.waitForFunction(() => !document.querySelector('[role="listbox"]'), { timeout: 5_000 })
    await shootAt(page, shoot, '[data-testid="spending-add-to-company"]', 'spending-entry-add-to-company')
    await press(await page.waitForSelector('[data-testid="spending-add-to-company-save"]:not([disabled])', { visible: true }))
    await toast(page, links.company.add.done)
    await entryEditDone(page)
    await undoIn(page, press, words)
    await dismissToasts(page)

    await page.evaluate(() => (location.hash = '#/spending/transactions?month=2026-09'))
    await openSpendingRow(page, press, 'Office supplies shop', -3420)
    await waitForTextIn(page, '[data-testid="spending-entry-link"]', 'Printer paper')
    await shootAt(page, shoot, '[data-testid="spending-entry-link"]', 'spending-entry-company-cost-link')
    await cancelEntryEdit(page, press)
  }
}

/**
 * The broker set's waiting transfer to Example Broker beside the fake Investments file: To review offers the deposit into
 * Broker Two two days later with what less arrived, Link files the row under Saved to investments, and the row's dialog in
 * `rowMonth` names the deposit, the account and the difference, with Open in Investments.
 */
export function spendingBrokerLinkFlowIn(language, rowMonth) {
  const words = SCREEN_WORDS[language]
  return async (page, { press, shoot: shootAs }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    const offered = '[data-testid="spending-review-row"]'
    const row = await page
      .waitForFunction((selector) => [...document.querySelectorAll(selector)].find((element) => element.textContent?.includes('Broker Two')) ?? null, { timeout: 10_000 }, offered)
      .then((handle) => handle.asElement())
    await row.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await delay(200)
    await shootAt(page, shoot, '[data-testid="spending-review"]', 'spending-review-broker-offer')
    await press(await row.$('[data-testid="spending-review-link"]'))
    await toast(page, words.spendingLinks.linked)
    await dismissToasts(page)
    await page.evaluate((month) => (location.hash = `#/spending/transactions?month=${month}`), rowMonth)
    await openSpendingRow(page, press, 'Example Broker', -100000)
    await waitForTextIn(page, '[data-testid="spending-entry-link"]', 'Broker Two')
    await waitForTextIn(page, '[data-testid="spending-entry-link"]', language === 'en' ? '2.32' : '2,32')
    await shootAt(page, shoot, '[data-testid="spending-entry-link"]', 'spending-entry-broker-link')
    await cancelEntryEdit(page, press)
  }
}

/** Link on the company set's waiting trip payout on To review, which links it to Company's payment and takes it off the queue. */
export function spendingCompanyReviewLinkFlowIn(language) {
  const words = SCREEN_WORDS[language]
  return async (page, { press, shoot: shootAs }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await page.waitForSelector('[data-testid="spending-review-link"]', { visible: true, timeout: 10_000 })
    await shootAt(page, shoot, '[data-testid="spending-review-offer"]', 'spending-review-company-link')
    await press(await page.$('[data-testid="spending-review-link"]'))
    await toast(page, words.spendingLinks.linked)
    await page.waitForFunction(() => document.querySelector('[data-testid="spending-review-offer"]') === null, { timeout: 10_000 })
  }
}

/**
 * The sample's standing order below the home loan's instalment, split by hand: its parts, the open Link to Loans picker and what
 * linking it to the instalment would do, then the dialog switches to adding a movement to an informal loan, which says it replaces
 * the parts, adds a repayment to the loan from Marko and links the row in one write each, and one Undo takes both back. Last, the row from `movementMonth` linked to a movement of that loan.
 */
/**
 * On the sample Spending file with Loans' sample: cash of 150 paid to Marko, typed on Add entry, adds a movement to the loan
 * from Marko in the same Save, so the new row shows the link, and one Undo takes back both the entry and the movement.
 */
export function spendingAddLinkedFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const links = words.spendingLinks
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await newSpendingEntry(page, press, words, 'out')
    await typeAmount(page, press, 'spending-entry-amount', '150')
    await fill(page, 'spending-entry-payee', 'Marko')
    await page.keyboard.press('Escape')
    await press(await page.waitForSelector('[data-testid="spending-entry-add-to-loans"]:not([disabled])', { visible: true }))
    const loan = await page.waitForSelector('[data-testid="spending-add-to-loans-loan"]', { visible: true })
    await loan.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await press(loan)
    const marko = await page
      .waitForFunction(() => [...document.querySelectorAll('[role="option"]')].find((element) => element.textContent?.trim().startsWith('From Marko')) ?? null, { timeout: 5_000 })
      .catch(() => {
        throw new Error('adding a movement from a new entry offers no loan from Marko')
      })
    await press(marko.asElement())
    await page.waitForFunction(() => !document.querySelector('[role="listbox"]'), { timeout: 5_000 })
    await delay(300)
    await inspect?.('a new entry adding a movement to a loan in Loans')
    await shootAt(page, shoot, '[data-testid="spending-add-to-loans"]', 'spending-new-entry-add-to-loans')
    await press(await page.waitForSelector('[data-testid="spending-add-to-loans-save"]:not([disabled])', { visible: true }))
    await toast(page, links.add.done)
    await entryEditDone(page)
    await waitForTextIn(page, '[data-testid="spending-row-link"]', 'From Marko')
    await spendingRowShown(page, 'Marko', -15000, true)
    await undoIn(page, press, words)
    await dismissToasts(page)
    await spendingRowShown(page, 'Marko', -15000, false)
  }
}

/**
 * A table of entries, on Entries or Overview's newest entries, leaves out its Account column beside the sidebar of a 1024 px
 * window, where the payee needs the room, and names the row's place under its payee there, and keeps the column from 1440 px.
 * Phones list entries with no table. `rows` picks the table's rows or links and `column` its Account heading.
 */
async function accountColumnByRoom(page, { table: name, rows, column, payee, place }) {
  const { width } = page.viewport()
  const table = await page.evaluate(
    (rowSelector, columnSelector, wanted) => {
      const row = [...document.querySelectorAll(rowSelector)].map((found) => found.closest('tr')).find((found) => found?.textContent?.includes(wanted))
      return row?.closest('table') ? { column: document.querySelector(columnSelector) !== null, named: row.querySelector('th')?.textContent ?? '' } : null
    },
    rows,
    column,
    payee,
  )
  if (table === null) return
  if (width <= 1024 && table.column) throw new Error(`${name} keeps its Account column at ${width} px, which squeezes the payee`)
  if (width <= 1024 && !table.named.includes(place)) throw new Error(`the "${payee}" row of ${name} at ${width} px does not name ${place} under its payee`)
  if (width >= 1440 && !table.column) throw new Error(`${name} has no Account column at ${width} px`)
}

/** Waits until the Entries row of this payee and amount names who paid it for you, or the account it is on. */
async function rowPlaceShown(page, payee, cents, place) {
  await page
    .waitForFunction(
      (selector, wanted, amount, named) =>
        [...document.querySelectorAll(selector)].some((row) => row.dataset.amount === String(amount) && row.textContent?.includes(wanted) && row.textContent.includes(named)),
      { timeout: 10_000 },
      SPENDING_ROW,
      payee,
      cents,
      place,
    )
    .catch(() => {
      throw new Error(`the "${payee}" row of ${cents} cents does not name ${place}`)
    })
}

/** Presses the edit page's Save, which asks first, and shoots the question before going ahead. */
async function saveAfterAsking(page, press, shoot, name) {
  await pressSelector(page, press, '[data-testid="spending-entry-save"]')
  const ahead = await page.waitForSelector('[data-testid="edit-page-leave"]', { visible: true, timeout: 5_000 }).catch(() => {
    throw new Error('Save asked nothing before deleting the movement in Loans')
  })
  await delay(300)
  await shootAt(page, shoot, '[role="dialog"]', name)
  await press(ahead)
}

/**
 * On the sample Spending file with Loans' sample: €50 at Konzum that Petra, who owes you, paid for you is added with Someone
 * else paid, which asks who paid and shows the movement is repaid in kind, and Save reads Add and link. Entries names Petra in
 * place of the account and the entry's page links to her loan. Its amount changes to €45, then it goes on OTP current after
 * a question that names the movement it deletes, and back to Someone else paid on the loan from Marko, borrowed in kind. Split
 * into €30 of groceries and €15 of eating out, it saves both parts and stays paid by Marko. Delete asks too, and one Undo brings
 * the entry back with its movement. Last it is deleted again, which leaves the books as they were.
 */
export function spendingPaidForYouFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const said = words.spendingEntries.paidForYou
  const spending = language === 'en' ? spendingEnglish : spendingCroatian
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await newSpendingEntry(page, press, words, 'out')
    await typeAmount(page, press, 'spending-entry-amount', '50')
    await fill(page, 'spending-entry-payee', 'Konzum')
    await page.keyboard.press('Escape')
    await choose(page, press, await page.$('[data-testid="spending-entry-category"]'), words.spendingStarter.Groceries)
    await chooseStartingWith(page, press, '[data-testid="spending-entry-account"]', spending.someoneElsePaid)
    if (await page.$('[data-testid="spending-entry-link-target"], [data-testid="spending-entry-add-to-loans"]')) throw new Error('an entry someone else paid still offers its own link to a record')
    await chooseStartingWith(page, press, '[data-testid="spending-entry-paid-by"]', 'Petra')
    await waitForTextIn(page, '[data-testid="spending-entry-paid-by-field"]', said.kinds['repaid-in-kind']('Petra'))
    await waitForTextIn(page, '[data-testid="spending-entry-save"]', said.addAndLink)
    await inspect?.('a new entry someone else paid for you')
    await shootAt(page, shoot, '[data-testid="spending-entry-fields"]', 'spending-entry-paid-for-you-new')
    await pressSelector(page, press, '[data-testid="spending-entry-save"]')
    await toast(page, said.added.done)
    await entryEditDone(page)
    await dismissToasts(page)
    await rowPlaceShown(page, 'Konzum', -5000, spending.paidBy('Petra'))
    await shoot('spending-entries-paid-for-you')
    await goToRoute(page, '#/spending', '[data-testid="spending-latest"]')
    await waitForTextIn(page, '[data-testid="spending-latest"]', spending.paidBy('Petra'))
    await accountColumnByRoom(page, {
      table: 'Overview’s newest entries',
      rows: '[data-testid="spending-latest-row"]',
      column: '[data-testid="spending-latest-account-column"]',
      payee: 'Konzum',
      place: spending.paidBy('Petra'),
    })
    await shootAt(page, shoot, '[data-testid="spending-latest"]', 'spending-latest-paid-for-you')
    await goToRoute(page, '#/spending/analysis?grouping=account', '[data-testid="spending-analysis-chart"]')
    await waitForTextIn(page, 'main', spending.someoneElsePaid)
    await shoot('spending-analysis-paid-for-you')
    await goToRoute(page, '#/spending/transactions', SPENDING_ROW)

    const row = await page.waitForFunction((selector) => [...document.querySelectorAll(selector)].find((element) => element.dataset.amount === '-5000') ?? null, { timeout: 10_000 }, SPENDING_ROW)
    await press(row.asElement())
    await page.waitForSelector(`${SPENDING_ENTRY_PAGE} [data-testid="spending-entry-edit"]`, { visible: true, timeout: 10_000 })
    await waitForTextIn(page, SPENDING_ENTRY_PAGE, said.paidBy)
    const loanPage = await page.$$eval(`${SPENDING_ENTRY_PAGE} [data-testid="fact-link"]`, (links) => links.find((link) => link.textContent?.trim() === 'Petra')?.getAttribute('href') ?? '')
    if (!loanPage.includes('/loans/informal-loan?')) throw new Error(`Paid by on the entry's page opens ${loanPage || 'nothing'}, not the loan in Loans`)
    await shoot('spending-entry-page-paid-for-you')
    await editOpenedEntry(page, press, -5000)
    await typeAmount(page, press, 'spending-entry-amount', '45')
    await pressSelector(page, press, '[data-testid="spending-entry-save"]')
    await toast(page, said.changed.done)
    await entryEditDone(page)
    await dismissToasts(page)
    await rowPlaceShown(page, 'Konzum', -4500, spending.paidBy('Petra'))

    await openSpendingRow(page, press, 'Konzum', -4500)
    await chooseStartingWith(page, press, '[data-testid="spending-entry-account"]', 'OTP current')
    await saveAfterAsking(page, press, shoot, 'spending-entry-paid-for-you-on-account')
    await toast(page, said.onAccount.done)
    await entryEditDone(page)
    await dismissToasts(page)
    await rowPlaceShown(page, 'Konzum', -4500, 'OTP current')

    await openSpendingRow(page, press, 'Konzum', -4500)
    await chooseStartingWith(page, press, '[data-testid="spending-entry-account"]', spending.someoneElsePaid)
    await chooseStartingWith(page, press, '[data-testid="spending-entry-paid-by"]', 'Marko')
    await waitForTextIn(page, '[data-testid="spending-entry-paid-by-field"]', said.kinds['borrowed-in-kind']('Marko'))
    await waitForTextIn(page, '[data-testid="spending-entry-save"]', said.addAndLink)
    await pressSelector(page, press, '[data-testid="spending-entry-save"]')
    await toast(page, said.added.done)
    await entryEditDone(page)
    await dismissToasts(page)
    await rowPlaceShown(page, 'Konzum', -4500, spending.paidBy('Marko'))

    await openSpendingRow(page, press, 'Konzum', -4500)
    await pressSelector(page, press, '[data-testid="spending-entry-split"]')
    await page.waitForSelector(SPENDING_SPLIT_PARTS, { visible: true, timeout: 10_000 })
    await typePartAmount(page, press, 0, '30')
    await choosePartCategory(page, press, 1, words.spendingStarter['Eating out'])
    await pressSelector(page, press, '[data-testid="spending-entry-save"]')
    await toast(page, said.changed.done)
    await entryEditDone(page)
    await dismissToasts(page)
    await rowLinesAre(page, 'Konzum', -4500, 2)
    await rowPlaceShown(page, 'Konzum', -4500, spending.paidBy('Marko'))

    await openSpendingRow(page, press, 'Konzum', -4500)
    await pressSelector(page, press, '[data-testid="spending-entry-delete"]')
    await page.waitForSelector('[data-testid="edit-page-leave"]', { visible: true, timeout: 5_000 })
    await delay(300)
    await shootAt(page, shoot, '[role="dialog"]', 'spending-entry-paid-for-you-delete')
    await pressSelector(page, press, '[data-testid="edit-page-leave"]')
    await toast(page, said.delete.done)
    await entryEditDone(page)
    await spendingRowShown(page, 'Konzum', -4500, false)
    await undoIn(page, press, words)
    await dismissToasts(page)
    await rowPlaceShown(page, 'Konzum', -4500, spending.paidBy('Marko'))

    await openSpendingRow(page, press, 'Konzum', -4500)
    await pressSelector(page, press, '[data-testid="spending-entry-delete"]')
    await pressSelector(page, press, '[data-testid="edit-page-leave"]')
    await toast(page, said.delete.done)
    await entryEditDone(page)
    await dismissToasts(page)
    await spendingRowShown(page, 'Konzum', -4500, false)
  }
}

/**
 * On the people set with Loans' sample, in the month of the ferry Petra paid for you: a receipt typed in for the battery Marko
 * paid for you matches it as money someone else paid, a cash entry its receipt split becomes money Petra paid with its two
 * lines and goes back with one Undo, and Entries names Petra in place of the ferry's account. The ferry's page shows Paid by
 * Petra with its two parts, and its edit page keeps Someone else paid and the loan to her and shows the receipt's two lines with
 * Remove the receipt, its amount fixed by them. Paid by opens her loan in Loans, whose movements name the entry.
 */
export function spendingEntryPaidForYouFlowIn(language, photos) {
  const words = SCREEN_WORDS[language]
  const said = words.spendingEntries.paidForYou
  const spending = language === 'en' ? spendingEnglish : spendingCroatian
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    const batteryDay = '2025-02-14'
    await uploadReceiptPhoto(page, press, photos.noCode, 'no-code')
    await fill(page, 'spending-receipt-total', '640')
    await typeDay(await page.waitForSelector('[data-testid="spending-receipt-date"]', { visible: true, timeout: 10_000 }), batteryDay)
    await fill(page, 'spending-receipt-merchant', 'Nautika')
    // The day reads in the page's language, which the script's own dayLabel need not share, so only the words before it are checked.
    const heading = words.spendingReceipts.matchesPaidForYou(parseCivilDate(batteryDay))
    await waitForTextIn(page, SPENDING_RECEIPT_FORM, heading.replace(dayLabel(parseCivilDate(batteryDay)), '').trim())
    await waitForTextIn(page, SPENDING_RECEIPT_FORM, spending.someoneElsePaid)
    await delay(300)
    await shootAt(page, shoot, SPENDING_RECEIPT_FORM, 'spending-receipt-paid-for-you')
    await page.keyboard.press('Escape')
    await dialogGone(page, SPENDING_RECEIPT_FORM)
    await openSpendingRow(page, press, 'Village bakery', -560)
    await page.waitForSelector('[data-testid="spending-entry-remove-receipt"]', { visible: true, timeout: 10_000 })
    await inspect?.('the edit page of a cash entry a receipt split')
    await shootAt(page, shoot, '[data-testid="spending-entry-fields"]', 'spending-entry-receipt-on-cash')
    await chooseStartingWith(page, press, '[data-testid="spending-entry-account"]', spending.someoneElsePaid)
    await chooseStartingWith(page, press, '[data-testid="spending-entry-paid-by"]', 'Petra')
    await waitForTextIn(page, '[data-testid="spending-entry-save"]', said.addAndLink)
    await shootAt(page, shoot, '[data-testid="spending-entry-fields"]', 'spending-entry-receipt-paid-by-petra')
    await pressSelector(page, press, '[data-testid="spending-entry-save"]')
    await toast(page, said.added.done)
    await entryEditDone(page)
    await rowPlaceShown(page, 'Village bakery', -560, spending.paidBy('Petra'))
    await rowLinesAre(page, 'Village bakery', -560, 2)
    await undoIn(page, press, words)
    await dismissToasts(page)
    await rowPlaceShown(page, 'Village bakery', -560, 'Cash')
    await rowPlaceShown(page, 'Jadrolinija', -50000, spending.paidBy('Petra'))
    await accountColumnByRoom(page, {
      table: 'Entries',
      rows: `${SPENDING_ROW}[data-amount="-50000"]`,
      column: '[data-testid="spending-account-column"]',
      payee: 'Jadrolinija',
      place: spending.paidBy('Petra'),
    })
    await shootAt(page, shoot, `${SPENDING_ROW}[data-amount="-50000"]`, 'spending-entries-paid-by-petra')
    await openSpendingRow(page, press, 'Jadrolinija', -50000)
    await waitForTextIn(page, '[data-testid="spending-entry-paid-by-field"]', said.kinds['repaid-in-kind']('Petra'))
    await inspect?.('the edit page of an entry Petra paid for you in two parts')
    await shootAt(page, shoot, '[data-testid="spending-entry-paid-by-field"]', 'spending-entry-paid-by-petra-edit')
    await page.waitForSelector('[data-testid="spending-entry-remove-receipt"]', { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error('the edit page of an entry Petra paid for you shows no receipt to remove')
    })
    if (!(await page.$eval('[data-testid="spending-entry-amount"] input, input[data-testid="spending-entry-amount"]', (input) => input.disabled)))
      throw new Error('an entry Petra paid for you lets its amount change, though its receipt fixes it')
    await shootAt(page, shoot, '[data-testid="spending-entry-lines"]', 'spending-entry-paid-by-petra-receipt')
    await pressSelector(page, press, '[data-testid="spending-entry-cancel"]')
    await page.waitForSelector(`${SPENDING_ENTRY_PAGE} [data-testid="spending-entry-edit"]`, { visible: true, timeout: 10_000 })
    await waitForTextIn(page, SPENDING_ENTRY_PAGE, said.paidBy)
    await delay(300)
    await shoot('spending-entry-page-paid-by-petra')
    const paidBy = await page.waitForFunction(
      (selector) => [...document.querySelectorAll(selector)].find((link) => link.textContent?.trim() === 'Petra') ?? null,
      { timeout: 10_000 },
      `${SPENDING_ENTRY_PAGE} [data-testid="fact-link"]`,
    )
    await press(paidBy.asElement())
    await page.waitForSelector('[data-testid="movement-list"]', { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error("Paid by on the entry's page opened no informal loan in Loans")
    })
    if (!page.url().includes('#/loans/informal-loan?loan=')) throw new Error(`Paid by on the entry's page opened ${page.url()}, not the loan to Petra`)
    await waitForTextIn(page, '[data-testid="movement-list"]', 'Jadrolinija')
  }
}

export function spendingAddToLoansFlowIn(language, movementMonth) {
  const words = SCREEN_WORDS[language]
  const links = words.spendingLinks
  return async (page, { press, shoot: shootAs }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await openSpendingRow(page, press, 'Standing order', -60000)
    await shootAt(page, shoot, SPENDING_SPLIT_PARTS, 'spending-entry-hand-split')
    const picker = await page.waitForSelector('[data-testid="spending-entry-link-target"]', { visible: true })
    await picker.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await press(picker)
    const nearest = await page.waitForSelector('[role="option"]', { visible: true, timeout: 5_000 })
    await delay(300)
    await shoot('spending-entry-link-picker-open')
    const offered = await nearest.evaluate((option) => option.textContent ?? '')
    if (!offered.startsWith('Home loan')) throw new Error(`the nearest record offered is not the home loan's instalment: ${offered}`)
    await press(nearest)
    await page.waitForFunction(() => !document.querySelector('[role="listbox"]'), { timeout: 5_000 })
    await waitForTextIn(page, '[data-testid="spending-entry-link-note"]', links.replacesParts)
    await shootAt(page, shoot, '[data-testid="spending-entry-link-pick"]', 'spending-entry-link-below-plan')

    await press(await page.waitForSelector('[data-testid="spending-entry-add-to-loans"]:not([disabled])', { visible: true }))
    const loan = await page.waitForSelector('[data-testid="spending-add-to-loans-loan"]', { visible: true })
    await loan.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await press(loan)
    const marko = await page
      .waitForFunction(() => [...document.querySelectorAll('[role="option"]')].find((element) => element.textContent?.trim().startsWith('From Marko')) ?? null, { timeout: 5_000 })
      .catch(() => {
        throw new Error('adding a movement offers no loan from Marko')
      })
    await press(marko.asElement())
    await page.waitForFunction(() => !document.querySelector('[role="listbox"]'), { timeout: 5_000 })
    await page.waitForSelector('[data-testid="spending-add-to-loans-kind"]', { visible: true })
    await waitForTextIn(page, '[data-testid="spending-add-to-loans-replaces"]', links.replacesParts)
    if (await page.$('[data-testid="spending-entry-save"]')) throw new Error("the entry's edit page still offers its own Save while it adds a movement")
    await shootAt(page, shoot, '[data-testid="spending-add-to-loans"]', 'spending-entry-add-to-loans')
    await press(await page.waitForSelector('[data-testid="spending-add-to-loans-save"]:not([disabled])', { visible: true }))
    await toast(page, links.add.done)
    await entryEditDone(page)
    await waitForTextIn(page, '[data-testid="spending-row-link"]', 'From Marko')
    await undoIn(page, press, words)
    await dismissToasts(page)
    await page.waitForFunction(() => ![...document.querySelectorAll('[data-testid="spending-row-link"]')].some((element) => element.textContent?.includes('From Marko')), { timeout: 10_000 })

    await page.evaluate((month) => (location.hash = `#/spending/transactions?month=${month}`), movementMonth)
    await openSpendingRow(page, press, 'Marko', -150000)
    await waitForTextIn(page, '[data-testid="spending-entry-link"]', 'From Marko')
    await shootAt(page, shoot, '[data-testid="spending-entry-link"]', 'spending-entry-link-movement')
    await cancelEntryEdit(page, press)
  }
}

/**
 * The sample's repayment to Marko, whose link opens the movement's own page, with its link taken off, linked again from its dialog to the movement of his loan, where the
 * note says the whole entry goes under Loans to and from people and counts as neither spending nor income.
 */
export function spendingLinkMovementFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const links = words.spendingLinks
  return async (page, { press, shoot: shootAs }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await openSpendingRow(page, press, 'Marko', -150000)
    const linkOpen = await page.waitForSelector('[data-testid="spending-entry-link-open"]', { visible: true, timeout: 10_000 })
    const movementPage = await linkOpen.evaluate((link) => link.getAttribute('href') ?? '')
    if (!movementPage.includes('/loans/informal-loan/movement?')) throw new Error(`the row linked to a movement opens ${movementPage}, not the movement's own page`)
    await press(await page.waitForSelector('[data-testid="spending-entry-link-remove"]', { visible: true }))
    await toast(page, links.removed)
    await entryEditDone(page)
    await dismissToasts(page)
    await openSpendingRow(page, press, 'Marko', -150000)
    const picker = await page.waitForSelector('[data-testid="spending-entry-link-target"]', { visible: true })
    await picker.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await press(picker)
    const movement = await page
      .waitForFunction(() => [...document.querySelectorAll('[role="option"]')].find((element) => element.textContent?.trim().startsWith('From Marko')) ?? null, { timeout: 5_000 })
      .catch(() => {
        throw new Error('the link picker offers no movement of the loan from Marko')
      })
    await press(movement.asElement())
    await page.waitForFunction(() => !document.querySelector('[role="listbox"]'), { timeout: 5_000 })
    await waitForTextIn(page, '[data-testid="spending-entry-link-note"]', words.spendingStarter['Loans to and from people'])
    await shootAt(page, shoot, '[data-testid="spending-entry-link-pick"]', 'spending-entry-link-pick-movement')
    await cancelEntryEdit(page, press)
  }
}

/**
 * To review with the sample Loans file: the waiting row that pays the home loan's last instalment links with Link and comes back with Undo,
 * and the card of the row filed already that looks like an older instalment goes with Not now and with Link all, each undone.
 */
export function spendingInstalmentOffersFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const links = words.spendingLinks
  return async (page, { press, shoot: shootAs }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    const shown = (selector, wanted) =>
      page
        .waitForFunction((where, on) => (document.querySelector(where) !== null) === on, { timeout: 10_000 }, selector, wanted)
        .catch(() => {
          throw new Error(`${selector} is ${wanted ? 'not' : 'still'} on To review`)
        })
    await shootAt(page, shoot, '[data-testid="spending-review-offer"]', 'spending-review-offer')
    await pressSelector(page, press, '[data-testid="spending-review-link"]')
    await toast(page, links.linked)
    await shown('[data-testid="spending-review-offer"]', false)
    await undoIn(page, press, words)
    await shown('[data-testid="spending-review-offer"]', true)
    await dismissToasts(page)

    await shootAt(page, shoot, '[data-testid="spending-review-instalments"]', 'spending-review-instalments', { block: 'start' })
    await pressSelector(page, press, '[data-testid="spending-review-instalments-not-now"]')
    await toast(page, links.past.putOff)
    await shown('[data-testid="spending-review-instalments"]', false)
    await undoIn(page, press, words)
    await shown('[data-testid="spending-review-instalments"]', true)
    await dismissToasts(page)
    await pressSelector(page, press, '[data-testid="spending-review-instalments-link"]')
    await toast(page, links.past.linked(1).one)
    await shown('[data-testid="spending-review-instalments"]', false)
    await undoIn(page, press, words)
    await shown('[data-testid="spending-review-instalments"]', true)
    await dismissToasts(page)
  }
}

/** A statement row of the statements set opened in its dialog says that deleting it brings it back with the next export. */
export function spendingDeleteNoteFlowIn(language) {
  const words = SCREEN_WORDS[language]
  return async (page, { press, inspect }) => {
    const month = monthOf(addDays(SAMPLE_DAY, -2))
    await page.evaluate((wanted) => {
      window.location.hash = `#/spending/transactions?month=${wanted}`
    }, month)
    await openSpendingRow(page, press, 'Transfer to Revolut', -7500)
    const wanted = words.spendingEntries.edit.comesBack
    await page
      .waitForFunction((text) => document.querySelector('[data-testid="spending-entry-source-note"]')?.textContent?.includes(text) ?? false, { timeout: 10_000 }, wanted)
      .catch(() => {
        throw new Error('a statement row does not say that deleting it brings it back')
      })
    await delay(300)
    await inspect?.("a statement row on the entry's edit page")
    await cancelEntryEdit(page, press)
  }
}

export async function dropSpendingFile(page, path) {
  const input = await page.waitForSelector('[data-testid="spending-import-file"] input[type="file"]', { timeout: 10_000 }).catch(() => {
    throw new Error('Import offers no file input')
  })
  await input.uploadFile(path)
}

export const SPENDING_RECEIPT_FORM = '[data-testid="spending-receipt-form"]'

/** Presses Add a receipt on Entries and, where it opens a menu because a key is kept, picks typing it in, the menu's first choice. */
export async function openReceiptDialog(page, press) {
  const button = await pressSelector(page, press, '[data-testid="spending-add-receipt"]')
  if ((await button.evaluate((element) => element.getAttribute('aria-haspopup'))) !== 'menu') return
  const typeIn = await page.waitForSelector('[role="menuitem"]', { visible: true, timeout: 10_000 }).catch(() => {
    throw new Error('Add a receipt opened no menu')
  })
  await press(typeIn)
}

/** Opens the receipt dialog on Entries and uploads a photo, then waits for its QR code to be read or found missing. */
export async function uploadReceiptPhoto(page, press, path, reading = 'read') {
  await openReceiptDialog(page, press)
  const input = await page.waitForSelector('[data-testid="spending-receipt-upload"] input[type="file"]', { timeout: 10_000 }).catch(() => {
    throw new Error('the receipt dialog offers no file input')
  })
  await input.uploadFile(path)
  await page.waitForSelector(`[data-testid="spending-receipt-reading"][data-reading="${reading}"]`, { visible: true, timeout: 15_000 }).catch(async () => {
    const shown = await page.$eval('[data-testid="spending-receipt-reading"]', (element) => element.dataset.reading).catch(() => 'no form')
    throw new Error(`the receipt photo reads as ${shown}, not ${reading}`)
  })
  // The preview goes through `img-src`, so a policy without blob: leaves it empty.
  await page
    .waitForFunction(() => (document.querySelector('[data-testid="spending-receipt-preview"]')?.naturalWidth ?? 0) > 0, { timeout: 5_000 })
    .catch(() => {
      throw new Error('the receipt photo shows no preview')
    })
  await delay(300)
}

/** How many lines the row of this payee and amount shows on Entries. */
export async function rowLinesAre(page, title, cents, count) {
  await page
    .waitForFunction(
      (selector, wanted, amount, lines) =>
        [...document.querySelectorAll(selector)].some(
          (row) => row.dataset.amount === String(amount) && row.textContent?.includes(wanted) && row.querySelectorAll('[data-testid="spending-row-line"]').length === lines,
        ),
      { timeout: 10_000 },
      SPENDING_ROW,
      title,
      cents,
      count,
    )
    .catch(() => {
      throw new Error(`Transactions lists no "${title}" row of ${cents} cents with ${count} lines`)
    })
}

/** Waits for the element under `selector` that says `text`, and scrolls it to the middle of the screen. */
export async function centreOn(page, selector, text) {
  const element = await waitForTextIn(page, selector, text)
  await element.evaluate((found) => found.scrollIntoView({ block: 'center' }))
}

export async function reviewRowOf(page, payee) {
  const handle = await page.evaluateHandle((wanted) => [...document.querySelectorAll('[data-testid="spending-review-row"]')].find((row) => row.textContent?.includes(wanted)) ?? null, payee)
  const row = handle.asElement()
  if (row === null) throw new Error(`To review has no row for ${payee}`)
  return row
}

/** Money out added by touch on the sample Spending file's Transactions: the amount on the number pad, a category, saved onto today's list, and taken off again with Undo. */
export async function spendingMoneyOutFlow(page, { press, shoot, inspect }) {
  const words = SCREEN_WORDS.en
  await typeMoneyOut(page, press, words)
  await delay(300)
  await inspect?.("the entry's edit page with its amount typed")
  await shoot('spending-money-out-dialog')
  await saveSpendingEntry(page, press, words.spendingEntries.edit.added)
  await spendingRowShown(page, SPENDING_PAYEE, -2500, true)
  await inspect?.('Transactions with the new entry')
  await shoot('spending-money-out')
  await undoIn(page, press, words)
  await spendingRowShown(page, SPENDING_PAYEE, -2500, false)
  await dismissToasts(page)
}

/** The balance an account's row on Spending's Accounts shows, in cents of the account's own currency. */
async function spendingBalanceOf(page, name) {
  const text = await page
    .waitForFunction(
      (wanted) =>
        [...document.querySelectorAll('[data-testid="spending-account-row"]')]
          .find((row) => row.textContent?.includes(wanted))
          ?.querySelector('[data-testid="spending-account-balance"]')
          ?.textContent?.trim() ?? null,
      { timeout: 10_000 },
      name,
    )
    .then((handle) => handle.jsonValue())
    .catch(() => {
      throw new Error(`Accounts shows no balance for ${name}`)
    })
  const cents = Number(text.replace(/\D/g, ''))
  return /[−-]/.test(text) ? -cents : cents
}

/**
 * From the sample Spending file's Accounts: 100 euros moved from OTP current to Revolut USD, arriving as 108 dollars,
 * lists both legs on Transactions and moves both balances by as much. Deleting one leg takes both off until Undo puts
 * them back.
 */
export function spendingTransferFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const { edit } = words.spendingEntries
  const screens = words.spendingScreens
  const title = words.spendingStarter['Between my accounts']
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    const before = { out: await spendingBalanceOf(page, 'OTP current'), into: await spendingBalanceOf(page, 'Revolut USD') }
    await goTo(page, '#/spending/transactions', screens.entries)
    await typeTransfer(page, press, words)
    await saveSpendingEntry(page, press, edit.added)
    await dismissToasts(page)
    await spendingRowShown(page, title, -10000, true)
    await spendingRowShown(page, title, 10800, true)

    await goTo(page, '#/spending/accounts', screens.accounts)
    const after = { out: await spendingBalanceOf(page, 'OTP current'), into: await spendingBalanceOf(page, 'Revolut USD') }
    if (after.out !== before.out - 10000 || after.into !== before.into + 10800)
      throw new Error(`the move took OTP current from ${before.out} to ${after.out} cents and Revolut USD from ${before.into} to ${after.into}, not by 100 euros and 108 dollars`)
    await inspect?.('Accounts after the move')
    await shoot('spending-transfer-balances')

    await goTo(page, '#/spending/transactions', screens.entries)
    await openSpendingRow(page, press, title, -10000)
    await pressSelector(page, press, '[data-testid="spending-entry-delete"]')
    await toast(page, edit.deleted)
    await spendingRowShown(page, title, -10000, false)
    await spendingRowShown(page, title, 10800, false)
    await undoIn(page, press, words)
    await spendingRowShown(page, title, -10000, true)
    await spendingRowShown(page, title, 10800, true)
    await inspect?.('Transactions after Undo')
    await dismissToasts(page)
  }
}

export const spendingTransferFlow = spendingTransferFlowIn('en')

/**
 * The page that adds a Spending entry opened on a file a newer Kuna saved: the notice above it says why, Save stays off with no
 * spinner, and Cancel leaves for Entries.
 */
export function newerFileDialogFlowIn(language) {
  return async (page, { press, shoot: shootAs }) => {
    await pressSelector(page, press, '[data-testid="spending-add-entry"]')
    await page.waitForSelector(SPENDING_ENTRY_EDIT_PAGE, { visible: true, timeout: 10_000 })
    await page.waitForSelector('[data-testid="newer-file-notice"]', { visible: true, timeout: 10_000 })
    const save = await page.$eval('[data-testid="spending-entry-save"]', (button) => ({ disabled: button.disabled, loading: button.querySelector('.animate-spin') !== null }))
    if (!save.disabled || save.loading) throw new Error(`Save is disabled=${save.disabled} and spinning=${save.loading} on a file a newer Kuna saved`)
    await delay(400)
    await shootAs(language === 'en' ? 'dialog-newer-file-entry' : `dialog-newer-file-entry-${language}`)
    await pressSelector(page, press, '[data-testid="spending-entry-cancel"]')
    await dialogGone(page, SPENDING_ENTRY_EDIT_PAGE)
  }
}

/** A new account from Accounts starts today, so a balance typed from the bank's screen is not counted twice. */
export async function spendingAccountOpensTodayFlow(page, { press }) {
  await pressSelector(page, press, '[data-testid="spending-add-account"]')
  await page.waitForSelector(`${SPENDING_ACCOUNT_EDIT_PAGE} [data-testid="spending-account-name"]`, { visible: true, timeout: 10_000 })
  if (!page.url().includes('#/spending/account/new')) throw new Error(`Add on Accounts opened ${page.url()}, not the page that adds an account`)
  const shown = await page.$eval('[data-testid="spending-account-opened-on"] input', (input) => input.value)
  const local = await page.evaluate(() => {
    const now = new Date()
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  })
  if (shown !== local) throw new Error(`a new account from Accounts opens on ${shown}, not today`)
  await delay(300)
}

/**
 * A new Spending file with the bank sync set up offers Link a bank beside Add by hand. Link a bank opens the page that adds
 * an account with its rows from the bank, and Add asks for the IBAN the bank sync finds the account by.
 */
export function spendingFirstAccountBankFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const choice = words.spendingAccounts.rowsFromChoice
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await page.waitForSelector('[data-testid="spending-empty"]', { visible: true, timeout: 10_000 })
    await delay(300)
    await inspect?.('the empty Overview with the bank sync set up')
    await shoot('spending-first-account-bank-empty')
    await pressSelector(page, press, '[data-testid="spending-overview-link-bank"]')
    await page.waitForSelector(`${SPENDING_ACCOUNT_EDIT_PAGE} [data-testid="spending-account-name"]`, { visible: true, timeout: 10_000 })
    await delay(300)
    const picked = await page.$eval('[data-testid="spending-account-rows-from"] [aria-pressed="true"]', (button) => button.textContent?.trim() ?? '')
    if (picked !== words.spendingAccounts.rowsFrom['bank-link']) throw new Error(`Link a bank opens the page that adds an account with "${picked}" picked`)
    await fill(page, 'spending-account-name', language === 'en' ? 'Current account' : 'Tekući račun')
    await pressSelector(page, press, '[data-testid="spending-account-save"]')
    await waitForTextIn(page, SPENDING_ACCOUNT_EDIT_PAGE, choice.ibanNeeded)
    await delay(300)
    await inspect?.('the page that adds an account linked to a bank with no IBAN')
    await shoot('spending-first-account-bank')
    // A later source, such as the statement file for days a lapsed link missed, is added under the first.
    await pressSelector(page, press, '[data-testid="spending-account-source-add"]')
    await page.waitForSelector('[data-testid="spending-account-source-from"]', { visible: true, timeout: 5_000 }).catch(() => {
      throw new Error('Add a later source shows no day it starts on')
    })
    await scrollIntoDialogView(page, '[data-testid="spending-account-sources"]')
    await delay(300)
    await shoot('spending-first-account-bank-statement-file')
  }
}

/** A new Spending file asks for one account on the page that adds one, then says on Overview what comes next and opens Import. */
export function spendingFirstAccountFlowIn(language) {
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await page.waitForSelector('[data-testid="spending-empty"]', { visible: true, timeout: 10_000 })
    await pressSelector(page, press, '[data-testid="spending-overview-add-account"]')
    await page.waitForSelector(`${SPENDING_ACCOUNT_EDIT_PAGE} [data-testid="spending-account-name"]`, { visible: true, timeout: 10_000 })
    await delay(300)
    const openedOn = await page.$eval('[data-testid="spending-account-opened-on"] input', (input) => input.value)
    if (!openedOn.endsWith('-01')) throw new Error(`the first account on Overview opens on ${openedOn}, not the first of the month`)
    await inspect?.('the page that adds the first account from an empty Overview')
    await shoot('spending-first-account')
    await fill(page, 'spending-account-name', 'Current account')
    await pressSelector(page, press, '[data-testid="spending-account-save"]')
    await page.waitForSelector('[data-testid="getting-set-up"] [data-line="first-entries"]', { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error('Overview does not say what comes after the first account')
    })
    await dismissToasts(page)
    await pressSelector(page, press, '[data-line="first-entries"] a')
    await page
      .waitForFunction(() => window.location.hash.includes('tab=import'), { timeout: 10_000 })
      .catch(() => {
        throw new Error('The first entries line did not open Import')
      })
  }
}

export const spendingFirstAccountFlow = spendingFirstAccountFlowIn('en')

/**
 * On the sample Spending file's Entries opened as Analysis opens it, with the new flat's label over the two whole months before
 * this one in `?from=` and `?to=`: the span shows in the month select, or as a chip on a phone, and the label's total counts
 * only those two months' rent and bills, 2 × (600.00 + 118.40). On a phone no chip that fits is folded into "+N more", and taking
 * off the span chip goes to every month, as a label picked by hand does.
 */
export function spendingEntriesSpanFlowIn(language) {
  const flat = language === 'en' ? 'New flat' : 'Novi stan'
  return async (page, { shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await page.waitForSelector('[data-testid="spending-transactions"]', { visible: true, timeout: 10_000 })
    await page.evaluate(() => {
      const day = new Date()
      const first = new Date(day.getFullYear(), day.getMonth() - 2, 1)
      const last = new Date(day.getFullYear(), day.getMonth(), 0)
      const text = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
      window.location.hash = `#/spending/transactions?from=${text(first)}&to=${text(last)}&label=fa4e3000-0000-4000-8000-000000002002`
    })
    await page.waitForSelector('[data-testid="spending-filter-total"]', { visible: true, timeout: 10_000 })
    const total = await page.$eval('[data-testid="spending-filter-total"]', (row) => ({ text: row.textContent ?? '', spent: row.querySelector('[data-spent]')?.getAttribute('data-spent') ?? null }))
    if (!total.text.includes(flat)) throw new Error(`Entries over a span sums up another: ${total.text}`)
    if (total.spent !== '143680') throw new Error(`the new flat over two months sums ${total.spent} cents, not 143680`)
    const phone = (await page.$('[data-testid="spending-filter-chips"]')) !== null
    const shown = phone
      ? await page.$$eval('[data-testid="spending-filter-chips"] [data-testid="filter-chip"], [data-testid="filter-chip-copy"] > div:first-child > *', (chips) =>
          chips.map((chip) => chip.textContent?.trim() ?? ''),
        )
      : [await page.$eval('[data-testid="spending-filter-month"]', (select) => select.textContent?.trim() ?? '')]
    if (!shown.some((text) => text.includes('–'))) throw new Error(`Entries over a span names no span: ${shown.join(', ')}`)
    if (phone) await expectNoFittingChipFolded(page)
    const cut = phone
      ? []
      : await page.$eval('[data-testid="spending-filter-month"]', (select) =>
          [select, ...select.querySelectorAll('*')].filter((part) => part.scrollWidth > part.clientWidth + 1).map((part) => part.textContent?.trim() ?? ''),
        )
    if (cut.length > 0) throw new Error(`the month select cuts the span short: ${cut.join(', ')}`)
    await inspect?.("Entries over Analysis's span")
    await shoot('spending-entries-span')
    if (!phone) return
    const spanChip = () =>
      page.evaluate(() => {
        const chip = [...document.querySelectorAll('[aria-label*="–"]')].find((each) => each.closest('[data-testid="filter-chip-copy"]') === null)
        if (!(chip instanceof HTMLElement)) return false
        chip.click()
        return true
      })
    if (!(await spanChip())) {
      await page.click('[data-testid="spending-filter-chips"] [data-testid="more-filters"]')
      await page.waitForFunction(() => [...document.querySelectorAll('[aria-label*="–"]')].some((each) => each.closest('[data-testid="filter-chip-copy"]') === null), { timeout: 10_000 })
      if (!(await spanChip())) throw new Error('Entries over a span shows no span chip to take off')
    }
    await page.waitForFunction(() => window.location.hash.includes('month=all') && !window.location.hash.includes('from='), { timeout: 10_000 })
  }
}

/**
 * On the sample Spending file's Entries: a label picked shows its total above the list. At a phone's width the first entry
 * starts on the first screen, the filters sit in a sheet behind a Filters button, and the picked label's chip, the only one
 * since every month goes with it, takes it off and goes back to this month.
 */
export function spendingEntryFiltersFlowIn(language) {
  const { filterChips } = SCREEN_WORDS[language]
  const trip = language === 'en' ? 'Boston trip' : 'Put u Boston'
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await page.waitForSelector('[data-testid="spending-transactions"]', { visible: true, timeout: 10_000 })
    const phone = (await page.$('[data-testid="open-filters"]')) !== null
    if (phone) {
      const firstRow = await page.$eval('[data-testid="spending-row"]', (row) => row.getBoundingClientRect().top + window.scrollY)
      const height = await page.evaluate(() => window.innerHeight)
      if (firstRow > height) throw new Error(`the first entry starts at ${Math.round(firstRow)} px, below a phone's first screen of ${height} px`)
      await pressSelector(page, press, '[data-testid="open-filters"]')
      await page.waitForSelector('[data-testid="spending-filter-sheet"]', { visible: true, timeout: 10_000 })
      await chooseStartingWith(page, press, '[data-testid="spending-filter-sheet"] [data-testid="spending-filter-label"]', trip)
      await inspect?.('the filter sheet with a label picked')
      await shoot('spending-filter-sheet')
      await pressSelector(page, press, '[data-testid="filters-show"]')
      await page.waitForFunction(() => !document.querySelector('[data-testid="spending-filter-sheet"]'), { timeout: 5_000 })
    } else {
      await chooseStartingWith(page, press, '[data-testid="spending-filter-label"]', trip)
    }
    await page.waitForSelector('[data-testid="spending-filter-total"]', { visible: true, timeout: 10_000 })
    const total = await page.$eval('[data-testid="spending-filter-total"]', (row) => row.textContent ?? '')
    if (!total.includes(trip)) throw new Error(`Entries filtered by ${trip} sums up another: ${total}`)
    const labelPage = await page.$eval('[data-testid="spending-filter-total"] [data-testid="spending-filter-page"]', (link) => link.getAttribute('href') ?? '')
    if (!labelPage.includes('/spending/label?')) throw new Error(`the label's total does not open its page but ${labelPage}`)
    await inspect?.('Entries filtered by a label')
    await shoot('spending-entries-label-total')
    if (!phone) return
    const chipsShown = () => page.$$eval('[data-testid="spending-filter-chips"] [data-testid="filter-chip"]', (found) => found.map((chip) => chip.textContent?.trim() ?? ''))
    const chips = await chipsShown()
    if (chips.join() !== trip) throw new Error(`the chips name ${chips.join(', ')}, not ${trip} alone`)
    await pressSelector(page, press, `[data-testid="spending-filter-chips"] [data-testid="filter-chip"][aria-label="${filterChips.remove(trip)}"]`)
    await page
      .waitForFunction(() => !document.querySelector('[data-testid="spending-filter-total"]'), { timeout: 5_000 })
      .catch(() => {
        throw new Error("the label's chip did not take the label off")
      })
    const left = await chipsShown()
    if (left.length > 0) throw new Error(`taking the label off left ${left.join(', ')}, not this month`)
  }
}

/**
 * Spending's To review on the statements set with the sample Loans file: the early repayment the home loan's rule filed whole
 * is offered as an extra payment, its dialog records it in Loans and links the row, which leaves the card, and one Undo takes back both.
 */
export function spendingExtraPaymentFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const { extra } = words.spendingLinks
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await elementSays(page, '[data-testid="spending-review-extra-payments"]', [extra.title, extra.record], 'To review offers no extra payment to record')
    await inspect?.('To review with an extra payment to record')
    await shootAt(page, shoot, '[data-testid="spending-review-extra-payments"]', 'spending-review-extra-payments')
    await pressSelector(page, press, '[data-testid="spending-review-extra-payment"]:not([data-with-instalment]) [data-testid="spending-review-extra-payment-record"]')
    await page.waitForSelector('[data-testid="spending-extra-payment"]', { visible: true, timeout: 5_000 })
    await delay(300)
    await inspect?.('the dialog that records an extra payment')
    await shoot('spending-extra-payment-dialog')
    await pressSelector(page, press, '[data-testid="spending-extra-payment-save"]')
    await toast(page, extra.done)
    await page.waitForFunction(() => document.querySelectorAll('[data-testid="spending-review-extra-payment"]:not([data-with-instalment])').length === 0, { timeout: 10_000 })
    await undoIn(page, press, words)
    await page.waitForSelector('[data-testid="spending-review-extra-payment"]:not([data-with-instalment])', { visible: true, timeout: 10_000 })
    await dismissToasts(page)
  }
}

/**
 * To review with the statements set and the sample Loans file: the debit that pays the home loan's latest instalment and an
 * extra payment opens a dialog naming the instalment it links as well, starting at what the row pays beyond it. Saving splits
 * the row and links both, and Undo brings the offer back.
 */
export function spendingExtraPaymentWithInstalmentFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const { extra } = words.spendingLinks
  const OFFER = '[data-testid="spending-review-extra-payment"][data-with-instalment]'
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await page.waitForSelector(OFFER, { visible: true, timeout: 10_000 })
    await inspect?.('To review with a debit that pays an instalment and an extra payment')
    await shootAt(page, shoot, OFFER, 'spending-review-extra-payment-with-instalment')
    await pressSelector(page, press, `${OFFER} [data-testid="spending-review-extra-payment-record"]`)
    await page.waitForSelector('[data-testid="spending-extra-payment-instalment"]', { visible: true, timeout: 5_000 })
    await delay(300)
    await inspect?.('the dialog that records an extra payment and links the instalment as well')
    await shoot('spending-extra-payment-with-instalment-dialog')
    await pressSelector(page, press, '[data-testid="spending-extra-payment-save"]')
    await toast(page, extra.done)
    await page.waitForSelector(OFFER, { hidden: true, timeout: 10_000 })
    await undoIn(page, press, words)
    await page.waitForSelector(OFFER, { visible: true, timeout: 10_000 })
    await dismissToasts(page)
  }
}

/** The quick add button whose words hold the name. */
async function quickAddButton(page, name) {
  const handle = await page
    .waitForFunction((wanted) => [...document.querySelectorAll('[data-testid="spending-quick-add-button"]')].find((button) => button.textContent?.includes(wanted)) ?? null, { timeout: 10_000 }, name)
    .catch(() => {
      throw new Error(`no Quick add button for ${name}`)
    })
  return handle.asElement()
}

/** Presses the toast's button with these words. */
async function pressToastButton(page, press, label) {
  const button = await page
    .waitForFunction((selector, wanted) => [...document.querySelectorAll(`${selector} button`)].find((element) => element.textContent?.trim() === wanted) ?? null, { timeout: 5_000 }, TOAST, label)
    .catch(() => {
      throw new Error(`no toast offers ${label}`)
    })
  await press(button.asElement())
}

/**
 * On the years set's Entries of every month, over two years of made-up entries: the list has no Show all and renders only the rows
 * near the window, it scrolls to its oldest entry, the rent of its first month, and a row that holds the keyboard's focus stays in
 * the page while the list scrolls away from it. Its search finds the car bought for 1,500.00 by the amount typed with either
 * decimal mark and by its payee, and says so when it finds nothing.
 */
export function spendingLongListFlowIn(language) {
  const grouped = language === 'en' ? '1,500.00' : '1.500,00'
  const otherMark = language === 'en' ? '1500,00' : '1500.00'
  return async (page, { shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    const rendered = () => page.$$eval(SPENDING_ROW, (rows) => rows.length)
    const toBottom = async () => {
      for (let step = 0; step < 6; step += 1) {
        await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
        await delay(250)
      }
    }
    await page.waitForSelector(SPENDING_ROW, { visible: true, timeout: 10_000 })
    if ((await page.$('[data-testid="show-all"]')) !== null) throw new Error('Entries of every month still keeps its older entries behind Show all')
    if ((await rendered()) >= 100) throw new Error(`Entries renders ${await rendered()} rows of a long list, not only those near the window`)

    await toBottom()
    const last = await page.$$eval(SPENDING_ROW, (rows) => rows.at(-1)?.dataset.amount ?? '')
    if (last !== '-60000') throw new Error(`the list scrolled to its end shows ${last} last, not the rent of its first month`)
    if ((await rendered()) >= 100) throw new Error(`Entries renders ${await rendered()} rows at its end, not only those near the window`)
    await inspect?.('the end of a long list of entries')
    await shoot('spending-long-list-end')

    await page.evaluate(() => window.scrollTo(0, 0))
    await delay(300)
    const focused = await page.$eval(`${SPENDING_ROW} a[href]`, (link) => {
      link.focus()
      return link.getAttribute('href') ?? ''
    })
    await toBottom()
    const kept = await page.evaluate((href) => document.activeElement?.getAttribute('href') === href && document.activeElement.isConnected, focused)
    if (!kept) throw new Error('the focused row left the page when the list scrolled away from it')
    await page.evaluate(() => (document.activeElement instanceof HTMLElement ? document.activeElement.blur() : undefined))
    await page.evaluate(() => window.scrollTo(0, 0))
    await delay(300)

    const finds = async (text, why) => {
      await fill(page, 'spending-entries-search', text)
      await page
        .waitForFunction(
          (selector) => {
            const rows = [...document.querySelectorAll(selector)]
            return rows.length === 1 && rows[0].textContent?.includes('Example Car Dealer')
          },
          { timeout: 5_000 },
          SPENDING_ROW,
        )
        .catch(() => {
          throw new Error(why)
        })
    }
    await finds(grouped, `the search for ${grouped} does not find the car alone`)
    await inspect?.('a long list of entries searched by an amount')
    await shoot('spending-long-list-search')
    await finds(otherMark, `the search for ${otherMark}, with the other decimal mark, does not find the car alone`)
    await finds('car dealer', 'the search by payee does not find the car alone')
    await fill(page, 'spending-entries-search', 'no such payee anywhere')
    await page.waitForSelector('[data-testid="spending-search-none"]', { visible: true, timeout: 5_000 }).catch(() => {
      throw new Error('a search that finds nothing does not say so')
    })
    await fill(page, 'spending-entries-search', '')
    await page.waitForSelector(SPENDING_ROW, { visible: true, timeout: 5_000 })
  }
}

/** On the sample Spending file's Entries: the coffee's Quick add button adds one entry for today, split into the coffee and its tip, and Undo takes it back. */
export function spendingQuickAddFlowIn(language) {
  const quick = language === 'en' ? quickAddEnglish : quickAddCroatian
  const writes = language === 'en' ? writesEnglish : writesCroatian
  const coffee = language === 'en' ? 'Coffee' : 'Kava'
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs?.(language === 'en' ? name : `${name}-${language}`)
    const rowCount = () => page.$$eval('[data-testid="spending-row"]', (rows) => rows.length)
    const rowsAre = (count, why) =>
      page
        .waitForFunction((wanted) => document.querySelectorAll('[data-testid="spending-row"]').length === wanted, { timeout: 10_000 }, count)
        .catch(() => {
          throw new Error(why)
        })
    await page.waitForSelector('[data-testid="spending-quick-add"]', { visible: true, timeout: 10_000 })
    const before = await rowCount()
    await inspect?.('Entries with its Quick add card')
    await shoot('spending-entries-quick-add')
    await press(await quickAddButton(page, coffee))
    await toast(page, quick.added(coffee))
    await rowsAre(before + 1, 'the Quick add button added no entry')
    const amount = language === 'en' ? '2.00' : '2,00'
    const added = await page.$$eval('[data-testid="spending-row"]', (rows, wanted) => rows.some((row) => row.textContent?.includes('Café on the square') && row.textContent?.includes(wanted)), amount)
    if (!added) throw new Error('the new entry is not the coffee and its tip of 2.00')
    await inspect?.('Entries after a quick add, with its toast')
    await shoot('spending-quick-add-added')
    await pressToastButton(page, press, writes.undo)
    await toast(page, writes.undone)
    await rowsAre(before, 'Undo did not take the quick add back')
  }
}

/**
 * On the sample Spending file's Overview: the Quick add card sits directly above Latest entries, and the coffee's button adds
 * today's entry, which Latest entries then leads with.
 */
export function spendingOverviewQuickAddFlowIn(language) {
  const quick = language === 'en' ? quickAddEnglish : quickAddCroatian
  const coffee = language === 'en' ? 'Coffee' : 'Kava'
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs?.(language === 'en' ? name : `${name}-${language}`)
    await page.waitForSelector('[data-testid="spending-quick-add"]', { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error('Overview shows no Quick add card')
    })
    const placed = await page.evaluate(() => {
      const card = document.querySelector('[data-testid="spending-quick-add"]')
      const latest = document.querySelector('[data-testid="spending-latest"]')
      const grid = card?.parentElement
      return latest !== null && grid !== null && grid !== undefined && grid.nextElementSibling === latest.parentElement
    })
    if (!placed) throw new Error('the Quick add card is not directly above Latest entries')
    await inspect?.('Overview with its Quick add card above Latest entries')
    await shoot('spending-overview-quick-add')
    await press(await quickAddButton(page, coffee))
    await toast(page, quick.added(coffee))
    await page
      .waitForFunction(() => document.querySelector('[data-testid="spending-latest-row"]')?.textContent?.includes('Café on the square') ?? false, { timeout: 10_000 })
      .catch(() => {
        throw new Error('Latest entries does not lead with the quick add Overview just wrote')
      })
  }
}

/** On the sample Spending file's Entries: a third entry like two before it offers Make a Quick add, whose button then shows on the Quick add card. */
export function spendingShortcutOfferFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const quick = language === 'en' ? quickAddEnglish : quickAddCroatian
  const payee = 'Kiosk on the corner'
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs?.(language === 'en' ? name : `${name}-${language}`)
    await page.waitForSelector('[data-testid="spending-quick-add"]', { visible: true, timeout: 10_000 })
    for (const time of [1, 2, 3]) {
      await newSpendingEntry(page, press, words, 'out')
      await chooseStartingWith(page, press, '[data-testid="spending-entry-account"]', 'Cash')
      await typeAmount(page, press, 'spending-entry-amount', '1.5')
      await choose(page, press, await page.$('[data-testid="spending-entry-category"]'), words.spendingStarter.Groceries)
      await fill(page, 'spending-entry-payee', payee)
      await pressSelector(page, press, '[data-testid="spending-entry-save"]')
      await toast(page, words.spendingEntries.edit.added)
      const offered = await page.evaluate((selector, wanted) => [...document.querySelectorAll(`${selector} button`)].some((element) => element.textContent?.trim() === wanted), TOAST, quick.make)
      if (offered !== (time === 3)) throw new Error(`entry ${time} of three ${offered ? 'offers' : 'does not offer'} a quick add`)
      if (time < 3) await dismissToasts(page)
    }
    await inspect?.('the toast that offers a quick add')
    await shoot('spending-shortcut-offer')
    await pressToastButton(page, press, quick.make)
    await toast(page, quick.made)
    await quickAddButton(page, payee)
    await inspect?.('the Quick add card with the new quick add')
    await shoot('spending-shortcut-offer-made')
  }
}

const QUICK_ADD_PAGE = '[data-testid="spending-quick-add-page"]'
const QUICK_ADD_EDIT_PAGE = '[data-testid="spending-shortcut-edit-page"]'

/** Opens the page of quick adds from Change on the Quick add card. */
export async function openQuickAdds(page, press) {
  await pressSelector(page, press, '[data-testid="spending-quick-add-change"]')
  await page.waitForSelector('[data-testid="spending-quick-adds-page"] [data-testid="spending-shortcuts"]', { visible: true, timeout: 10_000 }).catch(() => {
    throw new Error('Change on the Quick add card opened no page of quick adds')
  })
  if (!page.url().includes('#/spending/quick-adds')) throw new Error(`Change on the Quick add card opened ${page.url()}, not the page of quick adds`)
  await delay(300)
}

/**
 * On the sample Spending file's Entries: Change on the Quick add card opens the page of quick adds, whose first row, the coffee,
 * opens its page with its two parts in Category and Amount, no Labels column since neither has a label, and the tip's amount on
 * its category's line. Its Edit opens the page that changes it, where a third part is added and taken off again and
 * the payee field offers known payees.
 */
export function spendingQuickAddPagesFlowIn(language) {
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs?.(language === 'en' ? name : `${name}-${language}`)
    await page.waitForSelector('[data-testid="spending-quick-add"]', { visible: true, timeout: 10_000 })
    await openQuickAdds(page, press)
    await inspect?.('the page of quick adds')
    await shoot('spending-quick-adds')
    await pressSelector(page, press, '[data-testid="spending-shortcut"] a')
    await page.waitForSelector(`${QUICK_ADD_PAGE} [data-testid="spending-quick-add-page-edit"]`, { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error("a quick add's row opened no page of the quick add")
    })
    if (!page.url().includes('#/spending/quick-add?quick-add=')) throw new Error(`a quick add's row opened ${page.url()}, not its page`)
    const shownParts = (await page.$$(`${QUICK_ADD_PAGE} [data-testid="spending-quick-add-part"]`)).length
    if (shownParts !== 2) throw new Error(`the coffee quick add's page shows ${shownParts} parts, not its coffee and its tip`)
    const columns = await page.$$eval(`${QUICK_ADD_PAGE} [data-testid="spending-quick-add-parts"] thead th`, (headings) => headings.length)
    if (columns !== 2) throw new Error(`the coffee quick add's parts, none with a label, show ${columns} columns, not Category and Amount`)
    const tipOffset = await page.$eval(`${QUICK_ADD_PAGE} [data-testid="spending-quick-add-part"]:last-child`, (row) => {
      const category = row.querySelector('td:first-child a')?.getBoundingClientRect()
      const amount = row.querySelector('td:last-child .figure')?.getBoundingClientRect()
      return category === undefined || amount === undefined ? null : Math.abs(category.top + category.bottom - amount.top - amount.bottom) / 2
    })
    if (tipOffset === null || tipOffset > 3) throw new Error(`the tip's amount sits ${tipOffset} px off its category's line, not on it`)
    await inspect?.("a quick add's page")
    await shoot('spending-quick-add-page')
    await pressSelector(page, press, `${QUICK_ADD_PAGE} [data-testid="spending-quick-add-page-edit"]`)
    await page.waitForSelector(`${QUICK_ADD_EDIT_PAGE} [data-testid="spending-shortcut-name"]`, { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error("Edit on a quick add's page opened no page to change it")
    })
    if (!page.url().includes('#/spending/quick-add/edit?quick-add=')) throw new Error(`Edit on a quick add's page opened ${page.url()}, not its edit page`)
    await delay(300)
    const parts = () => page.$$eval('[data-testid="spending-shortcut-part"]', (found) => found.length)
    if ((await parts()) !== 2) throw new Error('the coffee quick add does not show its coffee and its tip')
    if ((await page.$('[data-testid="spending-shortcut-total"]')) === null) throw new Error("the quick add's edit page does not say what a tap writes")
    await inspect?.("the quick add's edit page with two parts")
    await shoot('spending-shortcut-edit')
    await pressSelector(page, press, '[data-testid="spending-shortcut-add-part"]')
    if ((await parts()) !== 3) throw new Error('Add a part added no part')
    await pressSelector(page, press, '[data-testid="spending-shortcut-part"]:last-child [data-testid="spending-shortcut-remove-part"]')
    if ((await parts()) !== 2) throw new Error('Remove did not take the part off')
    const payee = await pressSelector(page, press, '[data-testid="spending-shortcut-payee"]')
    const held = await payee.evaluate((element) => element.value)
    await payee.evaluate((element) => element.select())
    await page.keyboard.type(held.slice(0, 3))
    await page.waitForSelector('[role="listbox"] [role="option"]', { visible: true, timeout: 5_000 }).catch(() => {
      throw new Error('the quick add payee field offers no known payees')
    })
    await delay(300)
    await shoot('spending-shortcut-payees')
    await page.keyboard.press('Escape')
  }
}

const SPENDING_PAYEE_WORDS = { en: spendingPayeesEnglish, hr: spendingPayeesCroatian }

/**
 * On the sample Spending file's Payees: This month and All time each keep the period in the address, and Last 12 months
 * takes it out again. The largest payee of money out opens their page on the period, showing the money out the row showed, and
 * its Money out tile opens Entries on the same months filtered to them, with a chip for each and the same total, on Last 12
 * months and again on All time. The payee's chip takes the payee off.
 */
export function spendingPayeesFlowIn(language) {
  const words = SPENDING_PAYEE_WORDS[language]
  const lastTwelveMonths = SCREEN_WORDS[language].spendingEntries.filters.lastTwelveMonths
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await page.waitForSelector('[data-testid="spending-payees-paid"]', { visible: true, timeout: 10_000 })
    for (const [label, period] of [
      [words.period.month, 'month'],
      [words.period.all, 'all'],
      [words.period.year, null],
    ]) {
      await pressButton(page, press, '[data-testid="spending-payees-period"] button', label)
      await page
        .waitForFunction((wanted) => new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('period') === wanted, { timeout: 5_000 }, period)
        .catch(() => {
          throw new Error(`${label} left the address at ${page.url()}`)
        })
    }
    await inspect?.('the Payees tab')
    await shoot('spending-payees')
    const { name } = await openPayeeEntries(page, press, 'last-12-months', () => shoot('spending-payee'))
    const phone = (await page.$('[data-testid="spending-filter-chips"]')) !== null
    if (phone) await expectNoFittingChipFolded(page)
    // A phone's one line of chips folds those it has no room for behind "+N more", whose pop-up lists them.
    const more = phone ? await page.$('[data-testid="spending-filter-chips"] [data-testid="more-filters"]') : null
    if (more !== null) {
      await press(more)
      await page.waitForSelector('[data-reka-popper-content-wrapper] button', { visible: true, timeout: 5_000 })
      await delay(250)
    }
    const chips = phone
      ? [...(await page.$$('[data-testid="spending-filter-chips"] [data-testid="filter-chip"]')), ...(await page.$$('[data-reka-popper-content-wrapper] button'))]
      : [await page.$('[data-testid="spending-filter-month"]'), await page.$('[data-testid="spending-filter-payee"]')]
    const chipTexts = await Promise.all(chips.map((chip) => chip.evaluate((element) => element.textContent?.trim() ?? '')))
    if (chipTexts.join('|') !== `${lastTwelveMonths}|${name}`) throw new Error(`Entries opened from ${name} shows ${chipTexts.join(', ')}, not ${lastTwelveMonths} and ${name}`)
    await inspect?.("a payee's entries")
    await shoot('spending-entries-by-payee')
    const chip = chips[1]
    await press(chip)
    await page
      .waitForFunction(() => !document.querySelector('[data-testid="spending-filter-total"]') && !new URLSearchParams(window.location.hash.split('?')[1] ?? '').has('payee'), { timeout: 5_000 })
      .catch(() => {
        throw new Error("the payee's chip did not take the payee off")
      })
    await page.evaluate(() => (window.location.hash = '#/spending/payees?period=all'))
    await page.waitForSelector('[data-testid="spending-payees-paid"] [data-testid="spending-payee-open"]', { visible: true, timeout: 10_000 })
    await openPayeeEntries(page, press, 'all')
  }
}

/**
 * Opens the largest payee of money out on Payees, checks that their page keeps the period and shows the money out the row showed,
 * then opens Entries from the page's Money out tile and checks it shows the months of the period and sums the same. Gives the
 * payee's name.
 */
async function openPayeeEntries(page, press, months, onPage = async () => {}) {
  const period = new URLSearchParams(page.url().split('#')[1]?.split('?')[1] ?? '').get('period')
  const first = await page.waitForSelector('[data-testid="spending-payees-paid"] [data-testid="spending-payee-open"]', { visible: true, timeout: 5_000 })
  const name = await first.$eval('.list-row-title', (title) => title.textContent?.trim() ?? '')
  const paid = await first.$eval('[data-amount]', (amount) => amount.getAttribute('data-amount'))
  await first.evaluate((element) => element.scrollIntoView({ block: 'center' }))
  await press(first)
  const tile = await page.waitForSelector('[data-testid="spending-payee-out"]', { visible: true, timeout: 10_000 })
  const address = await page.evaluate(() => ({ path: window.location.hash.split('?')[0], period: new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('period') }))
  if (address.path !== '#/spending/payee' || address.period !== period)
    throw new Error(`${name} on Payees opened ${address.path} on ${address.period ?? 'Last 12 months'}, not their page on ${period ?? 'Last 12 months'}`)
  const title = await page.$eval('[data-testid="screen-title"]', (heading) => heading.textContent?.trim() ?? '')
  if (title !== name) throw new Error(`${name} on Payees opened the page of ${title}`)
  const shown = await tile.$eval('[data-amount]', (amount) => amount.getAttribute('data-amount'))
  if (shown !== paid) throw new Error(`${name}'s page shows ${shown} out where Payees shows ${paid}`)
  await onPage()
  const link = await tile.$('a')
  await link.evaluate((element) => element.scrollIntoView({ block: 'center' }))
  await press(link)
  await page.waitForSelector('[data-testid="spending-filter-total"]', { visible: true, timeout: 10_000 })
  const opened = await page.evaluate(() => new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('month'))
  if (opened !== months) throw new Error(`Entries opened from ${name}'s page shows ${opened ?? 'this month'}, not ${months}`)
  const total = await page.$eval('[data-testid="spending-filter-total"]', (row) => ({ text: row.textContent ?? '', spent: row.querySelector('[data-spent]')?.getAttribute('data-spent') ?? null }))
  if (!total.text.includes(name)) throw new Error(`Entries opened from ${name} sums up another: ${total.text}`)
  if (total.spent !== paid) throw new Error(`Entries opened from ${name} sums ${total.spent} where Payees shows ${paid}`)
  return { name }
}

const PAYEES_LOOKALIKES = '[data-testid="spending-payees-lookalikes"]'
const PAYEES_ALL_ROW = '[data-testid="spending-payees-all-row"]'

/** The names of the payees All payees lists, in order. */
function listedPayees(page) {
  return page.$$eval(`${PAYEES_ALL_ROW} .list-row-title`, (titles) => titles.map((title) => title.textContent?.trim() ?? ''))
}

/** Presses the button `testid` of the suggestion whose names include every name given, and fails when no suggestion does. */
async function pressInSuggestion(page, press, names, testid) {
  for (const suggestion of await page.$$(`${PAYEES_LOOKALIKES} [data-testid="spending-payees-lookalike"]`)) {
    const title = await suggestion.$eval('.list-row-title', (element) => element.textContent?.trim() ?? '')
    if (!names.every((name) => title.includes(name))) continue
    const button = await suggestion.$(`[data-testid="${testid}"]`)
    if (button === null) throw new Error(`the suggestion of ${title} has no ${testid}`)
    await button.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await delay(200)
    await press(button)
    return
  }
  throw new Error(`Payees suggests no ${names.join(' with ')} as one firm`)
}

async function waitForPayeeRows(page, names, present) {
  await page
    .waitForFunction(
      (selector, wanted, shown) => {
        const listed = [...document.querySelectorAll(`${selector} .list-row-title`)].map((title) => title.textContent?.trim() ?? '')
        return wanted.every((name) => listed.includes(name) === shown)
      },
      { timeout: 5_000 },
      PAYEES_ALL_ROW,
      names,
      present,
    )
    .catch(async () => {
      throw new Error(`All payees ${present ? 'does not list' : 'still lists'} ${names.join(' and ')}, it lists ${(await listedPayees(page)).join(', ')}`)
    })
}

/** Presses the pick box of the All payees row named `name`. */
async function pickPayee(page, press, name) {
  const rows = await page.$$(PAYEES_ALL_ROW)
  for (const row of rows) {
    if ((await row.$eval('.list-row-title', (title) => title.textContent?.trim() ?? '')) !== name) continue
    const box = await row.$('[data-testid="list-row-pick"]')
    if (box === null) throw new Error(`${name} on All payees has no box to pick while payees are selected`)
    await box.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await delay(200)
    await press(box)
    return
  }
  throw new Error(`All payees lists no ${name} to pick`)
}

/** On the open merge dialog, picks the name to keep unless it is null, saves, and waits for the toast that says the payees were merged. */
async function mergeInDialog(page, press, words, keep) {
  await page.waitForSelector('[data-testid="spending-merge-payees-name"]', { visible: true, timeout: 5_000 }).catch(() => {
    throw new Error('Merge opened no dialog that asks which name to keep')
  })
  if (keep !== null) {
    const radios = await page.$$('[data-testid="spending-merge-payees-name"] [role="radio"]')
    let found = null
    for (const radio of radios) {
      const label = await radio.evaluate((element) => element.closest('div')?.parentElement?.textContent?.trim() ?? '')
      if (label.startsWith(keep)) found = radio
    }
    if (found === null) throw new Error(`the merge dialog offers no name ${keep} to keep`)
    await press(found)
    await delay(200)
    if ((await found.evaluate((element) => element.getAttribute('aria-checked'))) !== 'true') throw new Error(`${keep} is not the name kept after it was picked`)
  }
  await delay(300)
  await pressSelector(page, press, '[data-testid="spending-merge-payees-save"]')
  await toast(page, words.merge.merged)
  await dialogGone(page, '[data-testid="spending-merge-payees"]')
}

/**
 * On the sample Spending file's Payees, which holds Example Bank and Example Studio d.o.o.: the two are suggested as
 * one firm. Not the same drops the suggestion and Undo brings it back. Select then picks both, Merge stays off until two are picked and
 * keeps the name picked in the dialog, and Undo splits them again. Merge on the suggestion merges them under the name that has the most entries.
 */
export function spendingPayeesMergeFlowIn(language) {
  const words = SPENDING_PAYEE_WORDS[language]
  const screen = SCREEN_WORDS[language]
  const studio = 'Example Studio d.o.o.'
  const bank = 'Example Bank'
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await page.waitForSelector(`${PAYEES_LOOKALIKES} [data-testid="spending-payees-lookalike"]`, { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error('Payees suggests no payees that look like one firm')
    })
    await fill(page, 'spending-payees-find', 'example')
    await waitForPayeeRows(page, [bank, studio], true)
    await inspect?.('Payees suggesting two names of one firm')
    await shoot('spending-payees-merge-suggestion')

    const suggestionShown = () => page.$$eval('[data-testid="spending-payees-lookalike"] .list-row-title', (titles) => titles.some((title) => title.textContent?.includes('Example Bank')))
    await pressInSuggestion(page, press, [bank, studio], 'spending-payees-lookalike-not-same')
    await toast(page, words.lookalikes.notSameDone)
    await page
      .waitForFunction(() => ![...document.querySelectorAll('[data-testid="spending-payees-lookalike"] .list-row-title')].some((title) => title.textContent?.includes('Example Bank')), {
        timeout: 5_000,
      })
      .catch(() => {
        throw new Error('Not the same left the suggestion on Payees')
      })
    await undoIn(page, press, screen)
    await page
      .waitForFunction(() => [...document.querySelectorAll('[data-testid="spending-payees-lookalike"] .list-row-title')].some((title) => title.textContent?.includes('Example Bank')), {
        timeout: 5_000,
      })
      .catch(() => {
        throw new Error('Undo after Not the same did not bring the suggestion back')
      })
    if (!(await suggestionShown())) throw new Error('the suggestion is not on Payees after Undo')
    await dismissToasts(page)

    await pressSelector(page, press, '[data-testid="spending-payees-select"]')
    await page.waitForSelector('[data-testid="selection-bar"]', { visible: true, timeout: 5_000 })
    if ((await page.$(PAYEES_LOOKALIKES)) !== null) throw new Error('the suggestions stay on Payees while payees are being selected')
    const merge = '[data-testid="spending-payees-merge"]'
    if (!(await page.$eval(merge, (button) => button.disabled))) throw new Error('Merge is on before any payee is picked')
    await pickPayee(page, press, studio)
    if (!(await page.$eval(merge, (button) => button.disabled))) throw new Error('Merge is on with one payee picked')
    await pickPayee(page, press, bank)
    await page
      .waitForFunction((selector) => document.querySelector(selector)?.disabled === false, { timeout: 5_000 }, merge)
      .catch(() => {
        throw new Error('Merge stays off with two payees picked')
      })
    await delay(300)
    await inspect?.('Payees with two payees selected')
    await shoot('spending-payees-merge-selected')
    await pressSelector(page, press, merge)
    await page.waitForSelector('[data-testid="spending-merge-payees-name"]', { visible: true, timeout: 5_000 })
    await delay(300)
    await inspect?.('the dialog that merges two payees')
    await shoot('spending-payees-merge-dialog')
    await mergeInDialog(page, press, words, studio)
    await waitForPayeeRows(page, [studio], true)
    await waitForPayeeRows(page, [bank], false)
    if ((await page.$('[data-testid="selection-bar"]')) !== null) throw new Error('Payees is still being selected after the merge')
    await inspect?.('Payees with two payees merged under the name picked')
    await shoot('spending-payees-merged')
    await undoIn(page, press, screen)
    await waitForPayeeRows(page, [bank, studio], true)
    await dismissToasts(page)

    const before = (await listedPayees(page)).length
    await pressInSuggestion(page, press, [bank, studio], 'spending-payees-lookalike-merge')
    await mergeInDialog(page, press, words, null)
    await page
      .waitForFunction((selector, wanted) => document.querySelectorAll(selector).length === wanted, { timeout: 5_000 }, PAYEES_ALL_ROW, before - 1)
      .catch(() => {
        throw new Error('Merge on the suggestion left Example Bank and Example Studio as two payees')
      })
    if (await suggestionShown()) throw new Error('the suggestion stays on Payees after its payees were merged')
    await dismissToasts(page)
  }
}

/** Every one line of filter chips folds a chip behind "+N more" only when that chip has no room left beside Clear. */
async function expectNoFittingChipFolded(page) {
  const fitting = await page.$$eval('[data-testid="filter-chip-copy"]', (copies) =>
    copies.flatMap((copy) => {
      const line = copy.parentElement
      if (line?.querySelector('[data-testid="more-filters"]') === null) return []
      const shown = line.querySelectorAll('[data-testid="filter-chip"]').length
      const folded = copy.firstElementChild?.children[shown]
      const last = [...line.children].filter((child) => child !== copy).at(-1)
      if (!(folded instanceof HTMLElement) || last === undefined) return []
      const room = line.getBoundingClientRect().right - last.getBoundingClientRect().right
      return folded.offsetWidth + 6 <= room ? [`${folded.textContent?.trim() ?? ''} (${folded.offsetWidth} px folded with ${Math.round(room)} px free)`] : []
    }),
  )
  if (fitting.length > 0) throw new Error(`a chip that fits is folded into "+N more": ${fitting.join(', ')}`)
}

/** On the sample Spending file's Entries: a payee the books do not hold lists only itself as a new payee, which Enter keeps as typed. */
export function spendingPayeeNewFlowIn(language) {
  const words = SPENDING_PAYEE_WORDS[language]
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await newSpendingEntry(page, press, SCREEN_WORDS[language], 'out')
    const field = await typePayee(page, press, 'Bakery by the port')
    const listed = await payeeOptions(page, 1)
    if (listed[0] !== words.newPayee('Bakery by the port')) throw new Error(`the payee field lists ${listed.join(', ')} for a new payee`)
    await delay(250)
    await inspect?.('a new payee in the payee list')
    await shoot('spending-entry-new-payee')
    await page.keyboard.press('Enter')
    await payeeListGone(page)
    await payeeTyped(field, 'Bakery by the port', 'Enter on a new payee')
    await cancelEntryEdit(page, press)
  }
}

/**
 * On the sample Spending file's Entries: a known payee typed in full, in other case, is that payee and fills the empty category
 * with the one its entries usually go under and says so, and a category picked by hand takes the line away.
 */
export function spendingPayeeMemoryFlowIn(language) {
  const words = SPENDING_PAYEE_WORDS[language]
  const screen = SCREEN_WORDS[language]
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await newSpendingEntry(page, press, screen, 'out')
    const field = await typePayee(page, press, 'corner market')
    await page.keyboard.press('Escape')
    await payeeListGone(page)
    await payeeTyped(field, 'corner market', 'Escape on the payee list')
    const category = await page.$eval('[data-testid="spending-entry-category"]', (trigger) => trigger.textContent?.trim() ?? '')
    if (category !== screen.spendingStarter.Groceries) throw new Error(`Corner market filled the category with ${category || 'nothing'}, not ${screen.spendingStarter.Groceries}`)
    const help = () =>
      page.$$eval('[data-testid="spending-entry-edit-page"] [id$="-help"], [data-testid="spending-entry-edit-page"] [data-slot="help"]', (lines) => lines.map((line) => line.textContent?.trim() ?? ''))
    if (!(await help()).includes(words.filledFromPayee)) throw new Error('the category filled from the payee does not say so')
    await delay(250)
    await inspect?.('a category filled from the payee')
    await shoot('spending-entry-payee-memory')
    await choose(page, press, await page.$('[data-testid="spending-entry-category"]'), screen.spendingStarter['Eating out'])
    if ((await help()).includes(words.filledFromPayee)) throw new Error('a category picked by hand still says the payee filled it')
    await cancelEntryEdit(page, press)
  }
}

/**
 * The sample OTP account's edit page takes any bank's name: it opens with the bank the file names, offers the book's other bank as
 * a name is typed, and marks a name no account has as a new bank.
 */
export function spendingAccountBankNameFlowIn(language) {
  const ui = language === 'en' ? uiEnglish : uiCroatian
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await openAccountEditPage(page, press)
    const field = '[data-testid="spending-account-bank"]'
    const named = await page.$eval(`input${field}, ${field} input`, (input) => input.value)
    if (named !== 'OTP banka') throw new Error(`the account's edit page names the bank "${named}", not OTP banka`)
    const input = await pressSelector(page, press, `input${field}, ${field} input`)
    await input.evaluate((element) => element.select())
    await page.keyboard.type('Erste')
    const offered = await page
      .waitForFunction(() => [...document.querySelectorAll('[role="listbox"] [role="option"]')].map((option) => option.textContent?.trim() ?? ''), { timeout: 5_000 })
      .then((handle) => handle.jsonValue())
    if (offered[0] !== ui.bankName.fresh('Erste')) throw new Error(`the bank field offers ${offered.join(', ')} for a new bank`)
    await delay(250)
    await inspect?.('the bank field with a new bank typed')
    await shoot('spending-account-bank-name')
  }
}

/** Picks the link picker's option whose text holds the words, on the entry's edit page open. */
async function pickLinkTarget(page, press, wanted) {
  const picker = await page.waitForSelector('[data-testid="spending-entry-link-target"]', { visible: true })
  await picker.evaluate((element) => element.scrollIntoView({ block: 'center' }))
  await press(picker)
  const option = await page
    .waitForFunction((text) => [...document.querySelectorAll('[role="option"]')].find((element) => element.textContent?.includes(text)) ?? null, { timeout: 5_000 }, wanted)
    .then((handle) => handle.asElement())
  await press(option)
  await page.waitForFunction(() => !document.querySelector('[role="listbox"]'), { timeout: 5_000 })
  await delay(200)
}

/**
 * The assets set beside the sample Assets file: the land registry fee waiting on To review links as the plot's purchase and
 * leaves under Bought assets, the car's waiting roadside cover links as a cost of the car with the dialog's Category filled
 * from its last cost while a changed note turns Link off, and the car service split by hand offers its parts once a cost of the car is picked.
 */
export function spendingAssetLinkFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const links = words.spendingLinks
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await openSpendingRow(page, press, 'Land registry', -9500)
    await pickLinkTarget(page, press, links.assets.uses.bought('Plot by the sea'))
    await waitForTextIn(page, '[data-testid="spending-entry-link-note"]', words.spendingStarter['Bought assets'])
    await inspect?.("the entry's edit page linking a row as the purchase of an asset")
    await shootAt(page, shoot, '[data-testid="spending-entry-link-pick"]', 'spending-entry-asset-bought')
    await press(await page.waitForSelector('[data-testid="spending-entry-link-add"]:not([disabled])', { visible: true }))
    await toast(page, links.linked)
    await entryEditDone(page)
    await dismissToasts(page)
    await openSpendingRow(page, press, 'Example Insurance', -6240)
    await pickLinkTarget(page, press, links.assets.uses.cost('Family car'))
    await waitForTextIn(page, '[data-testid="spending-entry-category"]', words.spendingStarter['Car registration and insurance'])
    await page.waitForSelector('[data-testid="spending-entry-link-add"]:not([disabled])', { visible: true, timeout: 5_000 }).catch(() => {
      throw new Error('filling Category from the asset turned Link off')
    })
    await inspect?.("the entry's edit page linking a waiting row as a cost of an asset, with its Category filled")
    await shootAt(page, shoot, '[data-testid="spending-entry-link-pick"]', 'spending-entry-asset-cost', { block: 'end' })
    const note = await page.$eval('[data-testid="spending-entry-note"]', (input) => input.value)
    await fill(page, 'spending-entry-note', `${note} changed`)
    await page.waitForSelector('[data-testid="spending-entry-link-add"][disabled]', { timeout: 5_000 }).catch(() => {
      throw new Error('a changed note left Link on')
    })
    await fill(page, 'spending-entry-note', note)
    await press(await page.waitForSelector('[data-testid="spending-entry-link-add"]:not([disabled])', { visible: true }))
    await toast(page, links.linked)
    await entryEditDone(page)
    await dismissToasts(page)
    await openSpendingRow(page, press, 'Example Car Service', -30000)
    await pickLinkTarget(page, press, links.assets.uses.cost('Family car'))
    const parts = await page.waitForSelector('[data-testid="spending-entry-link-parts"]', { visible: true, timeout: 5_000 })
    await inspect?.("the entry's edit page linking some parts of a split row to an asset")
    await shootAt(page, shoot, '[data-testid="spending-entry-link-pick"]', 'spending-entry-asset-parts')
    await press(parts)
    await page.waitForSelector('[role="listbox"]', { visible: true, timeout: 5_000 })
    await delay(300)
    await shoot('spending-entry-asset-parts-open')
    await page.keyboard.press('Escape')
    await delay(200)
    await cancelEntryEdit(page, press)
  }
}

/**
 * On OTP's page in the statements set with the bank sync linked and a transfer on hold: the card of where its rows come from lists
 * the statement file and then the bank. Each Change opens the account's edit page with that period's first day focused, the start day
 * for the first, and giving every day to the bank link warns which file rows go first. Keeping the bank's days by hand deletes
 * only the row on hold, so the warning says so in its title and lists no rows.
 */
export function spendingAccountHandoverFlowIn(language) {
  const words = SCREEN_WORDS[language]
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    const editPageOpen = () => page.waitForSelector(`${SPENDING_ACCOUNT_EDIT_PAGE} [data-testid="spending-account-name"]`, { visible: true, timeout: 10_000 })
    await page.waitForSelector('[data-testid="spending-account-sources-card"]', { visible: true, timeout: 10_000 })
    await waitForTextIn(page, '[data-testid="spending-account-sources-card"]', words.spendingAccounts.rowsFrom['provider-file'])
    await shootAt(page, shoot, '[data-testid="spending-account-sources-card"]', 'spending-account-sources')
    await pressSelector(page, press, '[data-testid="spending-account-sources-card"] [data-testid="change-line"]:nth-child(2) [data-testid="change-edit"]')
    await editPageOpen()
    await focusIsIn(page, '[data-testid="spending-account-source-from"]', "the bank link's Change does not focus the day it starts on")
    await cancelAccountEditPage(page, press)
    await pressSelector(page, press, '[data-testid="spending-account-sources-card"] [data-testid="change-edit"]')
    await editPageOpen()
    await focusIsIn(page, '[data-testid="spending-account-opened-on"]', "the statement file's Change does not focus the start day")
    await pressSelector(page, press, '[data-testid="spending-account-source-remove"]')
    await pressSelector(page, press, '[data-testid="spending-account-rows-from"] [data-value="bank-link"]')
    await page.waitForSelector('[data-testid="spending-account-handover"]', { visible: true, timeout: 5_000 }).catch(() => {
      throw new Error('giving the statement file days to the bank link shows no warning of the rows that go')
    })
    const save = await page.$eval('[data-testid="spending-account-save"]', (button) => button.textContent?.trim() ?? '')
    if (save !== words.spendingAccounts.form.cutover.save) throw new Error(`the edit page saves the handover with "${save}"`)
    await scrollIntoDialogView(page, '[data-testid="spending-account-handover"]')
    await delay(300)
    await inspect?.("the account's edit page warning which rows go when the bank link takes the statement file days")
    await shoot('spending-account-handover')
    await cancelAccountEditPage(page, press)
    await pressSelector(page, press, '[data-testid="spending-account-sources-card"] [data-testid="change-line"]:nth-child(2) [data-testid="change-edit"]')
    await editPageOpen()
    await pressSelector(page, press, '[data-testid="spending-account-source"] [data-value="by-hand"]')
    await waitForTextIn(page, '[data-testid="spending-account-handover"]', words.spendingAccounts.form.handover.heldTitle(1).one).catch(() => {
      throw new Error('keeping the bank days by hand does not warn that the row on hold goes')
    })
    if ((await page.$('[data-testid="spending-account-handover"] ul')) !== null) throw new Error('the warning of a row on hold alone draws a list of rows')
    await scrollIntoDialogView(page, '[data-testid="spending-account-handover"]')
    await delay(300)
    await inspect?.("the account's edit page warning that only a bank row on hold goes when the bank days are kept by hand")
    await shoot('spending-account-handover-held')
  }
}

/** What the address of the page names in `?key=`. */
async function addressQuery(page, key) {
  return page.evaluate((wanted) => new URLSearchParams(window.location.hash.split('?')[1] ?? '').get(wanted), key)
}

/**
 * On the people Spending file's page of Corner market: the average tile opens Entries over the whole months it reads for them,
 * and an entry tapped on the page opens its own page, which Back leaves for the payee's page again. Edit details opens their edit page filled from the
 * record, a note saved shows on the page and one Undo takes it off, the spelling CORNER MARKET D.O.O. shows as a tag with how
 * many entries leave with it and, taken off, goes from the page until one Undo, a rename keeps the page and its old name among the other
 * names until Undo, and Same payee as joins Ana Horvat in until Undo. On Entries filtered to Corner market, the name in the
 * totals line opens the page on the period Entries shows, and a saved entry's page links its payee's page.
 */
export function spendingPayeeDetailsFlowIn(language) {
  const shared = SCREEN_WORDS[language]
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    const title = () => page.$eval('[data-testid="screen-title"]', (heading) => heading.textContent?.trim() ?? '')
    const pageHeader = () => page.$eval('[data-testid="screen-title"]', (heading) => heading.closest('header')?.textContent ?? '')
    const openPayeeEditPage = async () => {
      await pressSelector(page, press, '[data-testid="spending-payee-edit"]')
      await page.waitForSelector(`${PAYEE_EDIT_PAGE} [data-testid="spending-payee-name"]`, { visible: true, timeout: 10_000 })
      if (!page.url().includes('#/spending/payee/edit?payee=')) throw new Error(`Edit details on a payee's page opened ${page.url()}, not their edit page`)
    }
    const payeeEditPageGone = () => page.waitForFunction((selector) => !document.querySelector(selector), { timeout: 5_000 }, PAYEE_EDIT_PAGE)
    await page.waitForSelector('[data-testid="spending-payee-average"]', { visible: true, timeout: 10_000 })
    const average = await page.$eval('[data-testid="spending-payee-average"] a', (link) => link.getAttribute('href') ?? '')
    const averaged = new URLSearchParams(average.split('?')[1] ?? '')
    if (averaged.get('payee') !== 'CORNER MARKET' || !/^\d{4}-\d{2}-01$/.test(averaged.get('from') ?? '') || !/^\d{4}-\d{2}-\d{2}$/.test(averaged.get('to') ?? ''))
      throw new Error(`the average tile opens ${average}, not Corner market's entries over the months it reads`)

    await pressSelector(page, press, '[data-testid="spending-payee-entries"] [data-testid="spending-row"]')
    await page.waitForSelector(`${SPENDING_ENTRY_PAGE} [data-testid="spending-entry-edit"]`, { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error("an entry on the payee's page opened no page of its own")
    })
    await page.goBack()
    await page.waitForSelector('[data-testid="spending-payee-average"]', { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error("Back on the entry's page did not return to the payee's page")
    })

    await openPayeeEditPage()
    const shown = await page.$eval(PAYEE_EDIT_PAGE, (form) => form.textContent ?? '')
    const name = await page.$eval('[data-testid="spending-payee-name"]', (input) => (input instanceof HTMLInputElement ? input.value : (input.querySelector('input')?.value ?? '')))
    if (name !== 'Corner market' || !shown.includes('CORNER MARKET D.O.O.') || !shown.includes('HR6212345670000000001'))
      throw new Error(`the details page opens on ${name}, not filled from Corner market's record: ${shown.slice(0, 200)}`)
    const ibanTags = await page.$$eval(`${PAYEE_EDIT_PAGE} [data-slot="itemText"]`, (tags) => tags.map((tag) => (tag.textContent ?? '').trim().replace(/\s+/g, ' ')))
    if (ibanTags.length === 0 || !ibanTags.every((tag) => /^HR\d{19} · \d+ \S+$/.test(tag)))
      throw new Error(`the IBAN tags read ${ibanTags.join(', ')}, not each IBAN with how many entries leave with it`)
    await delay(300)
    await inspect?.("a payee's edit page")
    await shoot('spending-payee-edit')

    const note = await page.$('[data-testid="spending-payee-note"] textarea, textarea[data-testid="spending-payee-note"]')
    await note.evaluate((element) => {
      const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set
      setter.call(element, 'Open on Sundays')
      element.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await pressSelector(page, press, '[data-testid="spending-payee-save"]')
    await page
      .waitForFunction(() => document.querySelector('[data-testid="spending-payee-details"]')?.textContent?.includes('Open on Sundays'), { timeout: 10_000 })
      .catch(() => {
        throw new Error("the note saved on the payee's edit page does not show on their page")
      })
    await payeeEditPageGone()
    await undoIn(page, press, shared)
    await page
      .waitForFunction(() => !document.querySelector('[data-testid="spending-payee-details"]')?.textContent?.includes('Open on Sundays'), { timeout: 10_000 })
      .catch(() => {
        throw new Error("Undo left the note on the payee's page")
      })
    await dismissToasts(page)

    await openPayeeEditPage()
    const spelling = await page.waitForSelector('[data-testid="spending-payee-other-names"] [data-name="CORNER MARKET D.O.O."]', { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error("the payee's edit page does not show CORNER MARKET D.O.O. as a spelling to take off")
    })
    const tag = (await spelling.evaluate((chip) => chip.textContent?.trim() ?? '')).replace(/\s+/g, ' ')
    if (!/^CORNER MARKET D\.O\.O\. · \d+ \S+$/.test(tag)) throw new Error(`the spelling's tag reads ${tag}, not the spelling with how many entries leave with it`)
    await spelling.click()
    await page.waitForSelector('[data-testid="spending-payee-other-names"] [data-name="CORNER MARKET D.O.O."]', { hidden: true, timeout: 5_000 }).catch(() => {
      throw new Error('pressing the spelling did not take it off')
    })
    await pressSelector(page, press, '[data-testid="spending-payee-save"]')
    await page
      .waitForFunction(() => !document.querySelector('[data-testid="screen-title"]')?.closest('header')?.textContent?.includes('CORNER MARKET D.O.O.'), { timeout: 10_000 })
      .catch(() => {
        throw new Error('the spelling taken off still shows on the page after Save')
      })
    await payeeEditPageGone()
    await undoIn(page, press, shared)
    await page
      .waitForFunction(() => document.querySelector('[data-testid="screen-title"]')?.closest('header')?.textContent?.includes('CORNER MARKET D.O.O.'), { timeout: 10_000 })
      .catch(() => {
        throw new Error('Undo did not put the spelling back')
      })
    await dismissToasts(page)

    await openPayeeEditPage()
    await fill(page, 'spending-payee-name', 'Corner shop')
    await pressSelector(page, press, '[data-testid="spending-payee-save"]')
    await page
      .waitForFunction(() => document.querySelector('[data-testid="screen-title"]')?.textContent?.trim() === 'Corner shop', { timeout: 10_000 })
      .catch(() => {
        throw new Error('the page does not show the new name after a rename')
      })
    const renamed = await pageHeader()
    if (!renamed.includes('Corner market')) throw new Error(`a rename does not keep the old name among the other names: ${renamed}`)
    await payeeEditPageGone()
    await undoIn(page, press, shared)
    await page
      .waitForFunction(() => document.querySelector('[data-testid="screen-title"]')?.textContent?.trim() === 'Corner market', { timeout: 10_000 })
      .catch(() => {
        throw new Error('Undo did not put the old name back')
      })
    await dismissToasts(page)

    await openPayeeEditPage()
    await choose(page, press, await page.$('[data-testid="spending-payee-same-as"]'), 'Ana Horvat')
    await delay(300)
    await inspect?.("a payee to join picked on the payee's edit page")
    await shoot('spending-payee-edit-join')
    await pressSelector(page, press, '[data-testid="spending-payee-save"]')
    await page
      .waitForFunction(() => document.querySelector('[data-testid="screen-title"]')?.closest('header')?.textContent?.includes('Ana Horvat'), { timeout: 10_000 })
      .catch(() => {
        throw new Error('Same payee as did not join Ana Horvat into Corner market')
      })
    await payeeEditPageGone()
    await undoIn(page, press, shared)
    await page
      .waitForFunction(() => !document.querySelector('[data-testid="screen-title"]')?.closest('header')?.textContent?.includes('Ana Horvat'), { timeout: 10_000 })
      .catch(() => {
        throw new Error('Undo did not take Ana Horvat back out')
      })
    await dismissToasts(page)
    if ((await title()) !== 'Corner market') throw new Error(`the page shows ${await title()} after the joins were undone`)

    await page.evaluate(() => (window.location.hash = '#/spending/transactions?month=all&payee=CORNER%20MARKET'))
    const named = await page.waitForSelector('[data-testid="spending-filter-page"]', { visible: true, timeout: 10_000 })
    const target = await named.evaluate((link) => link.getAttribute('href') ?? '')
    const opens = new URLSearchParams(target.split('?')[1] ?? '')
    if (!target.includes('/spending/payee?') || opens.get('payee') !== 'CORNER MARKET' || opens.get('period') !== 'all')
      throw new Error(`the payee's name in the totals line opens ${target}, not Corner market's page on All time`)
    await delay(300)
    await inspect?.("Entries' totals line with the payee's name as a link")
    await shoot('spending-entries-payee-link')

    await pressSelector(page, press, '[data-testid="spending-row"]')
    const link = await page
      .waitForFunction(
        (selector) => [...document.querySelectorAll(`${selector} [data-testid="fact-link"]`)].find((element) => element.getAttribute('href')?.includes('/spending/payee?')) ?? null,
        { timeout: 10_000 },
        SPENDING_ENTRY_PAGE,
      )
      .then((handle) => handle.asElement())
      .catch(() => {
        throw new Error("a saved entry's page has no link to its payee's page")
      })
    if ((await link.evaluate((element) => element.textContent?.trim())) !== 'Corner market') throw new Error("the entry's page does not name Corner market as its payee")
    await delay(300)
    await inspect?.("the entry's page with its payee as a link")
    await shoot('spending-entry-payee-link')
    await link.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await press(link)
    await page
      .waitForFunction(() => window.location.hash.startsWith('#/spending/payee?'), { timeout: 10_000 })
      .catch(() => {
        throw new Error("the payee link on the entry's page did not open the payee's page")
      })
    if ((await addressQuery(page, 'payee')) !== 'CORNER MARKET') throw new Error(`the payee link on the entry's page opened ${page.url()}`)
  }
}

/**
 * On the sample's Entries of every month: a tap on the home loan's instalment opens the entry's own page with its amount, its
 * account, payee and category each linking to their pages and its link to Loans with Open in Loans, and Back returns to Entries.
 * The standing order split by hand shows its two parts on its page, each linking its category. An address that names no entry says
 * so. Delete in the dialog that Edit opens leaves the page for Entries with no not-found state between, and the entry is gone until
 * Undo brings it back.
 */
export function spendingEntryPageFlowIn(language) {
  const words = SCREEN_WORDS[language]
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    const everyMonth = async () => {
      await page.evaluate(() => (window.location.hash = '#/spending/transactions?month=all'))
      await page.waitForSelector(SPENDING_ROW, { visible: true, timeout: 10_000 })
      const all = await page.$('[data-testid="show-all"]')
      if (all !== null) await press(all)
      await delay(300)
    }
    /** Opens the last row of the amount whose row holds the mark, such as its link or its parts. */
    const openRow = async (cents, mark, what) => {
      const row = await page.evaluateHandle(
        (selector, amount, inside) => [...document.querySelectorAll(selector)].findLast((element) => element.dataset.amount === amount && element.querySelector(inside) !== null) ?? null,
        SPENDING_ROW,
        String(cents),
        mark,
      )
      if ((await row.evaluate((element) => element === null)) === true) throw new Error(`Entries of every month lists no ${what}`)
      await row.evaluate((element) => element.scrollIntoView({ block: 'center' }))
      await delay(200)
      await press(row)
      await page.waitForSelector(`${SPENDING_ENTRY_PAGE} [data-testid="spending-entry-edit"]`, { visible: true, timeout: 10_000 }).catch(() => {
        throw new Error(`a tap on the ${what} opened no page of the entry`)
      })
      if (!page.url().includes('#/spending/transaction?entry=')) throw new Error(`the ${what} opened ${page.url()}, not the entry's page`)
      await delay(300)
    }
    const backToEntries = async () => {
      await page.goBack()
      await page.waitForSelector(SPENDING_ROW, { visible: true, timeout: 10_000 })
      await delay(300)
    }

    await everyMonth()
    await openRow(-65000, '[data-testid="spending-row-link"]', "home loan's instalment")
    const amount = await page.$eval(`${SPENDING_ENTRY_PAGE} [data-testid="spending-entry-amount-tile"] [data-amount]`, (element) => element.dataset.amount)
    if (amount !== '-65000') throw new Error(`the instalment's page shows an amount of ${amount} cents`)
    const targets = await page.$$eval(`${SPENDING_ENTRY_PAGE} [data-testid="fact-link"]`, (links) => links.map((link) => link.getAttribute('href') ?? ''))
    for (const [what, path] of [
      ['account', '/spending/account?account='],
      ['payee', '/spending/payee?payee='],
      ['category', '/spending/category?category='],
    ])
      if (!targets.some((target) => target.includes(path))) throw new Error(`the instalment's page links no ${what}: ${targets.join(', ')}`)
    const open = await page.waitForSelector(`${SPENDING_ENTRY_PAGE} [data-testid="spending-entry-page-link-open"]`, { visible: true, timeout: 5_000 }).catch(() => {
      throw new Error("the instalment's page does not offer to open its loan in Loans")
    })
    if (!(await open.evaluate((link) => link.getAttribute('href') ?? '')).includes('/loans/')) throw new Error("the instalment's Open in Loans does not lead to Loans")
    await inspect?.("an entry's page with its link to Loans")
    await shoot('spending-entry-page-loan')
    await backToEntries()

    await everyMonth()
    await openRow(-60000, '[data-testid="spending-row-lines"]', 'standing order split by hand')
    const parts = await page.$$(`${SPENDING_ENTRY_PAGE} [data-testid="spending-entry-parts"] [data-testid="spending-row-line"]`)
    if (parts.length !== 2) throw new Error(`the split standing order's page lists ${parts.length} parts, not two`)
    const partLinks = await page.$$eval(`${SPENDING_ENTRY_PAGE} [data-testid="spending-entry-part-link"]`, (links) => links.map((link) => link.getAttribute('href') ?? ''))
    if (partLinks.length !== 2 || !partLinks.every((target) => target.includes('/spending/category?category=')))
      throw new Error(`the split standing order's parts link their categories as ${partLinks.join(', ')}`)
    await inspect?.("a split entry's page with its parts")
    await shoot('spending-entry-page-split')
    await backToEntries()

    await page.evaluate(() => (window.location.hash = '#/spending/transaction?entry=00000000-0000-4000-8000-000000000000'))
    await page.waitForSelector('[data-testid="details-missing"]', { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error('an address that names no entry does not say so')
    })
    await shoot('spending-entry-page-missing')

    await page.evaluate(() => (window.location.hash = '#/spending/transactions'))
    await openSpendingRow(page, press, 'Beer hall', -3860)
    await page.evaluate(() => {
      window.kunaSawMissing = false
      new MutationObserver(() => {
        if (document.querySelector('[data-testid="details-missing"]') !== null) window.kunaSawMissing = true
      }).observe(document.body, { childList: true, subtree: true })
    })
    await pressSelector(page, press, '[data-testid="spending-entry-delete"]')
    await toast(page, words.spendingEntries.edit.deleted)
    await page
      .waitForFunction(() => window.location.hash.startsWith('#/spending/transactions'), { timeout: 10_000 })
      .catch(() => {
        throw new Error(`deleting an entry from its page left it on ${page.url()}, not Entries`)
      })
    if (await page.evaluate(() => window.kunaSawMissing)) throw new Error('deleting an entry from its page showed that no such entry exists before the page left')
    await spendingRowShown(page, 'Beer hall', -3860, false)
    await undoIn(page, press, words)
    await spendingRowShown(page, 'Beer hall', -3860, true)
    await dismissToasts(page)
  }
}
