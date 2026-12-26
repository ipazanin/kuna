/**
 * Spending's sorting flows that the visual and the touch check share: rules, categories, limits, labels, events and
 * recipes. `press` clicks or taps an element handle, and `shoot` takes a screenshot under a name. Each flow starts on its
 * screen and leaves the workbook as it found it. A failure throws with what was missing.
 */

import { formatMoney } from '../../src/shared/money/moneyFormat.ts'
import { delay, pressSelector } from './pressing.mjs'
import {
  MONEY_FORMATS,
  SCREEN_WORDS,
  SPENDING_ENTRY_EDIT_PAGE,
  TOAST,
  choose,
  chooseAt,
  chooseCategory,
  chooseStartingWith,
  clearChoice,
  countedIn,
  countOf,
  dismissToasts,
  elementSays,
  cancelEntryEdit,
  entryEditDone,
  fill,
  goTo,
  pressButton,
  setField,
  shootAt,
  toast,
  toastMatching,
  triggerReads,
  undoIn,
} from './flowHelpers.mjs'
import { centreOn, dropSpendingFile, newSpendingEntry, openSpendingRow, payeeListGone, reviewRowOf, saveSpendingEntry, spendingRowShown, typeAmount, typePayee } from './spendingFlows.mjs'

/** The name a Spending flow gives a starter category, as anyone might type it. */
const SPENDING_RENAMED = 'Takeaway and delivery'

/**
 * On To review with the statements set: the first City pharmacy row takes a category, Always for this payee on its toast
 * says it files one row and can be cancelled, and confirmed it files the other row by the same IBAN. The rule shows on Sorting's
 * Rules and opens its page with the row it filed, and Delete on its edit page sends that row back.
 */
export function spendingRuleFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const { review, rules } = words.spendingStatements
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    const ROW = '[data-testid="spending-review-row"]'
    await countOf(page, ROW, 6, 'the set should wait with six rows')
    const fileThenAsk = async () => {
      const row = await reviewRowOf(page, 'City pharmacy')
      await choose(page, press, await row.$('[data-testid="spending-review-category"]'), words.spendingStarter.Pharmacy)
      await toast(page, review.filed)
      await countOf(page, ROW, 5, 'a category should take the row off review')
      const always = await page.waitForFunction(
        (label) => [...document.querySelectorAll('[data-sonner-toast] button, [role="alert"] button, li button')].find((button) => button.textContent?.trim() === label) ?? null,
        { timeout: 5_000 },
        review.always,
      )
      await press(always.asElement())
      const wanted = countedIn(words, rules.apply.changes(1), 1)
      await page
        .waitForFunction((text) => document.querySelector('[data-testid="spending-rule-files"]')?.textContent?.trim() === text, { timeout: 10_000 }, wanted)
        .catch(() => {
          throw new Error(`the rule dialog does not say "${wanted}"`)
        })
      await delay(300)
    }
    await fileThenAsk()
    await inspect?.('the rule dialog with how many rows already in the book it changes, Apply and Only new rows')
    await shoot('spending-rule-asks')
    await pressSelector(page, press, '[data-testid="spending-rule-cancel"]')
    await page.waitForFunction(() => document.querySelector('[data-testid="spending-rule-files"]') === null, { timeout: 5_000 })
    await countOf(page, ROW, 5, 'Cancel should file nothing more')
    await dismissToasts(page)
    // A fresh load seeds the set again, with no rule written.
    await page.reload({ waitUntil: 'load' })
    await countOf(page, ROW, 6, 'a fresh load should wait with six rows')
    await fileThenAsk()
    await pressSelector(page, press, '[data-testid="spending-rule-confirm"]')
    await toast(page, rules.made)
    await countOf(page, ROW, 4, 'the rule should file the other row of that payee')
    await inspect?.('To review after a rule')
    await dismissToasts(page)
    await page.evaluate(() => {
      window.location.hash = '#/spending/sorting?tab=rules'
    })
    await page.waitForSelector('[data-testid="spending-rule"]', { visible: true, timeout: 10_000 })
    await countOf(page, '[data-testid="spending-rule"]', 5, 'Sorting should list the five rules')
    await delay(300)
    await inspect?.('Sorting with the new rule')
    await shoot('spending-rule-made')
    await openSpendingRule(page, press, (await page.$$('[data-testid="spending-rule"]')).at(-1))
    await page.waitForSelector('[data-testid="spending-rule-entries"] [data-testid="spending-row"]', { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error("the rule's page does not list the row it filed")
    })
    await delay(300)
    await inspect?.("the rule's page with the rows it filed")
    await shoot('spending-rule-page')
    await editOpenRule(page, press)
    await pressSelector(page, press, '[data-testid="spending-rule-form-delete"]')
    // The rule filed a row, so Delete asks whether it follows the rules that are left.
    await page.waitForSelector('[data-testid="spending-rule-apply-dialog"]', { visible: true, timeout: 5_000 }).catch(() => {
      throw new Error('Delete on a rule that filed rows does not ask whether they follow the rules that are left')
    })
    await delay(300)
    await inspect?.('Delete asking whether the rows the rule filed follow the rules that are left')
    await shoot('spending-rule-delete-asks')
    await pressSelector(page, press, '[data-testid="spending-rule-confirm"]')
    await toast(page, rules.deleted)
    await countOf(page, '[data-testid="spending-rule"]', 4, 'Delete should take the rule off')
    await undoIn(page, press, words)
    await countOf(page, '[data-testid="spending-rule"]', 5, 'Undo should bring the rule back')
    await dismissToasts(page)
  }
}

/** The rule on Spending's Settings, Rules whose text holds these words. */
async function spendingRuleOf(page, words) {
  return page
    .waitForFunction((wanted) => [...document.querySelectorAll('[data-testid="spending-rule"]')].find((row) => row.textContent?.includes(wanted)) ?? null, { timeout: 10_000 }, words)
    .then((handle) => handle.asElement())
    .catch(() => {
      throw new Error(`no rule that reads "${words}"`)
    })
}

/** Opens a rule's page from its row on Sorting's Rules tab. */
async function openSpendingRule(page, press, row) {
  await press(await row.$('a'))
  await page.waitForSelector('[data-testid="spending-rule-page"] [data-testid="spending-rule-page-edit"]', { visible: true, timeout: 10_000 }).catch(() => {
    throw new Error("a rule's row does not open its page")
  })
}

/** Opens the edit page of the rule whose page is open. */
async function editOpenRule(page, press) {
  await pressSelector(page, press, '[data-testid="spending-rule-page-edit"]')
  await page.waitForSelector('[data-testid="spending-rule-form"]', { visible: true, timeout: 10_000 }).catch(() => {
    throw new Error("Edit on a rule's page does not open its edit page")
  })
}

/** Opens the page that adds a rule from Sorting's Rules tab. */
async function addSpendingRule(page, press) {
  await pressSelector(page, press, '[data-testid="spending-rules-add"]')
  await page.waitForSelector('[data-testid="spending-rule-form"]', { visible: true, timeout: 10_000 }).catch(() => {
    throw new Error('Add a rule does not open the page that adds one')
  })
}

/** The condition at `place` on the rule's edit page, its test picked and its values typed. */
async function fillCondition(page, press, place, test, values) {
  const conditions = await page.$$('[data-testid="spending-rule-condition"]')
  const condition = conditions[place]
  if (condition === undefined) throw new Error(`no condition ${place + 1} on the rule's edit page`)
  await choose(page, press, await condition.$('[data-testid="spending-rule-condition-test"]'), test)
  if (values !== null) await setField(await condition.$('textarea'), values)
  return condition
}

/**
 * On Settings, Rules with the statements set, whose rules show in the order they are tried: Add a rule files three Ina stations
 * into Fuel as one condition with three values, saved at once since no row already in the book changes, with one Undo. A rule for
 * Corner into Eating out then saves behind the Groceries rule, which the card warns about on the rows both fit, and moving it up
 * puts it first.
 */
export function spendingRulesAddFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const { rules } = words.spendingStatements
  const fuel = words.spendingStarter.Fuel
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    const RULE = '[data-testid="spending-rule"]'
    const OVERLAP = '[data-testid="spending-rule-overlap"]'
    await countOf(page, RULE, 4, 'the set should start with four rules')
    await addSpendingRule(page, press)
    await fillCondition(page, press, 0, rules.tests.payee_starts_with, 'Ina Zadar\nIna Pleternica\nIna Kozjak Sjever')
    await chooseCategory(page, press, await page.$('[data-testid="spending-rule-form-category"]'), fuel)
    await delay(300)
    await inspect?.('the page that adds a rule, with three payees for Fuel in one condition')
    await shoot('spending-rules-add-page')
    await pressSelector(page, press, '[data-testid="spending-rule-form-save"]')
    await toast(page, rules.form.saved)
    await countOf(page, RULE, 5, 'the Fuel rule should join the list')
    await spendingRuleOf(page, 'Ina Kozjak Sjever')
    await undoIn(page, press, words)
    await countOf(page, RULE, 4, 'one Undo should take the rule back')
    await dismissToasts(page)

    await addSpendingRule(page, press)
    await fillCondition(page, press, 0, rules.tests.payee_contains, 'Corner')
    await chooseCategory(page, press, await page.$('[data-testid="spending-rule-form-category"]'), words.spendingStarter['Eating out'])
    await pressSelector(page, press, '[data-testid="spending-rule-form-save"]')
    await toast(page, rules.form.saved)
    await countOf(page, RULE, 5, 'the Corner rule should join the list')
    await page.waitForSelector(OVERLAP, { visible: true, timeout: 10_000 })
    await dismissToasts(page)
    await delay(300)
    await inspect?.('Settings, Rules in the order they are tried, warning on the rows two rules fit')
    await shoot('spending-rules-ordered')
    await shootAt(page, shoot, OVERLAP, 'spending-rules-overlap')

    const last = (await page.$$('[data-testid="spending-rule-up"]')).at(-1)
    await press(last)
    await toast(page, rules.moved)
    const tests = await page.$$eval('[data-testid="spending-rule"]', (rows) => rows.map((row) => row.querySelector('.list-row-title')?.textContent?.trim() ?? ''))
    if (!tests.at(-2)?.includes('Corner') || tests.at(-2) === tests[0]) throw new Error(`moving up should put the Corner rule one place earlier, the rules read ${tests.join(' | ')}`)
    await undoIn(page, press, words)
    await dismissToasts(page)
  }
}

/** Shoots and answers Apply when a change to the rules asks whether the rows already in the book follow, which it does only when some would change. */
async function applyIfAsked(page, press, shoot, name) {
  const asked = await page.waitForSelector('[data-testid="spending-rule-apply-dialog"]', { visible: true, timeout: 1_500 }).catch(() => null)
  if (asked === null) return
  await delay(300)
  await shoot(name)
  await pressSelector(page, press, '[data-testid="spending-rule-confirm"]')
}

/** The place of the rule whose first test names Corner alone, not Corner market, in the order the rules are tried. */
async function cornerPlace(page) {
  return page.$$eval('[data-testid="spending-rule"]', (rows) => rows.findIndex((row) => /corner(?! market)/i.test(row.querySelector('.list-row-title')?.textContent ?? '')))
}

/**
 * On Settings, Rules with the statements set: a rule for Corner into Eating out saves behind the Groceries rule for Corner market.
 * Moving it up writes at once past rules that decide no row, and asks Apply or Only new rows, with how many rows would change, once
 * it would pass the Groceries rule. Only new rows writes the new order alone, with one Undo.
 */
