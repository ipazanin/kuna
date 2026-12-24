/**
 * Spending's flows of money someone else paid for you, which the visual and the touch check share: an entry added, changed, put
 * on an account and deleted with its movement in Loans, a receipt split into what someone else paid, and a loan added from Paid
 * by on the way. `press` clicks or taps an element handle, and `shoot` takes a screenshot under a name. Each flow starts on its
 * screen and leaves the workbook as it found it. A failure throws with what was missing.
 */

import { en as informalLoanEnglish, hr as informalLoanCroatian } from '../../src/apps/loans/informalLoans/presentation/words.ts'
import { en as spendingEnglish, hr as spendingCroatian } from '../../src/apps/spending/words.ts'
import { parseCivilDate } from '../../src/shared/calendar/civilDate.ts'
import { dayLabel } from '../../src/shared/calendar/dayLabel.ts'
import { delay, pressSelector, typeDay } from './pressing.mjs'
import {
  SCREEN_WORDS,
  SPENDING_ENTRY_EDIT_PAGE,
  SPENDING_ENTRY_PAGE,
  cancelEntryEdit,
  choose,
  chooseStartingWith,
  dialogGone,
  dismissToasts,
  editOpenedEntry,
  elementSays,
  entryEditDone,
  fill,
  goToRoute,
  shootAt,
  toast,
  undoIn,
  waitForTextIn,
} from './flowHelpers.mjs'
import {
  SPENDING_RECEIPT_FORM,
  SPENDING_ROW,
  SPENDING_SPLIT_PARTS,
  choosePartCategory,
  newSpendingEntry,
  openSpendingRow,
  rowLinesAre,
  spendingRowShown,
  typeAmount,
  typePartAmount,
  uploadReceiptPhoto,
} from './spendingFlows.mjs'

/**
 * A table of entries, on Entries or Overview's newest entries, leaves out its Account column beside the sidebar of a 1024 px
 * window, where the payee needs the room, and names the row's place under its payee there, and keeps the column from 1440 px.
 * Phones list entries with no table. `rows` picks the table's rows or links, `column` its Account heading and `payeeHeading` the
 * words of its Payee heading. At 1024 px the check also widens the window to 1280 px, where the column is back, and fails when
 * the payee is narrower there than at 1024 px.
 */
