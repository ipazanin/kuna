/**
 * The buttons that end or answer a chat answer, which the visual and touch checks share: Stop while an answer comes, Go on
 * once an answer ended on the limit of lookups, and the choices an answer offers. Each flow keeps the made-up key, since
 * the chat shows only while a key is kept.
 */

import { WHICH_WAY } from '../../src/shared/ai/infrastructure/fake/fakeChatReply.ts'
import { CHAT_WORDS, allowIfAsked, forgetAssist, keepAiKey, named, openChat, sendInChat } from './chatFlows.mjs'
import { delay, pressSelector } from './pressing.mjs'

/** What the person asks and then types while the answer comes, in each language. */
const STOP_WORDS = {
  en: { ask: 'What does Kuna keep?', draft: 'And where is it kept?' },
  hr: { ask: 'Što Kuna čuva?', draft: 'A gdje se čuva?' },
}

/** The questions on screen, oldest first. */
function questionsShown(page) {
  return page.$$eval('[data-testid="chat-question"]', (elements) => elements.map((element) => element.textContent?.trim() ?? ''))
}

/** Waits until Send has turned to Stop while an answer comes, or back to Send once nothing does, by the button's type, which only Send submits. */
async function sendButtonIs(page, shows, why) {
  const type = shows === 'stop' ? 'button' : 'submit'
  await page.waitForSelector(`[data-testid="chat-send"][type="${type}"]`, { timeout: 15_000 }).catch(() => {
    throw new Error(why)
  })
}

/**
 * Stop while the slow fake model answers (`?ai=slow`), with a question typed meanwhile, ends the answer and sends nothing:
 * not the question typed, not Go on. Stopped shows under the question it stopped. The question typed stays in the box until Send, which sends it, and Stop ends that answer too.
 */
export function chatStopFlowIn(language) {
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = named(shootAs, language)
    const { ask, draft } = STOP_WORDS[language]
    const words = CHAT_WORDS[language]
    try {
      await keepAiKey(page)
      await openChat(page, press)
      await sendInChat(page, press, ask)
      await allowIfAsked(page, press)
      await sendButtonIs(page, 'stop', 'Send did not turn to Stop while the answer comes')
      const prompt = await pressSelector(page, press, 'textarea[data-testid="chat-prompt"]')
      await prompt.type(draft)
      const before = await questionsShown(page)
      await pressSelector(page, press, '[data-testid="chat-send"]')
      await delay(1_500)
      const after = await questionsShown(page)
      if (JSON.stringify(after) !== JSON.stringify(before)) throw new Error(`Stop sent a message by itself: the questions read ${JSON.stringify(after)}`)
      await sendButtonIs(page, 'send', 'Stop did not end the answer')
      const kept = await page.$eval('textarea[data-testid="chat-prompt"]', (box) => box.value)
      if (kept !== draft) throw new Error(`the question typed while the answer came reads "${kept}" after Stop`)
      const marks = await page.$$eval('[data-testid="chat-stopped"]', (elements) => elements.map((element) => element.textContent?.trim() ?? ''))
      if (JSON.stringify(marks) !== JSON.stringify([words.answer.stopped])) throw new Error(`the stopped answer under the question reads ${JSON.stringify(marks)}, not one "${words.answer.stopped}"`)
      const stoppedUnderQuestion = await page.$eval('[data-testid="chat-question"]', (question) =>
        Boolean(question.compareDocumentPosition(document.querySelector('[data-testid="chat-stopped"]')) & Node.DOCUMENT_POSITION_FOLLOWING),
      )
      if (!stoppedUnderQuestion) throw new Error(`"${words.answer.stopped}" does not sit under the stopped question`)
      await page.mouse.move(0, 0)
      await delay(300)
      await inspect?.('the answer stopped, with the question typed meanwhile still in the box')
      await shoot('chat-stopped')
      await pressSelector(page, press, '[data-testid="chat-send"]')
      await page
        .waitForFunction((typed) => [...document.querySelectorAll('[data-testid="chat-question"]')].some((element) => element.textContent?.trim() === typed), { timeout: 15_000 }, draft)
        .catch(() => {
          throw new Error('Send did not send the question kept in the box')
        })
      await sendButtonIs(page, 'stop', 'Send did not turn to Stop for the question kept in the box')
      await pressSelector(page, press, '[data-testid="chat-send"]')
      await sendButtonIs(page, 'send', 'Stop did not end the second answer')
    } finally {
      await forgetAssist(page)
    }
  }
}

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

/**
 * A message the fake model answers with two ways lists each way's name and sentence above a button for each, and a tap
 * sends that way word for word as the person's message while the list stays.
 */
export function chatChoicesFlowIn(language) {
  return async (page, { press, shoot: shootAs, inspect }) => {
    const shoot = named(shootAs, language)
    const { ask, ways } = WHICH_WAY[language]
    const choices = ways.map((way) => way.name)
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
      const listed = await page.$$eval('[data-testid="chat-ways"] li', (items) =>
        items.map((item) => ({ name: item.querySelector('strong')?.textContent?.trim() ?? '', text: item.textContent?.replace(/\s+/g, ' ').trim() ?? '' })),
      )
      const listedRight = listed.length === ways.length && ways.every((way, at) => listed[at].name === way.name && listed[at].text.endsWith(way.says))
      if (!listedRight) throw new Error(`the ways read ${JSON.stringify(listed)}`)
      const listAboveButtons = await page.$eval('[data-testid="chat-ways"]', (list) => {
        const buttons = [...document.querySelectorAll('[data-testid="chat-choice"]')]
        return buttons.every((button) => list.getBoundingClientRect().bottom <= button.getBoundingClientRect().top)
      })
      if (!listAboveButtons) throw new Error('the ways do not show above their buttons')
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
      if ((await page.$('[data-testid="chat-ways"]')) === null) throw new Error('the ways went with the buttons after a pick was sent')
      await inspect?.('the pick sent and answered')
      await shoot('chat-choice-picked')
    } finally {
      await forgetAssist(page)
    }
  }
}
