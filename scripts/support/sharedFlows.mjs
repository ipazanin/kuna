/**
 * Flows that run in more than one app or on the gallery's shared components: an app's first run and the colour picker,
 * invalid field, row focus, dialog, optional select and Show fewer specimens. `press` clicks or taps an element handle, and `shoot` takes a screenshot
 * under a name. A failure throws with what was missing.
 */

import { delay, motionsEnded, pressSelector } from './pressing.mjs'
import {
  ASSETS,
  LOANS,
  SCREEN_WORDS,
  SPENDING,
  choose,
  chooseOption,
  clearChoice,
  dialogGone,
  exactly,
  fill,
  firstRunAt,
  openMenu,
  pageSays,
  ringSitsInside,
  settingsShowFile,
  shootAt,
  toast,
  toastMatching,
  triggerReads,
} from './flowHelpers.mjs'

/** An app whose file the first run keeps: Loans or Assets, with what its screens call the file and its empty Overview. */
const FILE_APPS = {
  loans: { app: LOANS, file: 'kuna-loans.json', fileWords: (words) => words.loansFile, inBrowser: (words) => words.loansOverview.empty.inBrowser },
  assets: { app: ASSETS, file: 'kuna-assets.json', fileWords: (words) => words.assetsFile, inBrowser: (words) => words.assetsOverview.empty.inBrowser },
  spending: { app: SPENDING, file: 'kuna-spending.json', fileWords: (words) => words.spendingFile, inBrowser: (words) => words.spendingOverview.empty.inBrowser },
}

/** The app's first run keeps a new file in this browser: the empty Overview says so, and so does its Settings. */
export function firstRunBrowserFlowIn(id, language) {
  const words = SCREEN_WORDS[language]
  const { app, inBrowser } = FILE_APPS[id]
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await firstRunAt(page, app, 'home')
    await chooseOption(page, press, `${app.id}-start-home`, words.writes.firstRun.home.browser)
    await pressSelector(page, press, `[data-testid="${app.id}-start-continue"]`)
    await firstRunAt(page, app, 'overview')
    await pageSays(page, inBrowser(words), true)
    await inspect?.(`the empty ${app.name} Overview in this browser`)
    await shoot(`${app.id}-overview-browser`)
    await settingsShowFile(page, press, app, words.writes.localFile.kept, words)
    await inspect?.(`the ${app.name} Settings in this browser`)
    await shoot(`${app.id}-settings-browser`)
  }
}

/** A new file of the app on Drive on a device that has not chosen the one another device made: the folder step refuses a second file and offers the find step, which opens it. */
export function firstRunOnDriveFlowIn(id, language) {
  const words = SCREEN_WORDS[language]
  const { app, file, fileWords } = FILE_APPS[id]
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    await firstRunAt(page, app, 'folder')
    await pressSelector(page, press, `[data-testid="${app.id}-start-create"]`)
    const alert = await page.waitForSelector(`[data-testid="${app.id}-start-on-drive"]`, { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error(`the ${app.name} folder step does not say Drive already holds the ${app.name} file`)
    })
    const said = await alert.evaluate((element) => element.textContent ?? '')
    const refusal = words.storage.alreadyOnDrive(file)
    if (!said.includes(refusal)) throw new Error(`the ${app.name} folder step says "${said}", not ${refusal}`)
    if (await page.$(`[data-testid="${app.id}-start-failure"]`)) throw new Error(`the ${app.name} folder step shows the refusal as a failure too`)
    await inspect?.(`the ${app.name} folder step when Drive holds the file`)
    await shoot(`${app.id}-start-on-drive`)
    await pressSelector(page, press, `[data-testid="${app.id}-start-open-on-drive"]`)
    await firstRunAt(page, app, 'find')
    await inspect?.(`the ${app.name} find step`)
    await pressSelector(page, press, `[data-testid="${app.id}-start-find"]`)
    await toastMatching(page, exactly(fileWords(words).opened(file)))
    await firstRunAt(page, app, 'overview')
  }
}

/**
 * The colour picker specimens in the gallery: an own colour's pop-up with Other colour open, refusing a code too pale for the light theme
 * and offering a darker one, then the pop-up whose warning names a lookalike. A screen reaches the refusal only by typing. The gallery is English only.
 */
