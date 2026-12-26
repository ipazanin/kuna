/**
 * Loans' flows that the visual and the touch check share: the editors, what-ifs, offers, saved tries and the dialogs.
 * `press` clicks or taps an element handle, and `shoot` takes a screenshot under a name. A failure throws with what was missing.
 */

import { delay, pressSelector } from './pressing.mjs'
import { closesWithWordsHeld } from './dialogWordsHeld.mjs'
import { formatMoney } from '../../src/shared/money/moneyFormat.ts'
import { en as scenariosEnglish, hr as scenariosCroatian } from '../../src/apps/loans/scenarios/presentation/words.ts'
import { CROATIAN_MONEY } from './visualCommon.mjs'
import {
  LOANS,
  SCREEN_WORDS,
  TOAST,
  chooseAt,
  chooseOption,
  chooseStartingWith,
  dialogGone,
  dismissToasts,
  elementSays,
  exactly,
  fill,
  firstRunAt,
  goTo,
  growsWithPage,
  inKunaFolder,
  lookAtDialog,
  lookAtEditPage,
  pageSays,
  pressButton,
  ringSitsInside,
  screenTitled,
  settingsShowFile,
  shootAt,
  toast,
  toastMatching,
  undo,
  undoIn,
} from './flowHelpers.mjs'

/** Waits for a loan's add or edit page with its form `form`, whose address holds `path`, as `opener` opened it. */
async function loanEditPage(page, form, path, opener) {
  await page.waitForSelector(`[data-testid="${form}"]`, { visible: true, timeout: 10_000 })
  if (!page.url().includes(path)) throw new Error(`${opener} opened ${page.url()}, not ${path}`)
}

/** Leaves a loan's add or edit page by Cancel, saying Leave when it asks about changes not saved. */
async function cancelLoanEditPage(page, press, testId, form) {
  await pressSelector(page, press, `[data-testid="${testId}-cancel"]`)
  const asked = await page.waitForSelector('[data-testid="edit-page-leave"]', { visible: true, timeout: 1_500 }).catch(() => null)
  if (asked !== null) await press(asked)
  await dialogGone(page, `[data-testid="${form}"]`)
}

/** Waits until the switch under the test id is on or off, and returns it. */
async function switchIs(page, testId, checked) {
  const selector = `:is([data-testid="${testId}"][role="switch"], [data-testid="${testId}"] [role="switch"])`
  await page
    .waitForFunction((css, wanted) => document.querySelector(css)?.getAttribute('aria-checked') === wanted, { timeout: 10_000 }, selector, String(checked))
    .catch(() => {
      throw new Error(`the ${testId} switch is not ${checked ? 'on' : 'off'}`)
    })
  return page.$(selector)
}

/**
 * The Loans first run with the company books on the fake Drive: Loans opens on it, a new file on the
 * fake Drive lands in its Kuna folder as kuna-loans.json, the Loans Overview says it holds no loans yet, and the
 * Loans Settings names the file.
 */
export function loansDriveFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const createdIn = exactly(words.writes.firstRun.folder.created('kuna-loans.json', inKunaFolder(words, 'loans')))
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await firstRunAt(page, LOANS, 'home')
    await inspect?.('the Loans first run')
    await shoot('loans-start')
    await chooseOption(page, press, 'loans-start-home', words.writes.firstRun.home.drive)
    await pressSelector(page, press, '[data-testid="loans-start-continue"]')
    await firstRunAt(page, LOANS, 'folder')
    const confirm = await page.waitForSelector('[data-testid="loans-start-folder-confirm"]', { visible: true, timeout: 10_000 })
    const said = await confirm.evaluate((element) => element.textContent ?? '')
    if (!said.includes('Kuna › loans') || !said.includes('kuna-loans.json')) throw new Error(`the folder confirm says "${said}", not its Kuna folder and kuna-loans.json`)
    await inspect?.('the Loans folder confirm')
    await shoot('loans-start-folder')
    await pressSelector(page, press, '[data-testid="loans-start-create"]')
    await toastMatching(page, createdIn)
    await firstRunAt(page, LOANS, 'overview')
    await pageSays(page, words.loansOverview.empty.onDrive('kuna-loans.json'), true)
    await inspect?.('the empty Loans Overview')
    await shoot('loans-overview')
    await dismissToasts(page)
    await settingsShowFile(page, press, LOANS, 'kuna-loans.json', words)
    await inspect?.('the Loans Settings')
    await shoot('loans-settings')
  }
}

export const loansDriveFlow = loansDriveFlowIn('en')

/** The Loans first run on a device that has not chosen the Loans file another device made on the fake Drive: Find the file opens it by its mark. */
export function loansOpenFlowIn(language) {
  const words = SCREEN_WORDS[language]
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await firstRunAt(page, LOANS, 'home')
    await chooseOption(page, press, 'loans-start-home', words.writes.firstRun.home.open)
    await pressSelector(page, press, '[data-testid="loans-start-continue"]')
    await firstRunAt(page, LOANS, 'find')
    await inspect?.('the Loans find step')
    await shoot('loans-start-find')
    await pressSelector(page, press, '[data-testid="loans-start-find"]')
    await toastMatching(page, exactly(words.loansFile.opened('kuna-loans.json')))
    await firstRunAt(page, LOANS, 'overview')
    await inspect?.('the Loans file opened')
  }
}

export const loansOpenFlow = loansOpenFlowIn('en')

async function loanCardShown(page, name, shown) {
  await page
    .waitForFunction(
      (wanted, expected) => [...document.querySelectorAll('[data-testid="loan-card"] h2')].some((heading) => heading.textContent?.trim() === wanted) === expected,
      { timeout: 10_000 },
      name,
      shown,
    )
    .catch(() => {
      throw new Error(shown ? `the Loans Overview has no card for ${name}` : `the Loans Overview still has a card for ${name}`)
    })
}

/** Opens a loan's page from its card on the Loans Overview, which the language titles. */
async function openLoanCard(page, press, name, overview = SCREEN_WORDS.en.overview) {
  await page.evaluate(() => {
    window.location.hash = '#/loans'
  })
  await screenTitled(page, overview)
  const card = await page
    .waitForFunction(
      (wanted) => [...document.querySelectorAll('[data-testid="loan-card"]')].find((element) => element.querySelector('h2')?.textContent?.trim() === wanted) ?? null,
      { timeout: 10_000 },
      name,
    )
    .catch(() => {
      throw new Error(`no card for ${name} on the Loans Overview`)
    })
  await card.asElement().evaluate((element) => element.scrollIntoView({ block: 'center' }))
  await delay(200)
  await press(card.asElement())
  await screenTitled(page, name)
}

/** Presses the row of the informal loan's movement whose caption holds `note`, which opens the movement's page. The row shows it opens one: a table's row, or a list's row with its arrow. */
async function pressMovementLine(page, press, note) {
  const line = await page
    .waitForFunction((wanted) => [...document.querySelectorAll('[data-testid="movement-line"]')].find((element) => element.textContent?.includes(wanted)) ?? null, { timeout: 10_000 }, note)
    .catch(() => {
      throw new Error(`no movement row says ${note}`)
    })
  const marked = await line.asElement().evaluate((element) => element.closest('table') !== null || element.querySelector('[data-row-arrow]') !== null)
  if (!marked) throw new Error(`the movement row that says ${note} opens its page but shows no arrow`)
  await line.asElement().evaluate((element) => element.scrollIntoView({ block: 'center' }))
  await delay(200)
  await press(line.asElement())
  await page.waitForSelector('[data-testid="movement-page"]', { visible: true, timeout: 10_000 }).catch(() => {
    throw new Error(`the movement row that says ${note} opened no movement page`)
  })
  if (!page.url().includes('#/loans/informal-loan/movement?movement=')) throw new Error(`the movement row opened ${page.url()}, not its page`)
}