export function spendingRulesMoveFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const { rules } = words.spendingStatements
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    const RULE = '[data-testid="spending-rule"]'
    const ASKS = '[data-testid="spending-rule-apply-dialog"]'
    await countOf(page, RULE, 4, 'the set should start with four rules')
    await addSpendingRule(page, press)
    await fillCondition(page, press, 0, rules.tests.payee_contains, 'Corner')
    await chooseCategory(page, press, await page.$('[data-testid="spending-rule-form-category"]'), words.spendingStarter['Eating out'])
    await pressSelector(page, press, '[data-testid="spending-rule-form-save"]')
    await toast(page, rules.form.saved)
    await countOf(page, RULE, 5, 'the Corner rule should join the list')
    await dismissToasts(page)
    for (let place = await cornerPlace(page); place > 0; place = await cornerPlace(page)) {
      await press((await page.$$('[data-testid="spending-rule-up"]'))[place])
      const outcome = await page
        .waitForFunction(
          (asks, selector, wanted) =>
            document.querySelector(asks) !== null
              ? 'asked'
              : [...document.querySelectorAll(`${selector} [data-slot="title"]`)].some((element) => element.textContent?.trim() === wanted)
                ? 'moved'
                : null,
          { timeout: 10_000 },
          ASKS,
          TOAST,
          rules.moved,
        )
        .then((handle) => handle.jsonValue())
        .catch(() => {
          throw new Error('moving the Corner rule up neither asked nor said it moved')
        })
      if (outcome === 'asked') break
      await delay(600)
      await dismissToasts(page)
      if ((await cornerPlace(page)) !== place - 1) throw new Error('Moving up should put the Corner rule one place earlier')
    }
    await page.waitForSelector(ASKS, { visible: true, timeout: 5_000 }).catch(() => {
      throw new Error('moving the Corner rule past the Groceries rule does not ask whether the rows already in the book follow')
    })
    const said = await page.$eval('[data-testid="spending-rule-files"]', (element) => element.textContent?.trim() ?? '')
    if (said === rules.apply.nothing) throw new Error('the move question says no row would change')
    await delay(300)
    await inspect?.('moving a rule asking Apply or Only new rows, with how many rows would change')
    await shoot('spending-rules-move-asks')
    await pressSelector(page, press, '[data-testid="spending-rule-only-new"]')
    await toast(page, rules.moved)
    if ((await cornerPlace(page)) !== 0) throw new Error('Only new rows should still move the Corner rule first')
    await undoIn(page, press, words)
    await dismissToasts(page)
  }
}

/**
 * On Settings, Rules with the statements set: a rule of several conditions, City pharmacy at the start of the payee, money out and an
 * account that is not Revolut, files into Pharmacy with a label and Stop here. Saving asks whether the waiting rows follow it with
 * how many would change, Only new rows writes the rule alone, and the rule reads its conditions one to a line with its label and
 * Stop here. One Undo takes it back.
 */
export function spendingRulesConditionsFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const { rules } = words.spendingStatements
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    const RULE = '[data-testid="spending-rule"]'
    await countOf(page, RULE, 4, 'the set should start with four rules')
    await addSpendingRule(page, press)
    await fillCondition(page, press, 0, rules.tests.payee_starts_with, 'City pharmacy')
    await pressSelector(page, press, '[data-testid="spending-rule-form-add-condition"]')
    await countOf(page, '[data-testid="spending-rule-condition"]', 2, 'Add a condition should add a second one')
    await fillCondition(page, press, 1, rules.tests.money_out, null)
    await pressSelector(page, press, '[data-testid="spending-rule-form-add-condition"]')
    const account = await fillCondition(page, press, 2, rules.tests.accounts, null)
    await press(await account.$('[data-testid="spending-rule-condition-accounts"]'))
    const revolut = await page
      .waitForFunction(() => [...document.querySelectorAll('[role="option"]')].find((element) => element.textContent?.trim() === 'Revolut EUR') ?? null, { timeout: 5_000 })
      .catch(() => {
        throw new Error('the accounts of a condition do not offer Revolut EUR')
      })
    await press(revolut.asElement())
    // A list that picks several stays open, so a second tap on its field closes it.
    await press(await account.$('[data-testid="spending-rule-condition-accounts"]'))
    await page.waitForFunction(() => !document.querySelector('[role="listbox"]'), { timeout: 5_000 })
    await press(await account.$('[data-testid="spending-rule-condition-not"]'))
    await chooseCategory(page, press, await page.$('[data-testid="spending-rule-form-category"]'), words.spendingStarter.Pharmacy)
    await press(await page.$('[data-testid="spending-rule-form-stop"]'))
    await delay(300)
    await inspect?.('the page that adds a rule, with three conditions, one turned around, and Stop here')
    await shoot('spending-rules-conditions-page')
    await pressSelector(page, press, '[data-testid="spending-rule-form-save"]')
    await page.waitForSelector('[data-testid="spending-rule-apply-dialog"]', { visible: true, timeout: 5_000 })
    await delay(300)
    await inspect?.('the question whether rows already in the book follow the rule')
    await shoot('spending-rules-apply')
    await pressSelector(page, press, '[data-testid="spending-rule-only-new"]')
    await toast(page, rules.form.saved)
    await countOf(page, RULE, 5, 'Only new rows should still write the rule')
    const made = await spendingRuleOf(page, 'City pharmacy')
    if ((await made.$$('.list-row-title, [data-testid="spending-rule-more-test"]')).length !== 3) throw new Error('the rule should read its three conditions one to a line')
    if ((await made.$('[data-testid="spending-rule-stop"]')) === null) throw new Error('the rule should say Stop here')
    await inspect?.('Settings, Rules with the rule of three conditions, its label and Stop here')
    await shootAt(page, shoot, made, 'spending-rules-conditions')
    await undoIn(page, press, words)
    await countOf(page, RULE, 4, 'one Undo should take the rule back')
    await dismissToasts(page)
  }
}

/**
 * On Settings, Rules with the statements set: the Bankomat rule into Between my accounts says its cash goes to the cash account
 * of its currency, and its page says so too. Its edit page offers where the money goes, and picking Cash names that account on
 * the rule's page it goes back to, where one Undo puts it back.
 */
export function spendingRuleWithdrawalFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const { rules } = words.spendingStatements
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    const DETAILS = '[data-testid="spending-rule-details"]'
    const group = await spendingRuleOf(page, 'Bankomat')
    await elementSays(page, '[data-testid="spending-rule-goes-to"]', [rules.withdrawalByCurrency], 'the Bankomat rule does not say where its cash goes')
    await shootAt(page, shoot, group, 'spending-rules-withdrawal')
    await openSpendingRule(page, press, group)
    await elementSays(page, DETAILS, [rules.form.goesTo, rules.withdrawalByCurrency], "the Bankomat rule's page does not say where its cash goes")
    await editOpenRule(page, press)
    await chooseCategory(page, press, await page.$('[data-testid="spending-rule-form-goes-to"]'), 'Cash')
    await delay(300)
    await inspect?.("the rule's edit page with where the money goes")
    await shoot('spending-rule-page-withdrawal')
    await pressSelector(page, press, '[data-testid="spending-rule-form-save"]')
    await toast(page, rules.form.changed)
    await elementSays(page, DETAILS, [rules.withdrawalTo('Cash')], "the Bankomat rule's page does not name Cash")
    await undoIn(page, press, words)
    await elementSays(page, DETAILS, [rules.withdrawalByCurrency], 'Undo did not put the rule back')
    await dismissToasts(page)
  }
}

/** A group's name in its heading, or a category's title in its row, on Sorting's Categories card. */
const SPENDING_CATEGORY_NAME = '[data-testid="spending-category-row"] :is([data-testid="spending-category-open"], .list-row-title)'

/** The names of the rows of Spending's categories card, in their order. */
function spendingCategoryNames(page) {
  return page.$$eval(SPENDING_CATEGORY_NAME, (names) => names.map((name) => name.textContent?.trim() ?? ''))
}

async function spendingCategoryShown(page, name, shown) {
  await page
    .waitForFunction(
      (selector, wanted, expected) => [...document.querySelectorAll(selector)].some((cell) => cell.textContent?.trim() === wanted) === expected,
      { timeout: 10_000 },
      SPENDING_CATEGORY_NAME,
      name,
      shown,
    )
    .catch(() => {
      throw new Error(shown ? `the categories card lists no ${name}` : `the categories card still lists ${name}`)
    })
}

const CATEGORY_PAGE = '[data-testid="spending-category-page"]'

/** Opens a category's page from its name on Sorting's Categories card, and fails unless the name links there. */
async function openSpendingCategory(page, press, name) {
  const link = await page
    .waitForFunction(
      (selector, wanted) => [...document.querySelectorAll(selector)].find((found) => found.textContent?.trim() === wanted)?.closest('a') ?? null,
      { timeout: 10_000 },
      SPENDING_CATEGORY_NAME,
      name,
    )
    .catch(() => {
      throw new Error(`the name of ${name} on the categories card links nowhere`)
    })
  await link.asElement().evaluate((element) => element.scrollIntoView({ block: 'center' }))
  await press(link.asElement())
  await page.waitForSelector(`${CATEGORY_PAGE} [data-testid="spending-category-page-edit"]`, { visible: true, timeout: 10_000 }).catch(() => {
    throw new Error(`the name of ${name} opened no page of the category`)
  })
  if (!page.url().includes('#/spending/category?category=')) throw new Error(`the name of ${name} opened ${page.url()}, not the category's page`)
  await delay(300)
}

const CATEGORY_EDIT_PAGE = '[data-testid="spending-category-edit-page"]'

/** Opens the edit page of the category whose page is on screen from its Edit. */
async function editSpendingCategory(page, press) {
  await pressSelector(page, press, `${CATEGORY_PAGE} [data-testid="spending-category-page-edit"]`)
  await page.waitForSelector(`${CATEGORY_EDIT_PAGE} [data-testid="spending-category-name"]`, { visible: true, timeout: 10_000 }).catch(() => {
    throw new Error("Edit on a category's page opened no page to edit it")
  })
  if (!page.url().includes('#/spending/category/edit?category=')) throw new Error(`Edit on a category's page opened ${page.url()}, not its edit page`)
  await delay(300)
}

/**
 * On the sample Spending file's Sorting: Delivery's name opens its page, whose Edit opens the page that renames it, Cancel with the change
 * not saved asks first, Save goes back to the category's page, and All categories leads back to Sorting,
 * where it moves up above Eating out. Its edit page's Delete then moves its entries to Groceries, which leaves for
 * Sorting with no not-found state between and takes it off the card until Undo brings it back.
 */
export function spendingCategoryFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const categories = words.spendingCategories
  const starter = words.spendingStarter
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await openSpendingCategory(page, press, starter.Delivery)
    await editSpendingCategory(page, press)
    await fill(page, 'spending-category-name', SPENDING_RENAMED)
    await delay(300)
    await inspect?.("the category's edit page")
    await shoot('spending-category-edit-page')
    await pressSelector(page, press, '[data-testid="spending-category-cancel"]')
    await page.waitForSelector('[data-testid="edit-page-leave"]', { visible: true, timeout: 5_000 }).catch(() => {
      throw new Error('Cancel on an edit page with a change not saved left without asking')
    })
    await shoot('spending-category-edit-page-leave')
    await pressSelector(page, press, '[data-testid="edit-page-keep"]')
    await page.waitForSelector('[data-testid="edit-page-leave"]', { hidden: true, timeout: 5_000 })
    if (!page.url().includes('#/spending/category/edit?category=')) throw new Error(`Keep editing left the edit page for ${page.url()}`)
    await pressSelector(page, press, '[data-testid="spending-category-save"]')
    await toast(page, categories.saved)
    await dismissToasts(page)
    await page
      .waitForFunction((wanted) => document.querySelector('[data-testid="screen-title"]')?.textContent?.includes(wanted), { timeout: 10_000 }, SPENDING_RENAMED)
      .catch(() => {
        throw new Error("the category's page does not show its new name")
      })
    await pressSelector(page, press, `${CATEGORY_PAGE} [data-testid="details-back"]`)
    await page
      .waitForFunction(() => window.location.hash === '#/spending/sorting', { timeout: 10_000 })
      .catch(() => {
        throw new Error("All categories on a category's page did not lead to Sorting")
      })
    await spendingCategoryShown(page, SPENDING_RENAMED, true)

    await pressSelector(page, press, `[data-testid="spending-category-up"][aria-label="${categories.moveUp(SPENDING_RENAMED)}"]`)
    await toast(page, categories.moved)
    await dismissToasts(page)
    const order = await spendingCategoryNames(page)
    if (order.indexOf(SPENDING_RENAMED) !== order.indexOf(starter['Eating out']) - 1) throw new Error(`${SPENDING_RENAMED} did not move above ${starter['Eating out']}: ${order.join(', ')}`)

    await openSpendingCategory(page, press, SPENDING_RENAMED)
    await page.evaluate(() => {
      window.kunaSawMissing = false
      new MutationObserver(() => {
        if (document.querySelector('[data-testid="details-missing"]') !== null) window.kunaSawMissing = true
      }).observe(document.body, { childList: true, subtree: true })
    })
    await editSpendingCategory(page, press)
    await pressSelector(page, press, '[data-testid="spending-category-delete-into"]')
    await choose(page, press, await page.waitForSelector('[data-testid="spending-category-target"]', { visible: true }), starter.Groceries)
    await delay(300)
    await inspect?.('the delete dialog moving its entries')
    await shoot('spending-category-delete')
    await pressSelector(page, press, '[data-testid="spending-category-delete"]')
    await toast(page, categories.deleted)
    await page
      .waitForFunction(() => window.location.hash === '#/spending/sorting', { timeout: 10_000 })
      .catch(() => {
        throw new Error(`deleting a category from its page left it on ${page.url()}, not Sorting`)
      })
    if (await page.evaluate(() => window.kunaSawMissing)) throw new Error('deleting a category from its page showed that no such category exists before the page left')
    await spendingCategoryShown(page, SPENDING_RENAMED, false)
    await undoIn(page, press, words)
    await spendingCategoryShown(page, SPENDING_RENAMED, true)
    await inspect?.('the categories card after Undo')
    await dismissToasts(page)
  }
}

