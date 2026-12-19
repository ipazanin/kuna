import { en as investmentsEnglish, hr as investmentsCroatian } from '../../src/apps/investments/words.ts'
import { en as investmentsChatEnglish, hr as investmentsChatCroatian } from '../../src/apps/investments/assistant/words.ts'
import { en as companyEnglish, hr as companyCroatian } from '../../src/apps/company/assistant/operations/words.ts'
import { en as loansEnglish, hr as loansCroatian } from '../../src/apps/loans/assistant/words.ts'
import { en as statementsEnglish, hr as statementsCroatian } from '../../src/apps/spending/statements/presentation/words.ts'
import { en as ruleApplyEnglish, hr as ruleApplyCroatian } from '../../src/apps/spending/statements/application/words.ts'
import { acceptLooksReady, allowIfAsked, forgetAssist, keepAiKey, newChat, openChat, sendInChat } from './chatFlows.mjs'
import { ASSIST_WORDS, elementSays } from './flowHelpers.mjs'
import { delay, pressSelector } from './pressing.mjs'

const COMPANY_WORDS = { en: companyEnglish, hr: companyCroatian }
const LOANS_WORDS = { en: loansEnglish, hr: loansCroatian }
const RULE_WORDS = { en: statementsEnglish.rules, hr: statementsCroatian.rules }
const ONLY_NEW_ROWS = { en: ruleApplyEnglish.onlyNewRows, hr: ruleApplyCroatian.onlyNewRows }
const INVESTMENTS_NAME = { en: investmentsEnglish.name, hr: investmentsCroatian.name }
const INVESTMENTS_CARDS = { en: investmentsChatEnglish.cards, hr: investmentsChatCroatian.cards }

/** What the person types for each card, which the fake Loans, Investments and Assets chats answer. */
const PROMPTS = {
  offer: { en: 'Offer from Example Bank, add it to my scenarios', hr: 'Ponuda banke Example Bank, dodaj je u scenarije' },
  extra: { en: 'Extra payment of 1,000 on my bank loan next week', hr: 'Prijevremena otplata od 1.000 na moj kredit idući tjedan' },
  contract: { en: 'Contract of my car loan, add the loan', hr: 'Ugovor o kreditu za automobil, dodaj kredit' },
  buy: { en: 'Buy one unit of my first instrument', hr: 'Kupi jednu jedinicu mog prvog instrumenta' },
  sell: { en: 'Sell a million units of it', hr: 'Prodaj milijun jedinica toga' },
  copy: { en: 'Copy these rows into my first account', hr: 'Prepiši ove retke u moj prvi račun' },
  listing: { en: 'Find a price for the holding that has none', hr: 'Nađi cijenu za poziciju koja je nema' },
  copyAgain: { en: 'Copy them again with one more', hr: 'Prepiši ih ponovno s još jednim' },
  zero: { en: 'Import this statement', hr: 'Uvezi ovaj izvod' },
  file: { en: 'Copy the rows of this file into my first account', hr: 'Prepiši retke ove datoteke u moj prvi račun' },
  lookAlike: { en: 'Row 1 is another record, a second deposit, so import it too', hr: 'Redak 1 je drugi zapis, druga uplata, pa uvezi i njega' },
  valuation: { en: 'Valuation of my newest asset at 210,000 today', hr: 'Procjena moje najnovije imovine na 210.000 danas' },
  revolut: { en: 'Bring the Revolut export into Spending', hr: 'Unesi Revolutov izvoz u Potrošnju' },
  rule: { en: 'Make a rule for City pharmacy', hr: 'Napravi pravilo za City pharmacy' },
}

/** What the Investments copy cards say, as each language writes it: the cash adding up to the printed balances, a row Kuna has already, and the waiting row that looks like a record Kuna has. */
const COPY_WORDS = {
  en: { ties: 'cash adds up to the balances', inKuna: 'is in Kuna already', lookAlike: ['not imported', 'Say in the chat whether'] },
  hr: { ties: 'zbraja se do stanja', inKuna: 'već je u Kuni', lookAlike: ['uvez', 'Recite u razgovoru'] },
}

/** The amounts the fake chats propose, as each language writes them. */
const AMOUNTS = {
  extra: { en: '1,000', hr: '1.000' },
  valuation: { en: '210,000', hr: '210.000' },
}

/** Types into the open chat and sends, and allows the read when the chat asks first. */
async function ask(page, press, text) {
  await sendInChat(page, press, text)
  await allowIfAsked(page, press)
}

