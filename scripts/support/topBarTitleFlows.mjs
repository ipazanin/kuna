/**
 * The phone top bar's screen names at their real width, beside the Export and Sync of books kept in this browser whose mail is read,
 * which leave the name the least room. A name the bar cuts fails, as does a ready sync that keeps its words on a narrow phone.
 */

import { PHONE_BELOW, TOP_BAR_SYNC_WORDS_FROM } from '../../src/shared/layout/viewport.ts'
import { en as spendingScreensEnglish, hr as spendingScreensCroatian } from '../../src/apps/spending/screenWords.ts'
import { en as entriesEnglish, hr as entriesCroatian } from '../../src/apps/spending/entries/presentation/words.ts'
import { en as recipesEnglish, hr as recipesCroatian } from '../../src/apps/spending/statements/presentation/recipeWords.ts'
import { en as holdingsEnglish, hr as holdingsCroatian } from '../../src/apps/investments/holdings/presentation/words.ts'
import { en as investmentSettingsEnglish, hr as investmentSettingsCroatian } from '../../src/apps/investments/settings/presentation/words.ts'
import { en as transactionsEnglish, hr as transactionsCroatian } from '../../src/apps/investments/transactions/presentation/words.ts'
import { en as shellEnglish, hr as shellCroatian } from '../../src/shell/ui/words.ts'
import { keepAiKey, named } from './chatFlows.mjs'
import { openMenu } from './flowHelpers.mjs'
import { delay, pressSelector } from './pressing.mjs'

/** The most the menu's exports may take: one 44 px Export row with its padding and line, whatever the number of files, so the pages keep their room on a short phone. */
const MENU_EXPORTS_HEIGHT = 80

const WORDS = {
  en: {
    spending: spendingScreensEnglish,
    entries: entriesEnglish,
    recipes: recipesEnglish,
    holdings: holdingsEnglish,
    settings: investmentSettingsEnglish,
    transactions: transactionsEnglish,
    navigation: shellEnglish.navigation,
  },
  hr: {
    spending: spendingScreensCroatian,
    entries: entriesCroatian,
    recipes: recipesCroatian,
    holdings: holdingsCroatian,
    settings: investmentSettingsCroatian,
    transactions: transactionsCroatian,
    navigation: shellCroatian.navigation,
  },
}

/** The query that keeps Company, Spending and Investments in this browser with Company's statement mail read, so Export and Sync share the bar. */
export const BAR_FULL_QUERY = '&fake=browser-mail&spending=browser&investments=browser'

/** The screens with the longest names in their language, each with the name the top bar should show. A record named in the address need not exist. */
function screensIn(language) {
  const { spending, entries, recipes, holdings, settings, transactions } = WORDS[language]
  return [
    { hash: '#/spending/payees', name: spending.payeesTopBar },
    { hash: '#/spending/payee?payee=CORNER+MARKET', name: spending.payee },
    { hash: '#/spending/payee/edit?payee=CORNER+MARKET', name: spending.editPayeeTopBar },
    { hash: '#/spending/transaction/edit?entry=none', name: entries.edit.editTitle },
    { hash: '#/spending/recipe/edit?recipe=none', name: recipes.page.editTitle },
    { hash: '#/spending/shared-cost/edit?cost=none', name: spending.editSharedCostTopBar },
    { hash: '#/investments/transaction/edit?trade=none', name: transactions.form.editTitle },
    { hash: '#/investments/holding/edit?instrument=none', name: holdings.instrumentForm.editTitle },
    { hash: '#/investments/account/edit?account=none', name: settings.accountForm.editTitle },
  ]
}

export function topBarTitlesFlowIn(language) {
  return async (page, { shoot }) => {
    const problems = new Set()
    for (const { hash, name } of screensIn(language)) {
      await page.evaluate((to) => {
        window.location.hash = to
      }, hash)
      await page
        .waitForFunction((expected) => document.querySelector('[data-testid="top-bar-title"]')?.textContent?.trim() === expected, { timeout: 10_000 }, name)
        .catch(() => {
          throw new Error(`${hash} does not name "${name}" in the top bar`)
        })
      const bar = await page.evaluate(() => {
        const title = document.querySelector('header [data-testid="top-bar-title"] [data-cut-text]')
        const sync = document.querySelector('header [data-testid="sync-button"]')
        return {
          cut: title === null || title.scrollWidth > title.clientWidth,
          exports: document.querySelector('header [data-testid="exports-button"]') !== null,
          syncWords: sync?.textContent?.trim() ?? null,
          ready: sync?.closest('[data-testid="sync-status"]')?.getAttribute('data-control') === 'ready',
          width: document.body.clientWidth,
        }
      })
      if (!bar.exports || bar.syncWords === null) throw new Error(`the top bar on ${hash} does not hold both Export and Sync, so it does not show the least room a name gets`)
      if (bar.cut) problems.add(`the top bar cuts "${name}" on ${hash} beside Export and Sync`)
      if (bar.width < TOP_BAR_SYNC_WORDS_FROM && bar.ready && bar.syncWords !== '')
        problems.add(`below ${TOP_BAR_SYNC_WORDS_FROM} px the top bar's ready sync shows "${bar.syncWords}" and not its icon alone`)
    }
    if (problems.size > 0) throw new Error([...problems].join('. '))
    await shoot(`top-bar-titles${language === 'en' ? '' : `-${language}`}`)
  }
}

