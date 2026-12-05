/** How many times a screen opens again after Chrome says the frame navigating to it was detached. */
const DETACHED_RETRIES = 2

/**
 * Opens the address, and opens it again up to twice when Chrome says the frame navigating there was detached, a failure of Chrome's own
 * that says nothing about the screen. Any other failure throws as it came, and so does that one once the retries are spent.
 */
export async function openScreen(page, url, options) {
  for (let retry = 0; ; retry += 1) {
    try {
      return await page.goto(url, options)
    } catch (failure) {
      if (retry === DETACHED_RETRIES || !String(failure?.message ?? failure).includes('Navigating frame was detached')) throw failure
    }
  }
}
