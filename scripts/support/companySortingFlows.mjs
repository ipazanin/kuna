/**
 * Company's sorting flows that the visual and the touch check share: categories, rules and labels. `press` clicks or
 * taps an element handle, and `shoot` takes a screenshot under a name. Each flow starts on its screen and leaves the
 * workbook as it found it. A failure throws with what was missing.
 */

import { openEachMenuIn } from './menuFlows.mjs'
import { PLACEHOLDER, fragmentsAround } from './flowText.mjs'
import { delay, pressSelector } from './pressing.mjs'
import { EVERY_RULE, RULE_ROW, editRule, fieldIn, openChangeOfRow, rowGone, rowNamed, ruleRowOf } from './companyFlows.mjs'
import { rulesLinksStartUnderNames } from './spendingSortingFlows.mjs'
import {
  SCREEN_WORDS,
  TOAST,
  choose,
  chooseStartingWith,
  countOf,
  countedIn,
  dialogGone,
  dismissToasts,
  elementSays,
  fill,
  goTo,
  growsWithPage,
  lookAtEditPage,
  openCard,
  openTab,
  pickLabel,
  pressButton,
  queueRow,
  setField,
  shootAt,
  syncAndSettle,
  toast,
  toastMatching,
  undoIn,
} from './flowHelpers.mjs'

/**
 * Opens the colour pop-up of a categories row, checks its nine 44 px swatches after Bucket colour,
 * moves through them with the arrow keys, and picks `name`. Leaves the pop-up open.
 */
async function pickCategoryColour(page, press, row, words, name) {
  await press(await row.$('[data-testid="colour-swatch-button"]'))
  await page.waitForSelector('[data-testid="colour-swatch-picker"]', { visible: true })
  await delay(300)
  const radios = await page.$$eval('[data-testid="colour-swatch-picker"] [role="radio"]', (elements) =>
    elements.map((element) => {
      const box = element.getBoundingClientRect()
      return { name: element.getAttribute('aria-label'), width: box.width, height: box.height, checked: element.getAttribute('aria-checked') === 'true' }
    }),
  )
  const names = radios.map((radio) => radio.name).join(', ')
  if (names !== [words.settings.categories.bucketColour, ...Object.values(words.swatches)].join(', ')) throw new Error(`the colour pop-up offers ${names}`)
  const small = radios.filter((radio) => radio.width < 43.5 || radio.height < 43.5)
  if (small.length > 0) throw new Error(`swatches under 44 px: ${small.map((radio) => `${radio.name} ${Math.round(radio.width)}x${Math.round(radio.height)}`).join(', ')}`)
  if (!radios[0].checked) throw new Error('a new category does not start on Bucket colour')

  await page.focus('[data-testid="colour-swatch-picker"] [role="radio"][aria-checked="true"]')
  // The radio group checks the radio an arrow focuses only while the key is still down, as a finger on a key holds it.
  await page.keyboard.press('ArrowRight', { delay: 60 })
  await page.keyboard.press('ArrowRight', { delay: 60 })
  await page
    .waitForFunction(
      (orange) => document.activeElement?.getAttribute('aria-label') === orange && document.activeElement?.getAttribute('aria-checked') === 'true',
      { timeout: 5_000 },
      words.swatches.orange,
    )
    .catch(() => {
      throw new Error('two presses of the right arrow from Bucket colour did not check Orange')
    })

  await press(await page.$(`[data-testid="colour-swatch-picker"] [role="radio"][aria-label="${name}"]`))
  await page
    .waitForFunction(
      (wanted) => document.querySelector(`[data-testid="colour-swatch-picker"] [role="radio"][aria-label="${wanted}"]`)?.getAttribute('aria-checked') === 'true',
      { timeout: 5_000 },
      name,
    )
    .catch(() => {
      throw new Error(`pressing ${name} did not pick it`)
    })
}

/** The selector of a categories row's "Tax class" menu. */
async function classSelectIn(row) {
  return `[data-position="${await row.evaluate((element) => element.getAttribute('data-position'))}"] [data-testid="category-class"]`
}

/** Picks a role in a categories row's menu of roles and checks it shows as a chip. */
async function chooseRole(page, press, row, role) {
  const trigger = await row.$('[data-testid="category-roles"]')
  if (trigger === null) throw new Error('no roles menu in the row')
  await trigger.evaluate((element) => element.scrollIntoView({ block: 'center', inline: 'center' }))
  await delay(150)
  await press(trigger)
  const option = await page
    .waitForFunction((wanted) => [...document.querySelectorAll('[role="option"]')].find((element) => element.textContent?.trim() === wanted) ?? null, { timeout: 5_000 }, role)
    .catch(() => {
      throw new Error(`the roles menu offers no "${role}"`)
    })
  await press(option.asElement())
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => !document.querySelector('[role="listbox"]'), { timeout: 5_000 })
  const chips = await trigger.evaluate((element) => element.textContent?.trim() ?? '')
  if (chips !== role) throw new Error(`the roles menu shows "${chips}" after picking ${role}`)
}

/**
 * Categories: add stationery on the page that adds a category, counted as a deductible cost, which leads back to Sorting with
 * its row in the table, give it a colour
 * from the pop-up, a label on a tab without the column, representation, which sets its VAT and locks
 * it, and a role, delete it, and Undo the delete.
 */
export function categoryFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const said = words.settings.categories
  return async (page, { press, shoot: shootAs }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await pressSelector(page, press, '[data-testid="add-category"]')
    await page.waitForSelector('[data-testid="company-category-edit-page"] [data-testid="company-category-slug"]', { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error('Add category opened no page to add one')
    })
    if (!page.url().includes('#/company/category/new')) throw new Error(`Add category opened ${page.url()}, not the page that adds one`)
    await fill(page, 'company-category-slug', 'stationery')
    await fill(page, 'company-category-family', 'operating')
    await delay(200)
    await shoot('categories-draft')
    await chooseStartingWith(page, press, '[data-testid="company-category-class"]', words.classes.deductibleCost)
    await shoot('categories-class')
    await pressSelector(page, press, '[data-testid="company-category-save"]')
    await toast(page, said.saved)
    await page
      .waitForFunction(() => window.location.hash.startsWith('#/company/sorting'), { timeout: 10_000 })
      .catch(() => {
        throw new Error(`saving a new category left the page on ${page.url()}, not Sorting`)
      })
    await rowNamed(page, '[data-testid="category-row"]', 'stationery')
    await shoot('categories-saved')
    await dismissToasts(page)

    await pickCategoryColour(page, press, await rowNamed(page, '[data-testid="category-row"]', 'stationery'), words, words.swatches.blue)
    const warning = await page.$eval('[data-testid="colour-swatch-warning"]', (element) => element.textContent?.trim() ?? '')
    const others = new Intl.ListFormat(words.locale, { type: 'conjunction' }).format([words.categoryName('travel'), words.categoryName('software-subscriptions')])
    if (warning !== said.colourLooksLike(others)) throw new Error(`the colour pop-up warns "${warning}"`)
    await shoot('categories-colour')
    await page.keyboard.press('Escape')
    await page.waitForFunction(() => !document.querySelector('[data-testid="colour-swatch-picker"]'), { timeout: 5_000 })
    await pressSelector(page, press, '[data-testid="save-categories"]')
    await toast(page, said.saved)
    await growsWithPage(page, '[data-testid="categories-editor"]', '[data-testid="company-categories"]')

    const named = await rowNamed(page, '[data-testid="category-row"]', 'stationery')
    await setField(await fieldIn(named, said.columns.label), 'Paper and pens')
    await saveInReach(page, shoot, 'with a label typed while the saved toast shows')
    await dismissToasts(page)
    await chooseStartingWith(page, press, await classSelectIn(named), fragmentsAround(words.classes.representation(PLACEHOLDER))[0])
    const vat = await named.$('[data-testid="category-vat"]')
    const locked = await vat.evaluate((element) => ({ disabled: element.hasAttribute('disabled') || element.getAttribute('data-disabled') !== null, shown: element.textContent?.trim() ?? '' }))
    if (!locked.disabled || locked.shown !== said.vatTreatments.representation) throw new Error(`representation leaves the VAT select ${locked.disabled ? 'locked' : 'open'} at "${locked.shown}"`)
    await shoot('categories-class-vat-locked')
    await pressSelector(page, press, `${(await classSelectIn(named)).split(' ')[0]} [aria-label="${said.columns.bucket}"]`)
    const buckets = await page.$$eval('[role="option"]', (options) => options.map((option) => option.textContent?.trim() ?? ''))
    if (buckets.join() !== said.bucketChoice('operating')) throw new Error(`the bucket menu of representation offers ${buckets.join(', ')}`)
    await page.keyboard.press('Escape')
    await page.waitForFunction(() => !document.querySelector('[role="listbox"]'), { timeout: 5_000 })
    await chooseStartingWith(page, press, await classSelectIn(named), fragmentsAround(words.classes.personalTransport(PLACEHOLDER, PLACEHOLDER))[0])
    const refused = await named.$$eval('.field-error', (errors) => errors.map((error) => error.textContent?.trim() ?? ''))
    if (!refused.some((error) => error.includes(said.vatTreatments['car-50'])) || (await page.$eval('[data-testid="save-categories"]', (button) => !button.disabled))) {
      throw new Error(`personal transport with representation VAT shows ${refused.join(' | ') || 'no error'} and leaves Save open`)
    }
    await shoot('categories-class-vat-error')
    await chooseStartingWith(page, press, await classSelectIn(named), fragmentsAround(words.classes.representation(PLACEHOLDER))[0])
    await chooseRole(page, press, named, 'watched')
    await shoot('categories-label-and-role')
    await pressSelector(page, press, '[data-testid="save-categories"]')
    await toast(page, said.saved)
    await dismissToasts(page)

    const row = await rowNamed(page, '[data-testid="category-row"]', 'stationery')
    await press(await row.$('[data-testid="remove-category"]'))
    await pressSelector(page, press, '[data-testid="save-categories"]')
    await toast(page, said.saved)
    await rowGone(page, '[data-testid="category-row"]', 'stationery')
    await undoIn(page, press, words)
    const back = await rowNamed(page, '[data-testid="category-row"]', 'stationery')
    const colour = await (await back.$('[data-testid="colour-swatch-button"]')).evaluate((button) => button.getAttribute('aria-label'))
    if (colour !== `${said.colourOf('Paper and pens')}: ${words.swatches.blue}`) throw new Error(`Undo brought stationery back as "${colour}"`)
    await dismissToasts(page)
  }
}