/** Presses Add on the change card with this test id. */
async function addChange(page, press, card) {
  await pressSelector(page, press, `[data-testid="${card}"] [data-testid="change-add"]`)
}

/**
 * Loans with the sample file: a bank loan added with its first rate, which opens its page, a rate
 * period, an extra payment, a late instalment and a subsidy added there, the subsidy refused while it runs one instalment past the loan's last, named as such
 * and then by the payer its dialog gives, a movement added to the informal loan on its add page, opened on its own page, edited,
 * deleted and brought back with Undo, and the new bank
 * loan deleted with its records and brought back with Undo.
 */
export async function loansEditorFlow(page, { press, shoot, inspect }) {
  await pressSelector(page, press, '[data-testid="add-bank-loan"]')
  await loanEditPage(page, 'bank-loan-form', '#/loans/bank-loan/new', 'Add a bank loan')
  if (await page.$('[data-testid="bank-loan-lender"]')) throw new Error('a new bank loan shows its lender before More details is opened')
  await fill(page, 'bank-loan-name', 'Car loan')
  await fill(page, 'bank-loan-principal', '12000')
  await fill(page, 'bank-loan-instalments', '48')
  await fill(page, 'bank-loan-drawdown', '2026-01-10')
  await fill(page, 'bank-loan-first-instalment', '2026-02-10')
  await fill(page, 'rate-field', '6.5')
  await delay(200)
  await inspect?.('the page that adds a bank loan')
  await shoot('loans-add-bank-loan')
  await pressSelector(page, press, '[data-testid="bank-loan-save"]')
  await toast(page, 'Bank loan added')
  await screenTitled(page, 'Car loan')
  await dismissToasts(page)

  await addChange(page, press, 'rate-periods')
  await page.waitForSelector('[data-testid="rate-period-form"]', { visible: true })
  await chooseStartingWith(page, press, '[data-testid="rate-period-from"]', '10 Feb 2027')
  await fill(page, 'rate-field', '5.9')
  await fill(page, 'rate-period-note', '3M EURIBOR + 0.67')
  await shoot('loans-add-rate-period')
  await pressSelector(page, press, '[data-testid="rate-period-save"]')
  await toast(page, 'Rate period added')
  await elementSays(page, '[data-testid="rate-periods"]', ['5.9%, variable', 'From 10 Feb 2027'], 'the new rate period is not listed')
  await dismissToasts(page)

  await addChange(page, press, 'extra-payments')
  await page.waitForSelector('[data-testid="extra-payment-form"]', { visible: true })
  await fill(page, 'extra-payment-date', '2026-09-10')
  await fill(page, 'extra-payment-amount', '2000')
  await pressSelector(page, press, '[data-testid="extra-payment-save"]')
  await toast(page, 'Extra payment added')
  await elementSays(page, '[data-testid="extra-payments"]', ['€2,000.00', '10 Sep 2026, shorter term'], 'the extra payment is not listed')
  await dismissToasts(page)

  await addChange(page, press, 'late-instalments')
  await page.waitForSelector('[data-testid="late-instalment-form"]', { visible: true })
  await chooseStartingWith(page, press, '[data-testid="late-instalment-due"]', '10 Mar 2026')
  await fill(page, 'late-instalment-paid', '2026-03-20')
  await pressSelector(page, press, '[data-testid="late-instalment-save"]')
  await toast(page, 'Late instalment added')
  await elementSays(page, '[data-testid="late-instalments"]', ['Due 10 Mar 2026', '10 days late'], 'the late instalment is not listed')
  await dismissToasts(page)
  const lateLine = await page
    .waitForFunction(
      () =>
        [...document.querySelectorAll('[data-testid="late-instalments"] [data-testid="change-line"]')]
          .find((line) => line.textContent?.includes('Due 10 Mar 2026'))
          ?.querySelector('[data-testid="change-edit"]') ?? null,
      { timeout: 10_000 },
    )
    .then((handle) => handle.asElement())
  await lateLine.evaluate((element) => element.scrollIntoView({ block: 'center' }))
  await delay(200)
  await press(lateLine)
  await pressSelector(page, press, '[data-testid="late-instalment-delete"]')
  await toast(page, 'Late instalment deleted')
  const deletedDue = await page.$eval(`${TOAST} [data-slot="description"]`, (element) => element.textContent?.trim() ?? '')
  if (deletedDue !== '10 Mar 2026') throw new Error(`the late instalment's Delete does not say which one went: ${deletedDue}`)
  await undoIn(page, press, SCREEN_WORDS.en)
  await elementSays(page, '[data-testid="late-instalments"]', ['Due 10 Mar 2026'], 'Undo did not bring the late instalment back')
  await dismissToasts(page)

  await addChange(page, press, 'loan-subsidy')
  await page.waitForSelector('[data-testid="subsidy-form"]', { visible: true })
  await fill(page, 'subsidy-monthly', '20')
  await fill(page, 'subsidy-instalments', '49')
  await pressSelector(page, press, '[data-testid="subsidy-save"]')
  await elementSays(page, '[data-testid="subsidy-form"]', ["It runs past instalment 48, the loan's last"], 'the subsidy dialog does not refuse a subsidy past the loan’s last instalment')
  await fill(page, 'subsidy-instalments', '12')
  await pressSelector(page, press, '[data-testid="subsidy-save"]')
  await toast(page, 'Subsidy added')
  await elementSays(page, '[data-testid="loan-subsidy"]', ['€20.00 a month', 'Subsidy pays instalments 1 to 12'], 'a subsidy without a payer is not named as the subsidy')
  await elementSays(page, '[data-testid="bank-loan-hero"]', ['Subsidy pays'], 'the hero does not name the subsidy')
  await dismissToasts(page)
  await pressSelector(page, press, '[data-testid="loan-subsidy"] [data-testid="change-edit"]')
  await page.waitForSelector('[data-testid="subsidy-form"]', { visible: true })
  await fill(page, 'subsidy-payer', 'HZZO')
  await delay(200)
  await inspect?.('the subsidy dialog with a payer')
  await shoot('loans-subsidy-payer')
  await pressSelector(page, press, '[data-testid="subsidy-save"]')
  await toast(page, 'Subsidy saved')
  await elementSays(page, '[data-testid="loan-subsidy"]', ['HZZO pays instalments 1 to 12'], 'the subsidy does not name its payer')
  await elementSays(page, '[data-testid="bank-loan-hero"]', ['HZZO pays'], 'the hero does not name the payer')
  await elementSays(page, '[data-testid="loan-payments-chart"]', ['HZZO pays'], 'the payments chart does not name the payer')
  await inspect?.('the new bank loan with its changes')
  await shoot('loans-new-bank-loan')
  await dismissToasts(page)

  await openLoanCard(page, press, 'From Marko')
  await pressSelector(page, press, '[data-testid="movement-add"]')
  await loanEditPage(page, 'movement-form', '#/loans/informal-loan/movement/new?loan=', 'Add movement')
  await fill(page, 'movement-amount', '250')
  await fill(page, 'movement-note', 'Paid back by the flow')
  await shoot('loans-add-movement')
  await pressSelector(page, press, '[data-testid="movement-save"]')
  await toast(page, 'Movement added')
  await screenTitled(page, 'From Marko')
  await elementSays(page, '[data-testid="movement-list"]', ['Paid back by the flow'], 'the movement is not listed')
  const movementRows = await page.$$eval('[data-testid="movement-list"] [data-testid="movement-line"]', (rows) => rows.length)
  if (movementRows !== 8) throw new Error(`From Marko lists ${movementRows} of its 8 movements, its seven made-up ones and the one the flow added`)
  if (await page.$('[data-testid="movement-list"] [data-testid="show-all"]')) throw new Error("From Marko's movements still hide some behind Show all")
  await dismissToasts(page)
  await pressMovementLine(page, press, 'Paid back by the flow')
  await elementSays(page, '[data-testid="movement-details"]', ['Paid back by the flow', 'Owed after it'], "the movement's page does not show its note and what is owed after it")
  await pressSelector(page, press, '[data-testid="movement-page-edit"]')
  await loanEditPage(page, 'movement-form', '#/loans/informal-loan/movement/edit?movement=', "Edit on the movement's page")
  await fill(page, 'movement-note', 'Paid back in two parts')
  await pressSelector(page, press, '[data-testid="movement-save"]')
  await toast(page, 'Movement saved')
  await elementSays(page, '[data-testid="movement-details"]', ['Paid back in two parts'], "the movement's page does not show the saved note")
  await dismissToasts(page)
  await pressSelector(page, press, '[data-testid="movement-page-edit"]')
  await loanEditPage(page, 'movement-form', '#/loans/informal-loan/movement/edit?movement=', "Edit on the movement's page")
  await pressSelector(page, press, '[data-testid="movement-delete"]')
  await toast(page, 'Movement deleted')
  await screenTitled(page, 'From Marko')
  if (await page.$('[data-testid="details-missing"]')) throw new Error('a deleted movement left its page showing as not found')
  await undo(page, press)
  await elementSays(page, '[data-testid="movement-list"]', ['Paid back in two parts'], 'Undo did not bring the movement back')
  await dismissToasts(page)

  await openLoanCard(page, press, 'Car loan')
  await pressSelector(page, press, '[data-testid="bank-loan-edit"]')
  await loanEditPage(page, 'bank-loan-form', '#/loans/bank-loan/edit?loan=', "Change loan on the car loan's page")
  await pressSelector(page, press, '[data-testid="bank-loan-delete"]')
  await toast(page, 'Bank loan deleted')
  await screenTitled(page, 'Overview')
  await loanCardShown(page, 'Car loan', false)
  await undo(page, press)
  await loanCardShown(page, 'Car loan', true)
  await inspect?.('the Loans Overview after Undo')
  await shoot('loans-undo-delete')
  await dismissToasts(page)
}