/**
 * On the sample Spending file's Sorting: Food's name opens the group's page, with its average month, this month's limit, whose
 * bar opens the limit's page and whose Change limit opens the limit's edit page, its three categories each opening its page, what
 * it spent each month and its entries. Groceries' page names Food as its group with a link back. An address that names no
 * category says so. Analysis's Breakdown table opens a category's, a payee's and an account's page from their rows, and Limits
 * opens a limit's page from its bar.
 */
export function spendingCategoryPageFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const starter = words.spendingStarter
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    const hrefs = (selector) => page.$$eval(selector, (links) => links.map((link) => link.getAttribute('href') ?? ''))
    await openSpendingCategory(page, press, starter.Food)
    for (const card of ['spending-category-average', 'spending-category-limit', 'spending-category-children', 'spending-category-months', 'spending-category-entries']) {
      await page.waitForSelector(`${CATEGORY_PAGE} [data-testid="${card}"]`, { visible: true, timeout: 5_000 }).catch(() => {
        throw new Error(`Food's page shows no ${card}`)
      })
    }
    const children = await hrefs(`${CATEGORY_PAGE} a[data-testid="spending-category-child"]`)
    if (children.length !== 3 || !children.every((target) => target.includes('/spending/category?category=')))
      throw new Error(`Food's categories open ${children.join(', ')}, not three category pages`)
    await inspect?.("a group's page")
    await shoot('spending-category-page')
    const meter = await hrefs(`${CATEGORY_PAGE} [data-testid="spending-limit"] a`)
    if (meter.length !== 1 || !meter[0].includes('/spending/limit?category=')) throw new Error(`the limit on a category's page opens ${meter.join(', ')}, not the limit's page`)
    await pressSelector(page, press, `${CATEGORY_PAGE} [data-testid="spending-category-limit-change"]`)
    await page.waitForSelector(`${LIMIT_EDIT_PAGE} [data-testid="spending-limit-amount"]`, { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error("Change limit on a category's page opened no page to change the limit")
    })
    if (!page.url().includes('#/spending/limit/edit?category=')) throw new Error(`Change limit on a category's page opened ${page.url()}, not the limit's edit page`)
    await page.evaluate(() => window.history.back())
    await page.waitForSelector(`${CATEGORY_PAGE} [data-testid="spending-category-page-edit"]`, { visible: true, timeout: 10_000 })
    await delay(300)

    await pressSelector(page, press, `${CATEGORY_PAGE} a[data-testid="spending-category-child"]`)
    await page
      .waitForFunction(() => document.querySelector('[data-testid="spending-category-page"] [data-testid="fact-link"]') !== null, { timeout: 10_000 })
      .catch(() => {
        throw new Error("a category's page names no group to go back to")
      })
    const group = await hrefs(`${CATEGORY_PAGE} [data-testid="fact-link"]`)
    if (!group.every((target) => target.includes('/spending/category?category='))) throw new Error(`a category's group links ${group.join(', ')}, not the group's page`)
    await shoot('spending-category-page-child')

    await page.evaluate(() => (window.location.hash = '#/spending/category?category=00000000-0000-4000-8000-000000000000'))
    await page.waitForSelector('[data-testid="details-missing"]', { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error('an address that names no category does not say so')
    })

    for (const [grouping, route] of [
      ['category', '/spending/category?category='],
      ['payee', '/spending/payee?payee='],
      // The rows on no account are the shared costs, which open their category's page.
      ['account', /\/spending\/(account\?account|category\?category)=/],
    ]) {
      await page.evaluate((query) => (window.location.hash = `#/spending/analysis?grouping=${query}&period=l12`), grouping)
      const rows = await page
        .waitForFunction(
          () => {
            const links = [...document.querySelectorAll('[data-testid="spending-analysis-row"] a')]
            return links.length > 0 ? links.map((link) => link.getAttribute('href') ?? '') : null
          },
          { timeout: 10_000 },
        )
        .then((handle) => handle.jsonValue())
        .catch(() => {
          throw new Error(`Analysis grouped by ${grouping} lists no row`)
        })
      if (!rows.every((target) => (typeof route === 'string' ? target.includes(route) : route.test(target))))
        throw new Error(`Analysis grouped by ${grouping} opens ${rows.join(', ')}, not their pages`)
    }

    await page.evaluate(() => (window.location.hash = '#/spending/budgets'))
    const bars = await page
      .waitForFunction(
        () => {
          const links = [...document.querySelectorAll('[data-testid="spending-budgets-meters"] [data-testid="spending-limit"] a')]
          return links.length > 0 ? links.map((link) => link.getAttribute('href') ?? '') : null
        },
        { timeout: 10_000 },
      )
      .then((handle) => handle.jsonValue())
      .catch(() => {
        throw new Error("Limits' bars open no page")
      })
    if (!bars.every((target) => target.includes('/spending/limit?category='))) throw new Error(`Limits' bars open ${bars.join(', ')}, not limit pages`)
  }
}

/**
 * In a list whose rows move with MoveButtons, the second row's up arrow moves it to the top, where that arrow goes disabled,
 * and focus lands on the moved row's down arrow rather than dropping to the page. `rows` picks the rows in their order, each
 * holding one pair of arrows whose test ids start with `testId`.
 */
export function moveToTopKeepsFocusFlow(rows, testId) {
  return async (page, { press, inspect }) => {
    await page.waitForSelector(`${rows} [data-testid="${testId}-up"]`, { visible: true, timeout: 10_000 })
    const names = () => page.$$eval(rows, (found) => found.map((row) => row.textContent?.trim() ?? ''))
    const [firstName, secondName] = await names()
    if (secondName === undefined) throw new Error(`${rows} has fewer than two rows to move`)
    const up = await (await page.$$(rows))[1].$(`[data-testid="${testId}-up"]`)
    await up.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await delay(200)
    await press(up)
    await page
      .waitForFunction(
        (selector, wanted) => {
          const first = document.querySelector(selector)
          return first?.textContent?.trim() === wanted && first.contains(document.activeElement)
        },
        { timeout: 10_000 },
        rows,
        secondName,
      )
      .catch(async () => {
        const order = await names()
        throw new Error(`after Move up the rows start ${order[0] === secondName ? 'with the moved row' : `with ${order[0]}, not ${secondName}`}, and focus is not in the moved row`)
      })
    const focused = await page.evaluate(() => document.activeElement?.getAttribute('data-testid'))
    if (focused !== `${testId}-down`) throw new Error(`after Move up to the top focus is on ${focused}, not on the moved row's ${testId}-down`)
    if ((await names())[1] !== firstName) throw new Error(`the row that was first is not second after the move`)
    await inspect?.(`${testId} moved to the top with focus on its down arrow`)
  }
}

/**
 * On the sample Spending file's Settings: Coffee's colour pop-up opens Other colour, refuses a code too pale for the light theme and offers a darker one,
 * takes it, warns on a code that looks like Home's orange, and the edit page shows the own colour on its swatch button. Nothing is saved.
 */
export function spendingCategoryColourFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const starter = words.spendingStarter
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await openSpendingCategory(page, press, starter['Eating out'])
    await editSpendingCategory(page, press)
    await pressSelector(page, press, `${CATEGORY_EDIT_PAGE} [data-testid="colour-swatch-button"]`)
    await page.waitForSelector('[data-testid="colour-swatch-picker"]', { visible: true })
    await pressSelector(page, press, '[data-testid="colour-swatch-other"]')
    await page.waitForSelector('[data-testid="colour-swatch-own"]', { visible: true })
    await fill(page, 'colour-swatch-code', '#ffd27a')
    await page.waitForSelector('[data-testid="colour-swatch-refused"]', { visible: true, timeout: 5_000 }).catch(() => {
      throw new Error('a code too pale for the light theme was not refused')
    })
    await shootAt(page, shoot, '[data-testid="colour-swatch-refused"]', 'spending-category-colour-refused', {
      block: 'nearest',
      inspected: () => inspect?.('the colour pop-up refusing a pale colour'),
    })
    await pressSelector(page, press, '[data-testid="colour-swatch-offered"]')
    await page
      .waitForFunction(() => !document.querySelector('[data-testid="colour-swatch-refused"]'), { timeout: 5_000 })
      .catch(() => {
        throw new Error('the offered colour was not taken')
      })
    await fill(page, 'colour-swatch-code', '#de601c')
    await page.waitForSelector('[data-testid="colour-swatch-warning"]', { visible: true, timeout: 5_000 }).catch(() => {
      throw new Error("a colour that looks like another group's gave no warning")
    })
    await shootAt(page, shoot, '[data-testid="colour-swatch-warning"]', 'spending-category-colour-alike', {
      block: 'nearest',
      inspected: () => inspect?.("the colour pop-up warning of another group's colour"),
    })
    await page.keyboard.press('Escape')
    await page.waitForFunction(() => !document.querySelector('[data-testid="colour-swatch-picker"]'), { timeout: 5_000 })
    const label = await page.$eval(`${CATEGORY_EDIT_PAGE} [data-testid="colour-swatch-button"]`, (element) => element.getAttribute('aria-label') ?? '')
    if (!label.endsWith('#DE601C')) throw new Error(`the colour button reads "${label}"`)
    await delay(300)
    await shoot('spending-category-colour-own')
  }
}

/** The row of Spending's Limits whose category reads `name`, or null. */
function spendingLimitRow(page, name) {
  return page.evaluateHandle(
    (wanted) => [...document.querySelectorAll('[data-testid="spending-budget-row"]')].find((row) => row.querySelector('[data-testid="spending-limit-open"]')?.textContent?.trim() === wanted) ?? null,
    name,
  )
}

const LIMIT_PAGE = '[data-testid="spending-limit-page"]'
const LIMIT_EDIT_PAGE = '[data-testid="spending-limit-edit-page"]'

/** Opens the page of the limit whose row on Limits reads `name`, and fails unless the row's name links there. */
async function openSpendingLimit(page, press, name) {
  const link = await page
    .waitForFunction(
      (wanted) => [...document.querySelectorAll('[data-testid="spending-budget-row"] [data-testid="spending-limit-open"]')].find((found) => found.textContent?.trim() === wanted) ?? null,
      { timeout: 10_000 },
      name,
    )
    .catch(() => {
      throw new Error(`the name of ${name} on Limits links nowhere`)
    })
  await link.asElement().evaluate((element) => element.scrollIntoView({ block: 'center' }))
  await press(link.asElement())
  await page.waitForSelector(`${LIMIT_PAGE} [data-testid="spending-limit-page-edit"]`, { visible: true, timeout: 10_000 }).catch(() => {
    throw new Error(`the name of ${name} on Limits opened no page of the limit`)
  })
  if (!page.url().includes('#/spending/limit?category=')) throw new Error(`the name of ${name} on Limits opened ${page.url()}, not the limit's page`)
  await delay(300)
}

/** Opens the edit page of the limit whose page is on screen from its Edit. */
async function editSpendingLimit(page, press) {
  await pressSelector(page, press, `${LIMIT_PAGE} [data-testid="spending-limit-page-edit"]`)
  await page.waitForSelector(`${LIMIT_EDIT_PAGE} [data-testid="spending-limit-amount"]`, { visible: true, timeout: 10_000 }).catch(() => {
    throw new Error("Edit on a limit's page opened no page to change it")
  })
  if (!page.url().includes('#/spending/limit/edit?category=')) throw new Error(`Edit on a limit's page opened ${page.url()}, not its edit page`)
  await delay(300)
}

/** Opens the page that sets a limit from Limits' Set a limit. */
async function newSpendingLimit(page, press) {
  await pressSelector(page, press, '[data-testid="spending-limit-add"]')
  await page.waitForSelector(`${LIMIT_EDIT_PAGE} [data-testid="spending-limit-category"]`, { visible: true, timeout: 10_000 }).catch(() => {
    throw new Error('Set a limit opened no page to set one')
  })
  if (!page.url().includes('#/spending/limit/new')) throw new Error(`Set a limit opened ${page.url()}, not the page that sets one`)
  await delay(300)
}

/** Goes from a limit's page back to Limits through its All limits link. */
async function backToLimits(page, press) {
  await pressSelector(page, press, `${LIMIT_PAGE} [data-testid="details-back"]`)
  await page.waitForSelector('[data-testid="spending-budgets"]', { visible: true, timeout: 10_000 }).catch(() => {
    throw new Error("All limits on a limit's page did not lead back to Limits")
  })
  await delay(300)
}