export const categoryFlow = categoryFlowIn('en')

/** Presses the category picker under `trigger` and picks the option that names `slug`. */
async function pickCategoryNamed(page, press, trigger, slug) {
  await pressSelector(page, press, trigger)
  const option = await page
    .waitForFunction((wanted) => [...document.querySelectorAll('[role="option"]')].find((element) => element.textContent?.includes(wanted)) ?? null, { timeout: 5_000 }, slug)
    .catch(() => {
      throw new Error(`the picker offers no category ${slug}`)
    })
  await option.asElement().evaluate((element) => element.scrollIntoView({ block: 'center' }))
  await press(option.asElement())
  await page.waitForFunction(() => !document.querySelector('[role="listbox"]'), { timeout: 5_000 })
  await delay(300)
}

/**
 * On Sorting, Categories of the books with the `category-move` plan rows: the bin of a category in use opens the move dialog. It
 * shows nothing picked, a target in the same bucket with what moves, a target in another bucket with the warning, and the save
 * lands with a toast and Undo. AI services into software subscriptions says its plan row joins the one already there, and the
 * save lands. Travel, which a plan row the plan tab cannot read still names, gets the warning with a button to Year, Plan and
 * Close only, the bin of a category in use waits while the table has unsaved edits, and the button opens Year on its Plan tab.
 */
export function categoryMoveFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const said = words.settings.categories
  const moved = said.moveAndDelete
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    const dialog = '[role="dialog"] [data-testid="category-move"]'
    const openMove = async (slug) => {
      const row = await rowNamed(page, '[data-testid="category-row"]', slug)
      await row.evaluate((element) => element.scrollIntoView({ block: 'center' }))
      await delay(200)
      await press(await row.$('[data-testid="remove-category"]'))
    }

    await openMove('bank-fees')
    await page.waitForSelector(dialog, { visible: true, timeout: 10_000 })
    await delay(300)
    await inspect?.('category move, nothing picked')
    await shoot('category-move')

    await pickCategoryNamed(page, press, '[data-testid="category-move-into"]', 'software-subscriptions')
    await elementSays(page, dialog, [fragmentsAround(moved.moves(PLACEHOLDER))[0]], 'the move dialog does not say what moves')
    if ((await page.$('[data-testid="category-move-buckets"]')) !== null) throw new Error('a target in the same bucket shows the bucket warning')
    await inspect?.('category move, same bucket')
    await shoot('category-move-picked')

    await pickCategoryNamed(page, press, '[data-testid="category-move-into"]', 'internal-transfer')
    await page.waitForSelector('[data-testid="category-move-buckets"]', { visible: true, timeout: 5_000 })
    await inspect?.('category move, other bucket')
    await shoot('category-move-buckets')

    await pickCategoryNamed(page, press, '[data-testid="category-move-into"]', 'software-subscriptions')
    await pressSelector(page, press, '[data-testid="confirm-category-move"]')
    await dialogGone(page, '[data-testid="category-move"]')
    await page.waitForFunction(
      (selector, start) => [...document.querySelectorAll(`${selector} [data-slot="title"]`)].some((element) => element.textContent?.trim().startsWith(start)),
      { timeout: 10_000 },
      TOAST,
      moved.deleted('', '').slice(0, 7),
    )
    await delay(400)
    await shoot('category-moved')
    await rowGone(page, '[data-testid="category-row"]', 'bank-fees')
    await undoIn(page, press, words)
    await rowNamed(page, '[data-testid="category-row"]', 'bank-fees')
    await shoot('category-move-undone')
    await dismissToasts(page)

    await openMove('ai-services')
    await page.waitForSelector(dialog, { visible: true, timeout: 10_000 })
    await pickCategoryNamed(page, press, '[data-testid="category-move-into"]', 'software-subscriptions')
    await elementSays(page, '[data-testid="category-move-joined"]', [words.pack.categoryNaming.planRowsJoined(1).one], 'the move dialog does not say the plan row joins the one already there')
    await delay(300)
    await inspect?.('category move, plan row joins')
    await shoot('category-move-joined')
    await pressSelector(page, press, '[data-testid="confirm-category-move"]')
    await dialogGone(page, '[data-testid="category-move"]')
    await rowGone(page, '[data-testid="category-row"]', 'ai-services')
    await undoIn(page, press, words)
    await rowNamed(page, '[data-testid="category-row"]', 'ai-services')
    await dismissToasts(page)

    await openMove('travel')
    await page.waitForSelector('[role="dialog"] [data-testid="category-move-kept"]', { visible: true, timeout: 10_000 })
    await elementSays(page, '[data-testid="category-move-fix-on"]', [words.pack.links.yearPlan], 'the blocked move does not link the screen that fixes the plan row')
    if ((await page.$('[data-testid="confirm-category-move"]')) !== null || (await page.$('[data-testid="category-move-into"]')) !== null)
      throw new Error('the blocked move dialog still offers a move')
    await delay(300)
    await inspect?.('category move, blocked')
    await shoot('category-move-blocked')
    await pressButton(page, press, '[role="dialog"] button', moved.close)
    await dialogGone(page, '[data-testid="category-move-kept"]')

    const named = await rowNamed(page, '[data-testid="category-row"]', 'telecom')
    await setField(await fieldIn(named, said.columns.label), 'Phone and internet')
    const bin = await (await rowNamed(page, '[data-testid="category-row"]', 'bank-fees')).$('[data-testid="remove-category"]')
    const waits = await bin.evaluate((button) => button.hasAttribute('disabled') || button.getAttribute('data-disabled') !== null)
    if (!waits) throw new Error('the bin of a category in use stays on while the table has unsaved edits')
    await pressButton(page, press, 'button', said.discard)

    await openMove('travel')
    await pressSelector(page, press, '[role="dialog"] [data-testid="category-move-fix-on"]')
    await page
      .waitForFunction(() => location.hash.startsWith('#/company/year') && location.hash.includes('tab=plan') && !document.querySelector('[role="dialog"]'), { timeout: 10_000 })
      .catch(() => {
        throw new Error('the blocked move’s link does not open Year on its Plan tab with the dialog closed')
      })
  }
}

export const categoryMoveFlow = categoryMoveFlowIn('en')

/** On a phone, the rule editor opened from a review row shows the box that says Save files the rows it settles. */
export function ruleWaitingFlowIn(language) {
  return async (page, { press, shoot: shootAs }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await press(await queueRow(page, 'GADGET CORNER'))
    await pressSelector(page, press, '[data-testid="make-rule"]')
    await shootAt(page, shoot, '[data-testid="rule-files-waiting"]', 'rule-waiting')
  }
}

/** The names of the categories rows on screen, in their order. */
function categoriesShown(page) {
  return page.$$eval('[data-testid="category-row"]', (rows) => rows.map((row) => row.querySelector('input')?.value ?? ''))
}

