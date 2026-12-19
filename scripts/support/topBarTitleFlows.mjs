/**
 * The phone top bar's screen names at their real width, beside the Export and Sync of books kept in this browser whose mail is read,
 * which leave the name the least room. A name the bar cuts fails, as does a ready sync that keeps its words on a narrow phone.
 */

import { TOP_BAR_SYNC_WORDS_FROM } from '../../src/shared/layout/viewport.ts'
import { en as spendingScreensEnglish, hr as spendingScreensCroatian } from '../../src/apps/spending/screenWords.ts'
import { en as holdingsEnglish, hr as holdingsCroatian } from '../../src/apps/investments/holdings/presentation/words.ts'
import { en as investmentSettingsEnglish, hr as investmentSettingsCroatian } from '../../src/apps/investments/settings/presentation/words.ts'
import { en as transactionsEnglish, hr as transactionsCroatian } from '../../src/apps/investments/transactions/presentation/words.ts'

const WORDS = {
  en: { spending: spendingScreensEnglish, holdings: holdingsEnglish, settings: investmentSettingsEnglish, transactions: transactionsEnglish },
  hr: { spending: spendingScreensCroatian, holdings: holdingsCroatian, settings: investmentSettingsCroatian, transactions: transactionsCroatian },
}

/** The query that keeps Company, Spending and Investments in this browser with Company's statement mail read, so Export and Sync share the bar. */
export const BAR_FULL_QUERY = '&fake=browser-mail&spending=browser&investments=browser'

/** The screens with the longest names in their language, each with the name the top bar should show. A record named in the address need not exist. */
function screensIn(language) {
  const { spending, holdings, settings, transactions } = WORDS[language]
  return [
    { hash: '#/spending/payees', name: spending.payeesTopBar },
    { hash: '#/spending/payee?payee=CORNER+MARKET', name: spending.payee },
    { hash: '#/spending/payee/edit?payee=CORNER+MARKET', name: spending.editPayee },
    { hash: '#/spending/transaction/edit?entry=none', name: spending.editEntry },
    { hash: '#/spending/recipe/edit?recipe=none', name: spending.editRecipe },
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
          exports: document.querySelector('header [data-testid="top-bar-exports"]') !== null,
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