/** Waits for the chat's answer number `count` and the card it proposes. */
async function proposedCard(page, count, failure) {
  await page
    .waitForFunction((wanted) => document.querySelectorAll('[data-testid="chat-answer"]').length >= wanted, { timeout: 15_000 }, count)
    .catch(() => {
      throw new Error(`${failure}: the chat gave no answer`)
    })
  const card = await page.waitForSelector('[data-testid="chat-proposal"][data-state="open"]', { visible: true, timeout: 5_000 }).catch(() => null)
  if (card === null) throw new Error(failure)
  return card
}

/** Accepts the open card, which must land with Undo, and undoes it. */
async function acceptAndUndo(page, press, language, shoot, inspect, name) {
  await pressSelector(page, press, '[data-testid="chat-proposal-accept"]')
  await page.waitForSelector('[data-testid="chat-proposal-undo"]', { visible: true, timeout: 15_000 }).catch(async () => {
    const refused = await page.evaluate(() => document.querySelector('[data-testid="chat-proposal-refused"]')?.textContent?.trim())
    throw new Error(`Accept did not land: ${refused ?? 'no Undo and no refusal'}`)
  })
  await delay(300)
  await inspect?.('the card accepted, with Undo')
  await shoot(`${name}-done`)
  await pressSelector(page, press, '[data-testid="chat-proposal-undo"]')
  await elementSays(page, '[data-testid="chat-proposal-over"]', [ASSIST_WORDS[language].proposal.undone], 'Undo did not say it was undone')
}

/**
 * Each card: what it is named in the screenshots, the file it puts on the prompt first, and what the card must show. A
 * card with `accept` is accepted and undone, and `after` asks again on the same chat.
 */
