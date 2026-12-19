/**
 * Scrolls every list on the page that renders only the items near its window, end to end, so a row that renders only on the
 * way down, or a table whose rows keep measuring each other, shows up in the check. Such a list marks its items with
 * `data-index`, the window's lists and Nuxt UI's virtual table alike. Each list scrolls in the frame that holds it, or with
 * the page when no frame does.
 */

/** The most frames a list scrolls by, so a list that keeps growing as it scrolls ends the step. */
const MOST_STEPS = 400

/**
 * Scrolls each virtual list's frame from its top to its end by most of a frame at a time, two animation frames apart. It throws
 * when a virtual table's header cells change width on the way, since its columns then jump as the rows on screen change, and
 * when a row, such as a spacer, spans more columns than the header names, since a fixed layout hands that extra column room.
 */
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
        const { atEnd, problem } = await frames.evaluate(async (list, at) => {
          const frame = list[at]
          const height = frame === document.scrollingElement ? window.innerHeight : frame.clientHeight
          frame.scrollBy({ top: height * 0.8, behavior: 'instant' })
          await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
          const firstWidths = (window.__virtualTableWidths ??= new WeakMap())
          const columnsOf = (row) => [...row.cells].filter((cell) => getComputedStyle(cell).display !== 'none').reduce((sum, cell) => sum + cell.colSpan, 0)
          let problem = null
          for (const table of new Set([...frame.querySelectorAll('table [data-index]')].map((item) => item.closest('table')))) {
            const headed = table.tHead === null ? 0 : columnsOf(table.tHead.rows[0])
            const wider = [...table.querySelectorAll('tbody tr, tfoot tr')].find((row) => columnsOf(row) > headed)
            if (wider !== undefined) {
              problem ??= `a row of a virtual table spans ${columnsOf(wider)} columns under a header of ${headed}, and a fixed layout gives the column no header names part of the table's width`
            }
            const widths = [...table.querySelectorAll('thead th')].map((cell) => Math.round(cell.getBoundingClientRect().width)).join(' ')
            if (!firstWidths.has(table)) firstWidths.set(table, widths)
            else if (firstWidths.get(table) !== widths) problem ??= `a virtual table's columns changed width as it scrolled, from ${firstWidths.get(table)} px to ${widths} px`
          }
          return { atEnd: frame.scrollTop + height >= frame.scrollHeight - 1, problem }
        }, place)
        if (problem !== null) throw new Error(problem)
        if (atEnd) break
      }
    }
  } finally {
    await frames.dispose().catch(() => {})
  }
}