async function spendingLimitShown(page, name, shown) {
  await page
    .waitForFunction(
      (wanted, expected) => [...document.querySelectorAll('[data-testid="spending-budget-row"] [data-testid="spending-limit-open"]')].some((link) => link.textContent?.trim() === wanted) === expected,
      { timeout: 10_000 },
      name,
      shown,
    )
    .catch(() => {
      throw new Error(shown ? `Limits lists no limit on ${name}` : `Limits still lists a limit on ${name}`)
    })
}

/** Fails unless the bar inside `scope` reads out `label` and draws the debt carried in as its first part, striped. */
async function carriedDebtStriped(scope, label, where) {
  const bar = await scope.$('[role="img"]')
  if (bar === null) throw new Error(`${where} shows no bar`)
  const drawn = await bar.evaluate((meter) => ({
    label: meter.getAttribute('aria-label'),
    first: getComputedStyle(meter.querySelector('.meter-part')).backgroundImage,
  }))
  if (drawn.label !== label) throw new Error(`${where} reads out "${drawn.label}", not "${label}"`)
  if (!drawn.first.includes('repeating-linear-gradient')) throw new Error(`${where} draws the debt carried in plain, like spending, not striped`)
}

/**
 * On the over Spending file's Overview, Transport's limit starts the month €10.00 in debt from last month. Its bar on the
 * Limits card and on the limit's page draws that debt striped, apart from this month's spending, reads it out, and the page's
 * tile names it under how far the month went over.
 */
export function spendingLimitCarriedFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const transport = words.spendingStarter.Transport
  const money = (cents) => formatMoney(cents, 'negative', MONEY_FORMATS[language])
  const label = words.spendingBudgets.meters.meterAfterDebt(transport, money(5500), money(1000))
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    const found = await page
      .waitForFunction(
        (wanted) => [...document.querySelectorAll('[data-testid="spending-limits"] [data-testid="spending-limit"]')].find((found) => found.querySelector('a')?.textContent?.trim() === wanted) ?? null,
        { timeout: 10_000 },
        transport,
      )
      .catch(() => {
        throw new Error(`the Limits card on Overview lists no limit on ${transport}`)
      })
    const row = found.asElement()
    await shootAt(page, shoot, row, 'spending-limits-carried', { inspected: () => inspect?.("the Limits card with a limit's debt carried in") })
    await carriedDebtStriped(row, label, `${transport}'s bar on the Limits card`)

    await press(await row.$('a'))
    const tile = await page.waitForSelector(`${LIMIT_PAGE} [data-testid="spending-limit-left"]`, { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error(`${transport} on the Limits card opened no page of the limit`)
    })
    await delay(300)
    await shootAt(page, shoot, tile, 'spending-limit-page-carried', { inspected: () => inspect?.("a limit's page with its debt carried in") })
    await carriedDebtStriped(tile, label, `${transport}'s tile on its limit's page`)
    const named = words.spendingBudgets.meters.debtCarriedIn(money(1000))
    if (!(await tile.evaluate((shown) => shown.textContent ?? '')).includes(named)) throw new Error(`${transport}'s tile on its limit's page does not say "${named}" under its striped debt`)
  }
}

/**
 * On the sample Spending file's Limits: Set a limit opens the page that sets one, whose monthly limit on Transport saves back to
 * Limits. Its row opens the limit's page, whose Edit opens the page that ends it, which takes it off Limits until Undo puts it back.
 */
export function spendingLimitFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const limits = words.spendingBudgets
  const transport = words.spendingStarter.Transport
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await newSpendingLimit(page, press)
    await choose(page, press, await page.$('[data-testid="spending-limit-category"]'), transport)
    await typeAmount(page, press, 'spending-limit-amount', '120')
    await delay(300)
    await inspect?.('the page that sets a limit')
    await shoot('spending-limit-new')
    await pressSelector(page, press, '[data-testid="spending-limit-save"]')
    await toast(page, limits.edit.set)
    await dismissToasts(page)
    await spendingLimitShown(page, transport, true)
    await shoot('spending-limit-set')

    await openSpendingLimit(page, press, transport)
    for (const card of ['spending-limit-left', 'spending-limit-details']) {
      await page.waitForSelector(`${LIMIT_PAGE} [data-testid="${card}"]`, { visible: true, timeout: 5_000 }).catch(() => {
        throw new Error(`the page of the limit on ${transport} shows no ${card}`)
      })
    }
    if ((await page.$(`${LIMIT_PAGE} [data-testid="spending-limit-months"]`)) !== null)
      throw new Error(`the page of a limit set this month on ${transport} lists months, though its tile shows the only one`)
    await inspect?.("a limit's page")
    await shoot('spending-limit-page')
    await editSpendingLimit(page, press)
    await shoot('spending-limit-edit')
    await pressSelector(page, press, '[data-testid="spending-limit-end"]')
    await toast(page, limits.edit.ended)
    await page.waitForSelector(`${LIMIT_PAGE} [data-testid="spending-limit-page-edit"]`, { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error("End limit did not go back to the limit's page")
    })
    await backToLimits(page, press)
    await spendingLimitShown(page, transport, false)
    await undoIn(page, press, words)
    await spendingLimitShown(page, transport, true)
    await inspect?.('Limits after Undo')
    await dismissToasts(page)
  }
}

/**
 * On the sample Spending file's Limits: a yearly cost of 240 on Health, due eleven months on, sets aside
 * a twelfth of it in this month, as the page that sets it says, the row says under its name what it sets aside, and the tile on
 * its page says when it is due. Undo takes it off.
 */
export function spendingYearlyCostFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const limits = words.spendingBudgets
  const health = words.spendingStarter.Health
  const setAside = formatMoney(2000, 'negative', MONEY_FORMATS[language])
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await newSpendingLimit(page, press)
    await choose(page, press, await page.$('[data-testid="spending-limit-category"]'), health)
    await pressButton(page, press, '[data-testid="spending-limit-every"] button', limits.edit.onceAYear)
    await typeAmount(page, press, 'spending-limit-amount', '240')
    await chooseAt(page, press, '[data-testid="spending-limit-due"]', 'last')
    await page
      .waitForFunction((selector, wanted) => document.querySelector(selector)?.textContent?.includes(wanted), { timeout: 5_000 }, LIMIT_EDIT_PAGE, setAside)
      .catch(() => {
        throw new Error(`the page that sets a yearly cost does not say it sets aside ${setAside} this month`)
      })
    await inspect?.('the page that sets a yearly cost')
    await shoot('spending-yearly-new')
    await pressSelector(page, press, '[data-testid="spending-limit-save"]')
    await toast(page, limits.edit.set)
    await spendingLimitShown(page, health, true)
    await page
      .waitForFunction(
        (wanted) => [...document.querySelectorAll('[data-testid="spending-budget-due"]')].some((line) => line.textContent?.trim() === wanted),
        { timeout: 10_000 },
        limits.table.setAsideAmount(setAside),
      )
      .catch(() => {
        throw new Error(`${health} does not say it sets aside ${setAside} this month`)
      })
    await inspect?.('Limits with the yearly cost')
    await shoot('spending-yearly-set')
    await openSpendingLimit(page, press, health)
    const caption = await page.$eval(`${LIMIT_PAGE} [data-testid="spending-limit-left"]`, (tile) => tile.textContent ?? '')
    if (!caption.includes(limits.meters.dueIn('').trim())) throw new Error(`the tile on ${health}'s limit page does not say when the yearly cost is due: ${caption}`)
    await undoIn(page, press, words)
    await page.evaluate(() => (window.location.hash = '#/spending/budgets'))
    await spendingLimitShown(page, health, false)
    await dismissToasts(page)
  }
}

/**
 * On the sample Spending file's Entries: 100 euros moved from OTP current to Revolut EUR with 99.30 arrived, which writes
 * two legs of 100 and a fee of 0.70 on Revolut EUR in one write, and one Undo takes all three off.
 */
export function spendingFeeTransferFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const { edit } = words.spendingEntries
  const screens = words.spendingScreens
  const title = words.spendingStarter['Between my accounts']
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await goTo(page, '#/spending/transactions', screens.entries)
    await newSpendingEntry(page, press, words, 'transfer')
    await typeAmount(page, press, 'spending-entry-amount', '100')
    await chooseStartingWith(page, press, '[data-testid="spending-entry-account"]', 'OTP current')
    await chooseStartingWith(page, press, '[data-testid="spending-entry-to-account"]', 'Revolut EUR')
    await pressSelector(page, press, ':is([data-testid="spending-entry-less-arrived"][role="switch"], [data-testid="spending-entry-less-arrived"] [role="switch"])')
    await typeAmount(page, press, 'spending-entry-to-amount', '99.30')
    await page
      .waitForFunction((wanted) => document.querySelector('[data-testid="spending-entry-edit-page"]')?.textContent?.includes(wanted), { timeout: 5_000 }, 'Revolut EUR')
      .catch(() => {
        throw new Error("the entry's edit page does not name Revolut EUR as where the fee goes")
      })
    await inspect?.("the entry's edit page with less arrived")
    await shoot('spending-fee-transfer-dialog')
    await saveSpendingEntry(page, press, edit.added)
    await spendingRowShown(page, title, -10000, true)
    await spendingRowShown(page, title, 10000, true)
    await spendingRowShown(page, 'Revolut', -70, true)
    await inspect?.('Transactions with the fee row')
    await shoot('spending-fee-transfer-rows')
    await undoIn(page, press, words)
    await spendingRowShown(page, 'Revolut', -70, false)
    await spendingRowShown(page, title, -10000, false)
    await dismissToasts(page)
  }
}

/**
 * On the sample Spending file's Limits by touch: Food's limit raised to 450 from this month on its limit's edit page keeps what carried in, which
 * the row says under its name on a phone, and its available becomes 450 and that carry.
 */
export async function spendingFoodLimitFlow(page, { press, shoot, inspect }) {
  const words = SCREEN_WORDS.en
  const food = words.spendingStarter.Food
  const read = async () => {
    const row = await spendingLimitRow(page, food)
    if ((await row.jsonValue()) === null) throw new Error(`Limits lists no limit on ${food}`)
    return row.evaluate((element) => ({
      carriedIn: Number(element.dataset.carriedIn),
      available: Number(element.dataset.available),
      carry: [...element.querySelectorAll('[data-testid="spending-budget-carry"]')].filter((caption) => caption.getClientRects().length > 0).map((caption) => caption.textContent?.trim()),
    }))
  }
  const before = await read()
  if (before.carriedIn === 0 || before.carry.length !== 1) throw new Error(`${food} shows no carry on a phone: ${JSON.stringify(before)}`)
  await openSpendingLimit(page, press, food)
  const tile = `${LIMIT_PAGE} [data-testid="spending-limit-left"]`
  const caption = await page.$eval(tile, (element) => element.textContent ?? '').catch(() => '')
  if (!caption.includes(words.spendingBudgets.table.carriedInAmount('').trim())) throw new Error(`the tile on ${food}'s limit page does not say what carried in: ${caption}`)
  await pressSelector(page, press, `${tile} .kpi-link`)
  await page
    .waitForFunction(() => window.location.hash.startsWith('#/spending/transactions?'), { timeout: 10_000 })
    .catch(() => {
      throw new Error(`a tap on the tile of ${food}'s limit page opened ${page.url()}, not this month's entries`)
    })
  const opened = new URLSearchParams(page.url().split('#')[1]?.split('?')[1] ?? '')
  if (opened.get('month') === null || opened.get('category') === null) throw new Error(`the tile of ${food}'s limit page opened ${page.url()}, not one month of its category`)
  await page.goBack()
  await page.waitForSelector(`${LIMIT_PAGE} [data-testid="spending-limit-page-edit"]`, { visible: true, timeout: 10_000 })
  await delay(300)
  await editSpendingLimit(page, press)
  await typeAmount(page, press, 'spending-limit-amount', '450')
  await delay(300)
  await inspect?.("the edit page of Food's limit")
  await pressSelector(page, press, '[data-testid="spending-limit-save"]')
  await toast(page, words.spendingBudgets.edit.set)
  await dismissToasts(page)
  await page.waitForSelector(`${LIMIT_PAGE} [data-testid="spending-limit-page-edit"]`, { visible: true, timeout: 10_000 }).catch(() => {
    throw new Error("Save on a limit's edit page did not go back to the limit's page")
  })
  await backToLimits(page, press)
  await page
    .waitForFunction(
      (wanted, carried, available) =>
        [...document.querySelectorAll('[data-testid="spending-budget-row"]')].some(
          (row) => row.querySelector('[data-testid="spending-limit-open"]')?.textContent?.trim() === wanted && row.dataset.carriedIn === String(carried) && row.dataset.available === String(available),
        ),
      { timeout: 10_000 },
      food,
      before.carriedIn,
      45000 + before.carriedIn,
    )
    .catch(async () => {
      throw new Error(`${food} at 450 does not keep its carry of ${before.carriedIn} cents and make ${45000 + before.carriedIn} available: ${JSON.stringify(await read())}`)
    })
  const after = await read()
  if (JSON.stringify(after.carry) !== JSON.stringify(before.carry)) throw new Error(`${food} read ${before.carry.join()} carried in, then ${after.carry.join()}`)
  await shoot('spending-limit-food')
}