const CARDS = {
  offer: {
    name: 'chat-offer-card',
    accept: true,
    shows: async (page, card, language) => {
      const fields = LOANS_WORDS[language].proposals.fields
      await elementSays(
        page,
        '[data-testid="chat-proposal"]',
        [fields.kunaEks, fields.bankEks, fields.kunaInstalment, fields.bankInstalment],
        "the offer card does not set Kuna's EKS and instalment beside the printed ones",
      )
      if ((await card.$('[data-testid="chat-proposal-line-warning"], [data-testid="chat-proposal-warning"]')) === null)
        throw new Error('the offer card does not warn that its EKS differs from the printed one')
    },
  },
  contract: {
    name: 'loans-chat-bank-loan',
    accept: true,
    shows: async (page, card, language) => {
      const fields = LOANS_WORDS[language].proposals.fields
      await elementSays(page, '[data-testid="chat-proposal"]', [fields.kunaInstalment, fields.bankInstalment], "the loan card does not set Kuna's instalment beside the printed one")
      if ((await card.$('[data-testid="chat-proposal-line-warning"], [data-testid="chat-proposal-warning"]')) === null)
        throw new Error('the loan card does not warn that its instalment differs from the printed one')
    },
  },
  extra: {
    name: 'loans-chat-extra-payment',
    accept: true,
    shows: async (page, card, language) => {
      await elementSays(page, '[data-testid="chat-proposal"]', [AMOUNTS.extra[language]], 'the card does not show the extra payment of 1,000')
    },
  },
  buy: {
    name: 'investments-chat-trade',
    accept: true,
    after: async (page, press, language, shoot, inspect) => {
      await ask(page, press, PROMPTS.sell[language])
      await page
        .waitForFunction(() => document.querySelectorAll('[data-testid="chat-answer"]').length >= 2, { timeout: 15_000 })
        .catch(() => {
          throw new Error('the chat gave no answer to the sale')
        })
      if ((await page.$('[data-testid="chat-proposal"][data-state="open"]')) !== null) throw new Error('the chat proposed a sale over the units held instead of saying it was refused')
      await elementSays(page, '[data-testid="chat-sent"]', [ASSIST_WORDS[language].sent.refusal(INVESTMENTS_NAME[language])], 'the chat did not send why Investments refused the sale')
      await delay(300)
      await inspect?.('the sale over the units held, refused')
      await shoot('investments-chat-trade-refused')
    },
  },
  listing: {
    name: 'investments-chat-listing',
    accept: true,
    before: async (page) => {
      await page.evaluate(() => localStorage.setItem('kuna.secret.twelvedata', 'made-up-twelve-data-key-0042'))
    },
    shows: async (page, card, language) => {
      await elementSays(
        page,
        '[data-testid="chat-proposal-note"]',
        [INVESTMENTS_CARDS[language].foundBySearch(['Twelve Data'], 'US000000DEF2')],
        'the listing card does not say the symbol search found the listing by its ISIN',
      )
    },
    after: async (page) => {
      await page.evaluate(() => localStorage.removeItem('kuna.secret.twelvedata'))
    },
  },
  copy: {
    name: 'investments-chat-copy',
    after: async (page, press, language, shoot, inspect) => {
      await pressSelector(page, press, '[data-testid="chat-proposal-accept"]')
      await page.waitForSelector('[data-testid="chat-proposal-undo"]', { visible: true, timeout: 15_000 })
      await ask(page, press, PROMPTS.copyAgain[language])
      await page
        .waitForFunction(() => document.querySelectorAll('[data-testid="chat-answer"]').length >= 2, { timeout: 15_000 })
        .catch(() => {
          throw new Error('the chat gave no answer to the second copy')
        })
      await elementSays(page, '[data-testid="chat-proposal"]', [COPY_WORDS[language].inKuna], 'the second card does not say a row is in Kuna already')
      await delay(300)
      await inspect?.('the second copy with a row already in Kuna')
      await shoot('investments-chat-copy-in-kuna')
    },
    shows: async (page, card, language) => {
      await elementSays(page, '[data-testid="chat-proposal"]', [COPY_WORDS[language].ties], 'the copy card does not say the cash adds up to the printed balances')
    },
  },
  file: {
    name: 'investments-chat-file-copy',
    attach: 'deposits',
    answersBefore: 1,
    before: async (page, press, language) => {
      await ask(page, press, PROMPTS.copy[language])
      await proposedCard(page, 1, 'the chat proposed no card for the typed rows')
      await pressSelector(page, press, '[data-testid="chat-proposal-accept"]')
      await page.waitForSelector('[data-testid="chat-proposal-undo"]', { visible: true, timeout: 15_000 })
    },
    shows: async (page, card, language) => {
      await elementSays(page, '[data-testid="chat-proposal-note"][data-tone="info"]', COPY_WORDS[language].lookAlike, 'the file card does not ask about the waiting row that looks like one Kuna has')
      await elementSays(
        page,
        '[data-testid="chat-proposal-read-files"]',
        [ASSIST_WORDS[language].proposal.madeAfterReading('chat-sample-deposits.csv')],
        'the file card does not say it was made after reading the file',
      )
    },
    after: async (page, press, language, shoot, inspect) => {
      await pressSelector(page, press, '[data-testid="chat-proposal-accept"]')
      await page.waitForFunction(() => document.querySelectorAll('[data-testid="chat-proposal-undo"]').length >= 2, { timeout: 15_000 })
      await ask(page, press, PROMPTS.lookAlike[language])
      await proposedCard(page, 3, 'the chat proposed no card for the look-alike')
      await elementSays(page, '[data-testid="chat-proposal"][data-state="open"]', [COPY_WORDS[language].inKuna], 'the look-alike card does not say the other row is in Kuna already')
      await delay(300)
      await acceptLooksReady(page)
      await inspect?.('the look-alike answered as another record, row by row')
      await shoot('investments-chat-look-alike')
    },
  },
  zero: {
    name: 'company-chat-statement-zero',
    shows: async (page, card, language) => {
      await elementSays(page, '[data-testid="chat-proposal"]', [COMPANY_WORDS[language].accountStartsAtZero('').slice(0, 24)], 'the statement card does not say the account starts at zero')
    },
  },
  revolut: {
    name: 'spending-chat-revolut-copy',
    attach: 'revolut',
    accept: true,
    shows: async (page) => {
      await elementSays(
        page,
        '[data-testid="chat-proposal"]',
        ['Corner market', 'Harbour bistro', 'ZET tram'],
        'the import card does not hold the completed rows the AI copied from the Revolut export',
      )
      const said = await page.$eval('[data-testid="chat-proposal"][data-state="open"]', (card) => card.textContent ?? '')
      if (said.includes('Night kiosk')) throw new Error('the import card holds the pending row of the Revolut export')
    },
  },
  rule: {
    name: 'spending-chat-rule-only-new',
    shows: async (page, card, language) => {
      const { apply } = RULE_WORDS[language]
      await elementSays(page, '[data-testid="chat-proposal-note"]', [apply.title], 'the rule card does not say how many rows already in the book would change')
      await elementSays(page, '[data-testid="chat-proposal-narrower"]', [ONLY_NEW_ROWS[language]], 'the rule card offers no Only new rows beside Accept')
    },
    after: async (page, press, language, shoot, inspect) => {
      await pressSelector(page, press, '[data-testid="chat-proposal-narrower"]')
      await page.waitForSelector('[data-testid="chat-proposal-undo"]', { visible: true, timeout: 15_000 }).catch(async () => {
        const refused = await page.evaluate(() => document.querySelector('[data-testid="chat-proposal-refused"]')?.textContent?.trim())
        throw new Error(`Only new rows did not land: ${refused ?? 'no Undo and no refusal'}`)
      })
      await delay(300)
      await inspect?.('the rule card written for new rows only, with Undo')
      await shoot('spending-chat-rule-only-new-done')
      await pressSelector(page, press, '[data-testid="chat-proposal-undo"]')
      await elementSays(page, '[data-testid="chat-proposal-over"]', [ASSIST_WORDS[language].proposal.undone], 'Undo did not say it was undone')
    },
  },
  valuation: {
    name: 'assets-chat-valuation',
    accept: true,
    shows: async (page, card, language) => {
      await elementSays(page, '[data-testid="chat-proposal"]', [AMOUNTS.valuation[language]], 'the card does not show the valuation of 210,000')
    },
  },
}