async function categoriesShow(page, wanted, why) {
  await page
    .waitForFunction(
      (names) => JSON.stringify([...document.querySelectorAll('[data-testid="category-row"]')].map((row) => row.querySelector('input')?.value ?? '')) === JSON.stringify(names),
      { timeout: 5_000 },
      wanted,
    )
    .catch(async () => {
      throw new Error(`${why}: the table shows ${(await categoriesShown(page)).join(', ')}`)
    })
}

async function categoryCountSays(page, wanted) {
  await page
    .waitForFunction((text) => document.querySelector('[data-testid="category-count"]')?.textContent?.trim() === text, { timeout: 5_000 }, wanted)
    .catch(async () => {
      throw new Error(`the count says "${await page.$eval('[data-testid="category-count"]', (element) => element.textContent?.trim())}", not "${wanted}"`)
    })
}

/**
 * Waits for the count of `shown` of `total` categories. A Croatian count picks the plural of its
 * last word by the rules of the language a script runs in, which is English, so in Croatian only
 * the words before it are compared.
 */
async function categoryCountShows(page, words, shown, total) {
  const said = words.settings.categories.shownOf(shown, total)
  if (words.locale === 'en-GB') return categoryCountSays(page, said)
  const start = said.slice(0, said.lastIndexOf(' ') + 1)
  await page
    .waitForFunction((text) => document.querySelector('[data-testid="category-count"]')?.textContent?.trim().startsWith(text), { timeout: 5_000 }, start)
    .catch(async () => {
      throw new Error(`the count says "${await page.$eval('[data-testid="category-count"]', (element) => element.textContent?.trim())}", not "${start}…"`)
    })
}

/** Picks a choice of one of the categories filters, such as `category-bucket-filter`, from the sheet behind the Filters button on a phone. */
async function filterCategories(page, press, words, filter, choice) {
  const sheet = await page.$('[data-testid="open-category-filters"]')
  if (sheet !== null) {
    await press(sheet)
    await page.waitForSelector(`[role="dialog"] [data-testid="${filter}"]`, { visible: true, timeout: 5_000 })
    await delay(400)
  }
  await choose(page, press, await page.$(`[data-testid="${filter}"]`), choice)
  if (sheet !== null) {
    const close = await page.waitForFunction(
      (label) => [...document.querySelectorAll('[role="dialog"] button')].find((button) => button.textContent?.trim() === label) ?? null,
      {},
      words.settings.categories.show,
    )
    await press(close.asElement())
    await page.waitForFunction(() => !document.querySelector('[role="dialog"]'), { timeout: 5_000 })
    await delay(300)
  }
}

async function sortDirection(page, sortLabel) {
  return page.$eval(`th:has(> button[aria-label="${sortLabel}"])`, (header) => header.getAttribute('aria-sort'))
}

/**
 * Categories, found and sorted: a search with its count, the categories of one tax class picked by its name, the taxes bucket sorted by name with a
 * press and then the keyboard, and an edit while filtered and sorted by family. The row stays in
 * place while it is typed in, stays in view with its error once its new bucket leaves the filter,
 * leaves the list once saved and comes back with Undo.
 */
export function categoryFiltersFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const said = words.settings.categories
  const all = countedIn(words, said.count(33), 33)
  const byCategory = words.sortBy(said.columns.category)
  return async (page, { press, shoot: shootAs }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await page.waitForSelector('input[data-testid="category-search"]', { visible: true })
    await categoryCountSays(page, all)
    await setField(await page.$('input[data-testid="category-search"]'), 'reimbursement')
    await categoriesShow(page, ['reimbursement-to-owner', 'reimbursement-from-owner'], 'a search for reimbursement')
    await categoryCountShows(page, words, 2, 33)
    await shoot('categories-search')
    await pressSelector(page, press, '[data-testid="category-filters"] [data-testid="search-clear"]')
    await categoryCountSays(page, all)

    await filterCategories(page, press, words, 'category-class-filter', words.classes.revenue)
    const classesShown = await page.$$eval('[data-testid="category-row"] [data-testid="category-class"]', (selects) => selects.map((select) => select.textContent?.trim() ?? ''))
    if (classesShown.length === 0 || classesShown.length === 33 || classesShown.some((name) => name !== words.classes.revenue)) {
      throw new Error(`the tax class filter for "${words.classes.revenue}" shows the classes ${classesShown.join(', ')}`)
    }
    await categoryCountShows(page, words, classesShown.length, 33)
    await shoot('categories-tax-class')
    await pressSelector(page, press, '[data-testid="clear-category-filters"]')
    await categoryCountSays(page, all)

    await filterCategories(page, press, words, 'category-bucket-filter', words.settings.categories.bucketChoice('taxes'))
    await categoriesShow(page, ['tax-refund', 'payroll-contributions', 'payroll-tax', 'corporate-income-tax', 'dividend-tax'], 'the taxes bucket in the tab order')
    await categoryCountShows(page, words, 5, 33)
    await pressSelector(page, press, `button[aria-label="${byCategory}"]`)
    await categoriesShow(page, ['corporate-income-tax', 'dividend-tax', 'payroll-contributions', 'payroll-tax', 'tax-refund'], 'a press on Category')
    if ((await sortDirection(page, byCategory)) !== 'ascending') throw new Error('the Category header does not say it sorts ascending')
    await page.focus(`button[aria-label="${byCategory}"]`)
    await page.keyboard.press('Enter')
    await categoriesShow(page, ['tax-refund', 'payroll-tax', 'payroll-contributions', 'dividend-tax', 'corporate-income-tax'], 'Enter on Category')
    if ((await sortDirection(page, byCategory)) !== 'descending') throw new Error('the Category header does not say it sorts descending')
    await shoot('categories-sorted')
    await page.keyboard.press('Space')
    await categoriesShow(page, ['tax-refund', 'payroll-contributions', 'payroll-tax', 'corporate-income-tax', 'dividend-tax'], 'a third press on Category')
    if ((await sortDirection(page, byCategory)) !== null) throw new Error('the Category header still says it sorts')

    const byFamily = words.sortBy(said.columns.family)
    await pressSelector(page, press, `button[aria-label="${byFamily}"]`)
    const order = ['tax-refund', 'payroll-contributions', 'payroll-tax', 'corporate-income-tax', 'dividend-tax']
    await categoriesShow(page, order, 'a press on Family')
    // The dividend tax's class sits in owner pay or taxes, so the row can leave the taxes filter without another class.
    const moved = 'dividend-tax'
    const row = await rowNamed(page, '[data-testid="category-row"]', moved)
    await setField(await fieldIn(row, said.columns.family), '')
    await page
      .waitForFunction(
        (required, at) => [...document.querySelectorAll('[data-testid="category-row"]')][at]?.querySelector('.field-error')?.textContent?.trim() === required,
        { timeout: 5_000 },
        words.editorFields.required,
        order.indexOf(moved),
      )
      .catch(() => {
        throw new Error('a blank family shows no error while the table is filtered and sorted')
      })
    if (!(await page.$eval('[data-testid="save-categories"]', (button) => button.disabled))) throw new Error('Save is on while a row is in error')
    await setField(await fieldIn(row, said.columns.family), 'zz-payouts')
    await delay(200)
    await categoriesShow(page, order, 'typing a family that sorts last')
    await choose(page, press, await row.$(`[aria-label="${said.columns.bucket}"]`), said.bucketChoice('owner-pay'))
    await categoriesShow(page, order, 'a new bucket outside the filter')
    await page
      .waitForFunction((kept) => document.querySelector('[data-testid="category-kept"]')?.textContent?.trim() === kept, { timeout: 5_000 }, countedIn(words, said.kept(1), 1))
      .catch(() => {
        throw new Error('the count does not say a row shows only for its unsaved change')
      })
    await shoot('categories-edit-filtered')

    await pressSelector(page, press, '[data-testid="save-categories"]')
    await toast(page, said.saved)
    await categoriesShow(page, ['tax-refund', 'payroll-contributions', 'payroll-tax', 'corporate-income-tax'], 'dividend-tax saved in the owner-pay bucket')
    await undoIn(page, press, words)
    await categoriesShow(page, order, 'Undo of the save')
    if ((await sortDirection(page, byFamily)) !== 'ascending') throw new Error('the sort by family did not outlast the save')
    await dismissToasts(page)
    await pressSelector(page, press, '[data-testid="clear-category-filters"]')
    await categoryCountSays(page, all)
  }
}

export const categoryFiltersFlow = categoryFiltersFlowIn('en')

function coverageGroupShown(page, name, shown) {
  return page
    .waitForFunction(
      (wanted, present) => [...document.querySelectorAll('[data-testid="coverage-gap"]')].some((group) => group.textContent?.includes(wanted)) === present,
      { timeout: 10_000 },
      name,
      shown,
    )
    .catch(() => {
      throw new Error(shown ? `${name} is not listed among the rows no rule settles` : `${name} is still listed among the rows no rule settles`)
    })
}

