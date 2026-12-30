/**
 * Company's flows that the visual and the touch check share: invoices, splits, a row's category and share, imports,
 * IBANs, the assistant tab and the dialogs. `press` clicks or taps an element handle, and `shoot` takes a screenshot under
 * a name. Each flow starts on its screen and leaves the workbook as it found it. A failure throws with what was missing.
 */

import { en as companyEnglish, hr as companyCroatian } from '../../src/apps/company/words.ts'
import { en as companyAccountsEnglish, hr as companyAccountsCroatian } from '../../src/apps/company/accounts/presentation/words.ts'
import { en as cashEnglish, hr as cashCroatian } from '../../src/apps/company/cash/presentation/words.ts'
import { en as companyOverviewEnglish, hr as companyOverviewCroatian } from '../../src/apps/company/overview/presentation/words.ts'
import { en as counterpartyEnglish, hr as counterpartyCroatian } from '../../src/apps/company/counterparties/presentation/words.ts'
import { en as invoicingEnglish, hr as invoicingCroatian } from '../../src/apps/company/invoicing/application/words.ts'
import { FAKE_ACCOUNT_IBANS, FAKE_BANK, NAMED_TWICE_ACCOUNT } from '../../src/apps/company/workbook/infrastructure/fake/fakeWorkbook.ts'
import { capitalised } from '../../src/shared/text/capitalised.ts'
import { groupedIban } from '../../src/shared/text/iban.ts'
import { en as uiEnglish, hr as uiCroatian } from '../../src/shared/ui/words.ts'
import { allowIfAsked, forgetAssist, keepAiKey, newChat, openChat, sendInChat } from './chatFlows.mjs'
import { delay, pressSelector, typeDay } from './pressing.mjs'
import {
  ALWAYS_ALLOW,
  APP_ALLOWED,
  ASSIST_WORDS,
  SCREEN_WORDS,
  TOAST,
  USE_FILE_ROW,
  choose,
  chooseBySearch,
  chooseCategory,
  countedIn,
  dialogGone,
  dismissToasts,
  dropFile,
  elementSays,
  fill,
  focusIsIn,
  goTo,
  goToRoute,
  lookAtDialog,
  openCard,
  pageSays,
  pickRowNamed,
  pickedCountIs,
  pressButton,
  queueRow,
  screenTitled,
  scrollIntoDialogView,
  setField,
  shootAt,
  switchSays,
  toast,
  toastMatching,
  undoIn,
  waitForTextIn,
} from './flowHelpers.mjs'
import { PLACEHOLDER, fragmentsAround } from './flowText.mjs'
import { openRowMenu } from './rowMenuFlows.mjs'

/** The row of an editor table whose first field reads `name`. */
/** A row named by its first field, or by the button that opens it where its name is one. */
export async function rowNamed(page, rowSelector, name) {
  return page
    .waitForFunction(
      (selector, wanted) =>
        [...document.querySelectorAll(selector)].find((row) => (row.querySelector('[data-testid="open-row"]')?.textContent?.trim() ?? row.querySelector('input')?.value) === wanted) ?? null,
      { timeout: 10_000 },
      rowSelector,
      name,
    )
    .then((handle) => handle.asElement())
    .catch(() => {
      throw new Error(`no ${rowSelector} named "${name}"`)
    })
}

export async function rowGone(page, rowSelector, name) {
  await page
    .waitForFunction(
      (selector, wanted) =>
        ![...document.querySelectorAll(selector)].some((row) => (row.querySelector('[data-testid="open-row"]')?.textContent?.trim() ?? row.querySelector('input')?.value) === wanted),
      { timeout: 10_000 },
      rowSelector,
      name,
    )
    .catch(() => {
      throw new Error(`the ${rowSelector} named "${name}" is still there`)
    })
}

export async function fieldIn(row, label) {
  const input = await row.$(`input[aria-label="${label}"], [data-slot="base"][aria-label="${label}"]`)
  if (input === null) throw new Error(`no field "${label}" in the row`)
  return input
}

function invoiceListed(page, number) {
  return page.evaluate((wanted) => [...document.querySelectorAll('[data-testid="invoice-list"] .figure')].some((element) => element.textContent?.trim() === wanted), number)
}

async function waitForInvoice(page, number, listed) {
  await page
    .waitForFunction(
      (wanted, shown) => [...document.querySelectorAll('[data-testid="invoice-list"] .figure')].some((element) => element.textContent?.trim() === wanted) === shown,
      { timeout: 10_000 },
      number,
      listed,
    )
    .catch(() => {
      throw new Error(`invoice ${number} is ${listed ? 'not' : 'still'} on the list`)
    })
}

/** Waits until the invoice's add or edit page has left for `route`. */
async function editPageLeftFor(page, route) {
  await page
    .waitForFunction((wanted) => !document.querySelector('[data-testid="invoice-form"]') && window.location.hash.includes(wanted), { timeout: 10_000 }, route)
    .catch(() => {
      throw new Error(`the invoice's edit page left for ${page.url()}, not ${route}`)
    })
  await delay(300)
}

/** Opens the page of the invoice numbered `number` from its row on the invoices list, showing every invoice first when the row is past the first few. */
async function openInvoicePage(page, press, words, number) {
  const open = `[data-testid="invoice-open"][aria-label="${words.receivables.list.open(number)}"]`
  if ((await page.$(open)) === null) await pressSelector(page, press, 'div:has(> [data-testid="invoice-list"]) + * [data-testid="show-all"][aria-expanded="false"]')
  await pressSelector(page, press, open)
  await page.waitForSelector('[data-testid="invoice-page"] [data-testid="invoice-details"]', { visible: true, timeout: 10_000 }).catch(() => {
    throw new Error(`invoice ${number} opened no page`)
  })
  await delay(300)
}

/** Opens the edit page from an invoice's page. */
async function editInvoice(page, press) {
  await pressSelector(page, press, '[data-testid="invoice-page-edit"]')
  await page.waitForSelector('[data-testid="invoice-form"] [data-testid="invoice-number"]', { visible: true, timeout: 10_000 }).catch(() => {
    throw new Error("Edit on an invoice's page opened no edit page")
  })
  await delay(400)
}

/** The texts and amounts of the invoice edit page's lines, an amount ungrouped with a dot for the decimals whatever the language shows. */
async function invoiceLines(page) {
  return page.$$eval('[data-testid="invoice-line"]', (rows) =>
    rows.map((row) => [
      row.querySelector('[data-testid="invoice-line-text"]')?.value ?? '',
      (row.querySelector('[data-testid="invoice-line-amount"]')?.value ?? '').replace(/[.,](?=\d{3}(?:[.,]|$))/g, '').replace(',', '.'),
    ]),
  )
}

/** Types a line of the invoice edit page by its place from 0. */
async function typeInvoiceLine(page, index, text, amount) {
  await setField((await page.$$('[data-testid="invoice-line-text"]'))[index], text)
  await setField((await page.$$('[data-testid="invoice-line-amount"]'))[index], amount)
}

/** The invoice lines in `form` say `sentence` under the line at `index`, counted from the end when below zero, and no problem under any other line. */
async function problemUnderLineOnly(page, form, language, index, sentence) {
  const said = language === 'en' ? invoicingEnglish : invoicingCroatian
  const phrases = ['blank-text', 'not-above-zero', 'separator'].map((kind) => said.lineProblem({ kind, line: 0 }).toLowerCase())
  const lines = `${form} [data-testid="invoice-line"]`
  await page
    .waitForFunction((css, wanted) => [...document.querySelectorAll(css)].some((line) => line.textContent?.includes(wanted)), { timeout: 10_000 }, lines, sentence)
    .catch(() => {
      throw new Error(`no invoice line says "${sentence}"`)
    })
  const texts = await page.$$eval(lines, (found) => found.map((line) => (line.textContent ?? '').toLowerCase()))
  const bad = index < 0 ? texts.length + index : index
  if (!texts[bad]?.includes(sentence.toLowerCase())) throw new Error(`invoice line ${bad + 1} does not say "${sentence}"`)
  const others = texts.flatMap((text, at) => (at !== bad && phrases.some((phrase) => text.includes(phrase)) ? [at + 1] : []))
  if (others.length > 0) throw new Error(`invoice lines ${others.join(', ')} show a problem that is only on line ${bad + 1}`)
}

/**
 * The line of `lines` at `index`, counted from the end when below zero, gives each of its controls an id no other element has. While
 * `marked` is false nothing in the line is red or invalid, as before Check or Save. Once it is true every control is invalid and described
 * by the problem under the line.
 */
async function lineMarkedOnlyWhen(page, lines, index, marked) {
  const found = await page.$$eval(
    lines,
    (rows, at) => {
      const line = rows.at(at)
      if (!line) return null
      const controls = [...line.querySelectorAll('[id][aria-invalid]')]
      return {
        ids: controls.map((control) => control.id),
        shared: controls.filter((control) => document.querySelectorAll(`[id="${CSS.escape(control.id)}"]`).length > 1).map((control) => control.id),
        invalid: controls.filter((control) => control.getAttribute('aria-invalid') === 'true').length,
        described: controls.filter((control) =>
          (control.getAttribute('aria-describedby') ?? '').split(' ').some((id) => id !== '' && line.querySelector(`[id="${CSS.escape(id)}"]`)?.textContent?.trim()),
        ).length,
        red: line.querySelectorAll('[class*="ring-error"], [class*="text-error"]').length,
      }
    },
    index,
  )
  const name = `invoice line ${index < 0 ? `${-index} from the end` : index + 1}`
  if (found === null) throw new Error(`${lines} has no ${name}`)
  if (found.ids.length < 2) throw new Error(`${name} has ${found.ids.length} controls with an id and a validity, not its text and at least one more`)
  if (found.shared.length > 0) throw new Error(`${name} shares the ids ${[...new Set(found.shared)].join(', ')} between its controls or with another element`)
  if (!marked && (found.invalid > 0 || found.red > 0)) throw new Error(`${name} shows a problem before Check or Save is pressed`)
  if (marked && (found.invalid !== found.ids.length || found.described !== found.ids.length)) {
    throw new Error(`${name} marks ${found.invalid} and describes ${found.described} of its ${found.ids.length} controls by its problem`)
  }
}

/**
 * Invoices in a language: Record invoice opens the page that adds one, of two lines, with an amount of 0 on the blank second line
 * showing nothing wrong until Save, which says its problems under it alone and connects them to each of its controls by their own
 * ids. New client beside Client adds a client without asking first and comes back with it picked and the number and lines kept.
 * Add leads back to the list. The invoice's row opens its page, whose payments each open their bank row's page and whose plan
 * rows each open their row's page, the first of which names the invoice under Invoiced by. Its Edit
 * opens the edit page: change its due date and see both lines kept, change a line, each Save leading back to the invoice's page,
 * delete it from the edit page, which leads to the list, and Undo the delete. An address that names no invoice says so.
 */
export function invoiceFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const form = words.receivables.form
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    const number = 'TEST-001'
    if (await invoiceListed(page, number)) throw new Error(`${number} is on the list before the flow adds it`)
    const listed = await page.$$eval('[data-testid="invoice-list"] [data-testid="invoice-open"]', (links) => links.map((link) => link.getAttribute('href') ?? ''))
    if (listed.length === 0 || !listed.every((target) => target.includes('/company/invoice?invoice='))) throw new Error(`the invoices open ${listed.join(', ')}, not their pages`)
    await pressSelector(page, press, '[data-testid="invoice-add"]')
    await page.waitForSelector('[data-testid="invoice-form"] [data-testid="invoice-number"]', { visible: true, timeout: 10_000 })
    if (!page.url().includes('#/company/invoice/new')) throw new Error(`Record invoice opened ${page.url()}, not the page that adds one`)
    await delay(400)
    await setField(await page.$('[data-testid="invoice-number"]'), number)
    await typeInvoiceLine(page, 0, 'Workshop follow-up', '1250.00')
    await pressSelector(page, press, '[data-testid="invoice-line-add"]')
    await setField((await page.$$('[data-testid="invoice-line-amount"]'))[1], '0')
    await delay(300)
    const lines = '[data-testid="invoice-form"] [data-testid="invoice-line"]'
    await lineMarkedOnlyWhen(page, lines, 1, false)
    await pressSelector(page, press, '[data-testid="invoice-save"]')
    const said = language === 'en' ? invoicingEnglish : invoicingCroatian
    const blankLine = [said.lineProblem({ kind: 'blank-text', line: 1 }), said.lineProblem({ kind: 'not-above-zero', line: 1 })].join(', ')
    await problemUnderLineOnly(page, '[data-testid="invoice-form"]', language, 1, capitalised(blankLine))
    await lineMarkedOnlyWhen(page, lines, 1, true)
    await shoot('invoice-line-problem')
    await typeInvoiceLine(page, 1, 'Workshop follow-up II', '50.00')
    const typedFields = () =>
      page.$eval('[data-testid="invoice-form"]', (invoiceForm) => [
        invoiceForm.querySelector('[data-testid="invoice-number"]')?.value ?? '',
        ...[...invoiceForm.querySelectorAll('[data-testid="invoice-line-text"], [data-testid="invoice-line-amount"]')].map((input) => input.value),
      ])
    const typedBeforeNew = JSON.stringify(await typedFields())
    await addClientFromField(page, press, words, 'invoice-client', words.receivables.page.backToInvoice)
    if (!page.url().includes('#/company/invoice/new')) throw new Error(`Save on the client add page went back to ${page.url()}, not the invoice's add page`)
    const keptAfterNew = JSON.stringify(await typedFields())
    if (keptAfterNew !== typedBeforeNew) throw new Error(`the number and lines typed before New client came back as ${keptAfterNew}, not ${typedBeforeNew}`)
    await inspect?.('the page that adds an invoice, back from adding a client')
    await shoot('invoice-new-client-picked')
    await choose(page, press, await page.$('[data-testid="invoice-client"]'), 'Lumen Labs')
    await inspect?.('the page that adds an invoice')
    await shoot('invoice-add')
    await pressSelector(page, press, '[data-testid="invoice-save"]')
    await toast(page, form.added)
    await editPageLeftFor(page, '#/company/invoicing')
    await waitForInvoice(page, number, true)
    await shoot('invoice-added')
    await dismissToasts(page)

    await openInvoicePage(page, press, words, '1-1-26')
    const payments = await page.$$eval('[data-testid="invoice-page"] a[data-testid="invoice-payment-open"]', (links) => links.map((link) => link.getAttribute('href') ?? ''))
    if (payments.length === 0 || !payments.every((target) => target.includes('/company/transaction?transaction='))) {
      throw new Error(`the payments on invoice 1-1-26 open ${payments.join(', ')}, not their bank rows`)
    }
    const client = await page.$eval('[data-testid="invoice-details"] a', (link) => link.getAttribute('href') ?? '')
    if (!client.includes('/company/client?client=northwind')) throw new Error(`the client of invoice 1-1-26 opens ${client}, not its page`)
    await inspect?.("an invoice's page")
    await shoot('invoice-page')
    const planRows = await page.$$eval('[data-testid="invoice-plan-rows"] a[data-testid="invoice-plan-row-open"]', (links) => links.map((link) => link.getAttribute('href') ?? ''))
    if (planRows.length === 0 || !planRows.every((target) => target.includes('/company/billing-row?row='))) {
      throw new Error(`the plan rows of invoice 1-1-26 open ${planRows.join(', ') || 'nothing'}, not their pages`)
    }
    await pressSelector(page, press, '[data-testid="invoice-plan-rows"] a[data-testid="invoice-plan-row-open"]')
    await page.waitForSelector('[data-testid="billing-row-page"] [data-testid="billing-row-invoices"]', { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error("invoice 1-1-26's first plan row opened no row page")
    })
    await elementSays(page, '[data-testid="billing-row-invoices"]', [words.billing.months.invoice('1-1-26')], 'the plan row invoice 1-1-26 billed does not name it under Invoiced by')
    await page.goBack()
    await page.waitForSelector('[data-testid="invoice-page"] [data-testid="invoice-plan-rows"]', { visible: true, timeout: 10_000 })
    await delay(300)
    await pressSelector(page, press, '[data-testid="details-back"]')
    await page.waitForSelector('[data-testid="invoice-list"]', { visible: true, timeout: 10_000 })
    await delay(300)

    await openInvoicePage(page, press, words, number)
    await editInvoice(page, press)
    await setField(await page.$('[data-testid="invoice-due"]'), '2030-01-31')
    await pressSelector(page, press, '[data-testid="invoice-save"]')
    await toast(page, form.saved)
    await editPageLeftFor(page, '#/company/invoice?invoice=')
    await dismissToasts(page)

    await editInvoice(page, press)
    const kept = JSON.stringify(await invoiceLines(page))
    const typed = JSON.stringify([
      ['Workshop follow-up', '1250.00'],
      ['Workshop follow-up II', '50.00'],
    ])
    if (kept !== typed) throw new Error(`a due date change left the lines ${kept}, not ${typed}`)
    await typeInvoiceLine(page, 1, 'Workshop follow-up II', '100')
    await inspect?.("an invoice's edit page")
    await shoot('invoice-edit')
    await pressSelector(page, press, '[data-testid="invoice-save"]')
    await toast(page, form.saved)
    await editPageLeftFor(page, '#/company/invoice?invoice=')
    await dismissToasts(page)

    await editInvoice(page, press)
    await pressSelector(page, press, '[data-testid="invoice-delete"]')
    await toast(page, form.deleted)
    await editPageLeftFor(page, '#/company/invoicing')
    await waitForInvoice(page, number, false)
    await undoIn(page, press, words)
    await waitForInvoice(page, number, true)
    await dismissToasts(page)

    await page.evaluate(() => (window.location.hash = '#/company/invoice?invoice=no-such-invoice'))
    await page.waitForSelector('[data-testid="details-missing"]', { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error('an address that names no invoice does not say so')
    })
    await shoot('invoice-page-missing')
    await goToRoute(page, '#/company/invoicing?p=all', '[data-testid="invoice-list"]')
  }
}

export const invoiceFlow = invoiceFlowIn('en')

/**
 * A client payment no invoice holds, in a language: Place opens the edit page of the invoice the import's rule picks with the payment
 * ticked under Paid by, whose menu lists the payments on offer, Save places it and leads back to Invoicing, so the card of payments to
 * place goes, and Undo brings it back.
 */
