/**
 * The visual check's flows for the pages that sit beside the app as plain files, which the app's screens never open: the privacy page.
 * A flow with a `page` opens that file under the base address and waits for its document title in place of a screen title.
 */

import { shootAt } from './flowHelpers.mjs'

const PRIVACY_HEADINGS = ['What the app asks Google for', 'What the app writes', 'Where your data goes', 'The assistant', 'Where your data is kept', 'How to revoke access', 'Contact']

/** The page's own colours for each scheme, as the computed background of its body. */
const PAGE_BACKGROUNDS = { light: 'rgb(238, 241, 244)', dark: 'rgb(13, 18, 25)' }

/**
 * The privacy page holds its title and every section in order, takes the colours of the scheme the browser prefers, and fits the width.
 * It is shot at its top and at its last section.
 */
export function privacyPageFlow() {
  return async (page, { shoot }) => {
    const read = await page.evaluate(() => ({
      title: document.querySelector('h1')?.textContent?.trim() ?? null,
      headings: [...document.querySelectorAll('h2')].map((heading) => heading.textContent?.trim() ?? ''),
      dark: window.matchMedia('(prefers-color-scheme: dark)').matches,
      background: getComputedStyle(document.body).backgroundColor,
      inApp: document.querySelector('[data-testid="screen-title"]') !== null,
    }))
    if (read.inApp) throw new Error('the privacy page opened inside the app')
    if (read.title !== 'Privacy') throw new Error(`the privacy page's title reads ${JSON.stringify(read.title)}, not "Privacy"`)
    if (read.headings.join('|') !== PRIVACY_HEADINGS.join('|')) throw new Error(`the privacy page's sections are ${JSON.stringify(read.headings)}, not ${JSON.stringify(PRIVACY_HEADINGS)}`)
    const expected = PAGE_BACKGROUNDS[read.dark ? 'dark' : 'light']
    if (read.background !== expected) throw new Error(`the privacy page's background is ${read.background} in the ${read.dark ? 'dark' : 'light'} scheme, not ${expected}`)
    await shoot('privacy-top')
    const contact = (await page.$$('h2')).at(-1)
    await shootAt(page, shoot, contact, 'privacy-contact', { block: 'start' })
  }
}