/**
 * The changes of a bank loan in a language: a bank loan added, then a rate period, an extra payment,
 * a late instalment and a subsidy with its payer, each saved with its toast, the loan deleted
 * and brought back with Undo, and a movement added to the informal loan and opened from its row.
 * Each state is inspected, so the visual check reads its words.
 */
export function loansEditorFlowIn(language) {
  const words = SCREEN_WORDS[language]
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(`${name}-${language}`)
    // The toast rises into place, so it is read and pressed once it settles.
    const toastShown = async (when) => {
      await page.waitForSelector(TOAST, { visible: true, timeout: 10_000 }).catch(() => {
        throw new Error(`no toast once ${when}`)
      })
      await delay(600)
      await inspect?.(when)
    }
    const saved = async (save, when) => {
      await pressSelector(page, press, save)
      await toastShown(`${when} was saved`)
      await dismissToasts(page)
    }
    await pressSelector(page, press, '[data-testid="add-bank-loan"]')
    await loanEditPage(page, 'bank-loan-form', '#/loans/bank-loan/new', 'Add a bank loan')
    await fill(page, 'bank-loan-name', 'Car loan')
    await fill(page, 'bank-loan-principal', '12000')
    await fill(page, 'bank-loan-instalments', '48')
    await fill(page, 'bank-loan-drawdown', '2026-01-10')
    await fill(page, 'bank-loan-first-instalment', '2026-02-10')
    await fill(page, 'rate-field', '6.5')
    await delay(200)
    await inspect?.('the page that adds a bank loan')
    await saved('[data-testid="bank-loan-save"]', 'the bank loan')
    await screenTitled(page, 'Car loan')

    await addChange(page, press, 'rate-periods')
    await page.waitForSelector('[data-testid="rate-period-form"]', { visible: true })
    await chooseAt(page, press, '[data-testid="rate-period-from"]', 'first')
    await fill(page, 'rate-field', '5.9')
    await saved('[data-testid="rate-period-save"]', 'the rate period')

    await addChange(page, press, 'extra-payments')
    await page.waitForSelector('[data-testid="extra-payment-form"]', { visible: true })
    await fill(page, 'extra-payment-date', '2026-09-10')
    await fill(page, 'extra-payment-amount', '2000')
    await saved('[data-testid="extra-payment-save"]', 'the extra payment')

    await addChange(page, press, 'late-instalments')
    await page.waitForSelector('[data-testid="late-instalment-form"]', { visible: true })
    // The dues run newest first, so the last is the first instalment, 10 Feb 2026.
    await chooseAt(page, press, '[data-testid="late-instalment-due"]', 'last')
    await fill(page, 'late-instalment-paid', '2026-03-20')
    await saved('[data-testid="late-instalment-save"]', 'the late instalment')

    await addChange(page, press, 'loan-subsidy')
    await page.waitForSelector('[data-testid="subsidy-form"]', { visible: true })
    await fill(page, 'subsidy-monthly', '20')
    await fill(page, 'subsidy-instalments', '12')
    await closesWithWordsHeld(page, '[data-testid="subsidy-form"]', () => pressSelector(page, press, '[data-testid="subsidy-save"]'))
    await toastShown('the subsidy was saved')
    await dismissToasts(page)
    await pressSelector(page, press, '[data-testid="loan-subsidy"] [data-testid="change-edit"]')
    await page.waitForSelector('[data-testid="subsidy-form"]', { visible: true })
    await fill(page, 'subsidy-payer', 'HZZO')
    await saved('[data-testid="subsidy-save"]', 'the subsidy with its payer')
    await inspect?.('the new bank loan with its changes')
    await shoot('loans-new-bank-loan')

    await pressSelector(page, press, '[data-testid="bank-loan-edit"]')
    await loanEditPage(page, 'bank-loan-form', '#/loans/bank-loan/edit?loan=', "Change loan on the car loan's page")
    await pressSelector(page, press, '[data-testid="bank-loan-delete"]')
    await screenTitled(page, words.overview)
    await loanCardShown(page, 'Car loan', false)
    await toastShown('the bank loan deleted')
    await undoIn(page, press, words)
    await loanCardShown(page, 'Car loan', true)
    await inspect?.('the Loans Overview after Undo')
    await shoot('loans-undo-delete')
    await dismissToasts(page)

    await openLoanCard(page, press, 'From Marko', words.overview)
    await pressSelector(page, press, '[data-testid="movement-add"]')
    await loanEditPage(page, 'movement-form', '#/loans/informal-loan/movement/new?loan=', 'Add movement')
    await fill(page, 'movement-amount', '250')
    await fill(page, 'movement-note', 'Vraćeno u toku')
    await saved('[data-testid="movement-save"]', 'the movement')
    await screenTitled(page, 'From Marko')
    await elementSays(page, '[data-testid="movement-list"]', ['Vraćeno u toku'], 'the movement is not listed')
    await pressMovementLine(page, press, 'Vraćeno u toku')
    await elementSays(page, '[data-testid="movement-details"]', ['Vraćeno u toku'], "the movement's page does not show its note")
  }
}