export function placePaymentFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const form = words.receivables.form
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await shootAt(page, shoot, '[data-testid="unplaced-place"]', 'unplaced-place')
    await pressSelector(page, press, '[data-testid="unplaced-place"]')
    await page.waitForSelector('[data-testid="invoice-paid-by"]', { visible: true, timeout: 10_000 })
    if (!page.url().includes('#/company/invoice/edit?invoice=')) throw new Error(`Place opened ${page.url()}, not the edit page of the invoice it goes on`)
    await delay(400)
    await shootAt(page, shoot, '[data-testid="invoice-paid-by"]', 'invoice-paid-by', { inspected: () => inspect?.('place a payment') })
    await pressSelector(page, press, '[data-testid="invoice-paid-by"]')
    await page.waitForSelector('[role="listbox"] [role="option"]')
    await delay(300)
    await inspect?.('the payments Paid by offers')
    await shoot('invoice-paid-by-menu')
    await page.keyboard.press('Escape')
    await page.waitForFunction(() => !document.querySelector('[role="listbox"]'), { timeout: 5_000 })
    await delay(300)
    if ((await page.$('[data-testid="invoice-form"]')) === null) throw new Error("Escape on the Paid by menu left the invoice's edit page")
    await pressSelector(page, press, '[data-testid="invoice-save"]')
    await toast(page, form.saved)
    await editPageLeftFor(page, '#/company/invoicing')
    await page
      .waitForFunction(() => document.querySelector('[data-testid="unplaced-payments"]') === null, { timeout: 10_000 })
      .catch(() => {
        throw new Error('the payment still waits to be placed after Save')
      })
    await shoot('unplaced-placed')
    await undoIn(page, press, words)
    await page.waitForSelector('[data-testid="unplaced-place"]', { timeout: 10_000 })
    await dismissToasts(page)
  }
}

async function waitForRunStage(page, selector) {
  await page.waitForSelector(selector, { visible: true, timeout: 20_000 }).catch(async () => {
    const said = await page.evaluate(() => document.querySelector('[data-testid="invoice-run"]')?.textContent?.replace(/\s+/g, ' ').slice(0, 400))
    throw new Error(`no ${selector} within 20 s, the dialog says: ${said}`)
  })
  await delay(300)
}

async function runFinished(page) {
  await page
    .waitForFunction(
      () => {
        const steps = [...document.querySelectorAll('[data-testid="invoice-run-steps"] li')]
        return steps.length > 0 && steps.every((step) => step.dataset.status === 'done') && document.querySelector('[data-testid="invoice-run-close"]') !== null
      },
      { timeout: 20_000 },
    )
    .catch(async () => {
      const said = await page.evaluate(() => document.querySelector('[data-testid="invoice-run-steps"]')?.textContent?.replace(/\s+/g, ' '))
      throw new Error(`the run did not finish, its steps say: ${said}`)
    })
  await delay(300)
}

/**
 * Make invoice: the form from the billing plan, the checks, and the steps. With the file on Drive the
 * fake Picker is the browser's confirm dialog: the invoice folder and the year folder are picked,
 * the month folder is not, so the flow makes it on request. A re-export then finds the folders
 * without asking. With a workbook kept in this browser the PDF is saved through the browser.
 */
/** A link such as the chat's, followed from another screen, opens a made-up invoice's re-export with its number filled in, then the flow goes back to the invoices. */
async function reexportLinkOpensFilled(page, words, shoot) {
  const number = '1-1-26'
  await goTo(page, '#/company/owner?tab=owed', words.pack.screens.owner)
  await goToRoute(page, `#/company/invoicing?tab=invoices&reexport=${encodeURIComponent(JSON.stringify(['northwind', number]))}`, '[data-testid="invoice-run-number"]')
  await waitForRunStage(page, '[data-testid="invoice-lines"]')
  const shown = await page.$eval('[data-testid="invoice-run-number"]', (input) => input.value)
  if (shown !== number) throw new Error(`the reexport link opened the run with the number "${shown}", not ${number}`)
  const lines = await page.$$('[data-testid="invoice-line"]')
  if (lines.length === 0) throw new Error('the reexport link opened the run without the invoice lines')
  await shoot('invoice-reexport-link')
  await page.keyboard.press('Escape')
  await dialogGone(page, '[data-testid="invoice-run"]')
  await goToRoute(page, '#/company/invoicing?p=all', '[data-testid="invoice-make"]')
  await delay(300)
}

/** The day a day field shows, as YYYY-MM-DD. */
function dayIn(field) {
  return field.evaluate((element) => ['year', 'month', 'day'].map((part) => element.querySelector(`[data-segment="${part}"]`)?.textContent?.trim().padStart(2, '0') ?? '').join('-'))
}

/**
 * Make an invoice shows nothing wrong, the line not red, while the last line's amount is 0 and the due date is set before the issue date,
 * then one Check says each under its own field, the amount's under that line alone and tied to each of its controls, and asks the file nothing. The line is shot in view too, since a phone
 * shows the due date first. The amount and the due date go back before the run goes on.
 */
async function fieldProblemsShowAfterCheck(page, press, language, shoot) {
  const fields = SCREEN_WORDS[language].receivables.form
  const said = language === 'en' ? invoicingEnglish : invoicingCroatian
  const amountProblem = capitalised(said.lineProblem({ kind: 'not-above-zero', line: 0 }))
  const form = '[data-testid="invoice-run"]'
  const amounts = await page.$$(`${form} [data-testid="invoice-line-amount"]`)
  const lastAmount = amounts.at(-1)
  const amount = await lastAmount.evaluate((input) => input.value)
  const dueField = await page.$(`${form} [data-testid="invoice-run-due"]`)
  const due = await dayIn(dueField)
  await setField(lastAmount, '0')
  await typeDay(dueField, '2020-01-02')
  await delay(300)
  const early = await page.$eval(form, (element) => element.textContent ?? '')
  if (early.includes(fields.dueBeforeIssue) || early.includes(amountProblem)) throw new Error('Make an invoice says the due date or the lines are wrong before Check is pressed')
  await lineMarkedOnlyWhen(page, `${form} [data-testid="invoice-line"]`, -1, false)
  await pressSelector(page, press, '[data-testid="invoice-run-check"]')
  await elementSays(page, form, [fields.dueBeforeIssue], 'one Check does not say the due date under its field')
  await problemUnderLineOnly(page, form, language, -1, amountProblem)
  await lineMarkedOnlyWhen(page, `${form} [data-testid="invoice-line"]`, -1, true)
  if ((await page.$('[data-testid="invoice-run-ready"]')) !== null) throw new Error('Make an invoice went on to its checks with a line without an amount')
  await shoot('invoice-run-field-problems')
  const lastLine = (await page.$$(`${form} [data-testid="invoice-line"]`)).at(-1)
  await shootAt(page, shoot, lastLine, 'invoice-run-line-problem')
  await setField(lastAmount, amount)
  await typeDay(dueField, due)
  await delay(300)
}

export function invoiceRunFlowIn(language) {
  const words = SCREEN_WORDS[language]
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    const answers = ['accept', 'accept', 'dismiss']
    const asked = []
    const answer = async (dialog) => {
      asked.push(dialog.message())
      if (answers.shift() === 'accept') await dialog.accept()
      else await dialog.dismiss()
    }
    page.on('dialog', answer)
    try {
      await reexportLinkOpensFilled(page, words, shoot)
      await pressSelector(page, press, '[data-testid="invoice-make"]')
      await waitForRunStage(page, '[data-testid="invoice-lines"]')
      const number = await page.$eval('[data-testid="invoice-run-number"]', (input) => input.value)
      if (number === '') throw new Error('the dialog suggests no invoice number')
      const google = (await page.$('[data-testid="invoice-run-draft"]')) !== null
      if (google) await pressSelector(page, press, '[data-testid="invoice-run-draft"]')
      await inspect?.('make an invoice')
      await shoot('invoice-run-form')
      await fieldProblemsShowAfterCheck(page, press, language, shoot)
      await pressSelector(page, press, '[data-testid="invoice-run-check"]')
      if (google) {
        await waitForRunStage(page, '[data-testid="invoice-run-hidden"]')
        await shoot('invoice-run-hidden')
        await pressSelector(page, press, '[data-testid="invoice-run-create-folder"]')
      }
      await waitForRunStage(page, '[data-testid="invoice-run-ready"]')
      await shoot('invoice-run-ready')
      await pressSelector(page, press, '[data-testid="invoice-run-make"]')
      await runFinished(page)
      await shoot('invoice-run-done')
      await pressSelector(page, press, '[data-testid="invoice-run-close"]')
      await waitForInvoice(page, number, true)
      if (!google) return

      if (asked.length !== 3) throw new Error(`the Picker opened ${asked.length} times on the first run, not 3`)
      await openInvoicePage(page, press, words, number)
      await pressSelector(page, press, '[data-testid="invoice-reexport"]')
      await waitForRunStage(page, '[data-testid="invoice-lines"]')
      await shoot('invoice-reexport-lines')
      await pressSelector(page, press, '[data-testid="invoice-run-check"]')
      await waitForRunStage(page, '[data-testid="invoice-run-ready"]')
      await pressSelector(page, press, '[data-testid="invoice-run-make"]')
      await runFinished(page)
      await shoot('invoice-reexport-done')
      if (asked.length !== 3) throw new Error('the re-export opened the Picker for a folder already in view')
      await pressSelector(page, press, '[data-testid="invoice-run-close"]')
    } finally {
      page.off('dialog', answer)
    }
  }
}

export const invoiceRunFlow = invoiceRunFlowIn('en')

const ROW_PAGE = '[data-testid="company-transaction-page"]'

/**
 * Opens the page of a row on Transactions with a tap on the row away from its link, which the whole row answers: the first row's,
 * or with `link` the heading of a split or shared row. Does nothing while a row's page is open.
 */
export async function openRowPage(page, press, link = 'transaction-row-link') {
  if ((await page.$(ROW_PAGE)) !== null) return
  // A phone's card is a ListRow, whose words are the link.
  const selector = link === 'transaction-row-link' ? '[data-testid="transaction-row-link"], [data-testid="transaction-card"] a[href]' : `[data-testid="${link}"]`
  const named = await page.waitForSelector(selector, { visible: true, timeout: 10_000 }).catch(() => {
    throw new Error(`Transactions shows no row with a link to its page (${link})`)
  })
  const row = await named.evaluateHandle((element) => element.closest('tr, li'))
  await row.evaluate((element) => element.scrollIntoView({ block: 'center' }))
  await delay(200)
  await press(row.asElement())
  await page.waitForSelector(`${ROW_PAGE} [data-testid="company-transaction-details"]`, { visible: true, timeout: 10_000 }).catch(() => {
    throw new Error(`a tap on a row (${link}) did not open its page`)
  })
}

/** The Split action of the one row in view, on its page or where the row offers it, as To review does, which opens the split page. */
async function openSplitOfRow(page, press) {
  const button = await page.$('[data-testid="split-row"]')
  const visible = button !== null && (await button.evaluate((element) => element.getBoundingClientRect().width > 0))
  if (!visible) {
    await openRowPage(page, press)
  }
  await pressSelector(page, press, '[data-testid="split-row"]')
  await page.waitForSelector('[data-testid="split-form"]')
  await delay(400)
}

async function setPart(page, index, amount) {
  const parts = await page.$$('[data-testid="split-part"]')
  const part = parts[index]
  if (part === undefined) throw new Error(`no part ${index + 1} in the split editor`)
  await setField(await part.$('[data-testid="split-part-amount"]'), amount)
  return part
}

/** The part at `index` once it takes the rest and shows `shown` of it. */
async function restIs(page, index, shown) {
  const part = (await page.$$('[data-testid="split-part"]'))[index]
  if (part === undefined) throw new Error(`no part ${index + 1} in the split editor`)
  await page
    .waitForFunction((held, wanted) => held.querySelector('[data-testid="split-rest"]')?.textContent?.includes(wanted) ?? false, { timeout: 5_000 }, part, shown)
    .catch(async () => {
      throw new Error(`part ${index + 1} does not take the rest of ${shown}, it says "${await part.evaluate((held) => held.textContent?.trim() ?? '')}"`)
    })
  return part
}

/** Whether the row in view shows as split: Edit split on its page or in To review, or its heading over its parts on Transactions. */
async function waitForSplit(page, present) {
  await page
    .waitForFunction((wanted) => (document.querySelector('[data-testid="edit-split"], [data-testid="split-heading-link"]') !== null) === wanted, { timeout: 10_000 }, present)
    .catch(() => {
      throw new Error(present ? 'the split row is not listed with its parts' : 'the split row is still listed with its parts')
    })
}

/** A row's page lists the parts of a split or shared row, `count` of them. Elsewhere, such as in To review, it checks nothing. */
async function partsListed(page, count) {
  if ((await page.$(ROW_PAGE)) === null) return
  await page
    .waitForFunction((wanted) => document.querySelectorAll('[data-testid="company-transaction-part"]').length === wanted, { timeout: 10_000 }, count)
    .catch(async () => {
      throw new Error(`the row's page lists ${(await page.$$('[data-testid="company-transaction-part"]')).length} parts, not ${count}`)
    })
}

/** An amount typed the way the language writes its decimals, as in 30,00 in Croatian. */
function typedIn(words, amount) {
  return words.locale === 'en-GB' ? amount : amount.replace('.', ',')
}

/**
 * Transactions: split the one gadget purchase in two, change the parts, delete the split, and Undo the delete. `rowInView` opens the row
 * again where the split page goes back to a list that shows it closed, as To review does.
 */
export function splitFlowIn(language, rowInView = async () => {}) {
  const words = SCREEN_WORDS[language]
  const said = words.transactions
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await waitForSplit(page, false)
    await openSplitOfRow(page, press)
    await setPart(page, 0, typedIn(words, '30.00'))
    const second = await restIs(page, 1, typedIn(words, '8.90'))
    await chooseCategory(page, press, await second.$('[data-testid="split-part-category"]'), words.categoryName('office-supplies'))
    await setField(await second.$('[data-testid="split-part-note"]'), 'Printer paper')
    await inspect?.('split a row')
    await shoot('split-add')
    await pressSelector(page, press, '[data-testid="split-save"]')
    await toast(page, countedIn(words, said.splitInParts(2), 2))
    await dialogGone(page, '[data-testid="split-form"]')
    await rowInView(page, press)
    await waitForSplit(page, true)
    await partsListed(page, 2)
    await shoot('split-added')
    await dismissToasts(page)

    await pressSelector(page, press, '[data-testid="edit-split"]')
    await page.waitForSelector('[data-testid="split-form"]')
    await delay(400)
    await setPart(page, 0, typedIn(words, '28.90'))
    await pressSelector(page, press, '[data-testid="split-add-part"]')
    await delay(200)
    const third = await setPart(page, 2, typedIn(words, '5.00'))
    await restIs(page, 1, typedIn(words, '5.00'))
    await chooseCategory(page, press, await third.$('[data-testid="split-part-category"]'), words.categoryName('owner-loan-out'))
    await inspect?.('edit a split')
    await shoot('split-edit')
    await pressSelector(page, press, '[data-testid="split-save"]')
    await toast(page, said.splitPage.saved)
    await dialogGone(page, '[data-testid="split-form"]')
    await dismissToasts(page)
    await rowInView(page, press)

    await pressSelector(page, press, '[data-testid="edit-split"]')
    await page.waitForSelector('[data-testid="split-form"]')
    await delay(400)
    await pressSelector(page, press, '[data-testid="split-delete"]')
    await toast(page, said.splitPage.deleted)
    await dialogGone(page, '[data-testid="split-form"]')
    await waitForSplit(page, false)
    await undoIn(page, press, words)
    await rowInView(page, press)
    await waitForSplit(page, true)
    await shoot('split-undone')
    await dismissToasts(page)
  }
}

export const splitFlow = splitFlowIn('en')

/**
 * Books with two splits the guards refuse (`?fake=refused-splits`). On the design invoice the split page says Save replaces the parts
 * that no longer add up, and the toast says the save has no Undo. On the business lunch it names the part that cannot be read, links
 * to the problem list on Settings and offers no split.
 */
export function refusedSplitFlowIn(language, kind) {
  const words = SCREEN_WORDS[language]
  const said = words.transactions
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await openSplitOfRow(page, press)
    if (kind === 'unreadable') {
      await page.waitForSelector('[data-testid="split-unreadable"]')
      if ((await page.$('[data-testid="split-part"]')) !== null) throw new Error('the parts editor shows while a stored part cannot be read')
      if (!(await page.$eval('[data-testid="split-save"]', (button) => button.disabled))) throw new Error('Split stays on while a stored part cannot be read')
      await shootAt(page, shoot, '[data-testid="split-unreadable"]', 'split-unreadable', { inspected: () => inspect?.('a split with a part that cannot be read') })
      return
    }
    await shootAt(page, shoot, '[data-testid="split-replaces-refused"]', 'split-refused', { inspected: () => inspect?.('a split the guards refused') })
    await setPart(page, 0, typedIn(words, '100.00'))
    const second = (await page.$$('[data-testid="split-part"]'))[1]
    await chooseCategory(page, press, await second.$('[data-testid="split-part-category"]'), words.categoryName('consulting'))
    await pressSelector(page, press, '[data-testid="split-save"]')
    await toast(page, countedIn(words, said.splitInParts(2), 2))
    await dialogGone(page, '[data-testid="split-form"]')
    await waitForSplit(page, true)
    await shoot('split-refused-saved')
    await dismissToasts(page)
  }
}

/**
 * A client payment the books place on two invoices: Split says its split stays, with Delete off, and a change that moves money
 * between its parts is refused on Save, naming both invoices, with nothing written.
 */
export function placedSplitFlowIn(language) {
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    const words = SCREEN_WORDS[language]
    await openRowPage(page, press, 'split-heading-link')
    await pressSelector(page, press, '[data-testid="edit-split"]')
    await page.waitForSelector('[data-testid="split-form"]')
    await elementSays(page, '[data-testid="split-delete-refused"]', ['3\u20111\u201126', '4\u20111\u201126'], 'Split does not say the payment pays two invoices')
    if (!(await page.$eval('[data-testid="split-delete"]', (button) => button.disabled))) throw new Error('Delete stays on for a split that pays two invoices')
    await shootAt(page, shoot, '[data-testid="split-delete-refused"]', 'split-placed', { inspected: () => inspect?.('a split that pays two invoices') })
    await setPart(page, 0, typedIn(words, '2000.00'))
    await pressSelector(page, press, '[data-testid="split-save"]')
    await elementSays(page, '[data-testid="split-refusal"]', ['3\u20111\u201126', '4\u20111\u201126'], 'Save does not refuse a split that moves money between two invoices')
    await shootAt(page, shoot, '[data-testid="split-refusal"]', 'split-placed-refused')
    if ((await page.$('[data-testid="split-form"]')) === null) throw new Error('the refused split left its page')
  }
}

