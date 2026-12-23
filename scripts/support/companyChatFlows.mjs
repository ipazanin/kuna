import { en as classEnglish, hr as classCroatian } from '../../src/apps/company/packs/hr-doo/preset/presentation/classWords.ts'
import { en as ruleEnglish, hr as ruleCroatian } from '../../src/apps/company/rules/presentation/words.ts'
import { en as packEnglish, hr as packCroatian } from '../../src/apps/company/packs/hr-doo/presentation/words.ts'
import { en as transactionsEnglish, hr as transactionsCroatian } from '../../src/apps/company/transactions/presentation/words.ts'
import { en as sharedEnglish, hr as sharedCroatian } from '../../src/shared/app/words.ts'
import { TWO_KEYS_ANONYMISE_OFF, acceptLooksReady, allowIfAsked, forgetAssist, giveThePageBack, keepAiKey, newChat, openChat, panelSettled, sendInChat } from './chatFlows.mjs'
import { ASSIST_WORDS, elementSays, goToRoute, openCompanies, pickCompany, queueRow } from './flowHelpers.mjs'
import { FIGURE_ASKS } from './figureAskFlows.mjs'
import { PLACEHOLDER, fragmentsAround } from './flowText.mjs'
import { delay, pressSelector } from './pressing.mjs'

const TRANSACTIONS_WORDS = { en: transactionsEnglish, hr: transactionsCroatian }
const SHARED_WORDS = { en: sharedEnglish, hr: sharedCroatian }
const CLASS_WORDS = { en: classEnglish, hr: classCroatian }
const RULE_WORDS = { en: ruleEnglish, hr: ruleCroatian }
const PACK_WORDS = { en: packEnglish, hr: packCroatian }

/** What the person types for each card, which the fake Company chat and Kuna's fake reply answer. */
const PROMPTS = {
  invoice: { en: 'Invoice Lumen for October', hr: 'Izdaj fakturu Lumenu za listopad' },
  currency: { en: 'Show my figures in US dollars', hr: 'Prikaži moje iznose u američkim dolarima' },
  refile: { en: 'Always file Laptop Store under office supplies', hr: 'Uvijek stavi Laptop Store pod uredski materijal' },
  category: { en: 'Add a category for training courses', hr: 'Dodaj kategoriju za edukacije' },
  donation: { en: 'Add a category for donations', hr: 'Dodaj kategoriju za donacije' },
  move: { en: 'Try the second rule first', hr: 'Neka se drugo pravilo isprobava prvo' },
  merge: { en: 'Merge AI services into software subscriptions', hr: 'Spoji AI usluge s pretplatama na softver' },
  counterparty: { en: 'Join Bistro Harbour d.o.o. into BISTRO HARBOUR', hr: 'Pridruži Bistro Harbour d.o.o. partneru BISTRO HARBOUR' },
  theme: { en: 'Switch Kuna to the dark look', hr: 'Prebaci Kunu na tamni izgled' },
  explain: { en: 'Explain this figure', hr: 'Objasni ovaj iznos' },
  'trip-cost': { en: 'Add 18 euros of parking I paid to travel order 3/2026', hr: 'Dodaj 18 eura parkiranja koje sam platio putnom nalogu 3/2026' },
}

/** Types into the open chat and sends, and allows the read when the chat asks first. */
async function ask(page, press, text) {
  await sendInChat(page, press, text)
  await allowIfAsked(page, press)
}

/**
 * Company's To review with a made-up key kept: the queue's header keeps Suggest categories, which opens the chat about the
 * queue with its card outlined and sends the request by itself. The chat files the row it is sure of on a card, which Accept
 * writes with one Undo and then goes on to a card for the row no category fits. An opened row's Ask the chat then tags that
 * row alone and sends nothing.
 */
