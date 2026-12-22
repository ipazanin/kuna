import { dialogGone } from './flowHelpers.mjs'

/**
 * Presses a dialog's Save or Delete through `pressWrite` and waits until the dialog holding `form` is gone, failing when its title or buttons
 * say anything else on the way. A dialog that works out Add or Save from the book would flip as the write changes the book while it closes.
 */
export async function closesWithWordsHeld(page, form, pressWrite) {
  await page.evaluate((selector) => {
    const dialog = document.querySelector(selector)?.closest('[role="dialog"]')
    if (!dialog) throw new Error(`${selector} is in no open dialog`)
    const said = () => {
      const parts = [dialog.querySelector('[data-slot="title"]'), dialog.querySelector('[data-slot="footer"]')]
      return dialog.isConnected && parts.every((part) => part !== null) ? parts.map((part) => part.textContent.replace(/\s+/g, ' ').trim()).join(' | ') : null
    }
    const heard = [said()]
    window.kunaDialogWords = heard
    new MutationObserver(() => {
      const now = said()
      if (now !== null && now !== heard.at(-1)) heard.push(now)
    }).observe(dialog, { childList: true, characterData: true, subtree: true })
  }, form)
  await pressWrite()
  await dialogGone(page, form)
  const heard = await page.evaluate(() => window.kunaDialogWords)
  if (heard.length > 1) throw new Error(`the dialog's title and buttons changed between the press and closing: ${heard.map((words) => `"${words}"`).join(' then ')}`)
}