export async function colourPickerSpecimenFlow(page, { press, shoot, inspect }) {
  const picker = '[data-testid="colour-swatch-picker"]'
  await page.waitForSelector('[data-testid="gallery-own-colour"]', { visible: true, timeout: 10_000 }).catch(() => {
    throw new Error('the gallery has no own colour specimen')
  })
  await pressSelector(page, press, '[data-testid="gallery-own-colour"] [data-testid="colour-swatch-button"]')
  await page.waitForSelector(picker, { visible: true })
  await pressSelector(page, press, '[data-testid="colour-swatch-other"]')
  await page.waitForSelector('[data-testid="colour-swatch-own"]', { visible: true })
  if (await page.$(`${picker} [data-testid="colour-swatch"]`).then((swatch) => swatch?.isVisible() ?? false)) throw new Error('the swatches stay in view while Other colour is open')
  await fill(page, 'colour-swatch-code', '#ffd27a')
  await page.waitForSelector('[data-testid="colour-swatch-refused"]', { visible: true, timeout: 5_000 }).catch(() => {
    throw new Error('the specimen did not refuse a code too pale for the light theme')
  })
  await shootAt(page, shoot, picker, 'colour-picker-specimen-refused', { block: 'nearest', inspected: () => inspect?.('the colour picker specimen refusing a pale colour') })
  await page.keyboard.press('Escape')
  await page.waitForFunction((css) => !document.querySelector(css), { timeout: 5_000 }, picker)
  await pressSelector(page, press, '[data-testid="gallery-alike-colour"] [data-testid="colour-swatch-button"]')
  await page.waitForSelector('[data-testid="colour-swatch-warning"]', { visible: true, timeout: 5_000 }).catch(() => {
    throw new Error('the lookalike specimen shows no warning')
  })
  const pickedCorner = await page.$eval(`${picker} [role="radio"][aria-checked="true"]`, (radio) => {
    const label = radio.parentElement?.parentElement?.querySelector('label')
    const swatch = label?.querySelector('[data-testid="colour-swatch"]')
    if (!label || !swatch) return null
    const ring = getComputedStyle(radio).borderTopLeftRadius
    const clip = getComputedStyle(label)
    return { ring, clipped: clip.overflow === 'hidden', clipRadius: clip.borderTopLeftRadius, swatchFills: swatch.getBoundingClientRect().width >= label.getBoundingClientRect().width - 0.5 }
  })
  if (pickedCorner === null) throw new Error('the lookalike specimen has no picked swatch to check')
  if (pickedCorner.swatchFills && (!pickedCorner.clipped || pickedCorner.clipRadius !== pickedCorner.ring)) {
    throw new Error(`the picked swatch's corners are not clipped to its ring (ring radius ${pickedCorner.ring}, clip ${pickedCorner.clipped ? pickedCorner.clipRadius : 'none'})`)
  }
  await shootAt(page, shoot, picker, 'colour-picker-specimen-alike', { block: 'nearest', inspected: () => inspect?.('the colour picker specimen warning of a lookalike') })
  await page.keyboard.press('Escape')
}

/**
 * On the gallery: the amount with no error, reached by Tab, shows Kuna's accent ring rather than Nuxt UI's own focus look.
 * The amount and the currency that show an error keep their red border and show their focus ring in the same red as the
 * error under them.
 */
export async function invalidFieldFocusFlow(page, { shoot }) {
  const valid = await focusFieldByTab(page, 'gallery-money')
  const ring = await valid.control.evaluate((element) => {
    const token = document.createElement('span')
    token.style.color = 'var(--accent)'
    document.body.append(token)
    const accent = getComputedStyle(token).color
    token.remove()
    const style = getComputedStyle(element)
    return { shown: `${style.outlineStyle} ${style.outlineWidth} ${style.outlineColor} offset ${style.outlineOffset}`, expected: `solid 2px ${accent} offset 2px` }
  })
  if (ring.shown !== ring.expected) throw new Error(`gallery-money shows its focus as ${ring.shown}, not Kuna's ring of --accent, ${ring.expected}`)
  for (const [testId, name] of [
    ['gallery-money-error', 'invalid-field-focus-input'],
    ['gallery-currency-error', 'invalid-field-focus-select'],
  ]) {
    const { field, control } = await focusFieldByTab(page, testId)
    const look = await control.evaluate((element) => {
      const error = document.getElementById((element.getAttribute('aria-describedby') ?? '').split(' ').find((id) => id.endsWith('-error')) ?? '')
      const style = getComputedStyle(element)
      return {
        invalid: element.getAttribute('aria-invalid') === 'true',
        outline: `${style.outlineStyle} ${style.outlineColor}`,
        error: error ? `solid ${getComputedStyle(error).color}` : null,
        border: style.boxShadow.includes(error ? getComputedStyle(error).color : 'no error'),
      }
    })
    if (!look.invalid || look.error === null) throw new Error(`${testId} is not marked invalid with an error under it`)
    if (look.outline !== look.error) throw new Error(`${testId} shows its focus as ${look.outline}, not in the red of its error, ${look.error}`)
    if (!look.border) throw new Error(`${testId} loses its red border while focused`)
    await shootAt(page, shoot, field, name)
  }
}