/**
 * The same screens with an AI key kept, so the chat button joins the bar. On a phone the exports move into the menu, whose
 * button carries their reminder, and a name the bar cuts fails. From the phone step up the exports stay where they were.
 */
export function topBarTitlesBesideChatFlowIn(language) {
  return async (page, { shoot, press }) => {
    const shot = named(shoot, language)
    await keepAiKey(page)
    const exportsIn = (place) => `${place} [data-testid="exports-button"], ${place} [data-testid="local-status"]`
    if ((await page.evaluate(() => window.innerWidth)) >= PHONE_BELOW) {
      await page.waitForSelector('[data-testid="chat-open"]', { visible: true, timeout: 10_000 })
      const exportsShown = await page.$$eval(`${exportsIn('header')}, ${exportsIn('aside')}`, (controls) => controls.length > 0)
      if (!exportsShown) throw new Error(`from ${PHONE_BELOW} px up the exports leave their place beside the chat`)
      await shot('top-bar-titles-ai')
      return
    }
    const problems = new Set()
    for (const { hash, name } of screensIn(language)) {
      await page.evaluate((to) => {
        window.location.hash = to
      }, hash)
      await page
        .waitForFunction((expected) => document.querySelector('[data-testid="top-bar-title"]')?.textContent?.trim() === expected, { timeout: 10_000 }, name)
        .catch(() => {
          throw new Error(`${hash} does not name "${name}" in the top bar`)
        })
      const bar = await page.evaluate((exportsQuery) => {
        const title = document.querySelector('header [data-testid="top-bar-title"] [data-cut-text]')
        return {
          cut: title === null || title.scrollWidth > title.clientWidth,
          chat: document.querySelector('header [data-testid="chat-open"]') !== null,
          sync: document.querySelector('header [data-testid="sync-button"]') !== null,
          exports: document.querySelectorAll(exportsQuery).length > 0,
        }
      }, exportsIn('header'))
      if (!bar.chat || !bar.sync) throw new Error(`the top bar on ${hash} does not hold both the chat button and Sync, so it does not show the least room a name gets`)
      if (bar.cut) problems.add(`the top bar cuts "${name}" on ${hash} beside the chat button`)
      if (bar.exports) problems.add(`the top bar on ${hash} keeps Export beside the chat button, which belongs in the menu on a phone`)
    }
    const menu = await page.$eval('header [data-testid="open-navigation"]', (button) => ({ dot: button.classList.contains('has-reminder'), label: button.getAttribute('aria-label') ?? '' }))
    if (!menu.dot) problems.add('the menu button carries no reminder dot while a file kept in this browser is due for an export')
    if (menu.label === WORDS[language].navigation.open) problems.add('the menu button does not say which books are due for an export')
    await shot('top-bar-titles-ai')
    await openMenu(page, press)
    const block = await page.$eval('[role="dialog"] [data-testid="menu-exports"]', (exports) => exports.getBoundingClientRect().height).catch(() => null)
    if (block === null) problems.add('the menu holds no Export')
    else if (block > MENU_EXPORTS_HEIGHT) problems.add(`the menu's exports take ${Math.round(block)} px, more than the ${MENU_EXPORTS_HEIGHT} px of one Export row`)
    await shot('top-bar-titles-ai-menu')
    if (block !== null) {
      await pressSelector(page, press, '[role="dialog"] [data-testid="menu-exports"] [data-testid="exports-button"]')
      const listed = await page
        .waitForSelector('[data-testid="exports-list"]', { visible: true, timeout: 10_000 })
        // The sheet rises from below the screen, so the list is read once it stands.
        .then(() => delay(400))
        .then(() =>
          page.$$eval('[data-testid="exports-list"] [data-testid="local-status"] button', (buttons) => ({
            count: buttons.length,
            firstOnScreen: buttons.length > 0 && buttons[0].getBoundingClientRect().top >= 0 && buttons[0].getBoundingClientRect().bottom <= window.innerHeight,
          })),
        )
        .catch(() => ({ count: 0, firstOnScreen: false }))
      if (listed.count !== 3) problems.add(`the menu's Export opens ${listed.count} exports, not one for each of the three files kept in this browser`)
      else if (!listed.firstOnScreen) problems.add(`the first file's Export in the list the menu opens is off the screen`)
      await shot('top-bar-titles-ai-menu-exports')
    }
    if (problems.size > 0) throw new Error([...problems].join('. '))
  }
}