async function accountColumnByRoom(page, { table: name, rows, column, payee, payeeHeading, place }) {
  const read = () =>
    page.evaluate(
      (rowSelector, columnSelector, wanted, heading) => {
        const row = [...document.querySelectorAll(rowSelector)].map((found) => found.closest('tr')).find((found) => found?.textContent?.includes(wanted))
        const table = row?.closest('table')
        if (!table) return null
        const payeeHead = [...table.querySelectorAll('thead th')].find((cell) => cell.textContent?.trim() === heading)
        return {
          column: document.querySelector(columnSelector) !== null,
          named: row.querySelector('th')?.textContent ?? '',
          payeeWidth: payeeHead?.getBoundingClientRect().width ?? null,
        }
      },
      rows,
      column,
      payee,
      payeeHeading,
    )
  const before = page.viewport()
  const { width } = before
  const table = await read()
  if (table === null) return
  if (width <= 1024 && table.column) throw new Error(`${name} keeps its Account column at ${width} px, which squeezes the payee`)
  if (width <= 1024 && !table.named.includes(place)) throw new Error(`the "${payee}" row of ${name} at ${width} px does not name ${place} under its payee`)
  if (width >= 1440 && !table.column) throw new Error(`${name} has no Account column at ${width} px`)
  if (width !== 1024) return
  if (table.payeeWidth === null) throw new Error(`${name} shows no ${payeeHeading} column at ${width} px`)
  try {
    await page.setViewport({ ...before, width: 1280 })
    await delay(400)
    const wider = await read()
    if (wider === null || !wider.column) throw new Error(`${name} has no Account column at 1280 px`)
    if (wider.payeeWidth === null || wider.payeeWidth < table.payeeWidth)
      throw new Error(`${name}'s ${payeeHeading} column is ${Math.round(wider.payeeWidth ?? 0)} px wide at 1280 px, under its ${Math.round(table.payeeWidth)} px at ${width} px`)
  } finally {
    await page.setViewport(before)
    await delay(400)
  }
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
      payeeHeading: words.spendingEntries.columns.payee,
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
      payeeHeading: words.spendingEntries.columns.payee,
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

const LOAN_FORM = '[data-testid="informal-loan-form"]'
const TYPED_NOTE = 'Typed before the new loan'

/** Presses New loan beside Paid by and waits for Loans' page that adds an informal loan, which it opens without asking, since the entry waits as typed. */
async function openNewLoan(page, press, shoot) {
  await pressSelector(page, press, '[data-testid="spending-entry-paid-by-add-loan"]')
  const opened = await page.waitForSelector(`${LOAN_FORM}, [data-testid="edit-page-leave"]`, { visible: true, timeout: 10_000 }).catch(() => {
    throw new Error('New loan beside Paid by opened no page that adds an informal loan')
  })
  await delay(400)
  if (await opened.evaluate((element) => element.dataset.testid === 'edit-page-leave')) {
    await shootAt(page, shoot, '[role="dialog"]', 'spending-entry-new-loan-asks')
    throw new Error('New loan beside Paid by asks before it leaves, though the entry waits as typed')
  }
}

/** Waits for the entry's edit page again and fails unless its amount, payee and note are as typed before New loan. */
async function entryKeptAsTyped(page, how) {
  await page.waitForSelector(SPENDING_ENTRY_EDIT_PAGE, { visible: true, timeout: 10_000 }).catch(() => {
    throw new Error(`${how} on the loan's page did not come back to the entry`)
  })
  const typed = await page.evaluate(() => {
    const value = (testId) => document.querySelector(`input[data-testid="${testId}"], [data-testid="${testId}"] input`)?.value ?? ''
    return { amount: value('spending-entry-amount'), payee: value('spending-entry-payee'), note: value('spending-entry-note') }
  })
  if (!typed.amount.startsWith('18') || typed.payee !== 'Kiosk' || typed.note !== TYPED_NOTE)
    throw new Error(`${how} on the loan's page came back to an entry with ${JSON.stringify(typed)}, not what was typed before New loan`)
}

/**
 * On the sample Spending file with Loans' sample: a new entry of €18 at Kiosk with a note, put on Someone else paid, opens New
 * loan beside Paid by. The loan's page leads back to the entry, starts its opening balance at 0 and says the entry adds its own
 * amount as a movement, and Cancel comes back to the entry as typed with no loan picked. New loan
 * again, a loan with Ivo typed and saved, comes back to the entry with Ivo picked in Paid by and the rest as typed. Undo takes the
 * loan back and Cancel drops the entry, which leaves the books as they were.
 */
export function spendingEntryNewLoanFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const spending = language === 'en' ? spendingEnglish : spendingCroatian
  const { loanForm } = language === 'en' ? informalLoanEnglish : informalLoanCroatian
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await newSpendingEntry(page, press, words, 'out')
    await typeAmount(page, press, 'spending-entry-amount', '18')
    await fill(page, 'spending-entry-payee', 'Kiosk')
    await page.keyboard.press('Escape')
    await fill(page, 'spending-entry-note', TYPED_NOTE)
    await chooseStartingWith(page, press, '[data-testid="spending-entry-account"]', spending.someoneElsePaid)

    await openNewLoan(page, press, shoot)
    await inspect?.("Loans' page that adds an informal loan for an entry's Paid by")
    await shoot('spending-entry-new-loan-page')
    const back = await page.$eval('[data-testid="details-back"]', (link) => link.getAttribute('href') ?? '')
    if (!back.includes('/spending/transaction/new')) throw new Error(`the loan's page opened from Paid by leads back to ${back || 'nothing'}, not the entry`)
    await elementSays(page, LOAN_FORM, [loanForm.entryAddsMovement], "the loan's page opened from Paid by does not say the entry adds its own amount as a movement")
    const opening = await page.$eval('[data-testid="informal-loan-opening"]', (input) => input.value)
    if (!/^0([.,]0+)?$/.test(opening)) throw new Error(`the loan's page opened from Paid by starts its opening balance at "${opening}", not 0`)
    await pressSelector(page, press, '[data-testid="informal-loan-cancel"]')
    await entryKeptAsTyped(page, 'Cancel')
    await elementSays(page, '[data-testid="spending-entry-paid-by"]', [words.spendingEntries.paidForYou.pickLoan], 'Cancel on the loan page came back with a loan picked in Paid by')

    await openNewLoan(page, press, shoot)
    await fill(page, 'informal-loan-name', 'Ivo')
    await fill(page, 'informal-loan-counterparty', 'Ivo')
    await typeAmount(page, press, 'informal-loan-opening', '0')
    await typeDay(await page.waitForSelector('[data-testid="informal-loan-start"]', { visible: true, timeout: 10_000 }), '2025-01-01')
    await pressSelector(page, press, '[data-testid="informal-loan-save"]')
    await entryKeptAsTyped(page, 'Save')
    await elementSays(page, '[data-testid="spending-entry-paid-by"]', ['Ivo'], 'Save on the loan page came back without the new loan picked in Paid by')
    await delay(300)
    await shootAt(page, shoot, '[data-testid="spending-entry-fields"]', 'spending-entry-new-loan-picked')
    await undoIn(page, press, words)
    await dismissToasts(page)
    await cancelEntryEdit(page, press)
  }
}