/**
 * Sorting, Rules: a group no rule settles, whose name opens its counterparty's page, is dismissed, found under the dismissed
 * suggestions and restored, and Undo takes the restore back.
 */
export function dismissFlowIn(language) {
  const words = SCREEN_WORDS[language]
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await openCard(page, press, 'rule-coverage')
    await coverageGroupShown(page, 'Laptop Store', true)
    const group = await page.evaluateHandle(() => [...document.querySelectorAll('[data-testid="coverage-gap"]')].find((row) => row.textContent?.includes('Laptop Store')))
    const counterpartyPage = await group
      .asElement()
      .$eval('[data-testid="coverage-counterparty"]', (name) => name.closest('a')?.getAttribute('href') ?? '')
      .catch(() => '')
    if (!counterpartyPage.includes('/company/counterparty?')) throw new Error(`Laptop Store's coverage group opens ${counterpartyPage || 'nothing'}, not its counterparty's page`)
    const dismiss = await group.asElement().$('[data-testid="coverage-dismiss"]')
    await dismiss.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await delay(200)
    await press(dismiss)
    await delay(400)
    await toast(page, words.rules.suggestions.dismissed('Laptop Store'))
    await coverageGroupShown(page, 'Laptop Store', false)
    await dismissToasts(page)
    await openCard(page, press, 'dismissed-suggestions')
    await page
      .waitForFunction(() => document.querySelector('[data-testid="dismissed-suggestion"]')?.textContent?.includes('Laptop Store') ?? false, { timeout: 10_000 })
      .catch(() => {
        throw new Error('the dismissed group is not under the dismissed suggestions')
      })
    await inspect?.('dismissed suggestions')
    await shoot('dismissed-suggestions')
    await pressSelector(page, press, '[data-testid="restore-suggestion"]')
    await toast(page, words.rules.suggestions.restored)
    await coverageGroupShown(page, 'Laptop Store', true)
    await undoIn(page, press, words)
    await coverageGroupShown(page, 'Laptop Store', false)
    await shoot('dismiss-undone')
    await dismissToasts(page)
  }
}

export const dismissFlow = dismissFlowIn('en')

/** Waits until Categories to sort shows the button with this test id, as `shown` asks, and brings a shown one to the middle. */
async function toSortButtonShown(page, testId, shown) {
  const selector = `[data-testid="categories-to-sort"] [data-testid="${testId}"]`
  await page
    .waitForFunction((wanted, present) => (document.querySelector(wanted) !== null) === present, { timeout: 10_000 }, selector, shown)
    .catch(() => {
      throw new Error(shown ? `Categories to sort has no ${testId}` : `Categories to sort still has ${testId}`)
    })
  if (!shown) return
  await page.$eval(selector, (element) => element.scrollIntoView({ block: 'center' }))
  await delay(200)
}

/** Scrolls to the top of the categories table, shoots it, and fails unless its Save sits inside the window above the toasts. */
async function saveInReach(page, shoot, when) {
  await shootAt(page, shoot, '[data-testid="categories-frame"]', 'categories-save-in-reach', { block: 'start' })
  const save = await page.$eval('[data-testid="save-categories"]', (button) => {
    const box = button.getBoundingClientRect()
    const toastRoom = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--toast-room')) || 0
    return { top: box.top, bottom: box.bottom, floor: window.innerHeight - toastRoom }
  })
  if (save.top < 0 || save.bottom > save.floor + 1) {
    throw new Error(`${when}, Save sits at ${Math.round(save.top)} to ${Math.round(save.bottom)} px, outside the window above the toasts, which ends at ${Math.round(save.floor)} px`)
  }
}

/** Presses Show all under the open lines of Categories to sort when they run past their first ten, so the line to act on shows. */
async function everyLineToSortShown(page, press) {
  const showAll = '[data-testid="categories-to-sort"] [data-testid="open-to-sort"] [data-testid="show-all"][aria-expanded="false"]'
  if ((await page.$(showAll)) !== null) await pressSelector(page, press, showAll)
}

/** Fails unless a dismissed line's Restore shows under Dismissed on Categories to sort without Show all pressed there, however long the open lines run. */
async function restoreUnderDismissed(page, testId) {
  const section = '[data-testid="categories-to-sort"] [data-testid="dismissed-to-sort"]'
  await page
    .waitForFunction((css, wanted) => document.querySelector(`${css} [data-testid="${wanted}"]`) !== null, { timeout: 10_000 }, section, testId)
    .catch(() => {
      throw new Error(`Categories to sort has no ${testId} under Dismissed`)
    })
  if ((await page.$(`${section} [data-testid="show-all"][aria-expanded="true"]`)) !== null) throw new Error('Dismissed on Categories to sort was expanded before its Restore showed')
  await page.$eval(`${section} [data-testid="${testId}"]`, (element) => element.scrollIntoView({ block: 'center' }))
  await delay(200)
}

/**
 * Sorting in books that keep interest on the other income class: dismiss the suggested class in Categories to
 * sort, find it under Dismissed with Restore, restore it, and Undo the restore.
 */
export function newerClassFlowIn(language) {
  const words = SCREEN_WORDS[language]
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await openCard(page, press, 'categories-to-sort')
    await everyLineToSortShown(page, press)
    await toSortButtonShown(page, 'dismiss-newer-class', true)
    await inspect?.('the suggested class with Dismiss')
    await shoot('newer-class-suggested')
    await pressSelector(page, press, '[data-testid="categories-to-sort"] [data-testid="dismiss-newer-class"]')
    await toastMatching(page, new RegExp(words.categoriesToSort.dismissedToast('.+')))
    await toSortButtonShown(page, 'dismiss-newer-class', false)
    await restoreUnderDismissed(page, 'restore-newer-class')
    await dismissToasts(page)
    await inspect?.('the dismissed class with Restore')
    await shoot('newer-class-dismissed')
    await pressSelector(page, press, '[data-testid="categories-to-sort"] [data-testid="restore-newer-class"]')
    await toast(page, words.categoriesToSort.restored)
    await toSortButtonShown(page, 'dismiss-newer-class', true)
    await undoIn(page, press, words)
    await toSortButtonShown(page, 'restore-newer-class', true)
    await shoot('newer-class-restore-undone')
    await dismissToasts(page)
  }
}

export const newerClassFlow = newerClassFlowIn('en')

/**
 * Sorting in books from before late payment interest: Add puts the category and its rules in with one Undo, then
 * Dismiss moves the offer under Dismissed, Restore shows it again and Undo takes the restore back.
 */
export function missingCategoryFlowIn(language) {
  const words = SCREEN_WORDS[language]
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    const offer = '[data-testid="categories-to-sort"] [data-testid="add-missing-category"]'
    await openCard(page, press, 'categories-to-sort')
    await toSortButtonShown(page, 'add-missing-category', true)
    await growsWithPage(page, '[data-testid="problem-list"]', '[data-testid="categories-to-sort"]')
    await inspect?.('a missing starting category with Add and Dismiss')
    await shoot('missing-category-offered')
    await everyLineToSortShown(page, press)
    const offers = await page.$$eval(offer, (buttons) => buttons.length)
    await pressSelector(page, press, offer)
    await toastMatching(page, new RegExp(words.categoriesToSort.added('.+')))
    await page
      .waitForFunction((css, before) => document.querySelectorAll(css).length === before - 1, { timeout: 10_000 }, offer, offers)
      .catch(() => {
        throw new Error('Add left the offer on Categories to sort')
      })
    await undoIn(page, press, words)
    await page
      .waitForFunction((css, before) => document.querySelectorAll(css).length === before, { timeout: 10_000 }, offer, offers)
      .catch(() => {
        throw new Error('Undo did not bring the offer back')
      })
    await dismissToasts(page)
    await pressSelector(page, press, '[data-testid="categories-to-sort"] [data-testid="dismiss-missing-category"]')
    await toastMatching(page, new RegExp(words.categoriesToSort.dismissedToast('.+')))
    await restoreUnderDismissed(page, 'restore-missing-category')
    await dismissToasts(page)
    await inspect?.('the dismissed offer with Restore')
    await shoot('missing-category-dismissed')
    await pressSelector(page, press, '[data-testid="categories-to-sort"] [data-testid="restore-missing-category"]')
    await toast(page, words.categoriesToSort.restored)
    await toSortButtonShown(page, 'restore-missing-category', false)
    await undoIn(page, press, words)
    await toSortButtonShown(page, 'restore-missing-category', true)
    await dismissToasts(page)
  }
}