/** The gallery field under `testId` and its input or button, which takes the keyboard's focus by Shift+Tab and Tab. */
async function focusFieldByTab(page, testId) {
  const field = await page.waitForSelector(`[data-testid="${testId}"]`, { visible: true, timeout: 10_000 }).catch(() => {
    throw new Error(`the gallery has no ${testId} specimen`)
  })
  const control = await field.evaluateHandle((root) => (root.matches('input, button') ? root : root.querySelector('input, button')))
  await control.evaluate((element) => element.focus())
  await page.keyboard.down('Shift')
  await page.keyboard.press('Tab')
  await page.keyboard.up('Shift')
  await page.keyboard.press('Tab')
  // The field fades its colours in, so its ring is read once the fade is over.
  await delay(300)
  if (!(await control.evaluate((element) => document.activeElement === element && element.matches(':focus-visible')))) {
    throw new Error(`${testId} did not take the keyboard's focus back by Tab`)
  }
  return { field, control }
}

/**
 * On the gallery: a menu link, a ListRow that is a button, one whose words open it, one that opens a page and one being
 * picked each draw their focus ring inside their edge, where the card or the menu around them cannot crop it. A phone opens the drawer for
 * the menu link.
 */
export async function rowFocusFlow(page, { press, shoot }) {
  await openMenu(page, press)
  const menuLink = await page.waitForSelector('[role="dialog"] [data-testid="nav-home"], aside [data-testid="nav-home"]', { visible: true, timeout: 10_000 })
  await ringSitsInside(page, menuLink, 'the menu link Home')
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => !document.querySelector('[role="dialog"] [data-testid="nav-home"]'), { timeout: 5_000 })
  for (const [title, kind] of [
    ['SNACK KIOSK', 'a ListRow that is a button'],
    ['Harbour bistro', 'a ListRow whose words open it'],
    ['Current account', 'a ListRow that opens a page'],
    ['City pharmacy', 'a ListRow being picked'],
  ]) {
    const row = await page.waitForFunction(
      (wanted) => [...document.querySelectorAll('#list-row :is(a, button)')].find((control) => control.querySelector('.list-row-title')?.textContent?.trim() === wanted) ?? null,
      { timeout: 10_000 },
      title,
    )
    await ringSitsInside(page, row.asElement(), `${kind}, ${title}`)
  }
  await shoot('row-focus')
}

/**
 * On the gallery: a question with no body, from AppDialog and from an edit page's Delete, shows no empty band between its
 * title and its buttons. In a window 460 px high with a toast showing, the form dialog ends above the toast, so the toast
 * covers none of its buttons. The visual check's report fails either fault at each shot.
 */
export async function dialogRoomFlow(page, { press, shoot }) {
  for (const [opener, closer, name] of [
    ['gallery-dialog-question', 'gallery-dialog-question-keep', 'dialog-question'],
    ['gallery-edit-page-delete', 'edit-page-keep', 'dialog-edit-page-delete'],
  ]) {
    await pressSelector(page, press, `[data-testid="${opener}"]`)
    await page.waitForSelector(`[data-testid="${closer}"]`, { visible: true, timeout: 5_000 }).catch(() => {
      throw new Error(`${opener} opens no question`)
    })
    await motionsEnded(page)
    await shoot(name)
    await pressSelector(page, press, `[data-testid="${closer}"]`)
    await dialogGone(page, `[data-testid="${closer}"]`)
  }
  const before = page.viewport()
  try {
    await page.setViewport({ ...before, height: 460 })
    await pressSelector(page, press, '[data-testid="gallery-error-toast"]')
    await toast(page, 'Not saved')
    await pressSelector(page, press, '[data-testid="gallery-dialog-form"]')
    await page.waitForSelector('[data-testid="gallery-dialog-save"]', { visible: true, timeout: 5_000 })
    await motionsEnded(page)
    await shoot('dialog-toast-room')
    await page.keyboard.press('Escape')
    await dialogGone(page, '[data-testid="gallery-dialog-save"]')
  } finally {
    await page.setViewport(before)
  }
}