/**
 * On the sample Spending file's Labels: Add a label opens its add page, where a blank or taken name is refused, a label is added and
 * its row opens its own page, which says nothing carries it yet, and Edit there opens its edit page, which renames it. The trip's row opens its page with the figure its row shows and its
 * four entries, which leave the page's own label off their rows, and an entry there opens its page, whose label links back to the trip's page. New flat's page splits
 * what it spent by month. Delete on the trip's edit page leaves for Labels with no not-found state between, and Undo brings it
 * back. An address that names no label says so, and Analysis grouped by label opens the trip's page from its row.
 */
export function spendingLabelsFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const labels = words.spendingLabels
  const added = language === 'en' ? 'Summer house' : 'Vikendica'
  const renamed = language === 'en' ? 'Summer cottage' : 'Kuća za odmor'
  const trip = language === 'en' ? 'Boston trip' : 'Put u Boston'
  const flat = language === 'en' ? 'New flat' : 'Novi stan'
  const LABEL_PAGE = '[data-testid="spending-label-page"]'
  const EDIT_PAGE = '[data-testid="spending-label-edit-page"]'
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    const says = async (wanted, problem) => {
      await page
        .waitForFunction((text) => document.body.textContent?.includes(text), { timeout: 5_000 }, wanted)
        .catch(() => {
          throw new Error(problem)
        })
    }
    const labelRow = async (name) => {
      await page.waitForSelector('[data-testid="spending-labels"]', { visible: true, timeout: 10_000 })
      const rows = await page.$$('[data-testid="spending-label-open"]')
      const named = await Promise.all(rows.map((row) => row.evaluate((element) => element.textContent ?? '')))
      const row = rows[named.findIndex((text) => text.includes(name))]
      if (row === undefined) throw new Error(`Labels lists no ${name}`)
      return row
    }
    const openLabel = async (name) => {
      await press(await labelRow(name))
      await page.waitForSelector(`${LABEL_PAGE} [data-testid="spending-label-edit"]`, { visible: true, timeout: 10_000 }).catch(() => {
        throw new Error(`the row of ${name} opened no page of the label`)
      })
      if (!page.url().includes('#/spending/label?label=')) throw new Error(`the row of ${name} opened ${page.url()}, not the label's page`)
      await says(name, `the page of ${name} does not name it`)
      await delay(300)
    }
    const editLabel = async () => {
      await pressSelector(page, press, `${LABEL_PAGE} [data-testid="spending-label-edit"]`)
      await page.waitForSelector(`${EDIT_PAGE} [data-testid="label-name"]`, { visible: true, timeout: 10_000 })
      if (!page.url().includes('#/spending/label/edit?label=')) throw new Error(`Edit on a label's page opened ${page.url()}, not its edit page`)
      await delay(300)
    }
    const backToLabels = async () => {
      await pressSelector(page, press, `${LABEL_PAGE} [data-testid="details-back"]`)
      await page
        .waitForFunction(() => window.location.hash === '#/spending/sorting?tab=labels', { timeout: 10_000 })
        .catch(() => {
          throw new Error("All labels on a label's page did not lead to the Labels tab")
        })
    }

    await page.waitForSelector('[data-testid="spending-labels"]', { visible: true, timeout: 10_000 })
    await pressSelector(page, press, '[data-testid="spending-label-add"]')
    await page.waitForSelector(`${EDIT_PAGE} [data-testid="label-name"]`, { visible: true, timeout: 10_000 })
    if (!page.url().includes('#/spending/label/new')) throw new Error(`Add a label opened ${page.url()}, not the page that adds one`)
    await pressSelector(page, press, '[data-testid="label-save"]')
    await says(words.labelName.blank, 'the page that adds a label takes a blank name')
    await fill(page, 'label-name', trip.toUpperCase())
    await pressSelector(page, press, '[data-testid="label-save"]')
    await says(words.labelName.taken, 'the page that adds a label takes the name of another label')
    await fill(page, 'label-name', added)
    await delay(300)
    await inspect?.('the page that adds a label')
    await shoot('spending-label-new')
    await pressSelector(page, press, '[data-testid="label-save"]')
    await toast(page, labels.added)
    await dismissToasts(page)
    await openLabel(added)
    await page.waitForSelector(`${LABEL_PAGE} [data-testid="spending-label-no-entries"]`, { visible: true, timeout: 5_000 }).catch(() => {
      throw new Error('the page of a label nothing carries does not say so')
    })
    await editLabel()
    await fill(page, 'label-name', renamed)
    await pressSelector(page, press, '[data-testid="label-save"]')
    await toast(page, labels.saved)
    await dismissToasts(page)
    await says(renamed, "the label's page does not show its new name")
    await backToLabels()
    await labelRow(renamed)

    const listed = await (await labelRow(trip)).evaluate((row) => row.querySelector('[data-amount]')?.dataset.amount ?? '')
    await openLabel(trip)
    const figure = await page.$eval(`${LABEL_PAGE} [data-testid="spending-label-figure"] [data-amount]`, (element) => element.dataset.amount).catch(() => null)
    if (figure !== listed) throw new Error(`${trip}'s page shows ${figure} cents, its row on Labels ${listed}`)
    const entries = await page.$$(`${LABEL_PAGE} [data-testid="spending-label-entries"] [data-testid="spending-row"]`)
    if (entries.length !== 4) throw new Error(`${trip}'s page lists ${entries.length} entries, not the four that carry it`)
    const named = await page.$$eval(`${LABEL_PAGE} [data-testid="spending-label-entries"] [data-testid="spending-row-labels"]`, (lines) => lines.map((line) => line.textContent ?? ''))
    if (named.some((line) => line.includes(trip))) throw new Error(`${trip}'s entries each repeat the page's own label: ${named.join(' | ')}`)
    await inspect?.("a label's page")
    await shoot('spending-label-page')

    const bistro = await page.waitForFunction(
      (selector) => [...document.querySelectorAll(selector)].find((row) => row.textContent?.includes('Harbour bistro')) ?? null,
      { timeout: 10_000 },
      `${LABEL_PAGE} [data-testid="spending-row"]`,
    )
    await bistro.asElement().evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await press(bistro.asElement())
    await page.waitForSelector('[data-testid="spending-entry-page"] [data-testid="spending-entry-edit"]', { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error("an entry on the label's page opened no page of the entry")
    })
    const targets = await page.$$eval('[data-testid="spending-entry-page"] [data-testid="fact-link"]', (links) => links.map((link) => link.getAttribute('href') ?? ''))
    if (!targets.some((target) => target.includes('/spending/label?label='))) throw new Error(`the entry's page does not link its label's page: ${targets.join(', ')}`)
    await page.goBack()
    await page.waitForSelector(`${LABEL_PAGE} [data-testid="spending-label-edit"]`, { visible: true, timeout: 10_000 })
    await delay(300)

    await page.evaluate(() => {
      window.kunaSawMissing = false
      new MutationObserver(() => {
        if (document.querySelector('[data-testid="details-missing"]') !== null) window.kunaSawMissing = true
      }).observe(document.body, { childList: true, subtree: true })
    })
    await editLabel()
    await pressSelector(page, press, '[data-testid="label-delete"]')
    await toast(page, labels.deleted)
    await page
      .waitForFunction(() => window.location.hash === '#/spending/sorting?tab=labels', { timeout: 10_000 })
      .catch(() => {
        throw new Error(`deleting a label from its page left it on ${page.url()}, not Labels`)
      })
    if (await page.evaluate(() => window.kunaSawMissing)) throw new Error('deleting a label from its page showed that no such label exists before the page left')
    await undoIn(page, press, words)
    await labelRow(trip).catch(() => {
      throw new Error('Undo did not bring the deleted label back')
    })
    await dismissToasts(page)
    await inspect?.('Labels after Undo')
    await shoot('spending-labels-after-undo')

    await openLabel(flat)
    const months = await page.$$(`${LABEL_PAGE} [data-testid="spending-label-months"] [data-testid="spending-label-month"]`)
    if (months.length < 2) throw new Error(`${flat}'s page splits what it spent into ${months.length} months, not the three its entries fall in`)
    const monthRows = await page.$$eval(`${LABEL_PAGE} a[data-testid="spending-label-month"]`, (links) => links.map((link) => link.getAttribute('href') ?? ''))
    if (monthRows.length !== months.length || !monthRows.every((target) => target.includes('/spending/transactions?') && target.includes('label=')))
      throw new Error(`${flat}'s months open ${monthRows.join(', ')}, not the label's entries of each month`)
    await shoot('spending-label-page-months')

    await page.evaluate(() => (window.location.hash = '#/spending/label?label=00000000-0000-4000-8000-000000000000'))
    await page.waitForSelector('[data-testid="details-missing"]', { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error('an address that names no label does not say so')
    })
    await shoot('spending-label-page-missing')

    await page.evaluate(() => (window.location.hash = '#/spending/analysis?grouping=label&period=l12'))
    const tripLine = await page
      .waitForFunction((wanted) => [...document.querySelectorAll('[data-testid="spending-analysis-row"] a')].find((link) => link.textContent?.includes(wanted)) ?? null, { timeout: 10_000 }, trip)
      .catch(() => {
        throw new Error(`Analysis grouped by label lists no ${trip}`)
      })
    const target = await tripLine.asElement().evaluate((link) => link.getAttribute('href') ?? '')
    if (!target.includes('/spending/label?label=')) throw new Error(`${trip}'s row on Analysis opens ${target}, not the label's page`)
  }
}

/**
 * On the sample Spending file's Events: Add an event opens its add page, where a blank name is refused, an event ahead is added and
 * says when it starts, and its row opens its own page, where Edit opens its edit page, which renames it with new days. Prague's row opens its page with what it spent as the row says, a ring by
 * group whose groups open their categories on the ring, each opening its category's page, a chart by day, its split by payee, each payee opening their page, and its entries, the flight put in by hand among them and the subscription
 * taken out left out. An entry there opens its page, whose event links back to Prague's. Prague's edit page says Delete puts its
 * hand-picked part back on its day, Delete leaves the page for Events with no not-found state between, and Undo brings it back.
 * Autumn holidays, spent in one group, draws no ring. An address that names no event says so, and Overview's card of Prague opens its page.
 */
