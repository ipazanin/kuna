/**
 * The chat's own steps that the visual, touch and Firefox checks share: keeping a made-up key, opening the chat, sending,
 * starting a new chat and giving the page back. `press` clicks or taps an element handle.
 */

import { en as chatEnglish, hr as chatCroatian } from '../../src/shared/ai/presentation/words.ts'
import { delay, pressSelector } from './pressing.mjs'

/** The chat's words in each language a flow runs in. */
export const CHAT_WORDS = { en: chatEnglish, hr: chatCroatian }

/** The screenshot name in the flow's language: English as is, Croatian with `-hr`. */
export function named(shoot, language) {
  return (name) => shoot(language === 'en' ? name : `${name}-${language}`)
}

/** A made-up Anthropic key the assistant is given, whose whole text must never come back on screen. */
export const MADE_UP_ANTHROPIC_KEY = 'made-up-anthropic-key-0042'

/** With the Anthropic key, a made-up OpenAI key kept, Anthropic picked, Anonymise off for Anthropic and Company's yes as an older Kuna kept it, which becomes the yes for Anthropic. */
export const TWO_KEYS_ANONYMISE_OFF = {
  'kuna.secret.openai': 'made-up-openai-key-0077',
  'kuna.assist-provider': 'anthropic',
  'kuna.assist.company': 'on',
  'kuna.assist-anonymise': 'anthropic',
}

/** Keeps the made-up Anthropic key in this browser with any other choices `stored` names, then loads the page again with them. */
export async function keepAiKey(page, stored = {}) {
  await page.evaluate(
    (key, choices) => {
      localStorage.setItem('kuna.secret.anthropic', key)
      for (const [name, choice] of Object.entries(choices)) localStorage.setItem(name, choice)
    },
    MADE_UP_ANTHROPIC_KEY,
    stored,
  )
  await page.reload({ waitUntil: 'networkidle0' })
}

/** Forgets the AI keys, the times of their last changes, the assistant's switches, Anonymise and the models in this browser, so the next flows start without them. */
export async function forgetAssist(page) {
  await page.evaluate(() =>
    Object.keys(localStorage)
      .filter((key) => /^kuna\.secret(-changed)?\.(anthropic|openai|openrouter)$/.test(key) || key.startsWith('kuna.assist'))
      .forEach((key) => localStorage.removeItem(key)),
  )
}

/** Opens the chat from the shell, unless it shows already. */
export async function openChat(page, press) {
  const shown = await page.$eval('[data-testid="chat-panel"]', (panel) => panel.getClientRects().length > 0).catch(() => false)
  if (!shown) await pressSelector(page, press, '[data-testid="chat-open"]')
  await page.waitForSelector('[data-testid="chat-panel"]', { visible: true, timeout: 10_000 })
}

/** Types a message in the open chat and sends it. */
export async function sendInChat(page, press, text) {
  const prompt = await pressSelector(page, press, 'textarea[data-testid="chat-prompt"]')
  await prompt.type(text)
  await pressSelector(page, press, '[data-testid="chat-send"]')
}

/**
 * Scrolls the page beside a docked chat down, sends a message and checks that the page never moved while the chat took it,
 * since a message that scrolled its way into view would carry the page along. It presses the prompt and Send where they
 * stand, because pressSelector's own scroll to the middle would move the page before the chat does anything.
 */
export async function sendLeavesPageWhereItWas(page, press, text) {
  const scrolledTo = await page.evaluate(async () => {
    window.scrollTo(0, 200)
    await new Promise((resolve) => setTimeout(resolve, 100))
    window.pageMoves = []
    window.addEventListener('scroll', () => window.pageMoves.push(window.scrollY))
    return window.scrollY
  })
  if (scrolledTo < 1) throw new Error('the page beside the docked chat has no room to scroll, so a send cannot show whether it moves the page')
  const prompt = await page.waitForSelector('textarea[data-testid="chat-prompt"]', { visible: true, timeout: 10_000 })
  await press(prompt)
  await prompt.type(text)
  await press(await page.waitForSelector('[data-testid="chat-send"]', { visible: true, timeout: 10_000 }))
  await delay(800)
  const moves = await page.evaluate(() => window.pageMoves)
  if (moves.length > 0) throw new Error(`sending a message moved the page beside the docked chat from ${scrolledTo} to ${moves.join(', ')}`)
}