/**
 * The same client payment, whose two parts are both revenue: its page lists both parts, and Change category opens on the whole
 * payment, which a refile takes off both invoices, rather than the split editor.
 */
export function placedRefileFlowIn(language) {
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await openRowPage(page, press, 'split-heading-link')
    await partsListed(page, 2)
    await pressSelector(page, press, '[data-testid="change-category-row"]')
    await page.waitForSelector('[data-testid="change-category"]')
    await elementSays(page, '[data-testid="change-category"]', [language === 'en' ? '6,834.43' : '6.834,43'], 'Change category does not open on the whole payment')
    if ((await page.$('[data-testid="split-form"]')) !== null) throw new Error('a part of a payment in one category opened the split editor')
    await delay(400)
    await inspect?.('Change category on a payment placed on two invoices')
    await shoot('change-category-placed')
  }
}

/**
 * Books from before items and from before every ledger row had an id (`?fake=no-row-ids`): Overview's Waiting for you offers the
 * update in the notice's own words in place of counting the rows without an id, and its link opens Settings, Books file, which offers
 * the move to items in place of the prompt for ids, since the move gives every row its id. The move is one write, Undo takes it back and the offer returns. Moved again, a split row on Transactions still shows
 * its parts.
 */
export function rowIdsFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const said = words.books.itemsMove
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    const notice = '[data-testid="company-items-move"]'
    const waiting = '[data-testid="waiting-for-you"] [data-job="items-move"]'
    await page.waitForSelector(`${waiting} a`, { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error('Waiting for you does not offer to update books from before items')
    })
    if ((await page.$('[data-testid="waiting-for-you"] [data-job="row-ids"]')) !== null) throw new Error('Waiting for you counts rows without an id beside the update, which gives them')
    await elementSays(page, waiting, [said.title, said.action], 'Waiting for you offers the update in other words than the notice')
    await shoot('row-ids-waiting')
    await pressSelector(page, press, `${waiting} a`)
    await page.waitForSelector(notice, { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error('Settings, Books file does not offer to move books from before items')
    })
    if ((await page.$('[data-testid="row-ids-notice"]')) !== null) throw new Error('Settings, Books file offers ids beside the move, which gives them')
    await inspect?.('the move to items')
    await shoot('items-move-offer')
    await pressButton(page, press, `${notice} button`, said.action)
    await toast(page, said.moved)
    await page.waitForSelector(notice, { hidden: true, timeout: 10_000 }).catch(() => {
      throw new Error('the offer to move stays once the books keep items')
    })
    if ((await page.$('[data-testid="row-ids-notice"]')) !== null) throw new Error('rows are left without an id once the books moved')
    await shoot('items-move-done')
    await undoIn(page, press, words)
    await page.waitForSelector(notice, { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error('Undo does not bring the offer to move back')
    })
    await dismissToasts(page)
    await pressButton(page, press, `${notice} button`, said.action)
    await toast(page, said.moved)
    await dismissToasts(page)
    await page.evaluate(() => {
      window.location.hash = '#/company/transactions?p=all&q=BISTRO'
    })
    await waitForSplit(page, true)
    await shoot('items-move-split-kept')
  }
}

/**
 * Books from before items with splits the guards refuse (`?fake=refused-splits`): Settings, Books file names what to fix, the parts of
 * one row in one line that counts them, and offers no move.
 */
export function itemsMoveBlockedFlowIn(language) {
  const words = SCREEN_WORDS[language]
  return async (page, { shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    const blocked = '[data-testid="company-items-move-blocked"]'
    await page.waitForSelector(blocked, { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error('Settings, Books file does not say what keeps the books from moving to items')
    })
    const lines = await page.$$eval(`${blocked} li`, (items) => items.map((item) => ({ text: item.textContent ?? '', count: Number(item.dataset.count) })))
    if (lines.length === 0) throw new Error('the move names no blocker')
    if (new Set(lines.map((line) => line.text)).size !== lines.length) throw new Error(`the blocked notice says one line twice: ${lines.map((line) => line.text).join(' | ')}`)
    const counted = lines.reduce((sum, line) => sum + line.count, 0)
    if ((await page.$('[data-testid="company-items-move"]')) !== null) throw new Error('the move is offered beside what keeps it off')
    const title = await page.$eval(`${blocked} [data-slot="title"]`, (node) => node.textContent ?? '')
    if (!title.includes(String(counted))) throw new Error(`the blocked notice counts other than the ${counted} blockers it lists: ${title}`)
    if (!(await page.$eval(blocked, (node) => node.textContent ?? '')).includes(words.books.itemsMove.blockedFix)) throw new Error('the blocked notice says nothing of how to fix it')
    await inspect?.('what keeps the move to items off')
    await shoot('items-move-blocked')
  }
}

export const rowIdsFlow = rowIdsFlowIn('en')

/** The Change category action of the first row in view, on its page. */
export async function openChangeOfRow(page, press) {
  await openRowPage(page, press)
  await pressSelector(page, press, '[data-testid="change-category-row"]')
}

/**
 * Transactions: the newest code host plan, which a rule files as a software subscription, filed as
 * office supplies with the rule named first, then undone. The page of a row split across categories
 * offers only Edit split, since the splits tab holds its parts' categories.
 */
export function changeCategoryFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const officeSupplies = words.categoryName('office-supplies')
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await pageSays(page, officeSupplies, false)
    await openChangeOfRow(page, press)
    await page.waitForSelector('[data-testid="change-category"]')
    await delay(400)
    await chooseCategory(page, press, await page.$('[data-testid="change-category-picker"]'), officeSupplies)
    await page.waitForSelector('[data-testid="rule-against"]', { timeout: 5_000 }).catch(() => {
      throw new Error('the dialog does not name the rule that files the row elsewhere')
    })
    await inspect?.('change a category')
    await shoot('change-category')
    await pressSelector(page, press, '[data-testid="change-category-save"]')
    await toast(page, words.transactions.changeDialog.filedAs(officeSupplies))
    await dialogGone(page, '[data-testid="change-category"]')
    await pageSays(page, officeSupplies, true)
    await shoot('change-category-filed')
    await undoIn(page, press, words)
    await pageSays(page, officeSupplies, false)
    await dismissToasts(page)

    await page.evaluate(() => {
      window.location.hash = '#/company/transactions?p=all&q=INK%20STORE'
    })
    await waitForSplit(page, true)
    await openRowPage(page, press, 'split-heading-link')
    if ((await page.$('[data-testid="change-category-row"]')) !== null) throw new Error('the page of a row split across categories offers Change category beside Edit split')
    await pressSelector(page, press, '[data-testid="edit-split"]')
    await page.waitForSelector('[data-testid="split-form"]', { timeout: 5_000 }).catch(() => {
      throw new Error('Edit split on the page of a split row did not open the split editor')
    })
    await delay(400)
    await shoot('change-category-part')
    await pressSelector(page, press, '[data-testid="split-cancel"]')
    await dialogGone(page, '[data-testid="split-form"]')
  }
}

export const changeCategoryFlow = changeCategoryFlowIn('en')

/** Opens the Owner share dialog of the shared row in view, from its page, which lists its company's and owner's parts. */
async function openShareOfRow(page, press) {
  await openRowPage(page, press, 'shared-heading-link')
  await partsListed(page, 2)
  await pressSelector(page, press, '[data-testid="owner-share-row"]')
  await page.waitForSelector('[data-testid="owner-share"]', { visible: true })
  await delay(400)
}

async function shareTyped(page) {
  return page.$eval('[data-testid="owner-share-input"]', (input) => input.value)
}

/** Reopens the dialog and checks it starts on the share of the row as booked, then closes it. */
async function shareReads(page, press, wanted) {
  await openShareOfRow(page, press)
  const typed = await shareTyped(page)
  if (typed !== wanted) throw new Error(`the Owner share dialog starts on "${typed}", not "${wanted}"`)
  await page.keyboard.press('Escape')
  await dialogGone(page, '[data-testid="owner-share"]')
}

/** An amount in euros as the language writes it, with the spaces read as plain ones. */
export function eurosIn(words, amount) {
  return new Intl.NumberFormat(words.locale, { style: 'currency', currency: 'EUR' }).format(amount).replace(/\s+/g, ' ')
}

/** A whole percent, such as an owner share, as the screens of the language show it. */
export function percentIn(words, percent) {
  return new Intl.NumberFormat(words.locale, { style: 'percent' }).format(percent / 100)
}

/**
 * Transactions: the laptop, which holds a 30% share of its own and so heads its two parts, opens its
 * page from its heading, which lists both parts. Its share is changed to 45% with the company's and
 * the owner's parts shown, then undone. Equipment has no default share, so the dialog offers none,
 * and the share is cleared by emptying the field, then undone. Each Undo is checked by reopening the dialog.
 */
export function ownerShareFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const dialog = words.ownerShare.shareDialog
  const field = words.ownerShare.shareField
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await openShareOfRow(page, press)
    if ((await shareTyped(page)) !== '30') throw new Error(`the laptop's share reads "${await shareTyped(page)}", not 30`)
    await setField(await page.$('[data-testid="owner-share-input"]'), '45')
    const split = [`${field.companyKeeps} ${eurosIn(words, 1044.45)}`, `${field.youTake} ${eurosIn(words, 854.55)}`]
    await page
      .waitForFunction((wanted) => wanted.every((part) => document.querySelector('[data-testid="owner-share-split"]')?.innerText.replace(/\s+/g, ' ').includes(part)), { timeout: 5_000 }, split)
      .catch(async () => {
        const said = await page.$eval('[data-testid="owner-share-split"]', (element) => element.innerText.replace(/\s+/g, ' ').trim())
        throw new Error(`45% of the laptop's 1,899.00 reads "${said}", not ${split.join(' and ')}`)
      })
    await elementSays(page, '[role="dialog"]', [dialog.title, field.share], 'the Owner share dialog is not in its language')
    await inspect?.('owner share')
    await shoot('owner-share')
    await pressSelector(page, press, '[data-testid="owner-share-save"]')
    await toast(page, dialog.setTo(percentIn(words, 45)))
    await dialogGone(page, '[data-testid="owner-share"]')
    await undoIn(page, press, words)
    await dismissToasts(page)
    await shareReads(page, press, '30')

    await openShareOfRow(page, press)
    if ((await page.$('[data-testid="owner-share-default"]')) !== null) throw new Error("the Owner share dialog offers Equipment's default, though Equipment has none")
    await setField(await page.$('[data-testid="owner-share-input"]'), '')
    if ((await shareTyped(page)) !== '') throw new Error(`emptying the share left "${await shareTyped(page)}" in the field`)
    await shoot('owner-share-clear')
    await pressSelector(page, press, '[data-testid="owner-share-save"]')
    await toast(page, dialog.cleared)
    await dialogGone(page, '[data-testid="owner-share"]')
    await undoIn(page, press, words)
    await dismissToasts(page)
    await shareReads(page, press, '30')
  }
}

export const ownerShareFlow = ownerShareFlowIn('en')

/**
 * Transactions: the design tool the owner paid privately, which the owner shares at 25%, offers Owner share in its heading's
 * menu, from a long press or a right click, and no row carries an Owner share button of its own. The dialog starts on 25.
 */
export function ownerShareMenuFlowIn(language) {
  const words = SCREEN_WORDS[language]
  return async (page, { press, shoot: shootAs }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    const heading = await page.waitForSelector('[data-testid="shared-heading"], tbody tr:has([data-testid="shared-heading-link"])', { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error('Transactions does not list the design tool the owner paid as a shared cost')
    })
    if ((await page.$('[data-testid="owner-share-row"], [data-testid="edit-owner-share"]')) !== null) {
      throw new Error("a row on Transactions carries an Owner share button of its own, which the row's menu offers")
    }
    await delay(300)
    await shoot('transactions-owner-share-list')
    await openRowMenu(page, heading, 'the design tool the owner paid')
    await pressSelector(page, press, '[data-testid="row-menu"] [data-testid="row-menu-owner-share"]')
    await page.waitForSelector('[data-testid="owner-share"]', { visible: true, timeout: 5_000 }).catch(() => {
      throw new Error("Owner share in the design tool's menu opened no dialog")
    })
    await delay(400)
    if ((await shareTyped(page)) !== '25') throw new Error(`the design tool's share reads "${await shareTyped(page)}", not 25`)
    await elementSays(page, '[role="dialog"]', [words.ownerShare.shareDialog.title], 'the Owner share dialog is not in its language')
    await shoot('transactions-owner-share-dialog')
    await page.keyboard.press('Escape')
    await dialogGone(page, '[data-testid="owner-share"]')
  }
}

/** The narrowest Transactions' Category column may draw where it shows beside the account, so a category's name and a split's note keep room. */
const CATEGORY_COLUMN_LEAST = 192

/** Fails when an account's name in Transactions' Account column wraps or none shows, and a paid-by-the-owner row's No bank account is the longest. */
async function accountsOnOneLine(page, width) {
  const { shown, wrapped } = await page.$$eval('[data-testid="transaction-account"]', (names) => ({
    shown: names.filter((name) => name.getClientRects().length > 0).length,
    wrapped: names.filter((name) => name.getClientRects().length > 1).map((name) => name.textContent?.trim() ?? ''),
  }))
  if (shown === 0) throw new Error(`Transactions shows no account's name at ${width} px`)
  if (wrapped.length > 0) throw new Error(`Transactions' Account column wraps ${[...new Set(wrapped)].join(', ')} at ${width} px`)
}

/**
 * Transactions at 1,024, 1,240 and 1,440 px, and again while rows are being picked: the Category column keeps about 200 px at each, since the
 * counterparty, the account and the amount have set widths. The Counterparty column is no narrower at 1,240 and 1,440 px than at 1,024,
 * and at 1,240 and 1,440 px no account's name wraps.
 */
export function categoryColumnFlowIn(language) {
  const words = SCREEN_WORDS[language]
  return async (page, { press, shoot: shootAs }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    const before = page.viewport()
    const headWidth = (heading) => page.$$eval('thead th', (cells, wanted) => cells.find((cell) => cell.textContent?.trim() === wanted)?.getBoundingClientRect().width ?? null, heading)
    const measure = async (width, state) => {
      const drawn = await headWidth(words.transactions.columns.category)
      if (drawn === null) throw new Error(`Transactions shows no Category column at ${width} px ${state}`)
      if (drawn < CATEGORY_COLUMN_LEAST) throw new Error(`Transactions' Category column is ${Math.round(drawn)} px wide at ${width} px ${state}, under ${CATEGORY_COLUMN_LEAST}`)
    }
    let counterpartyAtFirst = null
    try {
      for (const width of [1024, 1240, 1440]) {
        await page.setViewport({ ...before, width })
        await delay(400)
        await measure(width, 'with rows opening their pages')
        const counterparty = await headWidth(words.transactions.columns.counterparty)
        if (counterparty === null) throw new Error(`Transactions shows no Counterparty column at ${width} px`)
        counterpartyAtFirst ??= counterparty
        if (counterparty < counterpartyAtFirst)
          throw new Error(`Transactions' Counterparty column is ${Math.round(counterparty)} px wide at ${width} px, under its ${Math.round(counterpartyAtFirst)} px at 1024`)
        if (width >= 1240) await accountsOnOneLine(page, width)
        await shoot(`transactions-category-column-${width}`)
        await pressSelector(page, press, '[data-testid="company-select-rows"]')
        await page.waitForSelector('[data-testid="selection-bar"]', { visible: true, timeout: 5_000 })
        await delay(400)
        await measure(width, 'with rows being picked')
        await pressSelector(page, press, '[data-testid="selection-bar-cancel"]')
        await page.waitForSelector('[data-testid="selection-bar"]', { hidden: true, timeout: 5_000 })
      }
    } finally {
      await page.setViewport(before)
      await delay(400)
    }
  }
}

/** Transactions' toolbar keeps Select and Export CSV on one line, so they wrap together when the row runs out of room. */
export function transactionsToolbarFlowIn(language) {
  return async (page, { shoot: shootAs }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await page.waitForSelector('[data-testid="company-export-csv"]', { visible: true, timeout: 10_000 })
    const tops = await page.$$eval('[data-testid="company-select-rows"], [data-testid="company-export-csv"]', (buttons) => buttons.map((button) => button.getBoundingClientRect().top))
    if (tops.length !== 2) throw new Error(`Transactions' toolbar shows ${tops.length} of Select and Export CSV`)
    if (Math.abs(tops[0] - tops[1]) > 1) throw new Error(`Transactions' Select and Export CSV sit ${Math.round(Math.abs(tops[0] - tops[1]))} px apart, not on one line`)
    await shoot('transactions-toolbar')
  }
}

/** The texts of the links among a row page's facts. */
function factLinks(page) {
  return page.$$eval(`${ROW_PAGE} [data-testid="fact-link"]`, (links) => links.map((link) => link.textContent?.trim() ?? ''))
}

/**
 * A row's own page, opened by a tap on the row: the client payment that a split places on two invoices names both invoices and its
 * account, lists its two parts, and its account opens the account's page. Its link back leads to Transactions. The gadget purchase,
 * a row not split, shows its amount, and while rows are being picked a tap on it picks it and opens nothing. An address that names
 * no row says so.
 */