export function spendingEventsFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const events = words.spendingEvents
  const added = language === 'en' ? 'Ski week' : 'Skijanje'
  const renamed = language === 'en' ? 'Ski fortnight' : 'Dva tjedna skijanja'
  const prague = language === 'en' ? 'Prague' : 'Prag'
  const autumn = language === 'en' ? 'Autumn holidays' : 'Jesenski odmor'
  const EVENT_PAGE = '[data-testid="spending-event-page"]'
  const EDIT_PAGE = '[data-testid="spending-event-edit-page"]'
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    const says = async (wanted, problem) => {
      await page
        .waitForFunction((text) => document.body.textContent?.includes(text), { timeout: 5_000 }, wanted)
        .catch(() => {
          throw new Error(problem)
        })
    }
    const eventRow = async (name) => {
      await page.waitForSelector('[data-testid="spending-events"]', { visible: true, timeout: 10_000 })
      const links = await page.$$('[data-testid="spending-event-open"]')
      const named = await Promise.all(links.map((link) => link.evaluate((element) => element.textContent ?? '')))
      const row = links[named.findIndex((text) => text.includes(name))]
      if (row === undefined) throw new Error(`Events lists no ${name}`)
      return row
    }
    const openEvent = async (name) => {
      await press(await eventRow(name))
      await page.waitForSelector(`${EVENT_PAGE} [data-testid="spending-event-edit"]`, { visible: true, timeout: 10_000 }).catch(() => {
        throw new Error(`the row of ${name} opened no page of the event`)
      })
      if (!page.url().includes('#/spending/event?event=')) throw new Error(`the row of ${name} opened ${page.url()}, not the event's page`)
      await says(name, `the page of ${name} does not name it`)
      await delay(300)
    }
    const editEvent = async () => {
      await pressSelector(page, press, `${EVENT_PAGE} [data-testid="spending-event-edit"]`)
      await page.waitForSelector(`${EDIT_PAGE} [data-testid="spending-event-name"]`, { visible: true, timeout: 10_000 })
      if (!page.url().includes('#/spending/event/edit?event=')) throw new Error(`Edit on an event's page opened ${page.url()}, not its edit page`)
      await delay(300)
    }
    const backToEvents = async () => {
      await pressSelector(page, press, `${EVENT_PAGE} [data-testid="details-back"]`)
      await page
        .waitForFunction(() => window.location.hash === '#/spending/events', { timeout: 10_000 })
        .catch(() => {
          throw new Error("All events on an event's page did not lead to Events")
        })
    }

    await page.waitForSelector('[data-testid="spending-events"]', { visible: true, timeout: 10_000 })
    await pressSelector(page, press, '[data-testid="spending-event-add"]')
    await page.waitForSelector(`${EDIT_PAGE} [data-testid="spending-event-name"]`, { visible: true, timeout: 10_000 })
    if (!page.url().includes('#/spending/event/new')) throw new Error(`Add an event opened ${page.url()}, not the page that adds one`)
    await pressSelector(page, press, '[data-testid="spending-event-save"]')
    await says(words.spendingEventRules.blank, 'the page that adds an event takes a blank name')
    await fill(page, 'spending-event-name', added)
    await fill(page, 'spending-event-from', '2027-02-10')
    await fill(page, 'spending-event-to', '2027-02-16')
    await delay(300)
    await inspect?.('the page that adds an event')
    await shoot('spending-event-new')
    await pressSelector(page, press, '[data-testid="spending-event-save"]')
    await toast(page, events.added)
    await dismissToasts(page)
    await says(events.starts('').trim(), 'Events does not say when an event ahead starts')
    await openEvent(added)
    await page.waitForSelector(`${EVENT_PAGE} [data-testid="spending-event-no-entries"]`, { visible: true, timeout: 5_000 }).catch(() => {
      throw new Error('the page of an event with nothing in it does not say so')
    })
    await editEvent()
    await fill(page, 'spending-event-name', renamed)
    await fill(page, 'spending-event-to', '2027-02-23')
    await pressSelector(page, press, '[data-testid="spending-event-save"]')
    await toast(page, events.saved)
    await dismissToasts(page)
    await says(renamed, "the event's page does not show its new name")
    await backToEvents()
    await says(renamed, 'Events does not show the renamed event')

    const listed = await (await eventRow(prague)).evaluate((row) => row.querySelector('[data-spent]')?.dataset.spent ?? '')
    await openEvent(prague)
    const spent = await page.$eval(`${EVENT_PAGE} [data-testid="spending-event-spent"] [data-spent]`, (element) => element.dataset.spent).catch(() => null)
    if (spent !== listed) throw new Error(`${prague}'s page shows ${spent} cents spent, its row on Events ${listed}`)
    const RING_LINKS = `${EVENT_PAGE} [data-testid="spending-event-groups"] [data-testid="donut-legend"] a`
    const ringLinks = () => page.$$eval(RING_LINKS, (links) => links.map((link) => link.getAttribute('href') ?? ''))
    const groupRings = await ringLinks()
    if (groupRings.length !== 2 || !groupRings.every((target) => target.includes('/spending/event?event=') && target.includes('group=')))
      throw new Error(`${prague}'s ring of Travel and Food opens ${groupRings.join(', ')}, not each group's categories on its page`)
    await pressSelector(page, press, RING_LINKS)
    await page.waitForSelector(`${EVENT_PAGE} [data-testid="spending-event-groups-back"]`, { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error(`a group on ${prague}'s ring did not open its categories`)
    })
    const categoryPages = await ringLinks()
    if (categoryPages.length === 0 || !categoryPages.every((target) => target.includes('/spending/category?category=')))
      throw new Error(`the categories on ${prague}'s ring open ${categoryPages.join(', ')}, not their category pages`)
    await inspect?.("an event's ring opened on a group")
    await pressSelector(page, press, `${EVENT_PAGE} [data-testid="spending-event-groups-back"]`)
    await page
      .waitForFunction(() => !window.location.hash.includes('group='), { timeout: 10_000 })
      .catch(() => {
        throw new Error(`All groups on ${prague}'s ring did not open the ring of every group`)
      })
    await page.waitForSelector(`${EVENT_PAGE} [data-testid="spending-event-days"]`, { visible: true, timeout: 5_000 }).catch(() => {
      throw new Error(`${prague}'s page has no chart of what it spent by day`)
    })
    const payees = await page.$$eval(`${EVENT_PAGE} [data-testid="spending-payees-paid"] [data-testid="spending-payee-open"]`, (links) => links.map((link) => link.getAttribute('href') ?? ''))
    if (payees.length !== 3 || !payees.every((target) => target.includes('/spending/payee?payee='))) throw new Error(`${prague}'s payees open ${payees.join(', ')}, not three payee pages`)
    const entries = await page.$$eval(`${EVENT_PAGE} [data-testid="spending-event-entries"] [data-testid="spending-row"]`, (rows) => rows.map((row) => row.textContent ?? ''))
    if (!entries.some((text) => text.includes('Airline')) || !entries.some((text) => text.includes('Hotel Old Town')))
      throw new Error(`${prague}'s entries leave out the flight put in by hand or the hotel: ${entries.join(' | ')}`)
    if (entries.some((text) => text.includes('Streaming service'))) throw new Error(`${prague}'s entries list the subscription taken out of every event`)
    await inspect?.("an event's page")
    await shoot('spending-event-page')

    const hotel = await page.waitForFunction(
      (selector) => [...document.querySelectorAll(selector)].find((row) => row.dataset.amount === '-24000' && row.textContent?.includes('Hotel Old Town')) ?? null,
      { timeout: 10_000 },
      `${EVENT_PAGE} [data-testid="spending-row"]`,
    )
    await hotel.asElement().evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await press(hotel.asElement())
    await page.waitForSelector(`[data-testid="spending-entry-page"] [data-testid="spending-entry-edit"]`, { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error("an entry on the event's page opened no page of the entry")
    })
    const targets = await page.$$eval('[data-testid="spending-entry-page"] [data-testid="fact-link"]', (links) => links.map((link) => link.getAttribute('href') ?? ''))
    if (!targets.some((target) => target.includes('/spending/event?event='))) throw new Error(`the hotel's page does not link its event's page: ${targets.join(', ')}`)
    await page.goBack()
    await page.waitForSelector(`${EVENT_PAGE} [data-testid="spending-event-edit"]`, { visible: true, timeout: 10_000 })
    await delay(300)

    await editEvent()
    await says(events.edit.deleteHelp(events.edit.parts(1).one), 'the edit page of an event with a part put in by hand does not say Delete puts it back on its day')
    await inspect?.('the edit page of an event with a part put in by hand')
    await shoot('spending-event-edit')
    await page.evaluate(() => {
      window.kunaSawMissing = false
      new MutationObserver(() => {
        if (document.querySelector('[data-testid="details-missing"]') !== null) window.kunaSawMissing = true
      }).observe(document.body, { childList: true, subtree: true })
    })
    await pressSelector(page, press, '[data-testid="spending-event-delete"]')
    await toast(page, events.deleted)
    await page
      .waitForFunction(() => window.location.hash === '#/spending/events', { timeout: 10_000 })
      .catch(() => {
        throw new Error(`deleting an event from its page left it on ${page.url()}, not Events`)
      })
    if (await page.evaluate(() => window.kunaSawMissing)) throw new Error('deleting an event from its page showed that no such event exists before the page left')
    await undoIn(page, press, words)
    await eventRow(prague).catch(() => {
      throw new Error('Undo did not bring the deleted event back')
    })
    await dismissToasts(page)
    await inspect?.('Events after Undo')
    await shoot('spending-events-after-undo')

    await openEvent(autumn)
    await page.waitForSelector(`${EVENT_PAGE} [data-testid="spending-event-days"]`, { visible: true, timeout: 5_000 })
    if ((await page.$(`${EVENT_PAGE} [data-testid="spending-event-groups"]`)) !== null) throw new Error(`the page of ${autumn} draws a ring of its one group`)

    await page.evaluate(() => (window.location.hash = '#/spending/event?event=00000000-0000-4000-8000-000000000000'))
    await page.waitForSelector('[data-testid="details-missing"]', { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error('an address that names no event does not say so')
    })
    await shoot('spending-event-page-missing')

    await page.evaluate(() => (window.location.hash = '#/spending'))
    const cards = await page.waitForSelector('[data-testid="spending-event-card"]', { visible: true, timeout: 10_000 }).then(() => page.$$('[data-testid="spending-event-card"]'))
    const titles = await Promise.all(cards.map((card) => card.evaluate((element) => element.textContent ?? '')))
    const card = cards[titles.findIndex((text) => text.includes(prague))]
    if (card === undefined) throw new Error(`Overview shows no card of ${prague}`)
    await press(await card.$('[data-testid="spending-event-card-all"]'))
    await page.waitForSelector(`${EVENT_PAGE} [data-testid="spending-event-edit"]`, { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error(`Overview's card of ${prague} opened no page of the event`)
    })
    await says(prague, `Overview's card of ${prague} opened another event's page`)
  }
}

/** The buttons of the selection bar whose middle sits more than 2 px off the count's, from 1,024 px, where the bar keeps one line. */
function selectionBarOffLine(page) {
  return page.evaluate(() => {
    if (window.innerWidth < 1024) return []
    const middle = (element) => {
      const box = element.getBoundingClientRect()
      return box.top + box.height / 2
    }
    const count = middle(document.querySelector('[data-testid="selection-bar-count"]'))
    return [...document.querySelectorAll('[data-testid="selection-bar"] button, [data-testid="selection-bar"] a')]
      .filter((button) => button.getClientRects().length > 0 && Math.abs(middle(button) - count) > 2)
      .map((button) => button.textContent?.trim() || button.getAttribute('aria-label') || '')
  })
}

/**
 * With rows picked, the narrowest window from 1,024 px whose page has room for both shared-cost buttons, found by halving, still
 * keeps the selection bar on one line, since the long Croatian buttons need the most room just past the menu's threshold.
 */
async function sharedCostButtonsOnOneLine(page) {
  const before = page.viewport()
  const menuShows = async (width) => {
    await page.setViewport({ ...before, width })
    await delay(300)
    return (await page.$('[data-testid="spending-selection-shared-cost-menu"]')) !== null
  }
  try {
    if (!(await menuShows(1024))) throw new Error('the selection bar shows both shared-cost buttons at 1024 px, where the page has no room for them')
    let menu = 1024
    let buttons = 1440
    if (await menuShows(buttons)) throw new Error('the selection bar keeps the Shared cost menu at 1440 px')
    while (buttons - menu > 1) {
      const width = Math.floor((menu + buttons) / 2)
      if (await menuShows(width)) menu = width
      else buttons = width
    }
    await menuShows(buttons)
    const offLine = await selectionBarOffLine(page)
    if (offLine.length > 0) throw new Error(`at ${buttons} px, where both shared-cost buttons first show, the selection bar wraps to a second line: ${offLine.join(', ')}`)
  } finally {
    await page.setViewport(before)
    await delay(300)
  }
}