/** A loading select shows the loader, turning, where its chevron would be, and no chevron beside it. */
async function loadingShowsSpinner(page, trigger) {
  const icons = await page.$eval(trigger, (element) =>
    [...element.querySelectorAll('[data-slot="trailingIcon"]')].map((icon) => ({ classes: icon.getAttribute('class') ?? '', name: icon.getAttribute('data-icon') ?? '' })),
  )
  const spinner = icons.filter((icon) => icon.name === 'i-lucide-loader-circle' && icon.classes.split(' ').includes('animate-spin'))
  const chevrons = icons.filter((icon) => icon.name === 'i-lucide-chevron-down')
  if (spinner.length !== 1 || chevrons.length !== 0) throw new Error(`a loading OptionalSelect must show one turning loader and no chevron, found ${JSON.stringify(icons)}`)
}

/**
 * On the gallery's OptionalSelect: the cross empties the picked field, which then reads Not set in grey and offers no cross,
 * and the keyboard picks Kitchen and then the Not set row, the list's first, with the arrows and Enter.
 */
export function optionalSelectFlow() {
  return async (page, { press, shoot }) => {
    const trigger = '[data-testid="gallery-optional-picked"]'
    await shootAt(page, shoot, trigger, 'optional-select-picked')
    await clearChoice(page, press, trigger, 'en')
    await triggerReads(page, trigger, 'Not set')
    await shootAt(page, shoot, trigger, 'optional-select-cleared')
    await choose(page, press, await page.$(trigger), 'Kitchen')
    await triggerReads(page, trigger, 'Kitchen')
    await page.$eval(trigger, (element) => element.focus())
    await page.keyboard.press('ArrowDown')
    await page.waitForSelector('[role="listbox"]', { visible: true, timeout: 5_000 })
    await delay(200)
    await page.keyboard.press('Home')
    await page.keyboard.press('Enter')
    await page.waitForFunction(() => !document.querySelector('[role="listbox"]'), { timeout: 5_000 })
    await triggerReads(page, trigger, 'Not set')
    const focused = await page.evaluate((selector) => document.activeElement === document.querySelector(selector), trigger)
    if (!focused) throw new Error('the focus left the field once Not set was picked by the keyboard')
    await loadingShowsSpinner(page, '[data-testid="gallery-optional-saving"]')
  }
}

/**
 * Presses Show fewer on the expanded ShowAllButton under `button` with it in the middle of the window, and fails when the
 * button then sits more than 2 px from where it was on screen. With `scroller`, the selector of a box around the button that
 * scrolls on its own, such as the chat's messages, the page behind is scrolled to its end first and must not move, and the
 * button may move only as far as that box ran out of room to scroll, at its top or its end.
 */
export async function showFewerKeepsItsPlace(page, press, button, what, { scroller = null } = {}) {
  const handle = await page.waitForSelector(`${button}[aria-expanded="true"]`, { visible: true, timeout: 5_000 }).catch(() => {
    throw new Error(`${what} shows no Show fewer`)
  })
  await handle.evaluate((element) => element.scrollIntoView({ block: 'center' }))
  if (scroller !== null) await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight }))
  await delay(200)
  const placeOf = (element, box) => {
    const around = box === null ? null : element.closest(box)
    return {
      top: element.getBoundingClientRect().top,
      page: window.scrollY,
      boxAtEdge: around !== null && (around.scrollTop <= 0 || around.scrollTop + around.clientHeight >= around.scrollHeight - 1),
    }
  }
  const before = await handle.evaluate(placeOf, scroller)
  await press(handle)
  await page.waitForSelector(`${button}[aria-expanded="false"]`, { timeout: 5_000 })
  await delay(300)
  const after = await page.$eval(button, placeOf, scroller)
  if (Math.abs(after.top - before.top) > 2 && !after.boxAtEdge)
    throw new Error(`Show fewer under ${what} moved its button ${Math.round(after.top - before.top)} px on screen, from ${Math.round(before.top)} to ${Math.round(after.top)}`)
  if (scroller !== null && Math.abs(after.page - before.page) > 2) throw new Error(`Show fewer under ${what} scrolled the page behind it ${Math.round(after.page - before.page)} px`)
}

/** On the gallery: Show fewer under the ShowAllButton specimen's list and under the ClampedText specimen's first text keeps its button where it was on screen. */
export async function showFewerFlow(page, { press, shoot }) {
  for (const [card, what] of [
    ['gallery-show-all', "the ShowAllButton specimen's list"],
    ['gallery-clamped-text', "the ClampedText specimen's first text"],
  ]) {
    const button = `[data-testid="${card}"] [data-testid="show-all"]`
    await pressSelector(page, press, button)
    await showFewerKeepsItsPlace(page, press, button, what)
    await shoot(`show-fewer-${card.replace('gallery-', '')}`)
  }
}