/**
 * Moves the pointer off the page, where a press may have left it over Accept, waits until Accept's colour has settled,
 * and checks that every open card's Accept is neither disabled nor hovered, so a screenshot never catches it faded.
 */
export async function acceptLooksReady(page) {
  await page.mouse.move(0, 0)
  await page
    .waitForFunction(() => [...document.querySelectorAll('[data-testid="chat-proposal-accept"]')].every((button) => button.getAnimations().length === 0), { timeout: 5_000 })
    .catch(() => {
      throw new Error("a card's Accept is still changing colour")
    })
  const faded = await page.$$eval('[data-testid="chat-proposal"][data-state="open"] [data-testid="chat-proposal-accept"]', (buttons) =>
    buttons.flatMap((button) => [...(button.disabled ? ['disabled'] : []), ...(button.matches(':hover') ? ['hovered'] : [])]),
  )
  if (faded.length > 0) throw new Error(`a card's Accept shows ${faded.join(' and ')} just before the screenshot`)
}

/**
 * Waits until the chat panel has stopped moving: no animation that ends runs in it, as a spinner never does, and none of its buttons moved over the last five
 * frames. Below the width that docks it the panel takes the page's place while the yes card lays out, and a press before then misses.
 */
export async function panelSettled(page) {
  await page
    .waitForFunction(
      () =>
        new Promise((resolve) => {
          const panel = document.querySelector('[data-testid="chat-panel"]')
          if (panel === null) return resolve(false)
          const layout = () => JSON.stringify([...panel.querySelectorAll('button')].map((button) => button.getBoundingClientRect()))
          const first = layout()
          let frames = 0
          const next = () => {
            frames += 1
            if (layout() !== first || panel.getAnimations({ subtree: true }).some((animation) => animation.effect?.getTiming().iterations !== Infinity)) return resolve(false)
            if (frames === 5) return resolve(true)
            requestAnimationFrame(next)
          }
          requestAnimationFrame(next)
        }),
      { timeout: 5_000 },
    )
    .catch(() => {
      throw new Error('the chat panel kept moving')
    })
}

/** Allows the chat when it asks first, once the panel has settled, and goes on when it does not ask within five seconds. */
export async function allowIfAsked(page, press) {
  const allow = await page.waitForSelector('[data-testid="chat-allow"]', { visible: true, timeout: 5_000 }).catch(() => null)
  if (allow === null) return
  await panelSettled(page)
  await press(allow)
}

/**
 * Waits until this browser keeps the chat sessions wanted: none at all when `cardState` is null, one with an answer when
 * it is `answered`, or one whose card ended in `cardState`. A chat is kept in the background, so a reload that does not wait can race it.
 */
async function savedChatSettled(page, cardState, failure) {
  await page
    .waitForFunction(
      async (wanted) => {
        if (!(await indexedDB.databases()).some((database) => database.name === 'kuna-chat')) return wanted === null
        return new Promise((resolve) => {
          const opening = indexedDB.open('kuna-chat')
          opening.onerror = () => resolve(false)
          opening.onsuccess = () => {
            const database = opening.result
            const reading = database.transaction('chat').objectStore('chat').getAll()
            reading.onsuccess = () => {
              database.close()
              const lines = reading.result.flatMap((kept) => kept.lines)
              if (wanted === null) resolve(reading.result.length === 0)
              else if (wanted === 'answered') resolve(lines.some((line) => line.role === 'assistant' && line.text !== ''))
              else resolve(lines.some((line) => line.proposals.some((proposal) => proposal.state === wanted)))
            }
          }
        })
      },
      { timeout: 5_000, polling: 100 },
      cardState,
    )
    .catch(() => {
      throw new Error(failure)
    })
}