/** On the sample Spending file's Entries: three rows selected and labelled Garden in one write, which one Undo takes back. */
export function spendingSelectLabelFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const garden = language === 'en' ? 'Garden' : 'Vrt'
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    const carrying = () => page.$$eval('[data-testid="spending-row-labels"]', (lines, wanted) => lines.filter((line) => line.textContent?.includes(wanted)).length, garden)
    await pressSelector(page, press, '[data-testid="spending-select"]')
    await page.waitForSelector('[data-testid="selection-bar"]', { visible: true, timeout: 10_000 })
    await inspect?.('Entries with nothing picked')
    await shoot('spending-select-none')
    const rows = await page.$$('[data-testid="spending-row"]')
    for (const row of rows.slice(0, 3)) await press(row)
    await page
      .waitForFunction(() => document.querySelectorAll('[data-testid="spending-row"] [data-testid="list-row-pick"][aria-checked="true"]').length === 3, { timeout: 5_000 })
      .catch(() => {
        throw new Error('three taps did not pick three rows')
      })
    const overlap = await page.$$eval('[data-testid="spending-row"] [data-testid="list-row-pick"]', (boxes) =>
      Math.max(0, ...boxes.slice(1).map((box, index) => boxes[index].getBoundingClientRect().bottom - box.getBoundingClientRect().top)),
    )
    if (overlap > 0.5) throw new Error(`the pick boxes of two rows on Entries overlap by ${Math.round(overlap)} px`)
    const cancelDrop = await page.evaluate(() => {
      const middle = (selector) => {
        const box = document.querySelector(selector).getBoundingClientRect()
        return box.top + box.height / 2
      }
      return window.innerWidth < 640 ? 0 : middle('[data-testid="selection-bar-cancel"]') - middle('[data-testid="selection-bar-count"]')
    })
    if (Math.abs(cancelDrop) > 2) throw new Error(`Cancel on the selection bar sits ${Math.round(cancelDrop)} px off the count's line`)
    const offLine = await selectionBarOffLine(page)
    if (offLine.length > 0) throw new Error(`the selection bar wraps to a second line, under the count: ${offLine.join(', ')}`)
    if (language === 'hr' && page.viewport().width === 1024) await sharedCostButtonsOnOneLine(page)
    await inspect?.('Entries with three rows picked')
    await shoot('spending-select-three')
    // Room under the short sample month, so the page scrolls far enough for the tab row and the bar to stick.
    await page.evaluate(() => {
      document.body.style.paddingBottom = '150vh'
      window.scrollTo(0, document.querySelector('[data-testid="spending-transactions"]').getBoundingClientRect().top + window.scrollY)
    })
    await delay(300)
    const stuck = await page.evaluate(() => {
      const bar = document.querySelector('[data-testid="selection-bar"]')?.getBoundingClientRect()
      const tabs = document.querySelector('.page-tabs-list')?.getBoundingClientRect()
      return bar === undefined || tabs === undefined ? null : { overlap: tabs.bottom - bar.top, barTop: bar.top }
    })
    if (stuck === null) throw new Error('Entries shows no selection bar or tab row once scrolled')
    if (stuck.overlap > 1) throw new Error(`the stuck selection bar sits ${Math.round(stuck.overlap)} px under the tab row`)
    await inspect?.('Entries scrolled with three rows picked')
    await shoot('spending-select-scrolled')
    await page.evaluate(() => {
      document.body.style.paddingBottom = ''
      window.scrollTo(0, 0)
    })
    await delay(300)
    await pressSelector(page, press, '[data-testid="spending-selection-label"]')
    await page.waitForSelector('[data-testid="label-picker"]', { visible: true, timeout: 10_000 })
    await delay(300)
    await inspect?.('the label picker')
    await shoot('spending-label-picker')
    const choices = await page.$$('[data-testid="label-choice"]')
    const named = await Promise.all(choices.map((choice) => choice.evaluate((element) => element.textContent ?? '')))
    const choice = choices[named.findIndex((text) => text.includes(garden))]
    if (choice === undefined) throw new Error(`the label picker offers no ${garden}`)
    await press(await choice.$('[data-testid="label-apply"]'))
    await toastMatching(page, new RegExp(garden))
    if ((await page.$('[data-testid="selection-bar"]')) !== null) throw new Error('the selection stays after labelling')
    const labelled = await carrying()
    if (labelled !== 3) throw new Error(`${labelled} rows carry ${garden} after labelling three`)
    await inspect?.('Entries after labelling')
    await shoot('spending-select-labelled')
    await undoIn(page, press, words)
    if ((await carrying()) !== 0) throw new Error(`Undo left ${garden} on rows`)
    await dismissToasts(page)
  }
}

/**
 * On the sample Spending file's Entries: two rows selected and put in Prague in one write, which one Undo takes back. The picker
 * lists the file's events with their days, and offers Take out of events beside them.
 */
export function spendingSelectEventFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const prague = language === 'en' ? 'Prague' : 'Prag'
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await pressSelector(page, press, '[data-testid="spending-select"]')
    await page.waitForSelector('[data-testid="selection-bar"]', { visible: true, timeout: 10_000 })
    const rows = await page.$$('[data-testid="spending-row"]')
    for (const row of rows.slice(0, 2)) await press(row)
    await page
      .waitForFunction(() => document.querySelectorAll('[data-testid="spending-row"] [data-testid="list-row-pick"][aria-checked="true"]').length === 2, { timeout: 5_000 })
      .catch(() => {
        throw new Error('two taps did not pick two rows')
      })
    await inspect?.('Entries with two rows picked and Event beside Label')
    await shoot('spending-select-event-bar')
    await pressSelector(page, press, '[data-testid="spending-selection-event"]')
    await page.waitForSelector('[data-testid="spending-event-picker"]', { visible: true, timeout: 10_000 })
    await delay(300)
    await inspect?.('the event picker')
    await shoot('spending-event-picker')
    const choices = await page.$$('[data-testid="spending-event-choice"]')
    const named = await Promise.all(choices.map((choice) => choice.evaluate((element) => element.textContent ?? '')))
    const choice = choices[named.findIndex((text) => text.includes(prague))]
    if (choice === undefined) throw new Error(`the event picker offers no ${prague}, only ${named.join(', ')}`)
    if ((await page.$('[data-testid="spending-event-take-out"]')) === null) throw new Error('the event picker offers no Take out of events')
    await press(await choice.$('[data-testid="spending-event-put-in"]'))
    await toastMatching(page, new RegExp(prague))
    if ((await page.$('[data-testid="selection-bar"]')) !== null) throw new Error('the selection stays after putting rows in an event')
    await undoIn(page, press, words)
    await dismissToasts(page)
  }
}

/**
 * On the sample Spending file's Entries: the streaming subscription, taken out of every event by hand, opens with its Event
 * field on Kept out of events, and By date, which names Prague, puts it back on its days with Save, which one Undo takes back.
 * Entries filtered by Prague sum it up under its name, which opens its page.
 */
export function spendingEntryEventFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const { edit } = words.spendingEntries
  const prague = language === 'en' ? 'Prague' : 'Prag'
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await openSpendingRow(page, press, 'Streaming service', -1399)
    const field = await page.waitForSelector('[data-testid="spending-entry-event"]', { visible: true, timeout: 10_000 })
    const shown = await field.evaluate((element) => element.textContent?.trim() ?? '')
    if (shown !== edit.noEvent) throw new Error(`the streaming subscription's Event field shows "${shown}", not ${edit.noEvent}`)
    await inspect?.("the entry's edit page with the Event field of a part taken out of every event")
    await shoot('spending-entry-event')
    await chooseStartingWith(page, press, '[data-testid="spending-entry-event"]', edit.byDays(prague))
    await pressSelector(page, press, '[data-testid="spending-entry-save"]')
    await toast(page, edit.saved)
    await entryEditDone(page)
    await undoIn(page, press, words)
    await dismissToasts(page)

    await page.evaluate(() => (window.location.hash = '#/spending/transactions?month=all&event=fa4e3000-0000-4000-8000-000000002101'))
    const eventTotal = await page.waitForSelector('[data-testid="spending-filter-total"]', { visible: true, timeout: 10_000 })
    const eventPage = await eventTotal.$eval('a', (link) => link.getAttribute('href') ?? '').catch(() => '')
    if (!eventPage.includes('/spending/event?')) throw new Error(`Entries filtered by ${prague} sum it up under a heading that opens ${eventPage || 'nothing'}, not its page`)
  }
}

/**
 * Spending's Rules tab on the sample set with the sample Loans file, which has no rules yet: the card offers rows to Example Bank
 * as paying the home loan, Make rule writes it with its loan named on its line, on its page and on its edit page, and deleting it
 * there puts the offer back.
 */
export function spendingLoanRuleFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const { rules } = words.spendingStatements
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await elementSays(page, '[data-testid="spending-rule-offer"]', [rules.offerTitle(rules.quoted('Example Bank'), 'Home loan')], 'the Rules card offers no rule for the home loan')
    await inspect?.('the Rules card with the offer of a loan rule')
    await shootAt(page, shoot, '[data-testid="spending-rules"]', 'spending-rules-loan-offer', { block: 'start' })
    await pressSelector(page, press, '[data-testid="spending-rule-offer-make"]')
    await applyIfAsked(page, press, shoot, 'spending-rules-loan-asks')
    await toast(page, rules.made)
    await page.waitForSelector('[data-testid="spending-rule-offers"]', { hidden: true, timeout: 10_000 })
    await elementSays(page, '[data-testid="spending-rule-goes-to"]', [rules.paysLoan('Home loan')], 'the rule made from the offer does not name the loan')
    await shootAt(page, shoot, '[data-testid="spending-rule-goes-to"]', 'spending-rules-loan-made')
    await dismissToasts(page)
    await openSpendingRule(page, press, await page.$('[data-testid="spending-rule"]'))
    await elementSays(page, '[data-testid="spending-rule-details"]', [rules.form.pays, rules.paysLoan('Home loan')], "the rule's page does not name the loan its rows pay")
    await editOpenRule(page, press)
    await elementSays(page, '[data-testid="spending-rule-form"]', [rules.form.pays, rules.form.paysHelp, rules.form.interestUnder], "the rule's edit page does not show the loan its rows pay")
    await delay(300)
    await inspect?.('the edit page of a rule whose rows pay the home loan')
    await shoot('spending-rule-page-loan')
    await pressSelector(page, press, '[data-testid="spending-rule-form-delete"]')
    await applyIfAsked(page, press, shoot, 'spending-rules-loan-delete-asks')
    await toast(page, rules.deleted)
    await page.waitForSelector('[data-testid="spending-rule-offer"]', { visible: true, timeout: 10_000 })
    await dismissToasts(page)
  }
}

/** An old address of Spending's labels or of Settings' Rules tab, kept from before Sorting held them, opens that tab of Sorting. */
export function spendingOldAddressFlowIn(language, tab) {
  return async (page, { shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await page
      .waitForFunction(
        (wanted) => window.location.hash.startsWith('#/spending/sorting') && new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('tab') === wanted,
        { timeout: 10_000 },
        tab,
      )
      .catch(async () => {
        throw new Error(`the old address did not land on Sorting's ${tab} tab but on ${await page.evaluate(() => window.location.hash)}`)
      })
    await page.waitForSelector(`[data-testid="spending-${tab}"], [data-testid="spending-${tab}-empty"]`, { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error(`Sorting's ${tab} tab does not show its card after the old address`)
    })
    await delay(300)
    await inspect?.(`Sorting from the old ${tab} address`)
    await shoot(`spending-old-${tab}-address`)
  }
}

/**
 * Fails unless each rules link the selector finds starts within 1 px of the name of the row or heading before it, so a count
 * under a row lines up with the row's words at every width.
 */
export async function rulesLinksStartUnderNames(page, links) {
  const misplaced = await page.$$eval(links, (found) =>
    (found.length === 0 ? [null] : found).flatMap((link) => {
      if (link === null) return ['no rules link shows']
      for (let node = link; node !== null; node = node.parentElement) {
        const name = node.previousElementSibling?.querySelector('.list-row-title, [data-testid="spending-category-open"]')
        if (name) {
          const off = link.getBoundingClientRect().left - name.getBoundingClientRect().left
          return Math.abs(off) > 1 ? [`${link.getAttribute('aria-label')} starts ${off.toFixed(1)} px from its name`] : []
        }
      }
      return [`${link.getAttribute('aria-label')} has no row or heading before it`]
    }),
  )
  if (misplaced.length > 0) throw new Error(`${links}: ${misplaced.join(', ')}`)
}

/**
 * On Sorting with the statements set: every group of categories starts open, and each rule count starts under its row's name.
 * Food folds on its own with its count of categories and stays folded after a reload, and opens again. Then Groceries' rule count
 * opens the Rules tab with only its rule and a chip, and the chip shows every rule again.
 */
export function spendingRulesForFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const { rules } = words.spendingStatements
  const groceries = words.spendingStarter.Groceries
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    const RULE = '[data-testid="spending-rule"]'
    const FOLD = '[data-testid="spending-categories"] [data-testid="spending-category-fold"]'
    const GROCERIES = `[data-testid="spending-rules-link"][aria-label="${rules.countOf(rules.count(1).one, groceries)}"]`
    await page.waitForSelector(FOLD, { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error('the groups of categories have no fold')
    })
    await countOf(page, `${FOLD}[aria-expanded="false"]`, 0, 'every group should start open on a first visit')
    await rulesLinksStartUnderNames(page, '[data-testid="spending-categories"] [data-testid="spending-rules-link"]')
    const food = await page.$(FOLD)
    await press(food)
    await page.waitForSelector(GROCERIES, { hidden: true, timeout: 5_000 }).catch(() => {
      throw new Error(`folding the first group left ${groceries} on screen`)
    })
    await page.waitForSelector('[data-testid="spending-category-fold-summary"]', { visible: true, timeout: 5_000 }).catch(() => {
      throw new Error('a folded group does not count its categories')
    })
    await delay(300)
    await inspect?.('Sorting with the first group folded')
    await shoot('spending-category-group-folded')
    await page.reload({ waitUntil: 'load' })
    await page.waitForSelector(`${FOLD}[aria-expanded="false"]`, { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error('the folded group opened again after a reload')
    })
    await countOf(page, `${FOLD}[aria-expanded="false"]`, 1, 'only the folded group should stay folded')
    await pressSelector(page, press, `${FOLD}[aria-expanded="false"]`)
    const link = await page.waitForSelector(GROCERIES, { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error(`${groceries} does not say 1 rule`)
    })
    await press(link)
    await page
      .waitForFunction(() => window.location.hash.includes('category=') && window.location.hash.includes('tab=rules'), { timeout: 10_000 })
      .catch(async () => {
        throw new Error(`the count did not open the rules of ${groceries} but ${await page.evaluate(() => window.location.hash)}`)
      })
    await countOf(page, RULE, 1, `only the rule for ${groceries} should show`)
    await page.waitForSelector('[data-testid="spending-rules-shown-for"]', { visible: true, timeout: 5_000 })
    await countOf(page, '[data-testid="spending-rule-up"], [data-testid="spending-rule-down"]', 0, 'a filtered list should offer no moves')
    await delay(300)
    await inspect?.('the rules for one category')
    await shoot('spending-rules-for')
    await pressSelector(page, press, `[aria-label="${rules.showAll(groceries)}"]`)
    await countOf(page, RULE, 4, 'the chip should show every rule again')
    if (await page.evaluate(() => window.location.hash.includes('category='))) throw new Error('the chip left the category in the address')
    if (!(await page.evaluate(() => window.location.hash.includes('tab=rules')))) throw new Error('the chip left the Rules tab')
  }
}