/** The bank loan's what-if: an extra payment inside the subsidy's window shows both effects and the warning, and Apply fills the extra payment dialog. */
export function loansWhatIfFlowIn(language) {
  const { whatIf } = SCREEN_WORDS[language]
  return async (page, { press, shoot: shootAs }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await fill(page, 'what-if-amount', '10000')
    await fill(page, 'what-if-date', '2027-06-20')
    await elementSays(page, '[data-testid="what-if-outcomes"]', [whatIf.shorter, whatIf.lower, whatIf.interestSaved, whatIf.newInstalment], 'the what-if does not show both effects')
    await elementSays(page, '[data-testid="what-if-subsidy"]', [whatIf.subsidyTitle], 'the what-if does not warn about the subsidy')
    const panel = await page.$('[data-testid="what-if"]')
    await shootAt(page, shoot, panel, 'loans-what-if', { block: 'start' })
    await pressSelector(page, press, '[data-testid="what-if-apply-lower"]')
    await page.waitForSelector('[data-testid="extra-payment-form"]', { visible: true })
    const filled = await page.$eval('[data-testid="extra-payment-amount"]', (input) => input.value)
    const tried = language === 'en' ? '10,000.00' : '10.000,00'
    if (filled !== tried) throw new Error(`Apply filled the amount with "${filled}", not ${tried}`)
    await shoot('loans-what-if-apply')
    await page.keyboard.press('Escape')
    await dialogGone(page, '[data-testid="extra-payment-form"]')
  }
}

export const loansWhatIfFlow = loansWhatIfFlowIn('en')

const SCENARIO_WORDS = { en: scenariosEnglish, hr: scenariosCroatian }

/** The sample Loans file's offers, by their bare UUIDs. */
const SAMPLE_OFFERS = {
  jadran: 'fa4e0000-0000-4000-8000-000000000023',
  coastal: 'fa4e0000-0000-4000-8000-000000000024',
  lighthouse: 'fa4e0000-0000-4000-8000-000000000032',
}

/** Waits for B's page to list B's extra payment with its amount and its effect in the language's words. */
async function offerChangeLineSays(page, language) {
  const effect = SCENARIO_WORDS[language].page.effects['lower-instalment'].label.toLowerCase()
  const amount = language === 'hr' ? formatMoney(1_000_000, 'negative', CROATIAN_MONEY) : formatMoney(1_000_000)
  await page
    .waitForFunction(
      (wanted) => [...document.querySelectorAll('[data-testid="scenario-changes"] li')].some((line) => wanted.every((part) => (line.textContent ?? '').includes(part))),
      { timeout: 10_000 },
      [amount, effect],
    )
    .catch(async () => {
      const lines = await page.$$eval('[data-testid="scenario-changes"] li', (items) => items.map((item) => item.textContent?.trim() ?? ''))
      throw new Error(`B's page lists no change with ${amount} and "${effect}": ${JSON.stringify(lines)}`)
    })
}

/** The keys of the offers Side by side compares, in their order, from the table's head or a phone's cards. */
function comparedColumns(page) {
  return page.evaluate(() => [...document.querySelectorAll('[data-testid="scenario-comparison"] [data-column]')].map((column) => column.dataset.column))
}

async function columnsAre(page, wanted, failure) {
  await page
    .waitForFunction(
      (keys) => JSON.stringify([...document.querySelectorAll('[data-testid="scenario-comparison"] [data-column]')].map((column) => column.dataset.column)) === JSON.stringify(keys),
      { timeout: 10_000 },
      wanted,
    )
    .catch(async () => {
      throw new Error(`${failure}: the columns are ${JSON.stringify(await comparedColumns(page))}`)
    })
}

/** How many figures the total line of Side by side holds, as cells of the table or one per card on a phone. */
function totalFigures(page) {
  return page.evaluate(() => document.querySelectorAll('[data-line="total"] td, section[data-column] [data-line="total"]').length)
}

/** Presses the name of the offer on Your offers, which opens the offer's page. */
async function openOffer(page, press, key) {
  await pressSelector(page, press, `[data-testid="scenario-row"][data-scenario="${key}"] a`)
  await page.waitForSelector('[data-testid="scenario-page"]', { visible: true, timeout: 10_000 }).catch(() => {
    throw new Error(`the row of ${key} opened no offer page`)
  })
  if (!page.url().includes(`#/loans/scenario?scenario=${key}`)) throw new Error(`the row of ${key} opened ${page.url()}, not its page`)
}

/** Waits for Scenarios after a page left for it, with no offer page left showing as not found. */
async function backOnScenarios(page, failure) {
  await page.waitForSelector('[data-testid="scenario-list"]', { visible: true, timeout: 10_000 }).catch(() => {
    throw new Error(`${failure}: Scenarios is not shown, the page is ${page.url()}`)
  })
  if (await page.$('[data-testid="details-missing"]')) throw new Error(`${failure}: a page shows its offer as not found`)
}

/** Deletes the offer from its edit page, opened from its own page on Scenarios, and waits for Scenarios. */
async function deleteOffer(page, press, key) {
  await openOffer(page, press, key)
  await pressSelector(page, press, '[data-testid="scenario-page-edit"]')
  await loanEditPage(page, 'scenario-editor', `#/loans/scenario/edit?scenario=${key}`, "Edit on the offer's page")
  await pressSelector(page, press, '[data-testid="scenario-delete"]')
  await backOnScenarios(page, 'Delete on the edit page')
}

/** The keys of the offers Your offers lists. */
function listedOffers(page) {
  return page.evaluate(() => [...document.querySelectorAll('[data-testid="scenario-row"]')].map((row) => row.dataset.scenario))
}

/** The words of the headline in the edit page's foot. */
function headlineOf(page) {
  return page.$eval('[data-testid="scenario-headline"]', (element) => element.textContent?.replace(/\s+/g, ' ').trim() ?? '').catch(() => '')
}

async function headlineSays(page, wanted, failure) {
  await page
    .waitForFunction((text) => (document.querySelector('[data-testid="scenario-headline"]')?.textContent ?? '').replace(/\s+/g, ' ').includes(text), { timeout: 10_000 }, wanted)
    .catch(async () => {
      throw new Error(`${failure}: the foot says "${await headlineOf(page)}"`)
    })
}

/**
 * Scenarios with the sample file: its three offers side by side, the monthly instalment first and
 * one figure per offer on each line. C is repaid in equal principal, so no monthly instalment is ticked
 * until C is unpicked. Unpicking B leaves C its letter and repicking fills B again.
 * Comparing against B moves the base mark. B's row opens its page, which compares B with the other two offers, each opening
 * its own page. Copy there adds a fourth offer to that comparison and Undo takes it away. Delete on B's edit page takes B off
 * the list and Undo brings it back.
 */
