import { delay } from './pressing.mjs'
import { openScreen } from './openScreen.mjs'
import { textOverlapsOn } from './textOverlap.mjs'

const SMALLEST_TARGET = 44

/**
 * A list of touch steps and the function that adds one at its end, so a module's steps run in the order it names them. `within` limits the size
 * check to the controls inside it, for a flow on a page that holds other specimens.
 */
export function stepList() {
  const steps = []
  const step = (name, run, { within = null } = {}) => {
    steps.push({ name, run, within })
  }
  return { steps, step }
}

/** Opening a screen of the build at `base`, by the part of its address after the theme, and waiting for its title. */
export function touchOpeners(base) {
  return {
    async open(page, hash, title) {
      await openScreen(page, `${base}?theme=dark${hash}`, { waitUntil: 'networkidle0' })
      await waitForTitle(page, title)
    },
    /**
     * Loads the fake workbook kept in this browser anew, its seed replacing what earlier steps wrote and
     * no toast left over. The query changes on every load, since a URL that differs only after the #
     * would not load the page again.
     */
    async openFreshBrowser(page, hash, title, query = '') {
      await openScreen(page, `${base}?theme=dark&fake=browser${query}&load=${Date.now()}${hash}`, { waitUntil: 'networkidle0' })
      await waitForTitle(page, title)
    },
  }
}

export async function waitForTitle(page, title) {
  await page.waitForFunction((expected) => document.querySelector('[data-testid="screen-title"]')?.textContent?.trim() === expected, { timeout: 10_000 }, title)
}

export function topBarTitle(page) {
  return page.evaluate(() => document.querySelector('[data-testid="top-bar-title"]')?.textContent?.trim() ?? null)
}

export async function waitForText(page, selector, text) {
  const handle = await page
    .waitForFunction(
      // A collapsed card keeps its body on the page, hidden, so nothing inside one counts. An element named by its parts reads in the order of that name, as a screen reader says it.
      (css, wanted) => {
        const reading = (element) => {
          const parts = element.getAttribute('aria-labelledby')
          return parts === null
            ? (element.textContent ?? '')
            : parts
                .split(' ')
                .map((part) => document.getElementById(part)?.textContent?.trim() ?? '')
                .join(' ')
        }
        return [...document.querySelectorAll(css)].find((element) => !element.closest('[data-collapsed="true"]') && reading(element).trim().startsWith(wanted)) ?? null
      },
      { timeout: 10_000 },
      selector,
      text,
    )
    .catch((error) => {
      throw new Error(`no ${selector} reading "${text}" within 10 s (${error.message})`)
    })
  return handle.asElement()
}

export async function tapChart(page, { row, column }, selector = '.chart-body canvas') {
  const canvas = await page.$(selector)
  await canvas.evaluate((element) => element.scrollIntoView({ block: 'center' }))
  await delay(200)
  const box = await canvas.boundingBox()
  await page.touchscreen.tap(box.x + box.width * column, box.y + box.height * row)
}

export function hashOf(page) {
  return page.evaluate(() => window.location.hash)
}

export async function expect(valuePromise, holds, message) {
  const actual = await valuePromise
  if (!holds(actual)) throw new Error(`${message} (got ${JSON.stringify(actual)})`)
}

/**
 * Every visible control, a row of an open list included, at least 44 by 44 px, its label counted when the label toggles it too, no two links in running text
 * sharing a tap area, and no sideways page scroll.
 * With `within`, a selector, only the controls inside it are measured.
 */
export async function inspect(page, scope, within = null) {
  const report = await page.evaluate(
    async (smallest, within) => {
      // A list or a dialog scales in as it opens, so controls are measured once every running motion that ends has ended.
      const ending = document.getAnimations().filter((animation) => animation.playState === 'running' && animation.effect?.getComputedTiming().endTime !== Infinity)
      await Promise.all(ending.map((animation) => animation.finished.catch(() => null)))
      const controls = 'a[href], button, input:not([type="hidden"]), select, textarea, [role="button"], [role="switch"], [role="checkbox"], [role="combobox"], [role="tab"], [role="option"]'
      const tooSmall = []
      for (const element of document.querySelectorAll(controls)) {
        if (element.closest('[aria-hidden="true"], [inert]')) continue
        if (within !== null && element.closest(within) === null) continue
        const style = getComputedStyle(element)
        if (style.visibility === 'hidden' || style.display === 'none') continue
        const box = element.getBoundingClientRect()
        if (box.width <= 1 || box.height <= 1) continue
        let { left, top, right, bottom } = box
        for (const label of element.labels ?? []) {
          const labelBox = label.getBoundingClientRect()
          left = Math.min(left, labelBox.left)
          top = Math.min(top, labelBox.top)
          right = Math.max(right, labelBox.right)
          bottom = Math.max(bottom, labelBox.bottom)
        }
        if (right - left < smallest - 0.5 || bottom - top < smallest - 0.5) {
          const name = (element.getAttribute('aria-label') || element.textContent || element.getAttribute('placeholder') || '').trim().slice(0, 30)
          tooSmall.push(`${element.tagName.toLowerCase()} "${name}" ${Math.round(right - left)}x${Math.round(bottom - top)}`)
        }
      }
      const inText = [...document.querySelectorAll('a.in-prose')]
        .filter((link) => within === null || link.closest(within) !== null)
        .map((link) => ({ name: link.textContent.trim().slice(0, 30), box: link.getBoundingClientRect() }))
        .filter(({ box }) => box.width > 1)
      const meets = (one, other) => Math.min(one.right, other.right) - Math.max(one.left, other.left) > 0.5 && Math.min(one.bottom, other.bottom) - Math.max(one.top, other.top) > 0.5
      const crowded = inText.flatMap((one, index) => inText.slice(index + 1).flatMap((other) => (meets(one.box, other.box) ? [`"${one.name}" and "${other.name}"`] : [])))
      const root = document.documentElement
      return { tooSmall: [...new Set(tooSmall)], crowded, scrollWidth: root.scrollWidth, clientWidth: root.clientWidth }
    },
    SMALLEST_TARGET,
    within,
  )
  if (report.tooSmall.length) throw new Error(`${report.tooSmall.length} control(s) under 44 px: ${report.tooSmall.slice(0, 6).join(', ')}`)
  if (report.crowded.length) throw new Error(`links in running text share a tap area: ${report.crowded.slice(0, 6).join(', ')}`)
  if (report.scrollWidth > report.clientWidth + 1) throw new Error(`page scrolls sideways: ${report.scrollWidth} > ${report.clientWidth}`)
  const overlaps = await textOverlapsOn(page)
  if (overlaps.length > 0) throw new Error(overlaps.join('. '))
  return scope
}