/**
 * Settings, General on the statements set lists its saved recipe by name, bank and format. Its row opens the recipe's page with
 * how it reads a file, whose Edit opens its edit page. Delete there goes back to Settings, whose card keeps Add recipe, and Undo
 * brings the recipe back. Add recipe opens the page of a blank recipe that shows no
 * problem until Save shows each one under its field. A second Save keeps them, and typing a name clears the name's. A second
 * kind moves up above the first, with focus kept on the moved kind.
 */
export function spendingSettingsRecipesFlowIn(language) {
  const words = SCREEN_WORDS[language]
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await countOf(page, '[data-testid="spending-recipe"]', 1, 'the saved recipes on Settings')
    await centreOn(page, '[data-testid="spending-recipes"]', 'Promet Primjer banke')
    await delay(300)
    await inspect?.('the saved recipes on Settings')
    await shoot('spending-settings-recipes')
    await pressSelector(page, press, '[data-testid="spending-recipe"]')
    await page.waitForSelector('[data-testid="spending-recipe-page"] [data-testid="recipe-reads-line"]', { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error('a saved recipe row opens no page with how the recipe reads a file')
    })
    await delay(400)
    await inspect?.('a saved recipe on its page')
    await shoot('spending-settings-recipe-page')
    await pressSelector(page, press, '[data-testid="recipe-page-edit"]')
    await page.waitForSelector('[data-testid="recipe-form"]', { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error("a recipe's Edit opens no edit page")
    })
    await delay(400)
    await inspect?.('a saved recipe on its edit page')
    await shoot('spending-settings-recipe-edit')
    await pressSelector(page, press, '[data-testid="recipe-delete"]')
    await page.waitForSelector('[data-testid="spending-recipe"]', { hidden: true, timeout: 10_000 }).catch(() => {
      throw new Error('Delete of the last recipe left its row on Settings')
    })
    await page.waitForSelector('[data-testid="spending-recipe-add"]', { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error('a file with no recipe offers no Add recipe on Settings')
    })
    await delay(300)
    await shoot('spending-settings-recipes-deleted')
    await undoIn(page, press, words)
    await countOf(page, '[data-testid="spending-recipe"]', 1, 'Undo should bring the recipe back')
    await dismissToasts(page)
    await pressSelector(page, press, '[data-testid="spending-recipe-add"]')
    await page.waitForSelector('[data-testid="recipe-form"]', { visible: true, timeout: 10_000 })
    await delay(400)
    if ((await page.$('[data-testid="recipe-form"] [data-slot="error"], [data-testid="recipe-problem"]')) !== null) throw new Error('a new recipe shows a problem before Save')
    await inspect?.('a blank recipe before Save')
    await shoot('spending-settings-recipe-blank')
    await pressSelector(page, press, '[data-testid="recipe-save"]')
    await page
      .waitForFunction(() => document.querySelectorAll('[data-testid="recipe-form"] [data-slot="error"]').length >= 3, { timeout: 5_000 })
      .catch(() => {
        throw new Error('Save of a blank recipe shows no problem under its name, bank and amount')
      })
    await delay(300)
    await inspect?.('a blank recipe after Save')
    await shoot('spending-settings-recipe-new')
    const problemCount = () => page.$$eval('[data-testid="recipe-form"] [data-slot="error"]', (problems) => problems.length)
    const shown = await problemCount()
    await pressSelector(page, press, '[data-testid="recipe-save"]')
    await delay(300)
    if ((await problemCount()) !== shown) throw new Error('a second Save of a blank recipe changed the problems it shows')
    await fill(page, 'recipe-name', 'Example bank statement')
    await page
      .waitForFunction((before) => document.querySelectorAll('[data-testid="recipe-form"] [data-slot="error"]').length === before - 1, { timeout: 5_000 }, shown)
      .catch(() => {
        throw new Error('typing a name left its problem under the name')
      })
    await countOf(page, '[data-testid="recipe-kind"]', 1, 'the kinds of a new recipe')
    await page.waitForSelector('[data-testid="recipe-kind"] [data-testid="recipe-one-kind"]', { visible: true, timeout: 5_000 }).catch(() => {
      throw new Error('the only kind of a recipe says nowhere on screen why it cannot be removed')
    })
    await shootAt(page, shoot, '[data-testid="recipe-kinds"]', 'spending-settings-recipe-one-kind', { block: 'start' })
    await pressSelector(page, press, '[data-testid="recipe-add-kind"]')
    await countOf(page, '[data-testid="recipe-kind"]', 2, 'the kinds after Add a kind')
    if ((await page.$('[data-testid="recipe-one-kind"]')) !== null) throw new Error('a recipe with two kinds still says a recipe keeps at least one kind')
    const tests = await page.$$('[data-testid="recipe-kind"] [data-testid="recipe-kind-test"]')
    await choose(page, press, tests[1], words.recipeEditor.isFilled)
    const testsInOrder = () => page.$$eval('[data-testid="recipe-kind"] [data-testid="recipe-kind-test"]', (fields) => fields.map((field) => field.textContent?.trim() ?? ''))
    const { everyRow, isFilled } = words.recipeEditor
    if ((await testsInOrder()).join() !== [everyRow, isFilled].join()) throw new Error(`the kinds before a move test ${(await testsInOrder()).join(', ')}`)
    const ups = await page.$$('[data-testid="recipe-kind"] [data-testid="recipe-kind-up"]')
    const downs = await page.$$('[data-testid="recipe-kind"] [data-testid="recipe-kind-down"]')
    const disabled = (button) => button.evaluate((element) => element.disabled)
    if (!(await disabled(ups[0])) || !(await disabled(downs[1]))) throw new Error('the first kind can move up or the last kind down')
    await press(ups[1])
    await page
      .waitForFunction(
        (wanted) => [...document.querySelectorAll('[data-testid="recipe-kind"] [data-testid="recipe-kind-test"]')].map((field) => field.textContent?.trim()).join() === wanted,
        { timeout: 5_000 },
        [isFilled, everyRow].join(),
      )
      .catch(async () => {
        throw new Error(`Move up left the kinds testing ${(await testsInOrder()).join(', ')}`)
      })
    const focused = await page.evaluate(() => {
      const kinds = [...document.querySelectorAll('[data-testid="recipe-kind"]')]
      return { at: kinds.findIndex((kind) => kind.contains(document.activeElement)), button: document.activeElement?.getAttribute('data-testid') }
    })
    if (focused.at !== 0 || focused.button !== 'recipe-kind-down') throw new Error(`after Move up focus is on ${focused.button} of kind ${focused.at + 1}, not on the moved kind`)
    await inspect?.('a recipe with its second kind moved up')
    await shootAt(page, shoot, '[data-testid="recipe-kinds"]', 'spending-settings-recipe-kinds', { block: 'start' })
  }
}

/**
 * On Spending's Import: a file of the bank the statements set keeps a recipe for, whose amount column the bank renamed, is
 * refused with Edit beside Ask the chat. Edit opens the recipe's edit page with the file's header to pick from, and once the
 * amount reads Iznos EUR and the recipe is saved, the page goes back to Import, which still holds the file, reads it and offers
 * the bank's account it lacks.
 */
export function spendingRecipeEditFlowIn(language, paths) {
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await dropSpendingFile(page, paths.renamed)
    await page.waitForSelector('[data-testid="spending-import-recipe-edit"]', { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error('the refused file offers no Edit for its recipe')
    })
    await delay(300)
    await inspect?.('a file a saved recipe stopped reading')
    await shoot('spending-recipe-misfit')
    await pressSelector(page, press, '[data-testid="spending-import-recipe-edit"]')
    await page.waitForSelector('[data-testid="recipe-form"]', { visible: true, timeout: 10_000 })
    await delay(400)
    await inspect?.("the recipe's edit page with the file header")
    await shoot('spending-recipe-edit-page')
    await choose(page, press, await page.waitForSelector('[data-testid="recipe-amount"]'), 'Iznos EUR')
    await pressSelector(page, press, '[data-testid="recipe-save"]')
    await page.waitForSelector('[data-testid="spending-import-missing-accounts"]', { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error('the changed recipe does not read the file')
    })
    await delay(400)
    await inspect?.('the file read with the changed recipe')
    await shoot('spending-recipe-fixed')
  }
}

/** Opens To review and waits until a row of this payee waits there. */
async function waitsOnReview(page, payee) {
  await page.evaluate(() => {
    window.location.hash = '#/spending/transactions?tab=review'
  })
  await page
    .waitForFunction((wanted) => [...document.querySelectorAll('[data-testid="spending-review-row"]')].some((row) => row.textContent?.includes(wanted)), { timeout: 10_000 }, payee)
    .catch(() => {
      throw new Error(`${payee} with no category does not wait on To review`)
    })
}

/**
 * On the sample Spending file's Entries: the category of a filed row is cleared by the cross in the field, which then reads
 * No category in grey, and once saved the row waits on To review until Undo files it again. A new entry added with
 * no category waits there too until its Undo. A category cleared by hand stays clear when the payee is typed again.
 */
export function spendingCategoryClearFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const edit = words.spendingEntries.edit
  const trigger = `${SPENDING_ENTRY_EDIT_PAGE} [data-testid="spending-entry-category"]`
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await openSpendingRow(page, press, 'Hotel Old Town', -24000)
    await shootAt(page, shoot, trigger, 'spending-entry-category-filled', { inspected: () => inspect?.("a filed entry's category with its cross") })
    await clearChoice(page, press, trigger, language)
    await triggerReads(page, trigger, edit.noCategory)
    await shootAt(page, shoot, trigger, 'spending-entry-category-cleared', { inspected: () => inspect?.("an entry's category cleared by the cross") })
    await saveSpendingEntry(page, press, edit.saved)
    await waitsOnReview(page, 'Hotel Old Town')
    await delay(300)
    await inspect?.('a cleared row waiting on To review')
    await shoot('spending-review-cleared-row')
    await undoIn(page, press, words)
    await dismissToasts(page)

    await page.evaluate(() => {
      window.location.hash = '#/spending/transactions'
    })
    await newSpendingEntry(page, press, words, 'out')
    await typeAmount(page, press, 'spending-entry-amount', '12')
    await fill(page, 'spending-entry-payee', 'Market stall by the station')
    await triggerReads(page, trigger, edit.noCategory)
    await saveSpendingEntry(page, press, edit.added)
    await waitsOnReview(page, 'Market stall by the station')
    await undoIn(page, press, words)
    await dismissToasts(page)

    await page.evaluate(() => {
      window.location.hash = '#/spending/transactions'
    })
    await newSpendingEntry(page, press, words, 'out')
    await typePayee(page, press, 'corner market')
    await page.keyboard.press('Escape')
    await payeeListGone(page)
    await triggerReads(page, trigger, words.spendingStarter.Groceries)
    await clearChoice(page, press, trigger, language)
    await typePayee(page, press, 'corner market')
    await page.keyboard.press('Escape')
    await payeeListGone(page)
    await triggerReads(page, trigger, edit.noCategory)
    await cancelEntryEdit(page, press)
  }
}