/** Waits until Categories to sort's subtitle reads `subtitle`, and with `open` false until no open line shows either. */
async function toSortSubtitleReads(page, subtitle, open, when) {
  await page
    .waitForFunction(
      (wanted, opened) => {
        const card = document.querySelector('[data-testid="categories-to-sort"]')
        return card?.querySelector(':scope > header .type-caption')?.textContent?.trim() === wanted && (opened || card.querySelector('[data-testid="open-to-sort"]') === null)
      },
      { timeout: 10_000 },
      subtitle,
      open,
    )
    .catch(async () => {
      const said = await page.evaluate(() => document.querySelector('[data-testid="categories-to-sort"] > header .type-caption')?.textContent?.trim() ?? 'nothing')
      throw new Error(`${when}, Categories to sort's subtitle does not read "${subtitle}"${open ? '' : ' with no open line'}, it reads "${said}"`)
    })
}

/**
 * Sorting in books where every suggestion on Categories to sort is dismissed: the subtitle says nothing is left to sort, Restore
 * brings an offer back with the subtitle that says each line needs something done, and Undo takes the restore back.
 */
export function onlyDismissedFlowIn(language) {
  const words = SCREEN_WORDS[language]
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await openCard(page, press, 'categories-to-sort')
    await toSortSubtitleReads(page, words.categoriesToSort.onlyDismissed, false, 'With only dismissed suggestions')
    await restoreUnderDismissed(page, 'restore-missing-category')
    await growsWithPage(page, '[data-testid="dismissed-to-sort"] [data-testid="problem-list"]', '[data-testid="categories-to-sort"]')
    await inspect?.('only dismissed suggestions with Restore')
    await shootAt(page, shoot, '[data-testid="categories-to-sort"] > header', 'categories-only-dismissed')
    await pressSelector(page, press, '[data-testid="categories-to-sort"] [data-testid="restore-missing-category"]')
    await toast(page, words.categoriesToSort.restored)
    await toSortSubtitleReads(page, words.categoriesToSort.help, true, 'After Restore')
    await toSortButtonShown(page, 'add-missing-category', true)
    await shootAt(page, shoot, '[data-testid="categories-to-sort"] > header', 'categories-only-dismissed-restored')
    await undoIn(page, press, words)
    await toSortSubtitleReads(page, words.categoriesToSort.onlyDismissed, false, 'After Undo of the restore')
    await dismissToasts(page)
  }
}

async function ruleGone(page, id) {
  await page
    .waitForFunction(
      (selector, everyRule, wanted) => {
        document.querySelector(everyRule)?.click()
        return document.querySelector(everyRule) === null && ![...document.querySelectorAll(selector)].some((row) => row.querySelector('.identifier')?.textContent?.trim() === wanted)
      },
      { timeout: 10_000 },
      RULE_ROW,
      EVERY_RULE,
      id,
    )
    .catch(() => {
      throw new Error(`the rule ${id} is still on the rules tab`)
    })
}

/** Waits until the rule's note on the rules tab reads `note`, blank for none. */
async function ruleNoteReads(page, id, note, when) {
  await page
    .waitForFunction(
      (selector, everyRule, wanted, text) => {
        document.querySelector(everyRule)?.click()
        const row = [...document.querySelectorAll(selector)].find((candidate) => candidate.querySelector('.identifier')?.textContent?.trim() === wanted)
        return row !== undefined && (row.querySelector('[data-testid="rule-note"]')?.textContent?.trim() ?? '') === text
      },
      { timeout: 10_000 },
      RULE_ROW,
      EVERY_RULE,
      id,
      note,
    )
    .catch(() => {
      throw new Error(`${when}, the note of ${id} on the rules tab does not read "${note}"`)
    })
}

/** Ticks the back-test's "I have looked at these rows" inside `within` when the change needs it. */
async function acceptBacktest(page, press, within = '') {
  await page.waitForSelector(`${within} [data-testid="rule-backtest"]`, { visible: true, timeout: 10_000 })
  await delay(300)
  const accept = await page.$(`${within} [data-testid="accept-backtest"][role="checkbox"], ${within} [data-testid="accept-backtest"] [role="checkbox"]`)
  if (accept === null) return
  await accept.evaluate((element) => element.scrollIntoView({ block: 'center' }))
  await delay(200)
  await press(accept)
}

/**
 * On Sorting, Rules: a rule's note changed on its edit page, the toast with Undo on the rule's page it goes back to, and Undo
 * putting the note back. Then the same rule deleted from its edit page after the back-test of taking it off, the Rules tab
 * without it, and Undo bringing it back.
 */
export function rulesEditorFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const id = 'merchant-airline'
  const edited = words.ruleChanges.edited(id, ['note'], words.ruleChanges.renumbered(0))
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    const added = 'Checked in the editor.'
    await ruleNoteReads(page, id, '', 'before the flow')

    await editRule(page, press, id)
    const note = await page.waitForSelector('[data-testid="rule-form"] textarea', { visible: true })
    await note.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await press(note)
    await page.keyboard.type(added)
    await acceptBacktest(page, press)
    await pressSelector(page, press, '[data-testid="company-rule-form-save"]')
    await page.waitForSelector('[data-testid="company-rule-page"] [data-testid="company-rule-details"]', { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error("Save on the rule's edit page does not go back to its page")
    })
    await toast(page, edited)
    await elementSays(page, '[data-testid="company-rule-details"]', [added], "the rule's page does not show its new note")
    await inspect?.("the rule's page after its note changed")
    await shoot('rule-edited')
    await undoIn(page, press, words)
    await goTo(page, '#/company/sorting?tab=rules', words.companySorting)
    await ruleNoteReads(page, id, '', 'after Undo')
    await dismissToasts(page)

    await editRule(page, press, id)
    await pressSelector(page, press, '[data-testid="delete-rule"]')
    await page.waitForSelector('[role="dialog"] [data-testid="save-rules-change"]', { visible: true, timeout: 10_000 })
    await acceptBacktest(page, press, '[role="dialog"]')
    const dialogRows = await page.$$eval('[role="dialog"] [data-testid="backtest-row"]', (rows) => rows.map((row) => row.querySelector('a') !== null))
    if (dialogRows.some((opens) => opens)) throw new Error("a row of the dialog's back-test opens a page, which would drop the change it holds")
    await inspect?.('rule delete back-test')
    await shoot('rule-delete')
    await pressSelector(page, press, '[role="dialog"] [data-testid="save-rules-change"]')
    await page.waitForFunction(() => !document.querySelector('[role="dialog"]'), { timeout: 10_000 })
    await toast(page, words.ruleChanges.deleted(id))
    await ruleGone(page, id)
    await undoIn(page, press, words)
    await ruleNoteReads(page, id, '', 'after Undo of the delete')
    await shoot('rule-deleted-undone')
    await dismissToasts(page)
  }
}

export const rulesEditorFlow = rulesEditorFlowIn('en')

/**
 * On Sorting, Rules: Berlin conference picked in a rule's Labels field, the change preview saying the rows it files
 * from now on take it while the rows it filed keep theirs, the label on the rule's row once saved, and Undo taking it off.
 */
export function ruleLabelsFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const id = 'merchant-airline'
  const label = 'Berlin conference'
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await editRule(page, press, id)
    const field = await page.waitForSelector('[data-testid="rule-labels"] [data-testid="labels-select"]', { visible: true, timeout: 10_000 })
    await pickLabel(page, press, field, label, false, '[data-testid="company-rule-edit-page"] [data-testid="rule-editor"]')
    await inspect?.('the label a rule gains in its preview')
    await shootAt(page, shoot, '[data-testid="rule-labels-gained"]', 'rule-label-preview')
    await acceptBacktest(page, press)
    await pressSelector(page, press, '[data-testid="company-rule-form-save"]')
    await toast(page, words.ruleChanges.edited(id, [words.ruleChanges.labelIds], words.ruleChanges.renumbered(0)))
    await elementSays(page, '[data-testid="company-rule-details"]', [label], `the page of ${id} does not name ${label}`)
    await goTo(page, '#/company/sorting?tab=rules', words.companySorting)
    const row = await ruleRowOf(page, id)
    await page
      .waitForFunction((ruleRow, wanted) => [...ruleRow.querySelectorAll('[data-testid="rule-label"]')].some((badge) => badge.textContent?.trim() === wanted), { timeout: 10_000 }, row, label)
      .catch(() => {
        throw new Error(`the rules tab shows no ${label} on ${id}`)
      })
    await inspect?.('the label on the rule')
    await shootAt(page, shoot, row, 'rule-label-saved')
    await undoIn(page, press, words)
    await page
      .waitForFunction(() => document.querySelector('[data-testid="rule-label"]') === null, { timeout: 10_000 })
      .catch(() => {
        throw new Error('Undo left the label on the rule')
      })
    await dismissToasts(page)
  }
}

/**
 * The category picker wherever it sits: on a queue row, searched down to the category with the longest name and slug,
 * on the page that adds a rule from that row and on its split page, and in the dialog that changes a settled row's category.
 */