export async function loansScenariosFlow(page, { press, shoot, inspect }) {
  const { jadran, coastal, lighthouse } = SAMPLE_OFFERS
  await columnsAre(page, [jadran, coastal, lighthouse], 'Scenarios does not compare the three offers')
  const figures = await totalFigures(page)
  if (figures !== 3) throw new Error(`the total line of Side by side holds ${figures} figures, not 3`)
  const first = await page.$eval('[data-testid="scenario-comparison"] [data-line]', (element) => element.dataset.line)
  if (first !== 'instalment') throw new Error(`Side by side leads with ${first}, not the monthly instalment`)
  const instalmentTicks = () => page.$$eval('[data-testid="scenario-comparison"] [data-line="instalment"] .text-success', (icons) => icons.length)
  if ((await instalmentTicks()) !== 0) throw new Error('Side by side ticks a monthly instalment across annuity and equal principal offers')
  await inspect?.('Scenarios')
  await shoot('loans-scenarios-flow')
  await pressSelector(page, press, `[data-testid="scenario-picker"] [data-option="${lighthouse}"]`)
  await columnsAre(page, [jadran, coastal], 'unpicking C did not take its column away')
  if ((await instalmentTicks()) !== 1) throw new Error('Side by side ticks no monthly instalment across two annuity offers')
  await pressSelector(page, press, `[data-testid="scenario-picker"] [data-option="${lighthouse}"]`)
  await columnsAre(page, [jadran, coastal, lighthouse], 'repicking C did not fill its slot')

  await pressSelector(page, press, `[data-testid="scenario-picker"] [data-option="${coastal}"]`)
  await columnsAre(page, [jadran, lighthouse], 'unpicking B did not take its column away')
  if (!(await page.evaluate(() => window.location.hash.includes(',,')))) throw new Error('the freed slot is not kept in the address')
  await pressSelector(page, press, `[data-testid="scenario-picker"] [data-option="${coastal}"]`)
  await columnsAre(page, [jadran, coastal, lighthouse], 'repicking B did not fill its slot')

  await chooseStartingWith(page, press, '[data-testid="scenario-base"]', 'B ·')
  await elementSays(page, `[data-testid="scenario-comparison"] [data-column="${coastal}"]`, ['The base'], 'B is not marked the base')
  await inspect?.('Scenarios against B')
  await shoot('loans-scenarios-base')

  await openOffer(page, press, coastal)
  const against = (keys) =>
    page
      .waitForFunction(
        (wanted) =>
          JSON.stringify([...document.querySelectorAll('[data-testid="scenario-against"] [data-testid="scenario-comparison"] [data-column]')].map((column) => column.dataset.column)) ===
          JSON.stringify(wanted),
        { timeout: 10_000 },
        keys,
      )
      .catch(() => false)
  if ((await against([coastal, jadran, lighthouse])) === false) throw new Error("B's page does not compare B, as the base, with A and C")
  await elementSays(page, '[data-testid="scenario-details"]', ['Amount borrowed', 'First instalment'], "B's page does not show its offer")
  await offerChangeLineSays(page, 'en')
  await inspect?.("B's page")
  await shoot('loans-scenario-page')
  const comparedCount = () => page.evaluate(() => new Set([...document.querySelectorAll('[data-testid="scenario-against"] [data-column]')].map((column) => column.dataset.column)).size)
  await pressSelector(page, press, '[data-testid="scenario-page-copy"]')
  await toast(page, 'Scenario copied')
  await page
    .waitForFunction(() => new Set([...document.querySelectorAll('[data-testid="scenario-against"] [data-column]')].map((column) => column.dataset.column)).size === 4, { timeout: 10_000 })
    .catch(async () => {
      throw new Error(`Copy did not add the copy to B's comparison, which holds ${await comparedCount()} offers`)
    })
  await undo(page, press)
  if ((await against([coastal, jadran, lighthouse])) === false) throw new Error("Undo of Copy left the copy in B's comparison")
  await dismissToasts(page)
  await pressSelector(page, press, `[data-testid="scenario-against"] a[href*="${jadran}"]`)
  await page
    .waitForFunction((key) => window.location.hash.includes(`scenario?scenario=${key}`), { timeout: 10_000 }, jadran)
    .catch(() => {
      throw new Error("A's name in B's comparison did not open A's page")
    })
  await pressSelector(page, press, '[data-testid="details-back"]')
  await backOnScenarios(page, 'All scenarios')

  const rows = () => page.evaluate(() => document.querySelectorAll('[data-testid="scenario-row"]').length)
  const before = await rows()
  await deleteOffer(page, press, coastal)
  await toast(page, 'Scenario deleted')
  await page
    .waitForFunction((count) => document.querySelectorAll('[data-testid="scenario-row"]').length === count, { timeout: 10_000 }, before - 1)
    .catch(() => {
      throw new Error('Delete left the offer on the list')
    })
  await undo(page, press)
  await page
    .waitForFunction((count) => document.querySelectorAll('[data-testid="scenario-row"]').length === count, { timeout: 10_000 }, before)
    .catch(() => {
      throw new Error('Undo did not bring the offer back')
    })
  await dismissToasts(page)
}

/** Types 100,000 at 4% over 10 years and 0 months into New scenario's page. */
async function typeTheExample(page, press) {
  await pressSelector(page, press, '[data-testid="scenario-new"]')
  await loanEditPage(page, 'scenario-editor', '#/loans/scenario/new', 'New scenario')
  await fill(page, 'offer-principal', '100000')
  await fill(page, 'offer-rate', '4')
  await fill(page, 'offer-years', '10')
  await fill(page, 'offer-months', '0')
}

/**
 * New scenario on its own page, with C unpicked on Scenarios first: the amount, the rate, the years and the months typed, the foot
 * reading the annuity, then Equal principal picked and the foot reading the first instalment falling to the last. A printed EKS a
 * point above Kuna's warns in the outcome until it is cleared. Interim interest without its date, left under a closed More terms,
 * makes Save open the section on its error. Cleared and saved without a name, it goes back to Scenarios named from its figures and
 * picked into C's free slot. Its row opens its page with its first instalment, and its edit page holds what was typed. A name
 * saved there shows on its page, and Delete on the edit page goes back to Scenarios.
 */
export async function loansOfferPagesFlow(page, { press, shoot, inspect }) {
  const { jadran, coastal, lighthouse } = SAMPLE_OFFERS
  await columnsAre(page, [jadran, coastal, lighthouse], 'Scenarios does not compare the three offers')
  await pressSelector(page, press, `[data-testid="scenario-picker"] [data-option="${lighthouse}"]`)
  await columnsAre(page, [jadran, coastal], 'unpicking C did not take its column away')
  await typeTheExample(page, press)
  await headlineSays(page, '€1,012.45 a month', 'the foot does not read the annuity')
  await delay(200)
  await inspect?.('the new scenario with an annuity')
  await shoot('loans-scenario-new-page')
  await pressButton(page, press, '[data-testid="offer-repayment"] button', 'Equal principal')
  await headlineSays(page, '€1,166.67 falling to €836.11', 'the foot does not read the equal principal instalments')
  await inspect?.('the new scenario with equal principal')
  await shoot('loans-scenario-new-page-equal-principal')
  await pressSelector(page, press, '[data-testid="offer-more-toggle"]')
  await fill(page, 'offer-bank-eks', '5')
  await elementSays(page, '[data-testid="scenario-eks-differs"]', ['and the bank printed 5'], 'a printed EKS a point above Kuna’s does not warn in the outcome')
  await inspect?.('the new scenario whose printed EKS differs')
  await shoot('loans-scenario-new-page-eks-differs')
  await fill(page, 'offer-bank-eks', '')
  await page.waitForSelector('[data-testid="scenario-eks-differs"]', { hidden: true, timeout: 5_000 }).catch(() => {
    throw new Error('the EKS warning stays once the printed EKS is cleared')
  })
  await fill(page, 'offer-interim', '120')
  await pressSelector(page, press, '[data-testid="offer-more-toggle"]')
  await page.waitForSelector('[data-testid="offer-interim"]', { hidden: true, timeout: 5_000 })
  await pressSelector(page, press, '[data-testid="scenario-save"]')
  await page.waitForSelector('[data-testid="offer-interim"]', { visible: true, timeout: 5_000 }).catch(() => {
    throw new Error('Save with a wrong field under a closed More terms did not open the section')
  })
  await elementSays(page, '[data-testid="scenario-editor"]', ['Both the amount and its date, or neither'], 'More terms opened on Save without the interim interest error')
  await fill(page, 'offer-interim', '')
  await pressSelector(page, press, '[data-testid="scenario-save"]')
  await toast(page, 'Scenario added')
  await backOnScenarios(page, 'Add on the new scenario page')
  const name = '€100,000.00 at 4% over 10 y'
  await elementSays(page, '[data-testid="scenario-list"]', [name], 'the new offer is not listed under its name from its figures')
  await dismissToasts(page)
  const added = (await listedOffers(page)).find((key) => ![jadran, coastal, lighthouse].includes(key)) ?? null
  if (added === null) throw new Error('the new offer is not on Your offers')
  await columnsAre(page, [jadran, coastal, added], "the new offer is not picked into C's free slot")
  await openOffer(page, press, added)
  await elementSays(page, '[data-testid="scenario-instalment"]', ['€1,166.67', 'last €836.11'], "the new offer's page does not show its first and last instalment")
  await inspect?.("the new offer's page")
  await pressSelector(page, press, '[data-testid="scenario-page-edit"]')
  await loanEditPage(page, 'scenario-editor', `#/loans/scenario/edit?scenario=${added}`, "Edit on the offer's page")
  await headlineSays(page, '€1,166.67 falling to €836.11', 'the edit page does not hold the offer as it was typed')
  await shoot('loans-scenario-edit-page')
  await pressSelector(page, press, '[data-testid="offer-more-toggle"]')
  await fill(page, 'scenario-name', 'Offer from the flow')
  await pressSelector(page, press, '[data-testid="scenario-save"]')
  await toast(page, 'Scenario saved')
  await screenTitled(page, 'Offer from the flow')
  await dismissToasts(page)
  await pressSelector(page, press, '[data-testid="scenario-page-edit"]')
  await loanEditPage(page, 'scenario-editor', `#/loans/scenario/edit?scenario=${added}`, "Edit on the offer's page")
  await pressSelector(page, press, '[data-testid="scenario-delete"]')
  await toast(page, 'Scenario deleted')
  await backOnScenarios(page, 'Delete on the edit page')
  if ((await listedOffers(page)).includes(added)) throw new Error('Delete left the new offer on Your offers')
  await dismissToasts(page)
}