export function transactionPageFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const said = words.transactions.page
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await openRowPage(page, press, 'split-heading-link')
    await partsListed(page, 2)
    const invoice = fragmentsAround(said.invoice(PLACEHOLDER))[0]
    const invoices = (await factLinks(page)).filter((text) => text.startsWith(invoice))
    if (invoices.length !== 2) throw new Error(`the page of a payment placed on two invoices links ${invoices.length} invoices: ${invoices.join(' | ')}`)
    await inspect?.('the page of a payment placed on two invoices')
    await shoot('transaction-page-invoices')
    await pressSelector(page, press, `${ROW_PAGE} [data-testid="fact-link"][href*="company/account"]`)
    await page.waitForSelector('[data-testid="company-account-edit"]', { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error("the row's account did not open the account's page")
    })
    await page.goBack()
    await page.waitForSelector(`${ROW_PAGE} [data-testid="company-transaction-details"]`, { visible: true, timeout: 10_000 })
    await pressSelector(page, press, '[data-testid="details-back"]')
    await screenTitled(page, words.transactions.title)

    await goTo(page, '#/company/transactions?p=all&q=GADGET', words.transactions.title)
    await openRowPage(page, press)
    const amount = await page.$eval(`${ROW_PAGE} [data-testid="company-transaction-amount"] [data-amount]`, (element) => element.dataset.amount)
    if (amount !== '-3890') throw new Error(`the gadget purchase's page shows ${amount} cents, not -3890`)
    await shoot('transaction-page-plain')

    await goTo(page, '#/company/transactions?p=all&q=GADGET', words.transactions.title)
    await pressSelector(page, press, '[data-testid="company-select-rows"]')
    // A phone's card is a checkbox as a whole while picking, and a table row keeps its link.
    await press(await page.waitForSelector('[data-testid="transaction-card"], tbody tr:has([data-testid="transaction-row-link"])', { visible: true }))
    await page
      .waitForFunction(() => document.querySelector('[data-testid="company-selection-label"]')?.disabled === false, { timeout: 5_000 })
      .catch(() => {
        throw new Error('a tap on a row while picking did not pick it')
      })
    if ((await page.$(ROW_PAGE)) !== null) throw new Error("a tap on a row while picking opened the row's page")

    await goToRoute(page, '#/company/transaction?transaction=none', '[data-testid="details-missing"]')
    await elementSays(page, '[data-testid="details-missing"]', [said.missing], 'the page of a row the books do not hold does not say so')
  }
}

const COUNTERPARTY_PAGE = '[data-testid="company-counterparty-page"]'

/** The merchant of the fake books' card purchases, which the bank books as `EXAMPLE BANK · BISTRO HARBOUR`. */
const CARD_MERCHANT = 'BISTRO HARBOUR'

/**
 * On Analysis, a tap on the top payee of Who the company paid most opens the counterparty's page: its details, its categories each
 * opening the category's page and its rows each opening the bank row's page. A bank row's counterparty opens the same page. Over
 * all time the list names a card merchant, not the bank that settled its purchases, and the merchant opens its own page. An
 * address that names no counterparty says so.
 */
export function counterpartyPageFlowIn(language) {
  const said = (language === 'en' ? counterpartyEnglish : counterpartyCroatian).page
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    const hrefs = (selector) => page.$$eval(selector, (links) => links.map((link) => link.getAttribute('href') ?? ''))
    await openCard(page, press, 'top-payees')
    const name = await page.waitForSelector('[data-testid="top-payees"] tbody th a', { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error('Who the company paid most lists no payee')
    })
    const row = await name.evaluateHandle((element) => element.closest('tr'))
    await row.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await delay(200)
    await press(row.asElement())
    await page.waitForSelector(`${COUNTERPARTY_PAGE} [data-testid="company-counterparty-details"]`, { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error("a tap on the top payee did not open the counterparty's page")
    })
    if (!page.url().includes('/company/counterparty?counterparty=')) throw new Error(`the top payee opened ${page.url()}, not its page`)
    for (const card of ['company-counterparty-categories', 'company-counterparty-rows']) {
      await page.waitForSelector(`${COUNTERPARTY_PAGE} [data-testid="${card}"]`, { visible: true, timeout: 5_000 }).catch(() => {
        throw new Error(`the counterparty's page shows no ${card}`)
      })
    }
    const rows = await hrefs(`${COUNTERPARTY_PAGE} a[data-testid="company-counterparty-row-open"]`)
    if (rows.length === 0 || !rows.every((target) => target.includes('/company/transaction?transaction='))) throw new Error(`the counterparty's rows open ${rows.join(', ')}, not their pages`)
    await delay(300)
    await inspect?.("a counterparty's page")
    await shoot('company-counterparty-page')

    const counterparty = page.url().slice(page.url().indexOf('#'))
    await pressSelector(page, press, `${COUNTERPARTY_PAGE} a[data-testid="company-counterparty-category"]`)
    await page.waitForSelector('[data-testid="company-category-page"] [data-testid="company-category-details"]', { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error("a category on the counterparty's page did not open the category's page")
    })

    await goToRoute(page, rows[0].slice(rows[0].indexOf('#') + 1), `${ROW_PAGE} [data-testid="company-transaction-details"]`)
    await pressSelector(page, press, `${ROW_PAGE} [data-testid="fact-link"][href*="/company/counterparty?counterparty="]`)
    await page.waitForSelector(`${COUNTERPARTY_PAGE} [data-testid="company-counterparty-details"]`, { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error("a bank row's counterparty did not open the counterparty's page")
    })
    if (page.url().slice(page.url().indexOf('#')) !== counterparty) throw new Error(`the row's counterparty opened ${page.url()}, not ${counterparty}`)

    await goToRoute(page, '#/company/analysis?p=all', '[data-testid="top-payees"]')
    await openCard(page, press, 'top-payees')
    const payees = await page.$$eval('[data-testid="top-payees"] tbody th a', (links) => links.map((link) => ({ name: link.textContent?.trim() ?? '', href: link.getAttribute('href') ?? '' })))
    const merchant = payees.find((payee) => payee.name === CARD_MERCHANT)
    if (merchant === undefined) throw new Error(`Who the company paid most does not name the card merchant ${CARD_MERCHANT}: ${payees.map((payee) => payee.name).join(', ')}`)
    if (payees.some((payee) => payee.name.includes(' · '))) throw new Error('Who the company paid most names a card purchase by the bank that settled it')
    await pressSelector(page, press, `[data-testid="top-payees"] tbody th a[href="${merchant.href}"]`)
    await page.waitForSelector(`${COUNTERPARTY_PAGE} [data-testid="company-counterparty-details"]`, { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error("a tap on the card merchant did not open the merchant's counterparty page")
    })
    await elementSays(page, COUNTERPARTY_PAGE, [CARD_MERCHANT], "the card merchant's page does not carry its name")
    if (await page.$eval(COUNTERPARTY_PAGE, (element) => element.textContent?.includes(' · ') ?? false)) throw new Error("the card merchant's page counts the bank's card purchases")
    await delay(300)
    await shoot('company-counterparty-card-merchant')

    await goToRoute(page, '#/company/counterparty?counterparty=name:NOBODY', '[data-testid="details-missing"]')
    await elementSays(page, '[data-testid="details-missing"]', [said.missing], 'the page of a counterparty no row names does not say so')
    await shoot('company-counterparty-page-missing')
  }
}

const COUNTERPARTY_EDIT_PAGE = '[data-testid="company-counterparty-edit-page"]'

/** The fake books' transfer from the bistro's own account, which no merged counterparty holds yet, as the page groups it. */
const BISTRO_IBAN = 'XX81 FAKE 0000 0000 0000 0095'

/**
 * BISTRO HARBOUR's edit page, opened from outside, leaves by Cancel for its page. There, the books merge it from its two card
 * spellings, its Rows fact counts the rows its Rows card lists, a split purchase's parts each, and Edit opens its edit page again with the second spelling
 * as a chip that says how many rows leave with it. Same counterparty as finds the bistro's own account by searching, and Save
 * joins it: the page's money out grows by its €300 and lists the IBAN, until one Undo. With a note typed, Cancel asks before
 * leaving and Keep editing stays, and Unmerge asks before dropping the note. Going ahead, Unmerge leaves for the first spelling's
 * page, which no longer counts the second, until one Undo. On a phone the chip keeps the 44 px of a control.
 */
export function counterpartyEditFlowIn(language) {
  const said = (language === 'en' ? counterpartyEnglish : counterpartyCroatian).edit
  const pageSaid = (language === 'en' ? counterpartyEnglish : counterpartyCroatian).page
  const ui = language === 'en' ? uiEnglish : uiCroatian
  const shared = SCREEN_WORDS[language]
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    const details = `${COUNTERPARTY_PAGE} [data-testid="company-counterparty-details"]`
    const moneyOut = () => page.$eval('[data-testid="company-counterparty-out"] [data-amount]', (amount) => Number(amount.getAttribute('data-amount')))
    const detailsSay = (text, says, why) =>
      page
        .waitForFunction((selector, wanted, shown) => (document.querySelector(selector)?.textContent?.includes(wanted) ?? false) === shown, { timeout: 10_000 }, details, text, says)
        .catch(() => {
          throw new Error(why)
        })
    const openEditPage = async () => {
      await pressSelector(page, press, '[data-testid="company-counterparty-edit"]')
      await page.waitForSelector(`${COUNTERPARTY_EDIT_PAGE} [data-testid="company-counterparty-name"]`, { visible: true, timeout: 10_000 }).catch(() => {
        throw new Error("Edit on a counterparty's page opened no edit page")
      })
      if (!page.url().includes('/company/counterparty/edit?counterparty=')) throw new Error(`Edit on a counterparty's page opened ${page.url()}, not its edit page`)
    }
    const editPageGone = () =>
      page
        .waitForFunction((selector) => !document.querySelector(selector), { timeout: 10_000 }, COUNTERPARTY_EDIT_PAGE)
        .catch(() => {
          throw new Error('the edit page did not leave after its write')
        })

    await page.waitForSelector(`${COUNTERPARTY_EDIT_PAGE} [data-testid="company-counterparty-name"]`, { visible: true, timeout: 10_000 })
    await pressSelector(page, press, '[data-testid="company-counterparty-cancel"]')
    await page.waitForSelector(details, { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error("Cancel on an edit page opened from outside did not lead to the counterparty's page")
    })
    await detailsSay('BISTRO HARBOUR ZAGREB', true, "the merged bistro's page does not list its other spelling")
    const before = await moneyOut()
    const rowsFact = await page.$$eval(`${details} dt`, (terms, label) => terms.find((term) => term.textContent?.trim() === label)?.nextElementSibling?.textContent?.trim() ?? '', pageSaid.rowCount)
    const showAllRows = `${COUNTERPARTY_PAGE} [data-testid="company-counterparty-rows"] [data-testid="show-all"][aria-expanded="false"]`
    if ((await page.$(showAllRows)) !== null) await pressSelector(page, press, showAllRows)
    const listedRows = await page.$$eval(`${COUNTERPARTY_PAGE} [data-testid="company-counterparty-row-open"]`, (rows) => rows.length)
    if (Number(rowsFact.replace(/\D/g, '')) !== listedRows) throw new Error(`the bistro's Rows fact reads ${rowsFact} while its Rows card lists ${listedRows} rows`)

    await openEditPage()
    const chip = await page.waitForSelector('[data-testid="company-counterparty-other-names"] [data-name="BISTRO HARBOUR ZAGREB"]', { visible: true, timeout: 5_000 }).catch(() => {
      throw new Error('the edit page does not show BISTRO HARBOUR ZAGREB as a spelling to take off')
    })
    const tag = (await chip.evaluate((element) => element.textContent?.trim() ?? '')).replace(/\s+/g, ' ')
    if (!/^BISTRO HARBOUR ZAGREB · \d+ \S+$/.test(tag)) throw new Error(`the spelling's chip reads ${tag}, not the spelling with how many rows leave with it`)
    const chipHeight = await chip.evaluate((element) => (innerWidth < 640 ? element.getBoundingClientRect().height : 44))
    if (chipHeight < 44) throw new Error(`the spelling's chip is ${chipHeight} px high on a phone, under the 44 px of a control`)
    await delay(300)
    await inspect?.("a counterparty's edit page")
    await shoot('company-counterparty-edit')

    await chooseBySearch(page, press, '[data-testid="company-counterparty-same-as"]', 'Bistro Harbour d.o.o.')
    await page
      .waitForFunction(
        (wanted) => document.querySelector('[data-testid="company-counterparty-edit-page"]')?.textContent?.includes(wanted) ?? false,
        { timeout: 5_000 },
        said.joins('Bistro Harbour d.o.o.'),
      )
      .catch(() => {
        throw new Error('picking the bistro under Same counterparty as does not say what saving joins')
      })
    await delay(300)
    await inspect?.("a counterparty to join picked on a counterparty's edit page")
    await shoot('company-counterparty-edit-join')
    await pressSelector(page, press, '[data-testid="company-counterparty-save"]')
    await editPageGone()
    await page.waitForSelector(details, { visible: true, timeout: 10_000 })
    if ((await page.$('[data-testid="details-missing"]')) !== null) throw new Error('the page shows no such counterparty after the join')
    await detailsSay(BISTRO_IBAN, true, "the bistro's page does not list the IBAN joined into it")
    const joined = await moneyOut()
    if (joined !== before + 30_000) throw new Error(`money out reads ${joined} cents after the join, not the ${before} before and the €300 transfer`)
    await delay(300)
    await shoot('company-counterparty-joined')
    await undoIn(page, press, shared)
    await detailsSay(BISTRO_IBAN, false, 'Undo left the IBAN on the bistro')
    if ((await moneyOut()) !== before) throw new Error('Undo did not take the €300 transfer back off the bistro')
    await dismissToasts(page)

    await openEditPage()
    await setField(await page.$('[data-testid="company-counterparty-note"] textarea, textarea[data-testid="company-counterparty-note"]'), 'Pays for catering by transfer.')
    await pressSelector(page, press, '[data-testid="company-counterparty-cancel"]')
    const question = '[role="dialog"]'
    await elementSays(page, question, [ui.editPage.leaveTitle, ui.editPage.keepEditing, ui.editPage.leave], 'Cancel with a note typed and not saved asks nothing')
    await delay(300)
    await inspect?.("leaving a counterparty's edit page with a note not saved")
    await shoot('company-counterparty-edit-leave-ask')
    await pressSelector(page, press, '[data-testid="edit-page-keep"]')
    await dialogGone(page, '[data-testid="edit-page-keep"]')
    if (!page.url().includes('/company/counterparty/edit?counterparty=')) throw new Error(`Keep editing left the counterparty's edit page for ${page.url()}`)
    await pressSelector(page, press, '[data-testid="company-counterparty-unmerge"]')
    await elementSays(
      page,
      question,
      [ui.editPage.dropTitle, ui.editPage.dropDescription, ui.editPage.keepEditing, said.unmerge],
      'Unmerge with a note typed and not saved does not ask whether to drop it',
    )
    await delay(300)
    await inspect?.('unmerging a counterparty with a note not saved')
    await shoot('company-counterparty-edit-unmerge-ask')
    await pressSelector(page, press, '[data-testid="edit-page-leave"]')
    await editPageGone()
    await page.waitForSelector(details, { visible: true, timeout: 10_000 })
    const landed = await page.evaluate(() => new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('counterparty'))
    if (landed !== 'name:BISTRO HARBOUR') throw new Error(`Unmerge left for ${page.url()}, not the page of the first spelling`)
    await detailsSay('BISTRO HARBOUR ZAGREB', false, 'the first spelling still lists the second once unmerged')
    if ((await moneyOut()) >= before) throw new Error("the first spelling's page still counts the second's rows once unmerged")
    await delay(300)
    await shoot('company-counterparty-unmerged')
    await undoIn(page, press, shared)
    await detailsSay('BISTRO HARBOUR ZAGREB', true, 'Undo did not merge the two spellings again')
    if ((await moneyOut()) !== before) throw new Error('Undo did not bring back the money out of both spellings')
    await dismissToasts(page)
  }
}

/**
 * Sorting, Categories: a 40% default on software subscriptions, saved with the fill offer, which
 * fills the bank rows without a share and leaves the design tool advance's 25%, then undone whole.
 */
export function shareFillFlowIn(language) {
  const words = SCREEN_WORDS[language]
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    const row = await rowNamed(page, '[data-testid="category-row"]', 'software-subscriptions')
    await setField(await fieldIn(row, words.settings.categories.shareLabel), '40')
    await delay(200)
    await shoot('share-fill-draft')
    await pressSelector(page, press, '[data-testid="save-categories"]')
    await page.waitForSelector('[data-testid="share-fill"]', { visible: true, timeout: 5_000 }).catch(() => {
      throw new Error('a new default did not offer to fill the rows without a share')
    })
    await delay(400)
    await elementSays(page, '[role="dialog"]', [words.ownerShare.fillDialog.title, words.ownerShare.fillDialog.keepTheirs], 'the fill offer is not in its language')
    const offer = await page.$eval('[data-testid="share-fill"]', (element) => element.innerText.replace(/\s+/g, ' ').trim())
    const count = /40 ?% (\d+) /.exec(offer)?.[1]
    if (count === undefined || !offer.includes(countedIn(words, words.ownerShare.fillDialog.rows(Number(count)), Number(count)))) throw new Error(`the fill offer says "${offer}"`)
    const rows = Number(count)
    await inspect?.('share fill')
    await shoot('share-fill')
    await pressSelector(page, press, '[data-testid="share-fill-save"]')
    await toast(page, words.settings.categories.saved)
    const said = await page.$eval(`${TOAST} [data-slot="description"]`, (element) => element.textContent?.trim() ?? '')
    const filled = countedIn(words, words.settings.categories.filled(rows), rows)
    if (said !== filled) throw new Error(`the save says "${said}" after filling ${rows} rows, not "${filled}"`)
    await dialogGone(page, '[data-testid="share-fill"]')
    await undoIn(page, press, words)
    await page
      .waitForFunction(
        () =>
          [...document.querySelectorAll('[data-testid="category-row"]')]
            .find((element) => element.querySelector('input')?.value === 'software-subscriptions')
            ?.querySelector('[data-testid="category-owner-share"]')?.value === '',
        { timeout: 10_000 },
      )
      .catch(() => {
        throw new Error('Undo did not take the default off software subscriptions')
      })
    await dismissToasts(page)
  }
}

export const shareFillFlow = shareFillFlowIn('en')

async function dryRunSays(page, text) {
  await page
    .waitForFunction((wanted) => document.querySelector('[data-testid="dry-run-summary"]')?.textContent?.includes(wanted) ?? false, { timeout: 10_000 }, text)
    .catch(async () => {
      const said = await page.evaluate(() => document.querySelector('[data-testid="dry-run-summary"]')?.textContent?.trim())
      throw new Error(`the dry run does not say "${text}", it says: ${said ?? 'nothing'}`)
    })
  await delay(300)
}

/** After a confirmed import, the dry run says how many new rows wait for review, and says nothing once Undo took them out. */
async function waitingOnReview(page, shown) {
  await page
    .waitForFunction((wanted) => (document.querySelector('[data-testid="import-waiting"]') !== null) === wanted, { timeout: 10_000 }, shown)
    .catch(() => {
      throw new Error(shown ? 'the confirmed import does not say how many new rows wait for review' : 'the notice about the new rows stayed after Undo')
    })
}

/**
 * Import: drop the sample camt.053 statement, read the dry run, confirm, find every row on the ledger, and Undo. A flow that runs
 * it on other books names its shots with its own `shots` prefix.
 */
