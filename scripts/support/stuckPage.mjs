/**
 * Fails a check's work on a page whose main thread stops answering, as a page that measures and renders without end does,
 * after a few seconds instead of at the protocol's 180 s timeout on whatever call the work was making.
 */

/** How long the page may leave a question unanswered before the run calls it stuck. */
const STUCK_AFTER_MS = 8_000

/** How often the page is asked whether it still answers. */
const ASKED_EVERY_MS = 1_000

/** A page that stopped answering, which answers no screenshot either. */
export class PageStuckError extends Error {}

// The watch's timers keep no run alive once its checks are done.
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms).unref())

/**
 * Runs `work` while asking the page every second for a trivial answer, and rejects as soon as one takes longer than
 * STUCK_AFTER_MS. A question that fails, such as one asked while the page navigates, counts as answered.
 */
export async function failingWhenStuck(page, work) {
  let working = true
  const stuck = new Promise((_, reject) => {
    void (async () => {
      while (working) {
        const asked = Date.now()
        const answered = await Promise.race([page.evaluate(() => true).catch(() => true), delay(STUCK_AFTER_MS).then(() => false)])
        if (!working) return
        if (!answered) {
          reject(new PageStuckError(`the page stopped answering for ${Math.round((Date.now() - asked) / 1000)} s, as a page that measures and renders without end does`))
          return
        }
        await delay(ASKED_EVERY_MS)
      }
    })()
  })
  try {
    return await Promise.race([work(), stuck])
  } finally {
    working = false
  }
}