/** Tries a rate of 3% from the next due date on the loan's page, saves it, and waits for it in Saved tries. Returns its line's title. */
async function saveRateTry(page, press, words) {
  await pressButton(page, press, '[data-testid="what-if-kind"] button', words.whatIf.kinds.rate)
  await fill(page, 'what-if-rate', '3')
  await page.waitForSelector('[data-testid="what-if-tried"]', { visible: true, timeout: 10_000 }).catch(() => {
    throw new Error('the rate change try shows no outcome')
  })
  await pressSelector(page, press, '[data-testid="what-if-save"]')
  const title = await page
    .waitForFunction(
      () =>
        [...document.querySelectorAll('[data-testid="saved-tries"] [data-testid="change-line"] p:first-child')].map((line) => line.textContent?.trim() ?? '').find((text) => /3\s?%/.test(text)) ??
        null,
      { timeout: 10_000 },
    )
    .then((handle) => handle.jsonValue())
    .catch(() => {
      throw new Error('the saved rate change is not in Saved tries')
    })
  return title
}

/** The line of Saved tries with the title, its Delete pressed. */
async function deleteTry(page, press, title) {
  const button = await page
    .waitForFunction(
      (wanted) =>
        [...document.querySelectorAll('[data-testid="saved-tries"] [data-testid="change-line"]')]
          .find((entry) => entry.querySelector('p')?.textContent?.trim() === wanted)
          ?.querySelector('[data-testid="change-delete"]') ?? null,
      { timeout: 10_000 },
      title,
    )
    .then((handle) => handle.asElement())
  await button.evaluate((element) => element.scrollIntoView({ block: 'center' }))
  await delay(200)
  await press(button)
}

async function triesHold(page, title, held, failure) {
  await page
    .waitForFunction(
      (wanted, expected) => [...document.querySelectorAll('[data-testid="saved-tries"] [data-testid="change-line"] p:first-child')].some((entry) => entry.textContent?.trim() === wanted) === expected,
      { timeout: 10_000 },
      title,
      held,
    )
    .catch(() => {
      throw new Error(failure)
    })
}

/**
 * On a bank loan's page: a new rate from the next due date tried, saved at once, listed in Saved tries,
 * deleted, brought back with Undo and deleted again. Then a term change of 15 years, its box named
 * Term change for a screen reader, saved under that name in Saved tries and in its toast, and deleted.
 */
export function loansSavedTriesFlowIn(language) {
  const words = SCREEN_WORDS[language]
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    const title = await saveRateTry(page, press, words)
    const tries = await page.$('[data-testid="saved-tries"]')
    await shootAt(page, shoot, tries, 'loans-saved-tries', { block: 'start' })
    await dismissToasts(page)
    await deleteTry(page, press, title)
    await triesHold(page, title, false, 'Delete left the try in Saved tries')
    await toast(page, words.savedTries.deleted)
    await undoIn(page, press, words)
    await triesHold(page, title, true, 'Undo did not bring the try back')
    await dismissToasts(page)
    await deleteTry(page, press, title)
    await triesHold(page, title, false, 'the second Delete left the try in Saved tries')
    await dismissToasts(page)

    const term = words.whatIf.kinds.term
    await pressButton(page, press, '[data-testid="what-if-kind"] button', term)
    await fill(page, 'what-if-years', '15')
    await page.waitForSelector('[data-testid="what-if-tried"]', { visible: true, timeout: 10_000 })
    const box = await page.$eval('[data-testid="what-if-tried"]', (element) => element.getAttribute('aria-label'))
    if (box !== term) throw new Error(`the term change try's box is named "${box}", not "${term}"`)
    await pressSelector(page, press, '[data-testid="what-if-save"]')
    await toast(page, words.savedTries.saved)
    const termTitle = await page
      .waitForFunction(
        (kind) =>
          [...document.querySelectorAll('[data-testid="saved-tries"] [data-testid="change-line"] p:first-child')]
            .map((line) => line.textContent?.trim() ?? '')
            .find((text) => text.startsWith(`${kind}, `)) ?? null,
        { timeout: 10_000 },
        term,
      )
      .then((handle) => handle.jsonValue())
      .catch(() => {
        throw new Error(`the saved term change is not in Saved tries as ${term}`)
      })
    await elementSays(page, TOAST, [termTitle], 'the toast does not name the saved term change')
    await inspect?.('the term change saved in Saved tries')
    await dismissToasts(page)
    await deleteTry(page, press, termTitle)
    await triesHold(page, termTitle, false, 'Delete left the term change in Saved tries')
    await dismissToasts(page)
  }
}

export const loansSavedTriesFlow = loansSavedTriesFlowIn('en')

/**
 * Scenarios in a language: B unpicked and picked again, B made the base, B's page opened, B deleted on its edit page and brought
 * back with Undo, the example typed into New scenario's page as an annuity and as equal principal, saved and deleted on its edit
 * page, and on the bank loan's page a rate change saved as a try and deleted. Each state is
 * inspected, so the visual check reads its words.
 */
/**
 * An offer's page in Croatian sets offers of both repayment types side by side, so its instalments are rate: in the term's caption,
 * the first instalment's label and the change lines. Only the annuity type's own name says anuitet.
 */
async function offerPageSaysRata(page, annuityName) {
  const found = await page.evaluate((name) => {
    const text = (document.querySelector('[data-testid="scenario-page"]')?.textContent ?? '').replaceAll(name, '')
    return text.match(/\S*anuitet\S*/i)?.[0] ?? null
  }, annuityName)
  if (found !== null) throw new Error(`the Croatian offer page says „${found}” where it means rata`)
}