export function importCamtFlowIn(language, path, shots = 'import-camt') {
  const words = SCREEN_WORDS[language]
  const panel = words.imports.panel
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    const addsFour = countedIn(words, panel.addsRows(4), 4)
    await dropFile(page, path)
    await dryRunSays(page, addsFour)
    if ((await page.$$('[data-testid="dry-run-row"]')).length !== 4) throw new Error('the dry run does not list the four entries')
    await elementSays(page, '[data-testid="dry-run-pays-invoice"]', ['10\u20111\u201126'], 'the dry run does not say which invoice the client payment pays')
    await inspect?.('the camt dry run')
    await shoot(`${shots}-dry-run`)
    await shootAt(page, shoot, '[data-testid="dry-run-pays-invoice"]', `${shots}-pays-invoice`)
    await pressSelector(page, press, '[data-testid="import-confirm"]')
    await toastCounted(page, (count) => words.importWrites.imported([], count))
    await dryRunSays(page, panel.writesNothing)
    await dryRunSays(page, countedIn(words, panel.inLedger(4), 4))
    await waitingOnReview(page, true)
    await shoot(`${shots}-confirmed`)
    await undoIn(page, press, words)
    await dryRunSays(page, addsFour)
    await waitingOnReview(page, false)
    await shoot(`${shots}-undone`)
    await dismissToasts(page)
  }
}

export const importCamtFlow = (path) => importCamtFlowIn('en', path)

/**
 * Import a payment to the owner in books with a cost the owner paid that nothing has paid back yet: the dry run says the payment
 * pays that cost back, and the import writes it.
 */
export function importRepaymentFlowIn(language, path) {
  const words = SCREEN_WORDS[language]
  const panel = words.imports.panel
  return async (page, { press, shoot: shootAs }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await dropFile(page, path)
    await dryRunSays(page, countedIn(words, panel.addsRows(1), 1))
    await elementSays(page, '[data-testid="dry-run-pays-back"]', ['Taxi to the client'], 'the dry run does not say which cost the payment pays back')
    await shootAt(page, shoot, '[data-testid="dry-run-pays-back"]', 'import-repayment-dry-run')
    await pressSelector(page, press, '[data-testid="import-confirm"]')
    await toastCounted(page, (count) => words.importWrites.imported([], count))
    await dryRunSays(page, panel.writesNothing)
    await dismissToasts(page)
  }
}

/**
 * Import with a ledger row the AI copied a day before the sample camt statement's client payment: the dry run holds that payment
 * until the person answers, asks about it above the rows, and adds the other three entries. Use the file's row makes the payment take
 * the copied row's place, so four entries go in. Nothing is confirmed.
 */
export function importCamtLookAlikeFlowIn(language, path) {
  const words = SCREEN_WORDS[language]
  const panel = words.imports.panel
  return async (page, { press, shoot: shootAs }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await dropFile(page, path)
    await dryRunSays(page, countedIn(words, panel.addsRows(3), 3))
    await elementSays(page, '[data-testid="dry-run-row"]', [words.imports.statement.waitsForAnswer], 'the payment does not say it waits for an answer')
    await elementSays(page, '[data-testid="question"]', ['NORTHWIND ANALYTICS'], 'the question does not name the copied row the payment looks like')
    await shootAt(page, shoot, '[data-testid="questions"]', 'import-camt-lookalike')
    await pressSelector(page, press, `[data-testid="question-choice"] ${USE_FILE_ROW}`)
    await dryRunSays(page, countedIn(words, panel.addsRows(4), 4))
    await elementSays(page, '[data-testid="dry-run-row"]', [words.imports.statement.replacesCopied], "the payment does not say it takes the copied row's place")
    await shootAt(page, shoot, '[data-testid="questions"]', 'import-camt-lookalike-replaced')
  }
}

/** The dry run refuses the sample bank export, since the bank's statements fill the fake books' main account and a sheet goes on no such account. */
async function sheetRefused(page) {
  await page.waitForSelector('[data-testid="dry-run-refusal"]', { visible: true, timeout: 10_000 }).catch(() => {
    throw new Error("the dry run takes a sheet onto an account the bank's statements fill")
  })
  await delay(300)
}

/** Moves the app to an address without reloading, so what the page holds in memory stays. */
const goToHash = (page, hash) => page.evaluate((to) => (window.location.hash = to), hash)

/** The name a flow gives the recipe it writes, in the language on screen. */
const RECIPE_NAMES = { en: 'Example banka export', hr: 'Izvoz Primjer banke' }

/** Opens the page that adds a recipe of the file on Import, gives it a name and returns once it shows. */
async function writeRecipe(page, press, name) {
  await pressSelector(page, press, '[data-testid="recipe-write"]')
  const input = await page
    .waitForSelector('[data-testid="recipe-form"] [data-testid="recipe-name"] input, [data-testid="recipe-form"] input[data-testid="recipe-name"]', { visible: true, timeout: 10_000 })
    .catch(() => {
      throw new Error('no page that adds a recipe for an export no saved recipe fits')
    })
  await setField(input, name)
  await delay(300)
}

/**
 * Import: drop the sample bank export, write and save a recipe from the guess on its page, which goes back to Import with the file
 * still there and the recipe picked, see the dry run refuse it onto main, and delete the recipe from its edit page.
 */
export function importTableFlowIn(language, path) {
  const words = SCREEN_WORDS[language]
  const recipe = words.imports.recipe
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await dropFile(page, path)
    await writeRecipe(page, press, RECIPE_NAMES[language])
    await elementSays(page, '[data-testid="company-recipe-edit-page"]', [recipe.addTitle, words.saveButton.add], 'the page that adds a recipe is not in its language')
    await inspect?.('the new recipe')
    await shoot('import-recipe')
    await pressSelector(page, press, '[data-testid="recipe-save"]')
    await toast(page, recipe.saved)
    await inspect?.('the recipe saved')
    await dismissToasts(page)
    await page.waitForSelector('[data-testid="recipe-reads-into"]', { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error('Save of a new recipe did not go back to Import with the file held and the recipe picked')
    })
    await sheetRefused(page)
    await shoot('import-table-dry-run')

    // Import holds no file for the recipe, so Save from the recipe's own page goes back to that page.
    const openHref = await page.$eval('[data-testid="recipe-open"]', (link) => link.getAttribute('href') ?? '')
    if (!openHref.includes('/recipe?recipe=')) throw new Error(`the picked recipe line does not open the recipe's page: ${openHref}`)
    await pressSelector(page, press, '[data-testid="import-held"]')
    await goToHash(page, openHref)
    await pressSelector(page, press, '[data-testid="recipe-page-edit"]')
    await pressSelector(page, press, '[data-testid="recipe-save"]')
    await toast(page, words.writes.nothingChanged)
    await dismissToasts(page)
    await page.waitForSelector('[data-testid="company-recipe-page"]', { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error("Save on a recipe's edit page opened from its own page did not go back to that page")
    })
    await goToHash(page, '#/company/transactions?tab=import')
    await dropFile(page, path)
    await page.waitForSelector('[data-testid="recipe-reads-into"]', { visible: true, timeout: 10_000 })

    await pressSelector(page, press, '[data-testid="recipe-edit"]')
    await pressSelector(page, press, '[data-testid="recipe-delete"]')
    await toast(page, recipe.deleted)
    await inspect?.('the recipe deleted')
    await page
      .waitForFunction(() => !document.querySelector('[data-testid="recipe-reads-into"]'), { timeout: 10_000 })
      .catch(() => {
        throw new Error('the deleted recipe is still the one picked')
      })
    if (await page.$('[data-testid="recipe-choice"]')) throw new Error('the saved recipe menu stayed after its only recipe was deleted')
    await dismissToasts(page)
  }
}

export const importTableFlow = (path) => importTableFlowIn('en', path)

/**
 * Waits for a toast that reads as `sentence` does for a count the flow cannot know ahead, such as the
 * rows of a statement: it starts with the words `sentence` gives every count and names a number.
 * Node picks plural forms by English rules, so the words are the ones 1 and 1000 share.
 */
export async function toastCounted(page, sentence) {
  const one = sentence(1)
  const many = sentence(1000)
  let shared = 0
  while (shared < one.length && one[shared] === many[shared]) shared += 1
  const start = one.slice(0, shared).replace(/\d+$/, '')
  const deadline = Date.now() + 10_000
  let titles = []
  while (Date.now() < deadline) {
    titles = await page.$$eval(`${TOAST} [data-slot="title"]`, (elements) => elements.map((element) => element.textContent?.trim() ?? ''))
    if (titles.some((title) => title.startsWith(start) && /\d/.test(title.slice(start.length)))) {
      await delay(600)
      return
    }
    await delay(200)
  }
  throw new Error(`no toast starting "${start}" and naming a count within 10 s, the toasts say: ${titles.join(' | ') || 'nothing'}`)
}

/** Transactions, To review: open the gadget purchase in the queue, then split it, edit and delete the split and Undo, as on Transactions. */
export function reviewSplitFlowIn(language) {
  const openGadget = async (page, press) => {
    if ((await page.$('[data-testid="review-details"]')) !== null) return
    const summary = await page
      .waitForFunction(() => [...document.querySelectorAll('[data-testid="review-row"] > button')].find((button) => button.textContent?.includes('GADGET CORNER')) ?? null, { timeout: 10_000 })
      .then((handle) => handle.asElement())
      .catch(() => {
        throw new Error('the queue does not hold the gadget purchase')
      })
    await summary.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await delay(200)
    await press(summary)
    await page.waitForSelector('[data-testid="review-details"]')
  }
  const split = splitFlowIn(language, openGadget)
  return async (page, context) => {
    await openGadget(page, context.press)
    await split(page, { ...context, shoot: (name) => context.shoot(`review-${name}`) })
  }
}

export const reviewSplitFlow = reviewSplitFlowIn('en')

/** The Save settings button once it is enabled or disabled, as `enabled` asks. */
export async function saveSettingsButton(page, enabled, words = SCREEN_WORDS.en) {
  return page
    .waitForFunction(
      (wanted, label) => [...document.querySelectorAll('button[type="submit"]')].find((button) => button.textContent?.trim() === label && button.disabled === !wanted) ?? null,
      { timeout: 10_000 },
      enabled,
      words.settings.general.save,
    )
    .then((handle) => handle.asElement())
    .catch(() => {
      throw new Error(`Save settings did not become ${enabled ? 'enabled' : 'disabled'}`)
    })
}

const FACT_ROW = '[data-testid="fact-row"]'
const CARD_IBANS = '[data-testid="card-settlement-ibans"]'
const NEW_IBAN = 'GB82WEST12345698765432'

/** The tags an IBAN field under this selector shows, as their text. */
function tagsIn(page, selector) {
  return page.$$eval(`${selector} [data-slot="item"]`, (items) => items.map((item) => item.textContent?.trim() ?? ''))
}

async function waitForTags(page, selector, wanted, when) {
  await page
    .waitForFunction(
      (scope, tags) => JSON.stringify([...document.querySelectorAll(`${scope} [data-slot="item"]`)].map((item) => item.textContent?.trim() ?? '')) === JSON.stringify(tags),
      { timeout: 5_000 },
      selector,
      wanted,
    )
    .catch(async () => {
      throw new Error(`${when}: the IBAN field shows ${JSON.stringify(await tagsIn(page, selector))}, not ${JSON.stringify(wanted)}`)
    })
}

/** Presses the remove button of the last tag of the IBAN field under this selector. */
async function removeLastTag(page, press, selector) {
  const buttons = await page.$$(`${selector} [data-slot="itemDelete"]`)
  const last = buttons.at(-1)
  if (last === undefined) throw new Error(`the IBAN field under ${selector} has no tag to remove`)
  await last.evaluate((element) => element.scrollIntoView({ block: 'center' }))
  await delay(200)
  await press(last)
}

/** Types into an IBAN field the way a person does: a press on the field, the IBAN with its grouping spaces, and a comma that makes it a tag. */
async function typeIban(page, press, input, text) {
  await input.evaluate((element) => element.scrollIntoView({ block: 'center' }))
  await delay(200)
  await press(input)
  await page.keyboard.type(`${text},`)
}

/**
 * Presses New client beside the client field `testId` names, finds the client add page with no question about what was typed, its
 * way back reading `backLabel`, adds Kvarner d.o.o. there and comes back to the held page, waiting for its client field.
 */
async function addClientFromField(page, press, words, testId, backLabel) {
  await pressSelector(page, press, `[data-testid="${testId}-new"]`)
  await page.waitForSelector('[data-testid="client-form"] [data-testid="client-client"]', { visible: true, timeout: 10_000 }).catch(() => {
    throw new Error(`New client beside ${testId} opened no page that adds a client`)
  })
  if (!page.url().includes('#/company/client/new?for=client')) throw new Error(`New client beside ${testId} opened ${page.url()}, not the client add page for the field`)
  if ((await page.$('[data-testid="edit-page-leave"]')) !== null) throw new Error(`New client beside ${testId} asks before it leaves, though the page is held`)
  await elementSays(page, '[data-testid="details-back"]', [backLabel], `the client add page opened from ${testId} does not lead back to it`)
  await delay(400)
  await fill(page, 'client-client', 'kvarner')
  await fill(page, 'client-name', 'Kvarner d.o.o.')
  await typeIban(page, press, await page.$('[data-testid="client-ibans"]'), NEW_IBAN)
  await pressSelector(page, press, '[data-testid="client-save"]')
  await toast(page, words.invoicing.clientPage.added)
  await page.waitForSelector(`[data-testid="${testId}"]`, { visible: true, timeout: 10_000 }).catch(() => {
    throw new Error(`Save on the client add page opened from ${testId} does not go back to its page`)
  })
  await delay(400)
  await elementSays(page, `[data-testid="${testId}"]`, ['Kvarner d.o.o.'], `the client added from ${testId} is not picked`)
  await dismissToasts(page)
}

/**
 * On Invoicing, Clients a client's IBANs are tags. A second IBAN typed with its spaces becomes a tag
 * without them, Save writes it with Undo, and Undo takes it off again. A tag's remove button takes a
 * new IBAN off before a save, which leaves nothing to save.
 */
export function clientIbansFlowIn(language) {
  const words = SCREEN_WORDS[language]
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    const position = await (await rowNamed(page, FACT_ROW, 'lumen')).evaluate((row) => [...row.parentElement.children].indexOf(row) + 1)
    const lumen = `${FACT_ROW}:nth-child(${position})`
    const before = await tagsIn(page, lumen)
    if (before.length !== 1) throw new Error(`the fake client lumen shows ${before.length} IBANs, not one`)
    const input = async () => fieldIn(await rowNamed(page, FACT_ROW, 'lumen'), words.clientColumns.iban)

    await typeIban(page, press, await input(), 'GB82 WEST 1234 5698 7654 32')
    await waitForTags(page, lumen, [...before, NEW_IBAN], 'a typed IBAN')
    await inspect?.('a client with a second IBAN')
    await shoot('client-ibans-added')
    await pressSelector(page, press, '[data-testid="save-rows"]:not([disabled])')
    await toast(page, words.invoicing.clients.saved)
    await waitForTags(page, lumen, [...before, NEW_IBAN], 'after the save')
    await undoIn(page, press, words)
    await waitForTags(page, lumen, before, 'after Undo')
    await dismissToasts(page)

    await typeIban(page, press, await input(), NEW_IBAN)
    await waitForTags(page, lumen, [...before, NEW_IBAN], 'a typed IBAN again')
    await removeLastTag(page, press, lumen)
    await waitForTags(page, lumen, before, 'after its remove button')
    await page.waitForSelector('[data-testid="save-rows"][disabled]', { timeout: 5_000 }).catch(() => {
      throw new Error('Save is still on after the new IBAN was taken off')
    })
  }
}

export const clientIbansFlow = clientIbansFlowIn('en')

/**
 * On Settings, General the card settlement IBANs are the same tags field. A tag that is not an IBAN
 * is said under the field and keeps Save off until its remove button takes it off. A valid one is
 * saved, then taken off and saved again, since settings keep no Undo.
 */
export function cardSettlementIbansFlowIn(language) {
  const words = SCREEN_WORDS[language]
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    const input = () =>
      page.waitForSelector(`${CARD_IBANS} input`, { visible: true, timeout: 10_000 }).catch(() => {
        throw new Error('Settings, General has no card settlement IBANs field')
      })
    const before = await tagsIn(page, CARD_IBANS)
    const refusal = words.settingsReasons.settings.notIbans(['XX00NOTANIBAN'])

    await typeIban(page, press, await input(), 'GB82 WEST 1234 5698 7654 32')
    await waitForTags(page, CARD_IBANS, [...before, NEW_IBAN], 'a typed IBAN')
    await typeIban(page, press, await input(), 'XX00 NOT AN IBAN')
    await waitForTags(page, CARD_IBANS, [...before, NEW_IBAN, 'XX00NOTANIBAN'], 'an entry that is not an IBAN')
    await page
      .waitForFunction((selector, wanted) => document.querySelector(selector)?.textContent?.includes(wanted), { timeout: 5_000 }, CARD_IBANS, refusal)
      .catch(() => {
        throw new Error(`the field does not say ${refusal}`)
      })
    await saveSettingsButton(page, false, words)
    await inspect?.('card settlement IBANs with one that is not an IBAN')
    await shoot('card-ibans-invalid')
    await removeLastTag(page, press, CARD_IBANS)
    await waitForTags(page, CARD_IBANS, [...before, NEW_IBAN], 'after its remove button')

    await press(await saveSettingsButton(page, true, words))
    await toast(page, words.settings.saved)
    await waitForTags(page, CARD_IBANS, [...before, NEW_IBAN], 'after the save')
    await dismissToasts(page)
    await removeLastTag(page, press, CARD_IBANS)
    await waitForTags(page, CARD_IBANS, before, 'after the saved IBAN was taken off')
    await press(await saveSettingsButton(page, true, words))
    await toast(page, words.settings.saved)
    await dismissToasts(page)
  }
}

export const cardSettlementIbansFlow = cardSettlementIbansFlowIn('en')

export const RULE_ROW = '[data-testid="rule-row"]'
/**
 * The Show all under the Rules card's list while it shows only its first ten rules, not the one under the card's problems. Each wait
 * below presses it, so a rule further down is on the page.
 */
export const EVERY_RULE = '[data-testid="rules-list"] + * > [data-testid="show-all"][aria-expanded="false"]'

