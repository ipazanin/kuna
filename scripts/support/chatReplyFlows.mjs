/**
 * The reply buttons under a chat answer, which the visual and touch checks share: Go on once an answer ended on the limit of
 * lookups, and the choices an answer offers. Each flow keeps the made-up key, since the chat shows only while a key is kept.
 */

import { CHAT_WORDS, allowIfAsked, forgetAssist, keepAiKey, named, openChat, sendInChat } from './chatFlows.mjs'
import { delay, pressSelector } from './pressing.mjs'

/** A message that keeps the fake model looking things up until the limit of lookups ends its answer shows Go on, and Go on sends the next step. */
export function chatGoOnButtonFlowIn(language) {
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = named(shootAs, language)
    const words = CHAT_WORDS[language]
    try {
      await keepAiKey(page)
      await openChat(page, press)
      await sendInChat(page, press, language === 'en' ? 'Look everything up' : 'Potraži sve')
      await allowIfAsked(page, press)
      const button = await page.waitForSelector('[data-testid="chat-go-on"]', { visible: true, timeout: 30_000 }).catch(() => {
        throw new Error('an answer that ended on the limit of lookups shows no Go on button')
      })
      const said = await button.evaluate((element) => element.textContent?.trim() ?? '')
      if (said !== words.chat.goOnButton) throw new Error(`the Go on button says "${said}"`)
      await page.mouse.move(0, 0)
      await delay(300)
      await inspect?.('the answer that ended on the limit of lookups, with Go on')
      await shoot('chat-go-on-button')
      await pressSelector(page, press, '[data-testid="chat-go-on"]')
      await page
        .waitForFunction((goOn) => [...document.querySelectorAll('[data-testid="chat-question"]')].some((element) => element.textContent?.trim() === goOn), { timeout: 15_000 }, words.chat.goOn)
        .catch(() => {
          throw new Error('Go on did not send the next step')
        })
      await page.waitForSelector('[data-testid="chat-send"]:not([disabled])', { timeout: 15_000 }).catch(() => null)
      if ((await page.$('[data-testid="chat-go-on"]')) !== null) throw new Error('Go on stays after it was sent')
    } finally {
      await forgetAssist(page)
    }
  }
}

/** What the person types for the fake model to list its ways and offer them as buttons, and the choices it offers. */
const WHICH_WAY = {
  en: { ask: 'Ask me which way', choices: ['Just this payment', 'Every payment to them'] },
  hr: { ask: 'Pitaj me koji način', choices: ['Samo ovo plaćanje', 'Sva plaćanja njima'] },
}

/** A message the fake model answers with two ways shows a button for each, and a tap sends that way word for word as the person's message. */
export function chatChoicesFlowIn(language) {
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = named(shootAs, language)
    const { ask, choices } = WHICH_WAY[language]
    try {
      await keepAiKey(page)
      await openChat(page, press)
      await sendInChat(page, press, ask)
      await allowIfAsked(page, press)
      await page.waitForSelector('[data-testid="chat-choice"]', { visible: true, timeout: 30_000 }).catch(() => {
        throw new Error('an answer that offered choices shows no buttons')
      })
      const shown = await page.$$eval('[data-testid="chat-choice"]', (buttons) => buttons.map((button) => button.textContent?.trim() ?? ''))
      if (JSON.stringify(shown) !== JSON.stringify(choices)) throw new Error(`the choices read ${JSON.stringify(shown)}`)
      await page.mouse.move(0, 0)
      await delay(300)
      await inspect?.('the answer with its two choices as buttons')
      await shoot('chat-choices')
      const [, second] = await page.$$('[data-testid="chat-choice"]')
      await press(second)
      await page
        .waitForFunction((pick) => [...document.querySelectorAll('[data-testid="chat-question"]')].some((element) => element.textContent?.trim() === pick), { timeout: 15_000 }, choices[1])
        .catch(() => {
          throw new Error("the pick did not go as the person's message")
        })
      await page.waitForSelector('[data-testid="chat-send"]:not([disabled])', { timeout: 15_000 }).catch(() => null)
      if ((await page.$('[data-testid="chat-choice"]')) !== null) throw new Error('the choices stay after a pick was sent')
      await inspect?.('the pick sent and answered')
      await shoot('chat-choice-picked')
    } finally {
      await forgetAssist(page)
    }
  }
}