export function loansScenariosFlowIn(language, bankLoan) {
  const words = SCREEN_WORDS[language]
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(`${name}-${language}`)
    const toastShown = async (when) => {
      await page.waitForSelector(TOAST, { visible: true, timeout: 10_000 }).catch(() => {
        throw new Error(`no toast once ${when}`)
      })
      await delay(400)
      await inspect?.(when)
    }
    const { jadran, coastal, lighthouse } = SAMPLE_OFFERS
    await columnsAre(page, [jadran, coastal, lighthouse], 'Scenarios does not compare the three offers')
    await pressSelector(page, press, `[data-testid="scenario-picker"] [data-option="${coastal}"]`)
    await columnsAre(page, [jadran, lighthouse], 'unpicking B did not take its column away')
    await inspect?.('Scenarios with B unpicked')
    await pressSelector(page, press, `[data-testid="scenario-picker"] [data-option="${coastal}"]`)
    await chooseStartingWith(page, press, '[data-testid="scenario-base"]', 'B ·')
    await inspect?.('Scenarios against B')
    await shoot('loans-scenarios-base')
    await openOffer(page, press, coastal)
    await offerChangeLineSays(page, language)
    await delay(300)
    await inspect?.("B's page")
    if (language === 'hr') await offerPageSaysRata(page, words.repayments.annuity)
    await shoot('loans-scenario-page')
    await pressSelector(page, press, '[data-testid="details-back"]')
    await backOnScenarios(page, 'All scenarios')
    await deleteOffer(page, press, coastal)
    await toastShown('an offer deleted')
    await undoIn(page, press, words)
    await dismissToasts(page)

    await typeTheExample(page, press)
    await page
      .waitForFunction(() => (document.querySelector('[data-testid="scenario-headline"]')?.textContent ?? '').trim() !== '', { timeout: 10_000 })
      .catch(() => {
        throw new Error('the foot of the new scenario page gives no headline')
      })
    await delay(200)
    await inspect?.('the new scenario with an annuity')
    await shoot('loans-scenario-new-page')
    await pressButton(page, press, '[data-testid="offer-repayment"] button', words.repayments['equal-principal'])
    await pressSelector(page, press, '[data-testid="offer-more-toggle"]')
    await delay(300)
    await inspect?.('the new scenario with equal principal and More terms open')
    await shoot('loans-scenario-new-page-more')
    await pressSelector(page, press, '[data-testid="scenario-save"]')
    await toastShown('an offer added')
    await backOnScenarios(page, 'Add on the new scenario page')
    await dismissToasts(page)
    const added = (await listedOffers(page)).find((key) => ![jadran, coastal, lighthouse].includes(key)) ?? null
    if (added === null) throw new Error('the new offer is not on Your offers')
    await deleteOffer(page, press, added)
    await toastShown('the new offer deleted')
    await dismissToasts(page)

    await page.evaluate((loan) => {
      window.location.hash = `#/loans/bank-loan?loan=${loan}`
    }, bankLoan)
    await screenTitled(page, 'Home loan')
    const title = await saveRateTry(page, press, words)
    await toastShown('a rate change saved as a try')
    await shoot('loans-saved-tries')
    await dismissToasts(page)
    await deleteTry(page, press, title)
    await toastShown('a try deleted')
    await dismissToasts(page)
  }
}

/**
 * Every Loans dialog and editor page with the sample file and the people set's Spending file, opened and left again: the pages that add a bank loan, with and
 * without a subsidy, and an informal loan, each loan's edit page, an informal loan's with its expected plan, a movement's
 * add page, its own page naming the Spending entry linked to it and its edit page, the ferry Petra paid for you with its page
 * naming the entry that keeps it and its edit page holding the date, amount and kind fixed, the dialog of each change of the bank loan, the subsidy's showing its payer, New scenario's page with More
 * terms closed and open, an offer's page and its edit page.
 */
export function loansDialogsFlowIn(language) {
  const words = SCREEN_WORDS[language]
  return async (page, { press, shoot: shootAs }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    const informalPage = { shown: '[data-testid="informal-loan-form"]', testId: 'informal-loan' }
    const bankPage = { shown: '[data-testid="bank-loan-form"]', testId: 'bank-loan' }
    await lookAtEditPage(page, press, shoot, { ...informalPage, opener: '[data-testid="add-informal-loan"]', path: '#/loans/informal-loan/new', name: 'informal-loan-new-page' })
    await lookAtEditPage(page, press, shoot, { ...bankPage, opener: '[data-testid="add-bank-loan"]', path: '#/loans/bank-loan/new', name: 'bank-loan-new-page' })
    await pressSelector(page, press, '[data-testid="add-bank-loan"]')
    await loanEditPage(page, 'bank-loan-form', '#/loans/bank-loan/new', 'Add a bank loan')
    await pressSelector(page, press, '[data-testid="bank-loan-more-toggle"]')
    await pressSelector(page, press, ':is([data-testid="bank-loan-subsidised"][role="switch"], [data-testid="bank-loan-subsidised"] [role="switch"])')
    await switchIs(page, 'bank-loan-subsidised', true)
    await delay(300)
    await shoot('bank-loan-new-page-subsidy')
    await cancelLoanEditPage(page, press, 'bank-loan', 'bank-loan-form')

    await openLoanCard(page, press, 'Home loan', words.overview)
    await lookAtEditPage(page, press, shoot, { ...bankPage, opener: '[data-testid="bank-loan-edit"]', path: '#/loans/bank-loan/edit?loan=', name: 'bank-loan-edit-page' })
    await pressSelector(page, press, '[data-testid="loan-subsidy"] [data-testid="change-edit"]')
    await page.waitForSelector('[data-testid="subsidy-form"]', { visible: true, timeout: 10_000 })
    const payer = await page.$eval('[data-testid="subsidy-payer"]', (input) => input.value)
    if (payer !== 'APN') throw new Error(`the subsidy dialog shows the payer "${payer}", not APN`)
    await delay(400)
    await shoot('dialog-subsidy-form')
    await page.keyboard.press('Escape')
    await dialogGone(page, '[data-testid="subsidy-form"]')
    for (const [card, form, says] of [
      ['rate-periods', 'rate-period-form', words.firstRateHelp],
      ['extra-payments', 'extra-payment-form', null],
      ['late-instalments', 'late-instalment-form', null],
    ]) {
      await lookAtDialog(page, press, shoot, `[data-testid="${card}"] [data-testid="change-edit"]`, `[data-testid="${form}"]`, `dialog-${form}`, says)
    }
    await lookAtDialog(page, press, shoot, '[data-testid="rate-periods"] [data-testid="change-add"]', '[data-testid="rate-period-form"]', 'dialog-add-rate-period', words.laterRateHelp)

    await openLoanCard(page, press, 'From Marko', words.overview)
    const informalEdit = { ...informalPage, opener: '[data-testid="informal-loan-edit"]', path: '#/loans/informal-loan/edit?loan=' }
    await lookAtEditPage(page, press, shoot, { ...informalEdit, name: 'informal-loan-edit-page', says: 'Nautika' })
    const movementPage = { shown: '[data-testid="movement-form"]', testId: 'movement' }
    await lookAtEditPage(page, press, shoot, { ...movementPage, opener: '[data-testid="movement-add"]', path: '#/loans/informal-loan/movement/new?loan=', name: 'movement-new-page' })
    await pressSelector(page, press, '[data-testid="movement-line"]')
    await page.waitForSelector('[data-testid="movement-page"]', { visible: true, timeout: 10_000 })
    await elementSays(page, '[data-testid="movement-details"]', [words.movementEntry, 'Marko'], "the movement page does not name the Spending entry linked to Marko's last movement")
    await delay(400)
    await shoot('movement-page')
    await lookAtEditPage(page, press, shoot, { ...movementPage, opener: '[data-testid="movement-page-edit"]', path: '#/loans/informal-loan/movement/edit?movement=', name: 'movement-edit-page' })
    await openLoanCard(page, press, 'To Petra', words.overview)
    await lookAtEditPage(page, press, shoot, { ...informalEdit, name: 'informal-loan-edit-page-plan', says: words.planFromHelp })
    await pressMovementLine(page, press, 'Paid for the ferry tickets')
    await elementSays(
      page,
      '[data-testid="movement-details"]',
      [words.movementEntry, 'Jadrolinija', words.movementPaidForYou],
      'the movement page does not name the entry Petra paid for you as its owner',
    )
    await delay(400)
    await shoot('movement-page-paid-for-you')
    await pressSelector(page, press, '[data-testid="movement-page-edit"]')
    await loanEditPage(page, 'movement-form', '#/loans/informal-loan/movement/edit?movement=', "Edit on the movement's page")
    await elementSays(page, '[data-testid="movement-owned-by-entry"]', ['Jadrolinija'], 'the edit page of a movement someone else paid for you does not name the entry that keeps it')
    for (const field of ['movement-date', 'movement-amount', 'movement-kind']) {
      const fixed = await page.$eval(`[data-testid="${field}"]`, (element) => element.matches(':disabled, [data-disabled]') || element.querySelector(':disabled, [data-disabled]') !== null)
      if (!fixed) throw new Error(`${field} can be changed on a movement the entry someone else paid for you owns`)
    }
    if (await page.$('[data-testid="movement-delete"]')) throw new Error('a movement the entry someone else paid for you owns offers Delete')
    const entryPage = await page.$eval('[data-testid="movement-open-entry"]', (link) => link.getAttribute('href') ?? '').catch(() => '')
    if (!entryPage.includes('/spending/')) throw new Error(`the owned movement's edit page opens ${entryPage || 'nothing'} in place of its entry in Spending`)
    await delay(400)
    await shoot('movement-edit-page-paid-for-you')
    await cancelLoanEditPage(page, press, 'movement', 'movement-form')

    await goTo(page, '#/loans/scenarios', words.scenarios)
    const offerPage = { shown: '[data-testid="scenario-editor"]', testId: 'scenario' }
    await lookAtEditPage(page, press, shoot, { ...offerPage, opener: '[data-testid="scenario-new"]', path: '#/loans/scenario/new', name: 'scenario-new-page' })
    await pressSelector(page, press, '[data-testid="scenario-new"]')
    await loanEditPage(page, 'scenario-editor', '#/loans/scenario/new', 'New scenario')
    await pressSelector(page, press, '[data-testid="offer-more-toggle"]')
    await delay(400)
    await shoot('scenario-new-page-more')
    await cancelLoanEditPage(page, press, 'scenario', 'scenario-editor')
    await openOffer(page, press, SAMPLE_OFFERS.coastal)
    await delay(400)
    await shoot('scenario-page')
    await lookAtEditPage(page, press, shoot, { ...offerPage, opener: '[data-testid="scenario-page-edit"]', path: '#/loans/scenario/edit?scenario=', name: 'scenario-edit-page' })
  }
}