export function companyReviewAskFlowIn(language) {
  const words = TRANSACTIONS_WORDS[language]
  const assist = ASSIST_WORDS[language]
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    try {
      await keepAiKey(page)
      await elementSays(page, '[data-testid="review-queue-ask"]', [words.review.suggestCategories], 'the queue does not keep Suggest categories on its header')
      await inspect?.('the queue with Suggest categories on its header')
      await shoot('company-review-ask')

      await pressSelector(page, press, '[data-testid="review-queue-ask"]')
      await page.waitForSelector('[data-testid="chat-panel"]', { visible: true, timeout: 10_000 })
      await elementSays(page, '[data-testid="chat-tag"]', [words.tabs.review], 'the chat is not about To review')
      if ((await page.$('[data-testid="review-queue"][data-chat-tagged="card"]')) === null) throw new Error('the queue card takes no outline while the chat is about it')
      await inspect?.('the chat about the queue')
      await shoot('company-review-tagged')

      await allowIfAsked(page, press)
      await elementSays(page, '[data-testid="chat-question"]', [words.review.suggestCategoriesTask], 'Suggest categories did not send its request by itself')
      await page.waitForSelector('[data-testid="chat-proposal-accept"]', { visible: true, timeout: 15_000 }).catch(() => {
        throw new Error('the chat proposed no card for the rows waiting')
      })
      await page.waitForSelector('[data-testid="chat-answer"]', { visible: true, timeout: 15_000 })
      await elementSays(page, '[data-testid="chat-proposal"]', ['GADGET CORNER'], 'the card does not name the row it files')
      await inspect?.('the card that files the sure rows')
      await shoot('company-chat-filed')
      const waiting = () => page.evaluate(() => document.querySelectorAll('[data-testid="review-row"]').length)
      const before = await waiting()
      await pressSelector(page, press, '[data-testid="chat-proposal-accept"]')
      await page.waitForSelector('[data-testid="chat-proposal-undo"]', { visible: true, timeout: 15_000 })
      await page
        .waitForFunction((count) => document.querySelectorAll('[data-testid="review-row"]').length === count - 1, { timeout: 10_000 }, before)
        .catch(() => {
          throw new Error('Accept left the filed row waiting')
        })
      // Accept sends Go on, and the chat scrolls to the card that answers it, so a press on Undo before then lands where Undo was.
      await page.waitForSelector('[data-testid="chat-proposal"][data-state="open"] [data-testid="chat-proposal-accept"]', { visible: true, timeout: 15_000 }).catch(() => {
        throw new Error('Accept did not go on to the card for the row no category fits')
      })
      await panelSettled(page)
      await pressSelector(page, press, '[data-testid="chat-proposal-undo"]')
      await elementSays(page, '[data-testid="chat-proposal-over"]', [assist.proposal.undone], 'Undo did not say it was undone')
      await newChat(page, press)
      await giveThePageBack(page, press)

      const row = await queueRow(page, 'SNACK KIOSK')
      if ((await row.evaluate((element) => element.getAttribute('aria-expanded'))) !== 'true') await press(row)
      await pressSelector(page, press, '[data-testid="review-details"] [data-testid="review-row-ask"]')
      await page.waitForSelector('[data-testid="review-row"][data-chat-tagged="row"]', { timeout: 10_000 }).catch(() => {
        throw new Error('the row asked about takes no bar')
      })
      const tag = await page.$eval('[data-testid="chat-tag"]', (element) => element.textContent ?? '')
      if (tag.includes('SNACK')) throw new Error('the chip names the row by its counterparty')
      if (await page.$('[data-testid="chat-question"]')) throw new Error("a row's Ask the chat sent a message by itself")
      await delay(300)
      await inspect?.('the chat about one row')
      await shoot('company-review-row-tagged')
      await newChat(page, press)
    } finally {
      await forgetAssist(page)
    }
  }
}

/** The choices a card's chat needs kept beside the key. A travel order names its traveller, so the chat reads trips only with Anonymise off. */
const CARD_CHOICES = { 'trip-cost': { 'kuna.assist-anonymise': 'anthropic' } }

/** What each card flow waits for and checks, by the card it asks for. */
const CARDS = {
  invoice: async (page) => {
    await page.waitForSelector('[data-testid="chat-chip"][href*="tab=invoices"][href*="make="]', { visible: true, timeout: 15_000 }).catch(() => {
      throw new Error('the answer links no Invoices tab with the client picked')
    })
    if (await page.$('[data-testid="chat-proposal"]')) throw new Error('the chat proposed a card for an invoice it cannot make')
  },
  currency: async (page) => {
    await page.waitForSelector('[data-testid="chat-proposal-note"][data-tone="warning"]', { visible: true, timeout: 15_000 }).catch(() => {
      throw new Error('the currency card carries no warning that every figure reads differently')
    })
  },
  refile: async (page, language) => {
    await elementSays(page, '[data-testid="chat-proposal-line-warning"]', [SHARED_WORDS[language].confirmedRowMoves], 'the rule card does not warn on the confirmed row it re-files')
    await elementSays(page, '[data-testid="chat-proposal"]', ['New office 2027'], 'the rule card does not name the label the rule puts on its rows')
  },
  category: async (page, language) => {
    await elementSays(page, '[data-testid="chat-proposal"]', [CLASS_WORDS[language].classes.deductibleCost], 'the category card does not name its tax class as the categories editor does')
  },
  donation: async (page, language) => {
    const name = fragmentsAround(CLASS_WORDS[language].classes.donation(PLACEHOLDER))[0]
    await elementSays(page, '[data-testid="chat-proposal"]', [name], 'the donations card does not name its tax class as the categories editor does')
  },
  move: async (page, language) => {
    await elementSays(page, '[data-testid="chat-proposal"]', [RULE_WORDS[language].form.tried], 'the card that moves a rule does not say where it is tried')
  },
  'trip-cost': async (page) => {
    await elementSays(page, '[data-testid="chat-proposal"]', ['3/2026'], 'the trip cost card does not name its travel order')
  },
  merge: async (page, language) => {
    await elementSays(page, '[data-testid="chat-proposal-note"]', [PACK_WORDS[language].categoryNaming.planRowsJoined(1).one], 'the merge card does not say the plan row joins the one already there')
  },
  counterparty: async (page) => {
    await elementSays(page, '[data-testid="chat-proposal"]', ['BISTRO HARBOUR', 'XX81 FAKE 0000 0000 0000 0095'], 'the join card does not name the merged bistro and the IBAN it takes in')
  },
}