/** Waits until this browser keeps no chat session at all, as after Sign out. */
export async function savedChatGone(page) {
  await savedChatSettled(page, null, 'a chat is still kept in this browser')
}

/** Waits until this browser keeps a card that ended in `state`, so a session gone on with later shows how it ended. */
export async function savedCardEnded(page, state) {
  await savedChatSettled(page, state, `this browser never kept a card that ended ${state}`)
}

/** Waits until this browser keeps a chat with an answer, as an earlier session. */
export async function savedChatAnswered(page) {
  await savedChatSettled(page, 'answered', 'this browser never kept the answer')
}

/** Starts a new chat in the open chat, unless it is empty, so the next flow of a touch session that finds it open writes in an empty one. */
export async function newChat(page, press) {
  const started = await page.$('[data-testid="chat-new"]')
  if (started === null) return
  await press(started)
  await page.waitForSelector('[data-testid="chat-empty"]', { visible: true, timeout: 5_000 }).catch(() => {
    throw new Error('New chat left the conversation on screen')
  })
}

/** Closes the chat where it covers the page, below the width that docks it beside the page. */
export async function giveThePageBack(page, press) {
  const close = await page.$('[data-testid="chat-close"]')
  const docked = await page.evaluate(() => document.querySelector('[data-chat-place="dock"]') !== null)
  if (close !== null && !docked) {
    await press(close)
    await page.waitForFunction(() => !document.querySelector('[data-testid="chat-panel"]'), { timeout: 5_000 })
  }
}

/**
 * Plays a keyboard as iOS Safari reports one on the chat in the page's place: the visible part of the page shrinks and is
 * scrolled down by the keyboard's height until the page scrolls to its top. The top bar stays in the visible part, the
 * prompt ends at the keyboard, and once the keyboard goes the chat takes the room back. Places are read against the
 * visible part, since the page's own top can sit out of sight above it.
 */
export async function topBarStaysOverKeyboard(page) {
  const KEYBOARD = 300
  const place = () =>
    page.evaluate(() => {
      const bar = document.querySelector('header.top-bar').getBoundingClientRect()
      const pane = document.querySelector('[data-testid="chat-pane"]').getBoundingClientRect()
      const viewport = window.visualViewport
      return { barTop: bar.top, paneBottom: pane.bottom, shownTop: viewport.offsetTop, shownBottom: viewport.offsetTop + viewport.height }
    })
  const before = await place()
  await page.evaluate((keyboard) => {
    const viewport = window.visualViewport
    const height = viewport.height - keyboard
    let offsetTop = keyboard
    Object.defineProperty(viewport, 'height', { configurable: true, get: () => height })
    Object.defineProperty(viewport, 'offsetTop', { configurable: true, get: () => offsetTop })
    const scrollPage = window.scrollTo
    window.scrollTo = Object.assign(
      (...place) => {
        offsetTop = 0
        scrollPage.apply(window, place)
      },
      { scrollPage },
    )
    viewport.dispatchEvent(new Event('resize'))
  }, KEYBOARD)
  await delay(100)
  const open = await place()
  await page.evaluate(() => {
    const viewport = window.visualViewport
    delete viewport.height
    delete viewport.offsetTop
    window.scrollTo = window.scrollTo.scrollPage
    viewport.dispatchEvent(new Event('resize'))
  })
  await delay(100)
  const after = await place()
  if (open.barTop < open.shownTop) throw new Error(`with the keyboard open the top bar sits at ${open.barTop}, above the visible part that starts at ${open.shownTop}`)
  if (Math.abs(open.paneBottom - open.shownBottom) > 1) throw new Error(`with the keyboard open the chat ends at ${open.paneBottom}, not at the keyboard's top ${open.shownBottom}`)
  if (Math.abs(after.paneBottom - before.paneBottom) > 1) throw new Error(`once the keyboard goes the chat ends at ${after.paneBottom}, not ${before.paneBottom}`)
}