export function categoryPickerFlowIn(language) {
  const words = SCREEN_WORDS[language]
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await press(await queueRow(page, 'GADGET CORNER'))
    await page.waitForSelector('[data-testid="recategorise-row"]', { visible: true, timeout: 5_000 })
    await pressSelector(page, press, '[data-testid="recategorise-row"]')
    await page.waitForSelector('[role="listbox"]', { visible: true, timeout: 5_000 })
    await page.keyboard.type('benefits')
    await page
      .waitForFunction(() => document.querySelectorAll('[role="option"]').length === 1, { timeout: 5_000 })
      .catch(() => {
        throw new Error('searching the picker for benefits does not leave one category')
      })
    await delay(250)
    await inspect?.('the picker on the long category')
    await shoot('category-picker-long')
    await page.keyboard.press('Escape')
    await page.waitForFunction(() => !document.querySelector('[role="listbox"]'), { timeout: 5_000 })
    await lookAtEditPage(page, press, shoot, {
      opener: '[data-testid="make-rule"]',
      shown: '[data-testid="company-rule-edit-page"] [data-testid="rule-category"]',
      path: '/company/rule/new',
      testId: 'company-rule-form',
      name: 'category-picker-rule',
    })
    await press(await queueRow(page, 'GADGET CORNER'))
    await pressSelector(page, press, '[data-testid="split-row"]')
    await page.waitForSelector('[data-testid="split-form"] [data-testid="split-part-category"]', { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error("Split on a queue row opened no split page with the parts' categories")
    })
    await delay(400)
    await shoot('category-picker-split')
    await openEachMenuIn(page, press, '[data-testid="split-form"]')
    await pressSelector(page, press, '[data-testid="split-cancel"]')
    await dialogGone(page, '[data-testid="split-form"]')
    await goTo(page, '#/company/transactions?p=all&q=CODE%20HOST', words.transactions.title)
    await openChangeOfRow(page, press)
    await page.waitForSelector('[data-testid="change-category"]', { visible: true, timeout: 5_000 })
    await delay(400)
    await openEachMenuIn(page, press, '[data-testid="change-category"]')
    await page.keyboard.press('Escape')
    await dialogGone(page, '[data-testid="change-category"]')
  }
}

/**
 * On the fake Company books' Labels: Add a label opens its add page, where a blank or taken name is refused, a label is added and
 * its row opens its own page, which says no row carries it yet, and Edit there opens its edit page, which renames it. Berlin conference's row opens its page with the figure its row shows, its split
 * by category and by month, its costs listed once, and the five parts that carry it, a bank row among them opening its page,
 * whose label links back, the owner's repayment saying it counts in no line, and the cost the owner paid opening its own page.
 * Delete on Berlin's edit page, which says what it takes the label off, leaves for Labels with no not-found state between,
 * and Undo brings it back. An address that names no label says so.
 */
export function companyLabelsFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const labels = words.companyLabels
  const added = language === 'en' ? 'Trade fair' : 'Sajam'
  const renamed = language === 'en' ? 'Trade fair 2027' : 'Sajam 2027'
  const berlin = 'Berlin conference'
  const LABEL_PAGE = '[data-testid="company-label-page"]'
  const EDIT_PAGE = '[data-testid="company-label-edit-page"]'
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
      await page.waitForSelector('[data-testid="company-labels"]', { visible: true, timeout: 10_000 })
      const rows = await page.$$('[data-testid="company-label-open"]')
      const named = await Promise.all(rows.map((row) => row.evaluate((element) => element.textContent ?? '')))
      const row = rows[named.findIndex((text) => text.includes(name))]
      if (row === undefined) throw new Error(`Labels lists no ${name}`)
      return row
    }
    const openLabel = async (name) => {
      await press(await labelRow(name))
      await page.waitForSelector(`${LABEL_PAGE} [data-testid="company-label-edit"]`, { visible: true, timeout: 10_000 }).catch(() => {
        throw new Error(`the row of ${name} opened no page of the label`)
      })
      if (!page.url().includes('#/company/label?label=')) throw new Error(`the row of ${name} opened ${page.url()}, not the label's page`)
      await says(name, `the page of ${name} does not name it`)
      await delay(300)
    }
    const editLabel = async () => {
      await pressSelector(page, press, `${LABEL_PAGE} [data-testid="company-label-edit"]`)
      await page.waitForSelector(`${EDIT_PAGE} [data-testid="label-name"]`, { visible: true, timeout: 10_000 })
      if (!page.url().includes('#/company/label/edit?label=')) throw new Error(`Edit on a label's page opened ${page.url()}, not its edit page`)
      await delay(300)
    }
    const backToLabels = async () => {
      await pressSelector(page, press, `${LABEL_PAGE} [data-testid="details-back"]`)
      await page
        .waitForFunction(() => window.location.hash === '#/company/sorting?tab=labels', { timeout: 10_000 })
        .catch(() => {
          throw new Error("All labels on a label's page did not lead to the Labels tab")
        })
    }

    await page.waitForSelector('[data-testid="company-labels"]', { visible: true, timeout: 10_000 })
    await pressSelector(page, press, '[data-testid="company-label-add"]')
    await page.waitForSelector(`${EDIT_PAGE} [data-testid="label-name"]`, { visible: true, timeout: 10_000 })
    if (!page.url().includes('#/company/label/new')) throw new Error(`Add a label opened ${page.url()}, not the page that adds one`)
    await pressSelector(page, press, '[data-testid="label-save"]')
    await says(words.labelName.blank, 'the page that adds a label takes a blank name')
    await fill(page, 'label-name', berlin.toUpperCase())
    await pressSelector(page, press, '[data-testid="label-save"]')
    await says(words.labelName.taken, 'the page that adds a label takes the name of another label')
    await fill(page, 'label-name', added)
    await delay(300)
    await inspect?.('the page that adds a label')
    await shoot('company-label-new')
    await pressSelector(page, press, '[data-testid="label-save"]')
    await toast(page, labels.added)
    await dismissToasts(page)
    await openLabel(added)
    await page.waitForSelector(`${LABEL_PAGE} [data-testid="company-label-no-rows"]`, { visible: true, timeout: 5_000 }).catch(() => {
      throw new Error('the page of a label no row carries does not say so')
    })
    await editLabel()
    await fill(page, 'label-name', renamed)
    await pressSelector(page, press, '[data-testid="label-save"]')
    await toast(page, labels.saved)
    await dismissToasts(page)
    await says(renamed, "the label's page does not show its new name")
    await backToLabels()
    await labelRow(renamed)

    const listed = await (await labelRow(berlin)).evaluate((row) => row.querySelector('[data-amount]')?.dataset.amount ?? '')
    await openLabel(berlin)
    const figure = await page.$eval(`${LABEL_PAGE} [data-testid="company-label-figure"] [data-amount]`, (element) => element.dataset.amount).catch(() => null)
    if (figure !== listed) throw new Error(`${berlin}'s page shows ${figure} cents, its row on Labels ${listed}`)
    const categories = await page.$$(`${LABEL_PAGE} [data-testid="company-label-category"]`)
    if (categories.length !== 3) throw new Error(`${berlin}'s page splits its costs into ${categories.length} categories, not travel, representation and equipment`)
    const categoryPages = await page.$$eval(`${LABEL_PAGE} a[data-testid="company-label-category"]`, (links) => links.map((link) => link.getAttribute('href') ?? ''))
    if (categoryPages.length !== 3 || !categoryPages.every((target) => target.includes('/company/category?category=')))
      throw new Error(`${berlin}'s categories open ${categoryPages.join(', ')}, not their pages`)
    const months = await page.$$(`${LABEL_PAGE} [data-testid="company-label-month"]`)
    if (months.length < 2) throw new Error(`${berlin}'s page splits its costs into ${months.length} months`)
    const monthRows = await page.$$eval(`${LABEL_PAGE} a[data-testid="company-label-month"]`, (links) => links.map((link) => link.getAttribute('href') ?? ''))
    if (monthRows.length !== months.length || !monthRows.every((target) => target.includes('/company/transactions?') && target.includes('lb=')))
      throw new Error(`${berlin}'s months open ${monthRows.join(', ')}, not the label's rows of each month`)
    const rows = await page.$$(`${LABEL_PAGE} [data-testid="company-label-row-open"]`)
    if (rows.length !== 5) throw new Error(`${berlin}'s page lists ${rows.length} parts, not the five that carry it`)
    const inNoLine = await page.$$eval(`${LABEL_PAGE} [data-testid="company-label-row-open"]`, (shown, words) => shown.filter((row) => row.textContent?.includes(words)).length, labels.page.inNoLine)
    if (inNoLine !== 1) throw new Error(`${berlin}'s page marks ${inNoLine} parts as counting in no line, not the owner's repayment`)
    const advancePages = await page.$$eval(`${LABEL_PAGE} a[data-testid="company-label-row-open"]`, (links) =>
      links.map((link) => link.getAttribute('href') ?? '').filter((target) => target.includes('/company/advance?advance=')),
    )
    if (advancePages.length !== 1) throw new Error(`${berlin}'s page opens ${advancePages.length} pages of a cost the owner paid, not the one cost that carries it`)
    const facts = await page.$$eval(`${LABEL_PAGE} [data-testid="company-label-details"] dt`, (terms) => terms.map((term) => term.textContent?.trim() ?? ''))
    if (facts.length !== 2) throw new Error(`${berlin}'s details list ${facts.join(', ')}, repeating the costs its tile shows`)
    await inspect?.("a label's page")
    await shoot('company-label-page')

    const bistro = await page.waitForFunction(
      (selector) => [...document.querySelectorAll(selector)].find((row) => row.textContent?.includes('BISTRO HARBOUR')) ?? null,
      { timeout: 10_000 },
      `${LABEL_PAGE} [data-testid="company-label-row-open"]`,
    )
    await bistro.asElement().evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await press(bistro.asElement())
    await page.waitForSelector('[data-testid="company-transaction-page"] [data-testid="company-transaction-details"]', { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error("a row on the label's page opened no page of the row")
    })
    const targets = await page.$$eval('[data-testid="company-transaction-page"] a', (links) => links.map((link) => link.getAttribute('href') ?? ''))
    if (!targets.some((target) => target.includes('/company/label?label='))) throw new Error(`the row's page does not link its label's page: ${targets.join(', ')}`)
    await page.goBack()
    await page.waitForSelector(`${LABEL_PAGE} [data-testid="company-label-edit"]`, { visible: true, timeout: 10_000 })
    await delay(300)

    await page.evaluate(() => {
      window.kunaSawMissing = false
      new MutationObserver(() => {
        if (document.querySelector('[data-testid="details-missing"]') !== null) window.kunaSawMissing = true
      }).observe(document.body, { childList: true, subtree: true })
    })
    await editLabel()
    await inspect?.('the edit page of a label rows carry')
    await shoot('company-label-edit-carried')
    await pressSelector(page, press, '[data-testid="label-delete"]')
    await toast(page, labels.deleted)
    await page
      .waitForFunction(() => window.location.hash === '#/company/sorting?tab=labels', { timeout: 10_000 })
      .catch(() => {
        throw new Error(`deleting a label from its page left it on ${page.url()}, not Labels`)
      })
    if (await page.evaluate(() => window.kunaSawMissing)) throw new Error('deleting a label from its page showed that no such label exists before the page left')
    await undoIn(page, press, words)
    await labelRow(berlin).catch(() => {
      throw new Error('Undo did not bring the deleted label back')
    })
    await dismissToasts(page)
    await inspect?.('Labels after Undo')
    await shoot('company-labels-after-undo')

    await page.evaluate(() => (window.location.hash = '#/company/label?label=00000000-0000-4000-8000-000000000000'))
    await page.waitForSelector('[data-testid="details-missing"]', { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error('an address that names no label does not say so')
    })
    await shoot('company-label-page-missing')
  }
}