/** The rules tab's row of this rule, by its id. */
export async function ruleRowOf(page, id) {
  return page
    .waitForFunction(
      (selector, everyRule, wanted) => {
        document.querySelector(everyRule)?.click()
        return [...document.querySelectorAll(selector)].find((row) => row.querySelector('.identifier')?.textContent?.trim() === wanted) ?? null
      },
      { timeout: 10_000 },
      RULE_ROW,
      EVERY_RULE,
      id,
    )
    .then((handle) => handle.asElement())
    .catch(() => {
      throw new Error(`the rules tab has no rule ${id}`)
    })
}

/** Opens the rule's page from its row on the rules tab. */
export async function openRule(page, press, id) {
  const open = await (await ruleRowOf(page, id)).$('a[href]')
  await open.evaluate((element) => element.scrollIntoView({ block: 'center' }))
  await delay(200)
  await press(open)
  await page.waitForSelector('[data-testid="company-rule-page"] [data-testid="company-rule-page-edit"]', { visible: true, timeout: 10_000 }).catch(() => {
    throw new Error(`the row of ${id} does not open its page`)
  })
}

/** Opens the rule's edit page through its page, from its row on the rules tab. */
export async function editRule(page, press, id) {
  await openRule(page, press, id)
  await pressSelector(page, press, '[data-testid="company-rule-page-edit"]')
  await page.waitForSelector('[data-testid="company-rule-edit-page"] [data-testid="rule-editor"]', { visible: true, timeout: 10_000 }).catch(() => {
    throw new Error(`Edit on the page of ${id} does not open its edit page`)
  })
  await delay(300)
}

/** Opens the filter sheet of a phone, shoots it under `name` and closes it. A wider screen keeps its filters in a bar and has no sheet. */
async function lookAtSheet(page, press, shoot, opener, name) {
  const button = await page.$(opener)
  if (button === null || !(await button.evaluate((element) => element.getBoundingClientRect().width > 0))) return
  await press(button)
  await page.waitForSelector('[role="dialog"]', { visible: true, timeout: 10_000 })
  await delay(400)
  await shoot(name)
  await page.keyboard.press('Escape')
  await dialogGone(page, '[role="dialog"]')
}

/**
 * The dialogs and sheets of Transactions, its To review tab and Sorting, Categories, opened and closed
 * again: a payment's split page, a settled row's change of category with the rule it contradicts named,
 * the laptop's owner share, the filter sheets of a phone, a rule's edit page, switching a rule off
 * with its back-test, and a row of the To review queue opened.
 */
export function rowsDialogsFlowIn(language) {
  const words = SCREEN_WORDS[language]
  return async (page, { press, shoot: shootAs }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await openSplitOfRow(page, press)
    await elementSays(page, '[data-testid="company-transaction-split-page"]', [words.transactions.splitPage.addTitle, words.splitEditor.addPart], 'the split page is not in its language')
    await shoot('split-page')
    await pressSelector(page, press, '[data-testid="split-cancel"]')
    await dialogGone(page, '[data-testid="split-form"]')
    await lookAtSheet(page, press, shoot, '[data-testid="open-filters"]', 'sheet-transaction-filters')

    await goTo(page, '#/company/transactions?p=all', words.transactions.title)
    for (const grouping of ['category', 'month']) {
      await choose(page, press, await page.$(`button[aria-label="${words.transactions.groupLabel}"]`), words.transactions.groupings[grouping])
      await page.waitForSelector('[data-testid="group-toggle"]', { visible: true, timeout: 10_000 })
      await shoot(`transactions-by-${grouping}`)
    }

    await goTo(page, '#/company/transactions?p=all&q=CODE%20HOST', words.transactions.title)
    await openChangeOfRow(page, press)
    await page.waitForSelector('[data-testid="change-category"]', { visible: true })
    await delay(400)
    await chooseCategory(page, press, await page.$('[data-testid="change-category-picker"]'), words.categoryName('office-supplies'))
    await page.waitForSelector('[data-testid="rule-against"]', { timeout: 5_000 }).catch(() => {
      throw new Error('the dialog does not name the rule that files the row elsewhere')
    })
    await elementSays(page, '[role="dialog"]', [words.transactions.changeDialog.title, words.transactions.changeDialog.ruleAgainst.before], 'the change of category is not in its language')
    await shoot('dialog-change-category')
    await page.keyboard.press('Escape')
    await dialogGone(page, '[data-testid="change-category"]')

    await goTo(page, '#/company/transactions?p=all&q=purchase%2C%20laptop', words.transactions.title)
    await openShareOfRow(page, press)
    await shoot('dialog-owner-share')
    await page.keyboard.press('Escape')
    await dialogGone(page, '[data-testid="owner-share"]')

    await goTo(page, '#/company/sorting?tab=rules', words.companySorting)
    await editRule(page, press, 'merchant-airline')
    await elementSays(page, '[data-testid="company-rule-edit-page"]', [words.rules.form.conditions, words.rules.editor.backtest], "the rule's edit page is not in its language")
    await shoot('page-rule-edit')
    await goTo(page, '#/company/sorting?tab=rules', words.companySorting)
    const row = await ruleRowOf(page, 'merchant-airline')
    const toggle = await row.$('[role="switch"]')
    await toggle.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await delay(200)
    await press(toggle)
    await page.waitForSelector('[data-testid="save-rules-change"]', { visible: true, timeout: 10_000 })
    await elementSays(page, '[role="dialog"]', [words.rules.tab.switchOff], 'switching a rule off is not in its language')
    await delay(400)
    await shoot('dialog-rule-switch')
    await page.keyboard.press('Escape')
    await dialogGone(page, '[data-testid="save-rules-change"]')

    // The period in the address sets every filter afresh, so the laptop search from Transactions no longer narrows the queue.
    await goTo(page, '#/company/transactions?tab=review&p=l12', words.transactions.title)
    await pressSelector(page, press, '[data-testid="review-row"] button[aria-expanded]')
    await elementSays(page, '[data-testid="review-details"]', [words.transactions.review.item.rulesSay], 'the row of the queue is not in its language')
    await shoot('review-row-open')
    await lookAtSheet(page, press, shoot, '[data-testid="open-filters"]', 'sheet-review-filters')

    await goTo(page, '#/company/sorting', words.companySorting)
    await lookAtSheet(page, press, shoot, '[data-testid="open-category-filters"]', 'sheet-category-filters')
  }
}

/**
 * Invoicing's dialogs in a language, opened and closed again: the invoice run's form, and on the
 * Plan tab the fill of the year.
 */
export function invoicingDialogsFlowIn(language) {
  const words = SCREEN_WORDS[language]
  return async (page, { press, shoot: shootAs }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await lookAtDialog(page, press, shoot, '[data-testid="invoice-make"]', '[data-testid="invoice-run"]', 'dialog-invoice-run', words.invoicing.lines.title)
    await goTo(page, '#/company/invoicing?tab=plan', words.invoicing.title)
    await lookAtDialog(page, press, shoot, '[data-testid="billing-fill"]', '[data-testid="fill-preview"]', 'dialog-billing-fill')
  }
}

/**
 * The Company dialogs whose fields sit two to a row, opened and closed again in a language: the
 * invoice run on Invoicing, the plan dialogs of Year and a pay scenario's component.
 */
export function companyDialogsFlowIn(language) {
  const words = SCREEN_WORDS[language]
  return async (page, { press, shoot: shootAs }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await lookAtDialog(page, press, shoot, '[data-testid="invoice-make"]', '[data-testid="invoice-run-number"]', 'dialog-invoice-run-fields')
    await goTo(page, '#/company/year?year=2027&tab=plan', words.pack.screens.year)
    await lookAtDialog(page, press, shoot, '[data-testid="plan-category"]:not([disabled])', '[data-testid="category-plan-form"]', 'dialog-category-plan')
    await lookAtDialog(page, press, shoot, '[data-testid="plan-add-purchase"]', '[data-testid="purchase-plan-form"]', 'dialog-purchase-plan')
    await lookAtDialog(page, press, shoot, ':is([data-testid="plan-add-dividend"], [data-testid="plan-dividend-row"])', '[data-testid="dividend-plan-form"]', 'dialog-dividend-plan')
    await goTo(page, '#/company/year?year=2027&tab=pay', words.pack.screens.year)
    await openCard(page, press, 'scenario-editor')
    await lookAtDialog(page, press, shoot, '[data-scenario="floor-salary"] [data-testid="scenario-add-component"]', '[data-testid="scenario-component-form"]', 'dialog-component')
  }
}

export const companyDialogsFlow = companyDialogsFlowIn('en')

/** Whether a switch is on, as it tells a screen reader. */
function switchOn(page, selector) {
  return page.$eval(selector, (element) => element.getAttribute('aria-checked') === 'true')
}

/**
 * Company's Assistant tab with a made-up key kept says the chat asks, and links Kuna settings, whose Always allow turned on
 * stays on after a reload and shows on the tab, and turned off again forgets the choice.
 */
export async function assistSwitchFlow(page, { press, shoot, inspect }) {
  const words = ASSIST_WORDS.en
  try {
    await keepAiKey(page)
    await page.waitForSelector(`${APP_ALLOWED}[data-allowed="false"]`, { visible: true, timeout: 10_000 })
    await elementSays(page, APP_ALLOWED, [words.card.allowOff('Anthropic')], 'the tab does not say the chat asks')
    await pressSelector(page, press, '[data-testid="assist-allow-link"]')
    await page.waitForSelector(ALWAYS_ALLOW, { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error('the tab did not lead to Always allow in Kuna settings')
    })
    if (await switchOn(page, ALWAYS_ALLOW)) throw new Error('Always allow is on before it was switched on')
    await pressSelector(page, press, ALWAYS_ALLOW)
    await switchSays(page, ALWAYS_ALLOW, true, 'Always allow did not turn on')
    if ((await page.evaluate(() => localStorage.getItem('kuna.assist-allowed.anthropic'))) !== 'on') throw new Error('this browser does not keep Anthropic allowed')
    await elementSays(page, '[data-testid="assist-card"]', [words.card.allowOn('Anthropic')], 'Always allow does not say what it allows')
    await inspect?.('Always allow on')
    await shoot('assist-switch')

    await page.reload({ waitUntil: 'networkidle0' })
    await page.waitForSelector(ALWAYS_ALLOW, { visible: true, timeout: 10_000 })
    if (!(await switchOn(page, ALWAYS_ALLOW))) throw new Error('Always allow is off again after a reload')
    await goToRoute(page, '#/company/settings?tab=assistant', `${APP_ALLOWED}[data-allowed="true"]`)
    await elementSays(page, APP_ALLOWED, [words.card.allowOn('Anthropic')], 'the tab does not follow Always allow')
    await inspect?.('the Assistant tab with Always allow on')

    await goToRoute(page, '#/settings', ALWAYS_ALLOW)
    await pressSelector(page, press, ALWAYS_ALLOW)
    await switchSays(page, ALWAYS_ALLOW, false, 'Always allow did not turn off')
    if ((await page.evaluate(() => localStorage.getItem('kuna.assist-allowed.anthropic'))) !== null) throw new Error('switching Always allow off left the choice in this browser')
  } finally {
    await forgetAssist(page)
  }
}

/**
 * The Assistant tab and Kuna settings over one state: with no key the tab says what could be done and links to Kuna
 * settings, and with a key the tab says whether the chat asks and links Always allow there. Spending's tab says the same.
 */
export function assistTabFlowIn(language) {
  const words = ASSIST_WORDS[language]
  const companyName = (language === 'en' ? companyEnglish : companyCroatian).name
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    try {
      await page.waitForSelector('[data-testid="assist-add-key"]', { visible: true, timeout: 10_000 }).catch(() => {
        throw new Error('the tab with no key does not link to Kuna settings')
      })
      if (await page.$(APP_ALLOWED)) throw new Error('the tab says whether the chat asks with no key')
      await elementSays(page, '[data-testid="app-assist-card"]', [words.appCard.addKey], 'the tab with no key does not offer to add one')
      await inspect?.('the Assistant tab with no key')
      await pressSelector(page, press, '[data-testid="assist-add-key"]')
      await page.waitForSelector('[data-testid="assist-card"]', { visible: true, timeout: 10_000 }).catch(() => {
        throw new Error('the link did not open Kuna settings')
      })

      await keepAiKey(page)
      await page.waitForSelector(ALWAYS_ALLOW, { visible: true, timeout: 10_000 })
      if (await switchOn(page, ALWAYS_ALLOW)) throw new Error('Always allow is on with nothing allowed')
      await elementSays(page, '[data-testid="assist-card"]', [words.card.allow, words.card.allowOff('Anthropic')], 'Always allow does not say the chat asks')
      await inspect?.('Always allow in Kuna settings')
      await shoot('assist-allow')

      await goToRoute(page, '#/company/settings?tab=assistant', APP_ALLOWED)
      await elementSays(
        page,
        '[data-testid="app-assist-card"]',
        [words.card.allowOff('Anthropic'), words.appCard.change, words.appCard.chatTitle, words.appCard.chatSends(companyName)],
        'the tab does not say whether the chat asks and what it reads',
      )
      await inspect?.("Company's Assistant tab")
      await shoot('assist-tab')

      await pressSelector(page, press, '[data-testid="assist-allow-link"]')
      await page.waitForSelector(ALWAYS_ALLOW, { visible: true, timeout: 10_000 }).catch(() => {
        throw new Error('the tab did not link Kuna settings')
      })
      await pressSelector(page, press, ALWAYS_ALLOW)
      await switchSays(page, ALWAYS_ALLOW, true, 'Always allow did not turn on')
      await goToRoute(page, '#/spending/settings?tab=assistant', `${APP_ALLOWED}[data-allowed="true"]`)
      await elementSays(page, APP_ALLOWED, [words.card.allowOn('Anthropic')], "Spending's tab does not follow Always allow")
      await inspect?.("Spending's Assistant tab")
      await shoot('assist-tab-spending')
    } finally {
      await forgetAssist(page)
    }
  }
}

/** On the To review tab, a row of the queue opened offers to treat its counterparty as a person, and the tap saves the flag and offers the way back. */
export function reviewFlagPersonFlowIn(language) {
  const { review } = SCREEN_WORDS[language].transactions
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await keepAiKey(page)
    try {
      await flagReviewCounterparty(page, press, review, shoot, inspect)
    } finally {
      await forgetAssist(page)
    }
  }
}

/** Opens a queue row, shoots the flag before and after its tap. */
async function flagReviewCounterparty(page, press, review, shoot, inspect) {
  const row = await queueRow(page, 'SNACK KIOSK')
  await row.evaluate((element) => element.scrollIntoView({ block: 'center' }))
  await delay(200)
  await press(row)
  await page.waitForSelector('[data-testid="review-details"] [data-testid="review-person"]', { visible: true, timeout: 5_000 }).catch(() => {
    throw new Error('the opened row does not offer to treat its counterparty as a person')
  })
  await elementSays(page, '[data-testid="review-person"]', [review.item.asPerson, review.item.asPersonHelp], 'the opened row does not offer to treat its counterparty as a person')
  await shootAt(page, shoot, '[data-testid="review-person"]', 'review-flag-person')
  await pressSelector(page, press, '[data-testid="treat-counterparty"]')
  await toast(page, review.treatedAsPerson)
  await elementSays(page, '[data-testid="review-person"]', [review.item.asCompany], 'the row does not offer to treat its counterparty as a shop or company again')
  await inspect?.('a row of the queue with its counterparty flagged as a person')
  await shoot('review-flag-person-done')
}

/**
 * In Spending or Company, "transcribe" makes the fake model copy a statement onto an account that holds rows from another source:
 * the card skips the row the books have, lists the look-alike that waits beside the row it looks like, and Accept writes the
 * rest with one Undo. `name` is what the screenshot is called.
 */
/** The chat copies a statement onto Company's main account, which the bank's statements fill, so Kuna refuses it and the chat says so with no card. */
export function chatStatementRefusedFlowIn(language, name) {
  const request = language === 'en' ? 'transcribe the statement' : 'prenesi izvod'
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (shot) => shootAs(language === 'en' ? shot : `${shot}-${language}`)
    try {
      await keepAiKey(page)
      await openChat(page, press)
      await sendInChat(page, press, request)
      await allowIfAsked(page, press)
      await page.waitForSelector('[data-testid="chat-answer"]', { visible: true, timeout: 15_000 })
      if (await page.$('[data-testid="chat-proposal-accept"]')) throw new Error("the chat offers a card that copies rows onto an account the bank's statements fill")
      await inspect?.('the copied statement refused')
      await shoot(name)
      await newChat(page, press)
    } finally {
      await forgetAssist(page)
    }
  }
}

/**
 * On Company's To review: Select picks two queue rows, which file under one category in one write that SessionChanges lists with
 * one Undo, then Pick all and Confirm as filed confirm every confirmable row in one write, which Undo takes back too.
 */
export function companyReviewSelectFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const { review } = words.transactions
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    const ROW = '[data-testid="review-row"]'
    const queued = () => page.$$eval(ROW, (rows) => rows.length)
    const before = await queued()
    await pressSelector(page, press, '[data-testid="review-select"]')
    await page.waitForSelector('[data-testid="selection-bar"]', { visible: true, timeout: 10_000 })
    await inspect?.("Company's To review with nothing picked")
    await shoot('company-review-select-none')
    await pickRowNamed(page, press, ROW, 'GADGET CORNER')
    await pickRowNamed(page, press, ROW, 'SNACK KIOSK')
    await pickedCountIs(page, 2, 'two taps')
    await inspect?.("Company's To review with two rows picked")
    await shoot('company-review-select-two')
    await chooseBySearch(page, press, '[data-testid="review-file-picked"]', 'equipment')
    await toastMatching(page, /2/)
    if ((await page.$('[data-testid="selection-bar"]')) !== null) throw new Error('the selection stays after filing')
    await page
      .waitForFunction((count) => document.querySelectorAll('[data-testid="review-row"]').length === count, { timeout: 10_000 }, before - 2)
      .catch(() => {
        throw new Error('filing two rows did not take them off the queue')
      })
    await inspect?.("Company's To review after filing two rows")
    await shoot('company-review-select-filed')
    await undoIn(page, press, words)
    await page
      .waitForFunction((count) => document.querySelectorAll('[data-testid="review-row"]').length === count, { timeout: 10_000 }, before)
      .catch(() => {
        throw new Error('Undo did not bring both rows back to the queue')
      })
    await dismissToasts(page)
    await pressSelector(page, press, '[data-testid="review-select"]')
    await pressSelector(page, press, '[data-testid="selection-bar-pick-all"]')
    const pickable = await page.$$eval('[data-testid="list-row-pick"]:not([disabled])', (boxes) => boxes.length)
    await pickedCountIs(page, pickable, 'Pick all')
    await inspect?.("Company's To review with every row picked")
    await shoot('company-review-select-all')
    const confirm = await page.$('[data-testid="review-confirm-picked"]')
    if (await confirm.evaluate((button) => button.disabled)) throw new Error(`${review.confirmAsFiled(0).other} is off with every row picked`)
    await press(confirm)
    await toastMatching(page, /./)
    if ((await page.$('[data-testid="selection-bar"]')) !== null) throw new Error('the selection stays after confirming')
    await inspect?.("Company's To review after confirming every confirmable row")
    await shoot('company-review-select-confirmed')
    await undoIn(page, press, words)
    await dismissToasts(page)
  }
}