/**
 * A chat on Company's Overview with a made-up key kept: an invoice is a link to the Invoices tab with the client picked, not a
 * card, dollars are a set-setting card with its line warned, a rule for Laptop Store that labels its rows New office 2027 re-files the rows the owner confirmed, each on a warned
 * line, a category for training and one for donations are add-category cards that name their tax class as the categories editor does, and trying the second
 * rule first is a change-rule card that says where the rule is tried, and merging AI services
 * into software subscriptions is a delete-category card that says its plan row joins the one already there, which Accept writes and Undo puts back.
 * Parking paid on travel order 3/2026 is an add-trip-cost card that names the order, read with Anonymise off since a trip names its traveller.
 * Joining Bistro Harbour d.o.o. into BISTRO HARBOUR is a merge-counterparties card that names the IBAN it takes in, which Accept writes and Undo puts back.
 */
export function companyChatCardFlowIn(language, card) {
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    try {
      await keepAiKey(page, CARD_CHOICES[card] ?? {})
      await openChat(page, press)
      await ask(page, press, PROMPTS[card][language])
      await page.waitForSelector('[data-testid="chat-answer"]', { visible: true, timeout: 15_000 })
      await CARDS[card](page, language)
      await delay(300)
      await acceptLooksReady(page)
      await inspect?.(`the chat's answer to ${PROMPTS[card].en}`)
      await shoot(`company-chat-${card}`)
      if (card === 'merge' || card === 'counterparty') {
        await pressSelector(page, press, '[data-testid="chat-proposal-accept"]')
        await page.waitForSelector('[data-testid="chat-proposal-undo"]', { visible: true, timeout: 15_000 }).catch(async () => {
          const refused = await page.evaluate(() => document.querySelector('[data-testid="chat-proposal-refused"]')?.textContent?.trim())
          throw new Error(`Accept did not write the ${card} card: ${refused}`)
        })
        await pressSelector(page, press, '[data-testid="chat-proposal-undo"]')
        await elementSays(page, '[data-testid="chat-proposal-over"]', [ASSIST_WORDS[language].proposal.undone], 'Undo did not say it was undone')
      } else if (card !== 'invoice') await pressSelector(page, press, '[data-testid="chat-proposal-decline"]')
      await newChat(page, press)
    } finally {
      await forgetAssist(page)
    }
  }
}

/**
 * Company with Drive books whose token lapsed, as on a phone after an hour: Accept on an add-category card asks Google for
 * access, which the fake build's Google gives at once, and writes the card. Undo puts it back.
 */
export function companyChatAcceptLapsedFlowIn(language) {
  const assist = ASSIST_WORDS[language]
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    try {
      await keepAiKey(page)
      await openChat(page, press)
      await ask(page, press, PROMPTS.category[language])
      await page.waitForSelector('[data-testid="chat-proposal-accept"]', { visible: true, timeout: 15_000 }).catch(() => {
        throw new Error('the chat proposed no category card')
      })
      await pressSelector(page, press, '[data-testid="chat-proposal-accept"]')
      await page.waitForSelector('[data-testid="chat-proposal-undo"]', { visible: true, timeout: 15_000 }).catch(async () => {
        const refused = await page.evaluate(() => document.querySelector('[data-testid="chat-proposal-refused"]')?.textContent?.trim())
        throw new Error(`Accept with a lapsed token did not write the card: ${refused}`)
      })
      await delay(300)
      await inspect?.('the card written after Google gave access again')
      await shoot('company-chat-accept-lapsed')
      await pressSelector(page, press, '[data-testid="chat-proposal-undo"]')
      await elementSays(page, '[data-testid="chat-proposal-over"]', [assist.proposal.undone], 'Undo did not say it was undone')
      await newChat(page, press)
    } finally {
      await forgetAssist(page)
    }
  }
}