/**
 * On the fake Company books' Transactions: three rows picked, the first on a desktop by a click on its row rather than its tick,
 * then labelled in one write, which one Undo takes back. In English they take New office 2027 of the books, and in Croatian a new label
 * typed into the picker, since the books name their labels in English.
 */
export function companySelectLabelFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const office = language === 'en' ? 'New office 2027' : 'Uređenje ureda'
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    const carrying = () => page.$$eval('[data-testid="company-row-labels"]', (lines, wanted) => lines.filter((line) => line.textContent?.includes(wanted)).length, office)
    const pickedCount = () => page.$eval('[data-testid="selection-bar-count"]', (count) => Number.parseInt(count.textContent ?? '', 10) || 0)
    await pressSelector(page, press, '[data-testid="company-select-rows"]')
    await page.waitForSelector('[data-testid="selection-bar"]', { visible: true, timeout: 10_000 })
    await delay(300)
    await inspect?.('Transactions with nothing picked')
    await shoot('company-select-none')
    const firstCell = await page.$('tbody tr:has([data-testid="pick-row"]) td:nth-child(2)')
    if (firstCell !== null) {
      await press(firstCell)
      await delay(100)
      if ((await pickedCount()) !== 1) throw new Error('a click on a table row did not pick it')
    }
    // A table row's tick, or a phone's card, which is a checkbox as a whole while picking.
    for (const tick of await page.$$('[data-testid="pick-row"], [data-testid="transaction-card"] [data-testid="list-row-pick"]')) {
      if ((await pickedCount()) >= 3) break
      const before = await pickedCount()
      await press(tick)
      await delay(100)
      // A part's tick picks the row it belongs to, so a tick of a row already picked takes it off, and a second press puts it back.
      if ((await pickedCount()) < before) {
        await press(tick)
        await delay(100)
      }
    }
    if ((await pickedCount()) !== 3) throw new Error(`${await pickedCount()} rows picked, not three`)
    await delay(300)
    await inspect?.('Transactions with three rows picked')
    await shoot('company-select-three')
    await pressSelector(page, press, '[data-testid="company-selection-label"]')
    await page.waitForSelector('[data-testid="label-picker"]', { visible: true, timeout: 10_000 })
    await delay(300)
    await inspect?.('the label picker')
    await shoot('company-label-picker')
    if (language === 'en') {
      const choices = await page.$$('[data-testid="label-choice"]')
      const named = await Promise.all(choices.map((choice) => choice.evaluate((element) => element.textContent ?? '')))
      const choice = choices[named.findIndex((text) => text.includes(office))]
      if (choice === undefined) throw new Error(`the label picker offers no ${office}`)
      await press(await choice.$('[data-testid="label-apply"]'))
    } else {
      await fill(page, 'label-new-name', office)
      await pressSelector(page, press, '[data-testid="label-new-add"]')
    }
    await toastMatching(page, new RegExp(office))
    if ((await page.$('[data-testid="selection-bar"]')) !== null) throw new Error('the selection stays after labelling')
    const labelled = await carrying()
    if (labelled < 3) throw new Error(`${labelled} rows carry ${office} after labelling three`)
    await inspect?.('Transactions after labelling')
    await shoot('company-select-labelled')
    await undoIn(page, press, words)
    if ((await carrying()) !== 0) throw new Error(`Undo left ${office} on rows`)
    await dismissToasts(page)
  }
}

/** The card each tab of Sorting opens with, or its empty state. */
const SORTING_TAB_CARDS = {
  categories: '[data-testid="company-categories"]',
  labels: '[data-testid="company-labels"], [data-testid="company-labels-empty"]',
  rules: '[data-testid="company-rules"]',
}