const ACCOUNT_EDIT_PAGE = '[data-testid="company-account-edit-page"]'

/** Waits for the account's add or edit page to show its fields, at an address that starts with `path`. */
async function accountEditPageOpen(page, path, what) {
  await page.waitForSelector(`${ACCOUNT_EDIT_PAGE} [data-testid="company-account-name"]`, { visible: true, timeout: 10_000 }).catch(() => {
    throw new Error(`${what} does not open a page with the account's fields`)
  })
  if (!page.url().includes(path)) throw new Error(`${what} opened ${page.url()}, not ${path}`)
  await delay(300)
}

/** Leaves the account's add or edit page by Cancel, saying Leave when it asks about changes not saved. */
async function cancelAccountEditPage(page, press) {
  await pressSelector(page, press, '[data-testid="company-account-cancel"]')
  const asked = await page.waitForSelector('[data-testid="edit-page-leave"]', { visible: true, timeout: 1_500 }).catch(() => null)
  if (asked !== null) await press(asked)
  await dialogGone(page, ACCOUNT_EDIT_PAGE)
}

/**
 * Accounts lists main, whose row opens its page. Its card of where its rows come from lists the mail and then its camt file, and the
 * camt file's Change opens the account's edit page at that source's day. Moving that day earlier over days the mail filled warns of
 * the rows saving takes out, and Save says it takes them out in red. Nothing is saved.
 */
export function companyAccountSourcesFlowIn(language) {
  const words = language === 'en' ? companyAccountsEnglish : companyAccountsCroatian
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await page.evaluate(() => {
      window.location.hash = '#/company/accounts'
    })
    await page.waitForSelector('[data-testid="company-accounts-list"]', { visible: true, timeout: 10_000 })
    await pressSelector(page, press, '[data-testid="company-accounts-list"] a[href*="account=main"]')
    await page.waitForSelector('[data-testid="company-account-sources-card"]', { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error("main's row on Accounts does not open its page with where its rows come from")
    })
    await waitForTextIn(page, '[data-testid="company-account-sources-card"]', words.rowsFrom.providerFile)
    await shootAt(page, shoot, '[data-testid="company-account-sources-card"]', 'company-account-sources')
    await pressSelector(page, press, '[data-testid="company-account-sources-card"] [data-testid="change-line"]:nth-child(2) [data-testid="change-edit"]')
    await accountEditPageOpen(page, '#/company/account/edit?account=main&period=1', "The camt file's Change")
    await focusIsIn(page, '#company-account-period-1', "the camt file's Change does not focus the day it starts on")
    await typeDay(await page.$('[data-testid="company-account-source-from"]'), '2026-10-01')
    await page.waitForSelector('[data-testid="company-account-handover"]', { visible: true, timeout: 5_000 }).catch(() => {
      throw new Error('moving the camt file over days the mail filled warns of no rows')
    })
    const save = await page.$eval('[data-testid="company-account-save"]', (button) => ({ label: button.textContent?.trim() ?? '', red: button.className.includes('error') }))
    if (save.label !== words.page.saveTakingOut || !save.red) throw new Error(`the edit page saves the handover with "${save.label}"${save.red ? '' : ', not in red'}`)
    await scrollIntoDialogView(page, '[data-testid="company-account-handover"]')
    await delay(300)
    await inspect?.('the warning of the rows saving the periods takes out')
    await shoot('company-account-handover')
    await cancelAccountEditPage(page, press)
    await page.waitForSelector('[data-testid="company-account-sources-card"]', { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error("Cancel on the account's edit page does not go back to its page")
    })
  }
}

/**
 * On main's page, which shows its bank, its IBAN in groups of four and its currency, Edit opens the account's edit page with every
 * field of the account, and a new name to show it as is saved with Undo. The page then goes by the new name, and Undo puts the old
 * one back. Leaving the edit page with a change not saved asks first, and Keep editing stays. Main's ledger rows keep it, so it
 * offers no Delete. On Accounts, Add account adds spare on its add page with Undo. Spare's page then offers Delete on its edit page,
 * which goes to Accounts without it, and Undo brings it back.
 */
export function companyAccountEditFlowIn(language) {
  const words = language === 'en' ? companyAccountsEnglish : companyAccountsCroatian
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await page.evaluate(() => {
      window.location.hash = '#/company/account?account=main'
    })
    await page.waitForSelector('[data-testid="company-account-details-card"]', { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error("main's page shows no card of its details")
    })
    await elementSays(page, '[data-testid="company-account-details-card"]', ['Example banka', 'XX70 FAKE 0000 0000 0000 0002'], "main's page does not show its bank and its IBAN in groups of four")
    await inspect?.("main's page with its bank, IBAN and currency")
    await shoot('company-account-details')
    await pressSelector(page, press, '[data-testid="company-account-edit"]')
    await accountEditPageOpen(page, '#/company/account/edit?account=main', "Edit on main's page")
    for (const field of ['name', 'label', 'iban', 'currency', 'bank', 'rows-from', 'starts-on', 'source', 'source-from']) {
      if ((await page.$(`[data-testid="company-account-${field}"]`)) === null) throw new Error(`the account's edit page has no ${field} field`)
    }
    if ((await page.$('[data-testid="company-account-delete"]')) !== null) throw new Error("main's edit page offers Delete, though its ledger rows keep it")
    await inspect?.("the account's edit page with every field of the account")
    await shoot('company-account-edit-page')
    const label = () => page.$('[data-testid="company-account-label"] input, input[data-testid="company-account-label"]')
    await setField(await label(), 'Spending money')
    await pressSelector(page, press, '[data-testid="details-back"]')
    await page.waitForSelector('[data-testid="edit-page-keep"]', { visible: true, timeout: 5_000 }).catch(() => {
      throw new Error("leaving the account's edit page with a change not saved asks nothing")
    })
    await pressSelector(page, press, '[data-testid="edit-page-keep"]')
    await dialogGone(page, '[data-testid="edit-page-keep"]')
    if (!page.url().includes('#/company/account/edit?account=main')) throw new Error(`Keep editing left the account's edit page for ${page.url()}`)
    await setField(await label(), 'Operating')
    await pressSelector(page, press, '[data-testid="company-account-save"]')
    await toast(page, words.page.saved)
    await page
      .waitForFunction(() => document.querySelector('[data-testid="screen-title"]')?.textContent?.trim() === 'Operating', { timeout: 5_000 })
      .catch(() => {
        throw new Error('Save does not go back to the account page by the name saved to show it as')
      })
    if (!page.url().includes('#/company/account?account=main')) throw new Error(`Save on main's edit page went to ${page.url()}, not its page`)
    await undoIn(page, press, SCREEN_WORDS[language])
    await page
      .waitForFunction(() => document.querySelector('[data-testid="screen-title"]')?.textContent?.trim() === 'Main', { timeout: 5_000 })
      .catch(() => {
        throw new Error('Undo does not put the account page back to its old name')
      })
    await dismissToasts(page)

    await page.evaluate(() => {
      window.location.hash = '#/company/accounts'
    })
    await pressSelector(page, press, '[data-testid="company-add-account"]')
    await accountEditPageOpen(page, '#/company/account/new', 'Add account on Accounts')
    await setField(await page.$('[data-testid="company-account-name"] input, input[data-testid="company-account-name"]'), 'spare')
    await pressSelector(page, press, '[data-testid="company-account-save"]')
    await toast(page, words.page.added)
    const spareRow = '[data-testid="company-accounts-list"] a[href*="account=spare"]'
    await page.waitForSelector(spareRow, { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error('Add on the page that adds an account does not go back to Accounts with the new account')
    })
    await dismissToasts(page)
    await pressSelector(page, press, spareRow)
    await pressSelector(page, press, '[data-testid="company-account-edit"]')
    await accountEditPageOpen(page, '#/company/account/edit?account=spare', "Edit on spare's page")
    await pressSelector(page, press, '[data-testid="company-account-delete"]')
    await toast(page, words.page.deleted)
    await page.waitForSelector('[data-testid="company-accounts-list"]', { visible: true, timeout: 10_000 })
    if (!page.url().includes('#/company/accounts')) throw new Error(`Delete on spare's edit page went to ${page.url()}, not Accounts`)
    if ((await page.$(spareRow)) !== null) throw new Error('Accounts still lists spare once it is deleted')
    await undoIn(page, press, SCREEN_WORDS[language])
    await page.waitForSelector(spareRow, { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error('Undo of the delete does not bring spare back on Accounts')
    })
    await dismissToasts(page)
  }
}

/**
 * On Accounts, Add account opens the page that adds an account, and a Croatian IBAN offers the bank its bank code names first in the
 * Bank field, marked as from the IBAN. Cancel asks about the IBAN typed, and Leave goes back to Accounts. Nothing is saved.
 */
export function companyAccountBankFromIbanFlowIn(language) {
  const ui = language === 'en' ? uiEnglish : uiCroatian
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await page.evaluate(() => {
      window.location.hash = '#/company/accounts'
    })
    await pressSelector(page, press, '[data-testid="company-add-account"]')
    await accountEditPageOpen(page, '#/company/account/new', 'Add account on Accounts')
    const iban = await page.$('[data-testid="company-account-iban"] input, input[data-testid="company-account-iban"]')
    await press(iban)
    await page.keyboard.type('HR12 1001 0051 8630 0016 0')
    const bank = await page.$('[data-testid="company-account-bank"] input, input[data-testid="company-account-bank"]')
    await bank.evaluate((input) => input.scrollIntoView({ block: 'center', inline: 'nearest' }))
    await press(bank)
    const offered = await page
      .waitForFunction(() => [...document.querySelectorAll('[role="listbox"] [role="option"]')].map((option) => option.textContent?.trim() ?? ''), { timeout: 5_000 })
      .then((handle) => handle.jsonValue())
    if (!(offered[0]?.includes('Hrvatska narodna banka') && offered[0].includes(ui.bankName.fromIban))) {
      throw new Error(`the bank field offers ${offered.join(', ')} for an IBAN of Hrvatska narodna banka`)
    }
    await delay(250)
    await inspect?.("the bank field offering the bank the IBAN's bank code names")
    await shoot('company-account-bank-from-iban')
    await page.keyboard.press('Escape')
    await delay(200)
    await pressSelector(page, press, '[data-testid="company-account-cancel"]')
    await page.waitForSelector('[data-testid="edit-page-leave"]', { visible: true, timeout: 5_000 }).catch(() => {
      throw new Error('Cancel on the page that adds an account asks nothing about the IBAN typed')
    })
    await pressSelector(page, press, '[data-testid="edit-page-leave"]')
    await dialogGone(page, ACCOUNT_EDIT_PAGE)
    await page.waitForSelector('[data-testid="company-accounts-list"]', { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error('Leave on the page that adds an account does not go back to Accounts')
    })
  }
}

/** The figure of the tile with this label on the screen, or null when no tile has it. */
function tileFigure(page, label) {
  return page.evaluate(
    (wanted) =>
      [...document.querySelectorAll('.kpi-tile')]
        .find((tile) => tile.querySelector('.kpi-label, .kpi-link')?.textContent?.includes(wanted))
        ?.querySelector('.figure')
        ?.textContent?.trim() ?? null,
    label,
  )
}

/**
 * On books where a second account has main's short name, the books read neither. Waiting for you on Overview asks for one to be
 * renamed on Accounts. Accounts and Year warn that cash on hand leaves out "main", and Cash on hand on Overview and Accounts is
 * the closed legacy account's balance alone, which no main row on Accounts shows a balance beside. Each copy's page says why in a warning that quotes the name, shows no balance and lists
 * that copy's own bank and IBAN under Details, and
 * each copy's edit page warns of it under the name before Save, the first copy's with a link that opens the second's, whose Save
 * is refused in words that name the other account. The
 * page of an account the books do not hold says there is no such account and where every account is listed.
 */
export function companyAccountNamedTwiceFlowIn(language) {
  const words = language === 'en' ? companyAccountsEnglish : companyAccountsCroatian
  const cash = language === 'en' ? cashEnglish : cashCroatian
  const overview = language === 'en' ? companyOverviewEnglish : companyOverviewCroatian
  const quoted = cash.quoted('main')
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    const warns = async (screen) => {
      await goToRoute(page, screen.hash, '[data-testid="company-cash-left-out"]').catch(() => {
        throw new Error(`${screen.name} does not warn that cash on hand leaves out an account whose short name another shares`)
      })
      await elementSays(page, '[data-testid="company-cash-left-out"]', [quoted], `${screen.name}'s warning does not quote ${quoted}`)
    }

    const job = '[data-testid="waiting-for-you"] [data-job="accounts-named-twice"]'
    await goToRoute(page, '#/company', job).catch(() => {
      throw new Error('Waiting for you on Overview does not ask for one of the accounts whose short name another shares to be renamed')
    })
    await elementSays(page, job, [quoted, overview.waiting.links.accounts], `the job on Overview does not quote ${quoted} with the way to ${overview.waiting.links.accounts}`)
    if ((await page.$(`${job} a[href$="#/company/accounts"]`)) === null) throw new Error('the job on Overview does not open Accounts')
    if ((await page.$('[data-testid="company-cash-left-out"]')) !== null) throw new Error('Overview also warns under Waiting for you that cash on hand leaves out main')
    const onOverview = await tileFigure(page, overview.tiles.cashOnHand)
    await inspect?.('Waiting for you on Overview asks for main to be renamed')
    await shootAt(page, shoot, '[data-testid="waiting-for-you"]', 'company-waiting-named-twice')

    await warns({ name: 'Accounts', hash: '#/company/accounts' })
    const rows = await page.$$eval('[data-testid="company-account-row"]', (shown) =>
      shown.map((row) => ({
        main: row.matches('a[href*="account=main"]') || row.querySelector('a[href*="account=main"]') !== null,
        balance: row.querySelector('[data-testid="company-account-balance"]')?.textContent?.trim() ?? null,
      })),
    )
    const mains = rows.filter((row) => row.main)
    if (mains.length !== 2) throw new Error(`Accounts lists ${mains.length} rows of main, not its two copies`)
    if (mains.some((row) => row.balance !== null)) throw new Error(`Accounts shows a balance beside a copy of main: ${mains.map((row) => row.balance).join(', ')}`)
    const counted = rows.filter((row) => !row.main && row.balance !== null).map((row) => row.balance)
    const onAccounts = await page.$eval('[data-testid="company-accounts-cash"] .figure', (figure) => figure.textContent?.trim() ?? '')
    if (counted.length !== 1 || onAccounts !== counted[0]) throw new Error(`Cash on hand on Accounts reads ${onAccounts}, not legacy's ${counted.join(', ')} alone`)
    if (onOverview !== onAccounts) throw new Error(`Cash on hand on Overview reads ${onOverview}, not ${onAccounts} as on Accounts`)
    await shootAt(page, shoot, '[data-testid="company-accounts-list"]', 'company-accounts-named-twice')

    for (const copy of [1, 2]) {
      await goToRoute(page, `#/company/account?account=main${copy === 1 ? '' : `&copy=${copy}`}`, '[data-testid="company-account-unread"]').catch(() => {
        throw new Error(`the page of copy ${copy} of main does not warn why the books do not read it`)
      })
      await elementSays(page, '[data-testid="company-account-unread"]', [quoted], `the warning on the page of copy ${copy} of main does not quote ${quoted}`)
      if ((await page.$('[data-testid="company-account-balance-today"]')) !== null) throw new Error(`the page of copy ${copy} of main shows a Balance tile`)
      const held = copy === 1 ? { iban: FAKE_ACCOUNT_IBANS.main, bank: FAKE_BANK } : NAMED_TWICE_ACCOUNT
      await elementSays(page, '[data-testid="company-account-details-card"]', [held.bank, groupedIban(held.iban)], `the page of copy ${copy} of main does not list its bank and IBAN under Details`)
      await shootAt(page, shoot, '[data-testid="company-account-page"]', `company-account-named-twice-${copy}`)

      await goToRoute(page, `#/company/account/edit?account=main${copy === 1 ? '' : `&copy=${copy}`}`, '[data-testid="company-account-named-twice"]').catch(() => {
        throw new Error(`the edit page of copy ${copy} of main does not warn under its name, before Save, that another account has the short name`)
      })
      await elementSays(page, '[data-testid="company-account-named-twice"]', [quoted], `the warning on the edit page of copy ${copy} of main does not quote ${quoted}`)
      const renamesOther = (await page.$('[data-testid="company-account-rename-other"]')) !== null
      if (renamesOther !== (copy === 1)) throw new Error(`the edit page of copy ${copy} of main ${renamesOther ? 'offers' : 'does not offer'} to rename the other account`)
      await shootAt(page, shoot, '[data-testid="company-account-named-twice"]', `company-account-named-twice-edit-${copy}`)
    }
    await goToRoute(page, '#/company/account/edit?account=main', '[data-testid="company-account-rename-other"]')
    await pressSelector(page, press, '[data-testid="company-account-rename-other"]')
    await page
      .waitForFunction(() => window.location.hash.includes('copy=2'), { timeout: 10_000 })
      .catch(() => {
        throw new Error("Rename the other account on copy 1's edit page does not open copy 2's edit page")
      })
    await page.waitForSelector('[data-testid="company-account-named-twice"]', { visible: true, timeout: 10_000 })
    await pressSelector(page, press, '[data-testid="company-account-save"]')
    await elementSays(
      page,
      '[data-testid="company-account-edit-page"]',
      [words.page.nameTaken('main')],
      "Save on copy 2 of main does not say in the page's words that another account has the short name",
    )

    await warns({ name: 'Year', hash: '#/company/year' })

    for (const hash of ['#/company/account?account=nosuch', '#/company/account/edit?account=nosuch']) {
      await goToRoute(page, hash, '[data-testid="details-missing"]').catch(() => {
        throw new Error(`${hash} does not say the books hold no such account`)
      })
      await elementSays(page, '[data-testid="details-missing"]', [words.missing, words.missingHelp], `${hash} does not say there is no such account and where every account is listed`)
    }
    await shootAt(page, shoot, '[data-testid="details-missing"]', 'company-account-missing')
  }
}

