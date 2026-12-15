/**
 * The visual check's flows for the pages that sit beside the app as plain files, which the app's screens never open: the privacy and terms pages.
 * A flow with a `page` opens that file under the base address and waits for its document title in place of a screen title.
 */

import { shootAt } from './flowHelpers.mjs'

const PRIVACY_HEADINGS = ['What the app asks Google for', 'What the app writes', 'Where your data goes', 'The assistant', 'Where your data is kept', 'How to revoke access', 'Contact']

const TERMS_HEADINGS = [
  'What Kuna is',
  'Your banks',
  'Your data',
  'The AI chat',
  'Changes to these terms',
  'Contact',
  'Što je Kuna',
  'Vaše banke',
  'Vaši podaci',
  'AI razgovor',
  'Izmjene ovih uvjeta',
  'Kontakt',
]

/** The page's own colours for each scheme, as the computed background of its body. */
const PAGE_BACKGROUNDS = { light: 'rgb(238, 241, 244)', dark: 'rgb(13, 18, 25)' }

/**
 * A static page holds every title and every section in order, takes the colours of the scheme the browser prefers, and fits the width.
 * It is shot at its top and at its last section, named after `shotName`.
 */
function staticPageFlow({ label, titles, headings, shotName }) {
  return async (page, { shoot }) => {
    const read = await page.evaluate(() => ({
      titles: [...document.querySelectorAll('h1')].map((title) => title.textContent?.trim() ?? ''),
      headings: [...document.querySelectorAll('h2')].map((section) => section.textContent?.trim() ?? ''),
      dark: window.matchMedia('(prefers-color-scheme: dark)').matches,
      background: getComputedStyle(document.body).backgroundColor,
      inApp: document.querySelector('[data-testid="screen-title"]') !== null,
    }))
    if (read.inApp) throw new Error(`the ${label} page opened inside the app`)
    if (read.titles.join('|') !== titles.join('|')) throw new Error(`the ${label} page's titles are ${JSON.stringify(read.titles)}, not ${JSON.stringify(titles)}`)
    if (read.headings.join('|') !== headings.join('|')) throw new Error(`the ${label} page's sections are ${JSON.stringify(read.headings)}, not ${JSON.stringify(headings)}`)
    const expected = PAGE_BACKGROUNDS[read.dark ? 'dark' : 'light']
    if (read.background !== expected) throw new Error(`the ${label} page's background is ${read.background} in the ${read.dark ? 'dark' : 'light'} scheme, not ${expected}`)
    await shoot(`${shotName}-top`)
    const contact = (await page.$$('h2')).at(-1)
    await shootAt(page, shoot, contact, `${shotName}-contact`, { block: 'start' })
  }
}

export function privacyPageFlow() {
  return staticPageFlow({ label: 'privacy', titles: ['Privacy'], headings: PRIVACY_HEADINGS, shotName: 'privacy' })
}

export function termsPageFlow() {
  return staticPageFlow({ label: 'terms', titles: ['Terms', 'Uvjeti korištenja'], headings: TERMS_HEADINGS, shotName: 'terms' })
}