/** A chat on the home with a made-up key kept proposes Kuna's dark look, Accept turns the page dark, and Undo brings the look back. */
export function kunaChatThemeFlowIn(language) {
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    const dark = () => page.evaluate(() => document.documentElement.classList.contains('dark'))
    try {
      await keepAiKey(page)
      const before = await dark()
      await openChat(page, press)
      await ask(page, press, PROMPTS.theme[language])
      await page.waitForSelector('[data-testid="chat-proposal-accept"]', { visible: true, timeout: 15_000 }).catch(() => {
        throw new Error('the chat proposed no card for the look')
      })
      await page.waitForSelector('[data-testid="chat-answer"]', { visible: true, timeout: 15_000 })
      await acceptLooksReady(page)
      await inspect?.('the card for the dark look')
      await shoot('kuna-chat-theme')
      await pressSelector(page, press, '[data-testid="chat-proposal-accept"]')
      await page
        .waitForFunction(() => document.documentElement.classList.contains('dark'), { timeout: 10_000 })
        .catch(() => {
          throw new Error('Accept did not turn the page dark')
        })
      await delay(300)
      await inspect?.('the page dark after Accept')
      await shoot('kuna-chat-theme-done')
      await pressSelector(page, press, '[data-testid="chat-proposal-undo"]')
      await page
        .waitForFunction((was) => document.documentElement.classList.contains('dark') === was, { timeout: 10_000 }, before)
        .catch(() => {
          throw new Error('Undo did not bring the look back')
        })
      await newChat(page, press)
    } finally {
      await forgetAssist(page)
      await page.evaluate(() => localStorage.removeItem('kuna.theme'))
    }
  }
}

/** How the fake chat's answer names Anonymise when it keeps a figure on the device, in English or Croatian. */
const KEPT_BY_ANONYMISE = /Anonymise|anonimizacij/

/**
 * A salary figure on Salaries with Anthropic picked, a second key kept and Anonymise off for Anthropic: Explain reads its
 * build-up and answers in prose. A change of company in Kuna settings and back turns Anonymise on again, and the same
 * Explain is then refused with nothing sent, asking to turn Anonymise off.
 */
export function companyChatAnonymiseFlowIn(language) {
  const assist = ASSIST_WORDS[language]
  const [{ at: figure }] = FIGURE_ASKS.salaries.figures
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    const explainFigure = async () => {
      await pressSelector(page, press, `${figure} [data-testid="ask-chat"]`)
      await page.waitForSelector('[data-testid="chat-tag"]', { visible: true, timeout: 10_000 }).catch(() => {
        throw new Error('the chat opened with no tag for the salary figure')
      })
      await sendInChat(page, press, PROMPTS.explain[language])
      await page.waitForSelector('[data-testid="chat-answer"]', { visible: true, timeout: 15_000 })
      return page.$eval('[data-testid="chat-answer"]', (answer) => answer.textContent ?? '')
    }
    try {
      await keepAiKey(page, TWO_KEYS_ANONYMISE_OFF)
      const explained = await explainFigure()
      if (KEPT_BY_ANONYMISE.test(explained)) throw new Error('with Anonymise off the build-up was still refused')
      await page.waitForSelector('[data-testid="chat-sent"]', { visible: true, timeout: 5_000 }).catch(() => {
        throw new Error('with Anonymise off the answer shows no row of what was sent')
      })
      await delay(300)
      await inspect?.('a salary build-up explained with Anonymise off')
      await shoot('chat-build-up-answer')
      await newChat(page, press)
      await giveThePageBack(page, press)

      await goToRoute(page, '#/settings', '[data-testid="assist-provider-select"]')
      await openCompanies(page, press)
      await pickCompany(page, press, 'OpenAI')
      await elementSays(page, '[data-testid="assist-moved"]', [assist.card.anonymiseBack], 'the change of company does not say Anonymise is on again')
      await openCompanies(page, press)
      await pickCompany(page, press, 'Anthropic')
      if ((await page.evaluate(() => localStorage.getItem('kuna.assist-anonymise'))) !== null) throw new Error('Anonymise stays off after a change of company and back')

      await goToRoute(page, '#/company/salaries', figure)
      const refused = await explainFigure()
      if (!KEPT_BY_ANONYMISE.test(refused)) throw new Error(`with Anonymise on again the answer does not ask to turn it off: ${refused}`)
      if (await page.$('[data-testid="chat-sent"]')) throw new Error("with Anonymise on the build-up of employees' pay was sent")
      await delay(300)
      await inspect?.('a salary build-up refused with Anonymise on')
      await shoot('company-chat-anonymise-refused')
      await newChat(page, press)
    } finally {
      await forgetAssist(page)
    }
  }
}