/**
 * On Invoicing, Clients Add client opens the page that adds one, whose Add writes it with Undo and leads back to its row. The
 * client's name on its row of the clients grid opens its page, and so does a tap on the row outside its cells' fields. The page
 * shows the client's invoices, and its payments each open their bank row's page. Its Edit opens the page that edits it. A tag that
 * is not an IBAN and an invoice line with no text are each said under their own field after Save, the line's under it and tied to
 * each of its controls, and the new line shows nothing wrong before Save. A line moves down and back up, focus following it to its
 * up arrow at the end. An address change is saved with Undo, leads back to the client's page, and Undo puts the address back.
 * Leaving with a change not saved asks first. A line added on Lumen, which the billing plan names no item for, offers none of
 * Northwind's plan items. An address that names no client says so, and Days to get paid on the Invoices tab opens each client's page.
 */
export function clientEditPageFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const invoicingWords = language === 'en' ? invoicingEnglish : invoicingCroatian
  const form = '[data-testid="client-form"]'
  const CLIENT_PAGE = '[data-testid="client-page"]'
  const lineTexts = (page) => page.$$eval(`${form} [data-testid="client-line-text"]`, (inputs) => inputs.map((input) => input.value))
  const northwindRow = (page) => rowNamed(page, FACT_ROW, 'northwind')
  const reached = async (page, selector, route, how) => {
    await page.waitForSelector(selector, { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error(`${how} opened no ${selector}`)
    })
    if (!page.url().includes(route)) throw new Error(`${how} opened ${page.url()}, not ${route}`)
    await delay(400)
  }
  const pageOpened = (page, how) => reached(page, `${CLIENT_PAGE} [data-testid="client-details"]`, '#/company/client?client=northwind', how)
  const openEdit = async (page, press) => {
    await pressSelector(page, press, `${CLIENT_PAGE} [data-testid="client-page-edit"]`)
    await reached(page, `${form} [data-testid="client-address"]`, '#/company/client/edit?client=northwind', "Edit on Northwind's page")
  }
  const openByRow = async (page) => {
    const row = await northwindRow(page)
    await row.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await delay(200)
    const box = await row.boundingBox()
    const spot = { x: box.x + 3, y: box.y + 3 }
    const onControl = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('a, button, input, label, [role="combobox"], [role="checkbox"]') !== null, spot)
    if (onControl) throw new Error("the northwind row's corner is a control, so a tap there cannot test the row")
    await page.mouse.click(spot.x, spot.y)
    await pageOpened(page, 'a tap on the northwind row outside its fields')
  }
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await pressSelector(page, press, '[data-testid="add-row"]')
    await reached(page, `${form} [data-testid="client-client"]`, '#/company/client/new', 'Add client')
    await fill(page, 'client-client', 'example')
    await typeIban(page, press, await page.$('[data-testid="client-ibans"]'), NEW_IBAN)
    await inspect?.('the page that adds a client')
    await shoot('client-new-page')
    await pressSelector(page, press, '[data-testid="client-save"]')
    await toast(page, words.invoicing.clientPage.added)
    await page
      .waitForFunction(() => window.location.hash.includes('tab=clients'), { timeout: 10_000 })
      .catch(() => {
        throw new Error(`adding a client left ${page.url()}, not Invoicing, Clients`)
      })
    await rowNamed(page, FACT_ROW, 'example')
    await undoIn(page, press, words)
    await rowGone(page, FACT_ROW, 'example')
    await dismissToasts(page)

    const nameLink = await (await northwindRow(page)).$('[data-testid="open-row"]')
    await nameLink.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await delay(200)
    await press(nameLink)
    await pageOpened(page, 'the name northwind')
    await page.waitForSelector(`${CLIENT_PAGE} [data-testid="client-invoices"]`, { visible: true, timeout: 5_000 }).catch(() => {
      throw new Error("Northwind's page shows no invoices")
    })
    const payments = await page.$$eval(`${CLIENT_PAGE} a[data-testid="client-payment-open"]`, (links) => links.map((link) => link.getAttribute('href') ?? ''))
    if (!payments.every((target) => target.includes('/company/transaction?transaction='))) throw new Error(`Northwind's payments open ${payments.join(', ')}, not their bank rows`)
    await inspect?.("a client's page")
    await shoot('client-page')

    await openEdit(page, press)
    const lines = await lineTexts(page)
    if (lines.length !== 2) throw new Error(`Northwind's edit page shows ${lines.length} invoice lines, not the two of the fake books`)
    const address = await page.$eval('[data-testid="client-address"]', (input) => input.value)
    await inspect?.("a client's edit page on Northwind")
    await shoot('client-edit-page')

    await typeIban(page, press, await page.$('[data-testid="client-ibans"]'), 'XX00 NOT AN IBAN')
    await pressSelector(page, press, '[data-testid="client-line-add"]')
    await lineMarkedOnlyWhen(page, `${form} [data-testid="client-line"]`, -1, false)
    await pressSelector(page, press, '[data-testid="client-save"]')
    await elementSays(
      page,
      form,
      [words.notAnIban('XX00NOTANIBAN'), capitalised(invoicingWords.templateProblem({ kind: 'blank-text', line: 2 }))],
      "the client's edit page does not say the refusals under their fields",
    )
    await lineMarkedOnlyWhen(page, `${form} [data-testid="client-line"]`, -1, true)
    await inspect?.("the client's edit page refusing an IBAN and a blank line")
    await shoot('client-edit-page-refused')
    await removeLastTag(page, press, form)
    const lineButtons = await page.$$(`${form} [data-testid="client-line-remove"]`)
    await press(lineButtons.at(-1))

    await pressSelector(page, press, `${form} [data-testid="client-line-down"]`)
    const moved = await lineTexts(page)
    if (JSON.stringify(moved) !== JSON.stringify([...lines].reverse())) throw new Error(`moving the first line down shows ${JSON.stringify(moved)}`)
    const focusedLine = await page.evaluate((selector) => {
      const rows = [...document.querySelectorAll(selector)]
      return { at: rows.findIndex((row) => row.contains(document.activeElement)), button: document.activeElement?.getAttribute('data-testid') }
    }, `${form} [data-testid="client-line"]`)
    if (focusedLine.at !== 1 || focusedLine.button !== 'client-line-up')
      throw new Error(`after moving the first line down to the end focus is on ${focusedLine.button} of line ${focusedLine.at + 1}, not on the moved line's up arrow`)
    const ups = await page.$$(`${form} [data-testid="client-line-up"]`)
    await press(ups.at(-1))
    if (JSON.stringify(await lineTexts(page)) !== JSON.stringify(lines)) throw new Error('moving the line back up does not give the lines as they were')

    await setField(await page.$('[data-testid="client-address"]'), '2 Example Street, Leeds')
    await pressSelector(page, press, '[data-testid="client-save"]')
    await toast(page, words.invoicing.clientPage.saved)
    await pageOpened(page, "Save on Northwind's edit page")
    await undoIn(page, press, words)
    await dismissToasts(page)
    await openEdit(page, press)
    const after = await page.$eval('[data-testid="client-address"]', (input) => input.value)
    if (after !== address) throw new Error(`after Undo the address reads "${after}", not "${address}"`)

    await setField(await page.$('[data-testid="client-address"]'), '3 Example Street, Leeds')
    await pressSelector(page, press, '[data-testid="details-back"]')
    await page.waitForSelector('[data-testid="edit-page-keep"]', { visible: true, timeout: 5_000 }).catch(() => {
      throw new Error('leaving the edit page with a change not saved asks nothing')
    })
    await shoot('client-edit-page-leave')
    await pressSelector(page, press, '[data-testid="edit-page-keep"]')
    await dialogGone(page, '[data-testid="edit-page-keep"]')
    if (!page.url().includes('#/company/client/edit?client=northwind')) throw new Error(`Keep editing left the edit page for ${page.url()}`)
    await pressSelector(page, press, '[data-testid="client-cancel"]')
    await pressSelector(page, press, '[data-testid="edit-page-leave"]')
    await pageOpened(page, 'Leave on the question after Cancel')
    await goToHash(page, '#/company/invoicing?tab=clients')
    await openByRow(page)

    await goToHash(page, '#/company/client/edit?client=lumen')
    await reached(page, `${form} [data-testid="client-line-add"]`, '#/company/client/edit?client=lumen', "Lumen's edit address")
    await pressSelector(page, press, `${form} [data-testid="client-line-add"]`)
    await page.waitForSelector(`${form} [data-testid="client-line"]`, { visible: true, timeout: 5_000 })
    if ((await page.$(`${form} [data-testid="client-line-items"]`)) !== null) throw new Error('a new line on Lumen, whose plan names no items, shows a plan items picker')
    await inspect?.('a new line on Lumen, with no plan items picker since its plan names none')
    await shoot('client-edit-page-lumen-line')
    await pressSelector(page, press, '[data-testid="client-cancel"]')
    await pressSelector(page, press, '[data-testid="edit-page-leave"]')

    await goToHash(page, '#/company/client?client=no-such-client')
    await page.waitForSelector('[data-testid="details-missing"]', { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error('an address that names no client does not say so')
    })
    await shoot('client-page-missing')

    await goToHash(page, '#/company/invoicing?p=all#invoices-days')
    const strip = await page
      .waitForFunction(
        () => {
          const links = [...document.querySelectorAll('[data-testid="days-to-paid"] a')]
          return links.length > 0 ? links.map((link) => link.getAttribute('href') ?? '') : null
        },
        { timeout: 15_000 },
      )
      .then((handle) => handle.jsonValue())
      .catch(() => {
        throw new Error('Days to get paid shows no link')
      })
    if (!strip.every((target) => target.includes('/company/client?client='))) throw new Error(`Days to get paid opens ${strip.join(', ')}, not the clients' pages`)
  }
}

/**
 * An opened plan month on Invoicing, Plan ends its heading's chevron where its rows' arrows end, and every amount of its plan rows
 * and of its invoices above the plan at one edge, so a card that runs across the page has one right edge.
 */
export function billingMonthEdgesFlowIn(language) {
  const month = '#billing-month-2026-05'
  return async (page, { shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    for (const row of ['billing-month-row', 'billing-without-plan-row']) {
      await page.waitForSelector(`${month} [data-testid="${row}"]`, { visible: true, timeout: 10_000 }).catch(() => {
        throw new Error(`the opened May shows no ${row}, so it has no plan row and invoice above the plan to line up`)
      })
    }
    const edges = await page.$eval(month, (opened) => {
      const right = (element) => element.getBoundingClientRect().right
      return {
        chevron: right(opened.querySelector('[data-testid="billing-month-toggle"] .chevron')),
        arrows: [...opened.querySelectorAll('[data-testid="billing-month-row"] [data-row-arrow], [data-testid="billing-without-plan-row"] [data-row-arrow]')].map(right),
        amounts: [...opened.querySelectorAll('.list-row-amount > :first-child')].map(right),
      }
    })
    const apart = edges.arrows.filter((arrow) => Math.abs(arrow - edges.chevron) > 1)
    if (apart.length > 0) throw new Error(`the opened May's chevron ends at ${edges.chevron.toFixed(1)} px, its rows' arrows at ${apart.map((arrow) => arrow.toFixed(1)).join(', ')} px`)
    if (Math.max(...edges.amounts) - Math.min(...edges.amounts) > 1)
      throw new Error(`the opened May's amounts end at ${edges.amounts.map((amount) => amount.toFixed(1)).join(', ')} px, not at one edge`)
    await inspect?.('an opened plan month')
    await shootAt(page, shoot, month, 'billing-month-edges', { block: 'start' })
  }
}

/**
 * A plan row's page and its edit page. An address that names no row says so. On Invoicing, Plan the September fee's row opens
 * its page, whose client links the client's page and whose invoices each link their invoice. Its Edit opens the edit page, where
 * a new client is saved with a toast that names the new client, the row's page then links that client, and Undo puts the row
 * back. In the opened May, Lumen's Workshop invoice above the plan opens its invoice's page. Add row opens the page that adds
 * one, which says each field it needs under that field after Add. With an amount typed, New client beside Client adds a client
 * without asking first and comes back with it picked and the amount kept, and Cancel then asks before it drops what is typed.
 */
export function billingRowPageFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const ROW_PAGE = '[data-testid="billing-row-page"]'
  const form = '[data-testid="billing-row-form"]'
  const reached = async (page, selector, route, how) => {
    await page.waitForSelector(selector, { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error(`${how} opened no ${selector}`)
    })
    if (!page.url().includes(route)) throw new Error(`${how} opened ${page.url()}, not ${route}`)
    await delay(400)
  }
  const clientLinks = (page) => page.$$eval(`${ROW_PAGE} [data-testid="billing-row-details"] a`, (links) => links.map((link) => link.getAttribute('href') ?? ''))
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await page.waitForSelector('[data-testid="details-missing"]', { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error('an address that names no plan row does not say so')
    })
    await shoot('billing-row-missing')

    await goToHash(page, '#/company/invoicing?tab=plan&p=all')
    const opener = await page
      .waitForFunction(
        (wanted) => {
          const row = [...document.querySelectorAll('[data-testid="billing-row"]')].find((candidate) => candidate.textContent?.includes(wanted))
          return row === undefined ? null : row.matches('a') ? row : row.querySelector('[data-testid="billing-row-open"]')
        },
        { timeout: 10_000 },
        'Fee for September 2026',
      )
      .catch(() => {
        throw new Error("the plan lists no link to the September fee's row")
      })
    await opener.asElement().evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await delay(200)
    await press(opener.asElement())
    await reached(page, `${ROW_PAGE} [data-testid="billing-row-details"]`, '#/company/billing-row?row=', "the September fee's row")
    const { subtitle, billableFrom } = await page.$eval(ROW_PAGE, (rowPage) => ({
      subtitle: rowPage.querySelector('[data-testid="screen-title"] + p')?.textContent?.trim() ?? '',
      billableFrom: rowPage.querySelector('[data-testid="billing-row-details"] dd')?.textContent?.trim() ?? '',
    }))
    if (billableFrom === '' || subtitle !== `${words.billing.page.row}, ${billableFrom}`) throw new Error(`the row's page is subtitled "${subtitle}", not its billable-from day "${billableFrom}"`)
    if (!(await clientLinks(page)).some((target) => target.includes('/company/client?client=northwind'))) throw new Error("the row's page does not link Northwind's page")
    const invoices = await page.$$eval(`${ROW_PAGE} a[data-testid="billing-row-invoice-open"]`, (links) => links.map((link) => link.getAttribute('href') ?? ''))
    if (invoices.length === 0 || !invoices.every((target) => target.includes('/company/invoice?invoice='))) throw new Error(`the invoiced row's invoices open ${invoices.join(', ') || 'nothing'}`)
    await inspect?.("a plan row's page")
    await shoot('billing-row-page')

    await pressSelector(page, press, `${ROW_PAGE} [data-testid="billing-row-page-edit"]`)
    await reached(page, `${form} [data-testid="billing-row-amount"]`, '#/company/billing-row/edit?row=', "Edit on the row's page")
    await inspect?.("a plan row's edit page")
    await shoot('billing-row-edit-page')
    await choose(page, press, await page.$(`${form} [data-testid="billing-row-client"]`), 'Lumen Labs')
    await pressSelector(page, press, '[data-testid="billing-row-save"]')
    await toast(page, words.billing.form.saved)
    await elementSays(page, TOAST, ['Lumen Labs'], 'the save toast does not name the client the row now has')
    await reached(page, `${ROW_PAGE} [data-testid="billing-row-details"]`, '#/company/billing-row?row=', "Save on the row's edit page")
    await page
      .waitForFunction(
        (selector) => [...document.querySelectorAll(selector)].some((link) => link.getAttribute('href')?.includes('/company/client?client=lumen')),
        { timeout: 10_000 },
        `${ROW_PAGE} [data-testid="billing-row-details"] a`,
      )
      .catch(() => {
        throw new Error("after the save the row's page does not link Lumen's page")
      })
    await undoIn(page, press, words)
    await elementSays(page, TOAST, [words.writes.undone, 'Northwind'], "the Undo toast does not name the row's client by its name, Northwind")
    await dismissToasts(page)

    await goToHash(page, '#/company/invoicing?tab=plan&p=all&month=2026-05')
    const abovePlan = '#billing-month-2026-05 [data-testid="billing-without-plan-row"]'
    await page.waitForSelector(abovePlan, { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error('the opened May lists no invoice above the plan as a row')
    })
    await shootAt(page, shoot, '#billing-month-2026-05', 'billing-month-above-plan')
    await pressSelector(page, press, abovePlan)
    await reached(page, '[data-testid="invoice-details"]', '#/company/invoice?invoice=', "the opened May's invoice above the plan")

    await goToHash(page, '#/company/invoicing?tab=plan&p=all')
    await pressSelector(page, press, '[data-testid="billing-add"]')
    await reached(page, `${form} [data-testid="billing-row-amount"]`, '#/company/billing-row/new', 'Add row')
    await inspect?.('the page that adds a plan row')
    await shoot('billing-row-new-page')
    await pressSelector(page, press, '[data-testid="billing-row-save"]')
    await elementSays(page, form, [words.billing.form.itemError, words.billing.form.amountError], 'the add page does not say what each field needs after Add')
    await shoot('billing-row-new-page-refused')
    await fill(page, 'billing-row-amount', '640.00')
    const amount = () => page.$eval(`${form} [data-testid="billing-row-amount"]`, (input) => input.value)
    const typed = await amount()
    await addClientFromField(page, press, words, 'billing-row-client', words.billing.page.backToRow)
    if (!page.url().includes('#/company/billing-row/new')) throw new Error(`Save on the client add page went back to ${page.url()}, not the plan row's add page`)
    if ((await amount()) !== typed) throw new Error(`the amount typed before New client came back as "${await amount()}", not "${typed}"`)
    await inspect?.('the page that adds a plan row, back from adding a client')
    await shoot('billing-row-new-client-picked')
    await pressSelector(page, press, '[data-testid="billing-row-cancel"]')
    await pressSelector(page, press, '[data-testid="edit-page-leave"]')
    await page.waitForSelector('[data-testid="billing-rows"]', { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error('Cancel on the add page did not go back to the plan')
    })
  }
}