/** An old address of Company's labels or of Settings' Categories or Category rules tab, kept from before Sorting held them, opens that tab of Sorting, Categories without `?tab=` as the first tab. */
export function companyOldAddressFlowIn(language, tab) {
  return async (page, { shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    const wanted = tab === 'categories' ? null : tab
    await page
      .waitForFunction(
        (named) => window.location.hash.startsWith('#/company/sorting') && new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('tab') === named,
        { timeout: 10_000 },
        wanted,
      )
      .catch(async () => {
        throw new Error(`the old address did not land on Sorting's ${tab} tab but on ${await page.evaluate(() => window.location.hash)}`)
      })
    await page.waitForSelector(SORTING_TAB_CARDS[tab], { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error(`Sorting's ${tab} tab does not show its card after the old address`)
    })
    await delay(300)
    await inspect?.(`Sorting from the old ${tab} address`)
    await shoot(`company-old-${tab}-address`)
  }
}

/** Presses a rule count and checks the Rules tab then shows that many rules, its chip and no move arrows, and that the chip shows every rule again. */
async function companyRulesShownFor(page, press, link, name, words, every, shoot, inspect, shot) {
  const counted = Number.parseInt((await link.evaluate((element) => element.textContent ?? '')).trim(), 10)
  await press(link)
  await page
    .waitForFunction(() => /[?&](category|label)=/.test(window.location.hash) && window.location.hash.includes('tab=rules'), { timeout: 10_000 })
    .catch(async () => {
      throw new Error(`the count of ${name} did not open its rules but ${await page.evaluate(() => window.location.hash)}`)
    })
  await countOf(page, '[data-testid="rule-row"]', counted, `only the rules for ${name} should show`)
  await page.waitForSelector('[data-testid="company-rules-shown-for"]', { visible: true, timeout: 5_000 })
  await countOf(page, '[data-testid="rule-row"] [data-testid="move-up"], [data-testid="rule-row"] [data-testid="move-down"]', 0, 'a filtered list should offer no moves')
  await delay(300)
  await inspect?.(`the rules for ${name}`)
  await shoot(shot)
  await pressSelector(page, press, `[aria-label="${words.rules.tab.showAll(name)}"]`)
  if (await page.$(EVERY_RULE)) await pressSelector(page, press, EVERY_RULE)
  await countOf(page, '[data-testid="rule-row"]', every, 'the chip should show every rule again')
  if (await page.evaluate(() => /[?&](category|label)=/.test(window.location.hash))) throw new Error('the chip left the category or label in the address')
}

/**
 * On Company's Sorting, from the Rules tab: on the Categories tab a category's rule count opens the Rules tab with only the rules
 * that file under it, a chip and no move arrows, and the chip shows every rule again. Then Berlin conference goes on a rule, and
 * its count on the Labels tab, which starts under the label's name like every count there, does the same for the rules that put it on. The rule keeps the label, since each flow reads the
 * fake books afresh.
 */
export function companyRulesForFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const id = 'merchant-airline'
  const label = 'Berlin conference'
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await page.waitForSelector('[data-testid="rule-row"]', { timeout: 10_000 })
    if (await page.$(EVERY_RULE)) await pressSelector(page, press, EVERY_RULE)
    const every = await page.$$eval('[data-testid="rule-row"]', (rows) => rows.length)
    if (every < 2) throw new Error('the set should start with more than one rule')
    await openTab(page, press, words.companySortingTabs.categories)
    const categoryLink = await page.waitForSelector('[data-testid="company-categories"] [data-testid="company-rules-link"]', { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error('no category counts its rules')
    })
    await categoryLink.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await delay(200)
    const [text, spoken] = await categoryLink.evaluate((element) => [(element.textContent ?? '').trim(), element.getAttribute('aria-label') ?? ''])
    const countOf = words.rules.tab.countOf(text, PLACEHOLDER)
    const nameAt = countOf.indexOf(PLACEHOLDER)
    const before = countOf.slice(0, nameAt)
    const after = countOf.slice(nameAt + 1)
    const category = spoken.slice(before.length, spoken.length - after.length)
    await companyRulesShownFor(page, press, categoryLink, category, words, every, shoot, inspect, 'company-rules-for-category')

    await editRule(page, press, id)
    const field = await page.waitForSelector('[data-testid="rule-labels"] [data-testid="labels-select"]', { visible: true, timeout: 10_000 })
    await pickLabel(page, press, field, label, false, '[data-testid="company-rule-edit-page"] [data-testid="rule-editor"]')
    await acceptBacktest(page, press)
    await pressSelector(page, press, '[data-testid="company-rule-form-save"]')
    await page.waitForSelector('[data-testid="company-rule-page"] [data-testid="company-rule-details"]', { visible: true, timeout: 10_000 })
    await dismissToasts(page)
    await goTo(page, '#/company/sorting?tab=rules', words.companySorting)
    await openTab(page, press, words.companySortingTabs.labels)
    const labelLink = await page
      .waitForSelector(`[data-testid="company-labels"] [data-testid="company-rules-link"][aria-label="${words.rules.tab.countOf(words.rules.tab.count(1).one, label)}"]`, {
        visible: true,
        timeout: 10_000,
      })
      .catch(() => {
        throw new Error(`${label} does not say 1 rule once a rule puts it on`)
      })
    await rulesLinksStartUnderNames(page, '[data-testid="company-labels"] [data-testid="company-rules-link"]')
    await labelLink.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await delay(200)
    await companyRulesShownFor(page, press, labelLink, label, words, every, shoot, inspect, 'company-rules-for-label')
    await dismissToasts(page)
  }
}

/**
 * On the sample Company books' Sorting: Revenue's Open opens its page, with its income over every month, what it took each month,
 * its rules, each opening the rule's page, and its rows, each opening its bank row's page. Its Edit opens the
 * page that edits it, where a sync keeps the name being typed, and whose Save goes back to its page with the new name. An address that names
 * no category says so. Cost by category on Analysis, the categories of Compare and a bank row's category each open a
 * category's page.
 */
export function companyCategoryPageFlowIn(language) {
  const words = SCREEN_WORDS[language]
  const CATEGORY_PAGE = '[data-testid="company-category-page"]'
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    const hrefs = (selector) => page.$$eval(selector, (links) => links.map((link) => link.getAttribute('href') ?? ''))
    const linksOn = async (hash, selector, route, problem) => {
      await page.evaluate((to) => (window.location.hash = to), hash)
      const found = await page
        .waitForFunction(
          (wanted) => {
            const links = [...document.querySelectorAll(wanted)]
            return links.length > 0 ? links.map((link) => link.getAttribute('href') ?? '') : null
          },
          { timeout: 15_000 },
          selector,
        )
        .then((handle) => handle.jsonValue())
        .catch(() => {
          throw new Error(`${problem}: no link found`)
        })
      if (!found.every((target) => target.includes(route))) throw new Error(`${problem}: ${found.join(', ')}`)
    }

    const open = await page.waitForSelector('[data-testid="categories-editor"] [data-testid="company-category-open"]', { visible: true, timeout: 15_000 }).catch(() => {
      throw new Error("the categories editor offers no way to a category's page")
    })
    await open.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await press(open)
    await page.waitForSelector(`${CATEGORY_PAGE} [data-testid="company-category-details"]`, { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error("Open on the categories editor opened no category's page")
    })
    if (!page.url().includes('#/company/category?category=revenue')) throw new Error(`Open on revenue opened ${page.url()}, not its page`)
    for (const card of ['company-category-figure', 'company-category-months', 'company-category-rules', 'company-category-rows']) {
      await page.waitForSelector(`${CATEGORY_PAGE} [data-testid="${card}"]`, { visible: true, timeout: 5_000 }).catch(() => {
        throw new Error(`revenue's page shows no ${card}`)
      })
    }
    const rules = await hrefs(`${CATEGORY_PAGE} a[data-testid="company-category-rule"]`)
    if (rules.length === 0 || !rules.every((target) => target.includes('/company/rule?rule='))) throw new Error(`revenue's rules open ${rules.join(', ')}, not their pages`)
    const rows = await hrefs(`${CATEGORY_PAGE} a[data-testid="company-category-row-open"]`)
    if (rows.length === 0 || !rows.every((target) => target.includes('/company/transaction?transaction='))) throw new Error(`revenue's rows open ${rows.join(', ')}, not their pages`)
    await delay(300)
    await inspect?.("a category's page")
    await shoot('company-category-page')

    await pressSelector(page, press, `${CATEGORY_PAGE} [data-testid="company-category-page-edit"]`)
    await page.waitForSelector('[data-testid="company-category-edit-page"] [data-testid="company-category-label"]', { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error("Edit on a category's page opened no page to edit it")
    })
    if (!page.url().includes('#/company/category/edit?category=revenue')) throw new Error(`Edit on revenue's page opened ${page.url()}, not its edit page`)
    const newLabel = language === 'en' ? 'Sales' : 'Prodaja'
    await fill(page, 'company-category-label', newLabel)
    await syncAndSettle(page, press)
    await delay(300)
    const labelAfterSync = await page.$eval('[data-testid="company-category-edit-page"] [data-testid="company-category-label"]', (input) => input.value)
    if (labelAfterSync !== newLabel) throw new Error(`a sync reset the label being typed on revenue's edit page to "${labelAfterSync}"`)
    await inspect?.("a category's edit page")
    await shoot('company-category-edit-page')
    await pressSelector(page, press, '[data-testid="company-category-save"]')
    await toast(page, words.settings.categories.saved)
    await dismissToasts(page)
    await page
      .waitForFunction(
        (label) => window.location.hash.includes('/company/category?category=revenue') && document.querySelector('[data-testid="screen-title"]')?.textContent?.includes(label),
        { timeout: 10_000 },
        newLabel,
      )
      .catch(() => {
        throw new Error(`saving revenue's edit page left ${page.url()}, not its page with the new name`)
      })

    await page.evaluate(() => (window.location.hash = '#/company/category?category=no-such-category'))
    await page.waitForSelector('[data-testid="details-missing"]', { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error('an address that names no category does not say so')
    })
    await shoot('company-category-page-missing')

    await linksOn('#/company/analysis', '[data-testid="cost-by-category"] [data-testid="cost-line"] a', '/company/category?category=', 'Cost by category opens no category page')
    await linksOn('#/company/analysis?tab=compare', '[data-testid="company-compare-categories"] th a', '/company/category?category=', "Compare's categories open no category page")
    await page.evaluate((to) => (window.location.hash = to.slice(to.indexOf('#'))), rows[0])
    await page
      .waitForFunction(() => document.querySelector('[data-testid="company-transaction-page"] a[href*="/company/category?category="]') !== null, { timeout: 10_000 })
      .catch(() => {
        throw new Error("a bank row's category opens no category page")
      })
  }
}
