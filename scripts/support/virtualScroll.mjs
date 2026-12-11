/**
 * Scrolls every list on the page that renders only the items near its window, end to end, so a row that renders only on the
 * way down, or a table whose rows keep measuring each other, shows up in the check. Such a list marks its items with
 * `data-index`, the window's lists and Nuxt UI's virtual table alike. Each list scrolls in the frame that holds it, or with
 * the page when no frame does.
 */

/** The most frames a list scrolls by, so a list that keeps growing as it scrolls ends the step. */
const MOST_STEPS = 400

/** Scrolls each virtual list's frame from its top to its end by most of a frame at a time, two animation frames apart. */
export async function scrollVirtualListsOn(page) {
  const frames = await page.evaluateHandle(() => {
    const scrolls = (element) => element.scrollHeight > element.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(element).overflowY)
    const found = new Set()
    for (const item of document.querySelectorAll('[data-index]')) {
      let frame = item.parentElement
      while (frame !== null && !scrolls(frame)) frame = frame.parentElement
      found.add(frame ?? document.scrollingElement)
    }
    return [...found]
  })
  try {
    const count = await frames.evaluate((list) => list.length)
    for (let place = 0; place < count; place += 1) {
      await frames.evaluate((list, at) => list[at].scrollTo({ top: 0, behavior: 'instant' }), place)
      for (let step = 0; step < MOST_STEPS; step += 1) {
        const atEnd = await frames.evaluate(async (list, at) => {
          const frame = list[at]
          const height = frame === document.scrollingElement ? window.innerHeight : frame.clientHeight
          frame.scrollBy({ top: height * 0.8, behavior: 'instant' })
          await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
          return frame.scrollTop + height >= frame.scrollHeight - 1
        }, place)
        if (atEnd) break
      }
    }
  } finally {
    await frames.dispose().catch(() => {})
  }
}