/** Puts a file on the open chat's prompt through its file input, as a person picks it, and waits until Kuna has read it. */
async function attachToChat(page, path) {
  const input = await page.waitForSelector('[data-testid="chat-attach-input"]', { timeout: 10_000 })
  await input.uploadFile(path)
  await page.waitForSelector('[data-testid="chat-file"][data-state="ready"]', { visible: true, timeout: 15_000 }).catch(() => {
    throw new Error('the file is not ready on the chat prompt')
  })
}

/**
 * A chat in Spending, Loans, Investments or Assets with a made-up key kept: a Revolut export goes to the AI as cells, and its copied rows become an import card with Undo, a loan offer is a card that sets Kuna's EKS and first instalment beside the
 * printed ones and warns where they differ, a bank loan from its contract warns where its first instalment differs, an extra payment on a bank loan, a buy of one unit and an Assets valuation are
 * cards with one Undo, a listing for a holding whose vendor does not know its symbol says the symbol search found it by its ISIN and lands with one Undo, a sale over the units held is refused, and rows the AI copied from an attached file ask about a
 * row that looks like a record Kuna has until the person answers for it. `files` holds the paths a card puts on the prompt.
 */
export function appChatCardFlowIn(language, card, files = {}) {
  const shape = CARDS[card]
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    try {
      await keepAiKey(page)
      await openChat(page, press)
      await shape.before?.(page, press, language)
      if (shape.attach !== undefined) await attachToChat(page, files[shape.attach])
      await ask(page, press, PROMPTS[card][language])
      const proposed = await proposedCard(page, (shape.answersBefore ?? 0) + 1, `the chat proposed no card for "${PROMPTS[card].en}"`)
      await shape.shows?.(page, proposed, language)
      await delay(300)
      await acceptLooksReady(page)
      await inspect?.(`the card for "${PROMPTS[card].en}"`)
      await shoot(shape.name)
      if (shape.accept) await acceptAndUndo(page, press, language, shoot, inspect, shape.name)
      await shape.after?.(page, press, language, shoot, inspect)
      await newChat(page, press)
    } finally {
      await forgetAssist(page)
    }
  }
}

/** The question the fake Assets chat answers from the law, and what its citation and its own knowledge must say, as each language writes them. */
const LAW_ANSWER = {
  en: { ask: 'How does customs count the months of a car?', cites: 'Used car value: How months count, checked', apart: "Not from Kuna's rules" },
  hr: { ask: 'Kako carina broji mjesece automobila?', cites: 'Used car value: How months count, provjereno', apart: 'Nije iz Kuninih pravila' },
}

/** A question of law in Assets: the chat reads the section of docs/law it rests on, cites it with the file, heading and day checked, and sets its own knowledge apart. */
export function appChatLawFlowIn(language) {
  const says = LAW_ANSWER[language]
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = (name) => shootAs(language === 'en' ? name : `${name}-${language}`)
    try {
      await keepAiKey(page)
      await openChat(page, press)
      await ask(page, press, says.ask)
      await page.waitForSelector('[data-status="ready"] [data-testid="chat-answer"] [data-testid="chat-citation"]', { visible: true, timeout: 15_000 }).catch(() => {
        throw new Error('the answer on the law cites no section')
      })
      await elementSays(page, '[data-testid="chat-citation"]', [says.cites], 'the citation does not name the file, the heading and the day it was checked')
      await elementSays(page, '[data-testid="chat-own-knowledge"]', [says.apart], "the answer does not set the model's own knowledge apart")
      await delay(300)
      await inspect?.('an answer on the law with its citation and its own knowledge apart')
      await shoot('assets-chat-law')
      await newChat(page, press)
    } finally {
      await forgetAssist(page)
    }
  }
}