export const loansDialogsFlow = loansDialogsFlowIn('en')

/**
 * The home loan's plan with the sample Spending books, whose early repayment is linked to the extra payment in 2025: opening
 * that year shows the extra payment as seen in your statement, which a phone shows once its row is tapped. The year's row
 * draws its focus ring inside its edge, since the card crops its sides.
 */
export function loansExtraPaymentSeenFlowIn(language) {
  const { planStatus } = SCREEN_WORDS[language]
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    const YEAR = '[data-testid="loan-plan"] li[data-year="2025"]'
    await pressSelector(page, press, `${YEAR} [data-testid="plan-year"]`)
    await ringSitsInside(page, await page.$(`${YEAR} [data-testid="plan-year"]`), "a loan plan's year row")
    const row = await page.waitForSelector(`${YEAR} [data-testid="plan-row"][data-kind="extra-payment"]`, { visible: true, timeout: 10_000 })
    const toggle = await row.$('[data-testid="plan-row-toggle"]')
    if (toggle !== null && (await toggle.boundingBox()) !== null) await press(toggle)
    await elementSays(page, YEAR, [planStatus.extraSeen], 'the plan does not show the extra payment as seen in your statement')
    await inspect?.('the plan with the extra payment seen in your statement')
    await shootAt(page, shoot, row, 'loans-plan-extra-payment-seen')
  }
}

/**
 * The long-loan set's loan from Ana, 120 movements over ten years: the movements card renders only the rows near the window, and
 * scrolled to its foot it shows the first repayment, of November 2016, last.
 */
export async function loansLongInformalLoanFlow(page, { shoot, inspect }) {
  const MOVEMENT = '[data-testid="movement-list"] [data-testid="movement-line"]'
  const rendered = () => page.$$eval(MOVEMENT, (rows) => rows.length)
  await page.waitForSelector(MOVEMENT, { visible: true, timeout: 10_000 })
  if ((await rendered()) >= 100) throw new Error(`the movements card renders ${await rendered()} rows of 120, not only those near the window`)

  for (let step = 0; step < 6; step += 1) {
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
    await delay(250)
  }
  const last = await page.$$eval(MOVEMENT, (rows) => rows.at(-1)?.textContent ?? '')
  if (!/Nov 2016/.test(last)) throw new Error(`the movements card scrolled to its foot shows "${last.trim()}" last, not the first repayment of November 2016`)
  if ((await rendered()) >= 100) throw new Error(`the movements card renders ${await rendered()} rows at its foot, not only those near the window`)
  await inspect?.('the foot of a long list of movements')
  await shoot('loans-informal-loan-long-foot')
}

/**
 * A bank loan's Where the payments go as a table: it grows with the page rather than scrolling in the chart's height, shows its
 * first ten months with Show all under them, and Show all brings every month in without a box of its own.
 */
export function loansChartTableFlowIn(language) {
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    const CARD = '[data-testid="loan-payments-chart"]'
    const ROWS = `${CARD} [data-testid="chart-table"] tbody tr`
    const SHOW_ALL = `${CARD} [data-testid="show-all"]`
    await pressSelector(page, press, `${CARD} [data-testid="chart-table-toggle"]`)
    await page.waitForSelector(ROWS, { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error('Table on Where the payments go shows no rows')
    })
    await inspect?.("a bank loan's payments as a table, its first ten months")
    await shootAt(page, shoot, CARD, 'loans-chart-table', { block: 'start' })
    await growsWithPage(page, '[data-testid="chart-table"]', CARD)
    const first = await page.$$eval(ROWS, (rows) => rows.length)
    if (first !== 10) throw new Error(`Where the payments go as a table shows ${first} months before Show all, not its first ten`)
    const button = await page.$(`${SHOW_ALL}[aria-expanded="false"]`)
    if (button === null) throw new Error('Where the payments go as a table runs past ten months with no Show all under it')
    await press(button)
    await page
      .waitForFunction((selector) => document.querySelectorAll(selector).length > 10, { timeout: 5_000 }, ROWS)
      .catch(() => {
        throw new Error('Show all on Where the payments go brings no more months in')
      })
    await growsWithPage(page, '[data-testid="chart-table"]', CARD)
    await shootAt(page, shoot, await page.$(SHOW_ALL), 'loans-chart-table-all')
  }
}
