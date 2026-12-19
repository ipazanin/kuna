/**
 * Finds a table in date order that shows a day on two rows in a row, or a row that hides a day other than the one above it. Only the
 * first row of a day under each heading shows its day, and the rest keep it for a screen reader alone. A row whose first cell spans
 * columns and holds words is a heading, which starts the days again, and one that holds none is a virtual list's spacer, after which
 * the day above is unknown. A row with no day at all, such as a part under its payment, starts the days again too.
 */

/** Each day the tables matching `selector` show twice in a row or hide wrongly, as a sentence. */
export function repeatedDaysOn(page, selector) {
  return page.evaluate(repeatedDaysOnScreen, selector)
}

/** Runs in the page. */
function repeatedDaysOnScreen(selector) {
  const textOf = (cell, hidden) => {
    const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT)
    let text = ''
    for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
      if ((node.parentElement?.closest('.sr-only') !== null) === hidden) text += node.textContent
    }
    return text.replace(/\s+/g, ' ').trim()
  }
  const found = []
  for (const table of document.querySelectorAll(selector)) {
    /** The day the rows above show, '' where the days start again, and null after a spacer. */
    let above = ''
    for (const row of table.querySelectorAll('tbody tr')) {
      const first = row.cells[0]
      if (first === undefined) continue
      if (first.colSpan > 1) {
        above = first.textContent.trim() === '' ? null : ''
        continue
      }
      const shown = textOf(first, false)
      const hidden = textOf(first, true)
      if (shown !== '') {
        if (shown === above) found.push(`the table in date order shows "${shown}" on two rows in a row, though only the first row of a day shows it`)
        above = shown
      } else if (hidden === '') {
        above = ''
      } else if (above !== null && hidden !== above) {
        found.push(`a row of the table in date order hides its day "${hidden}" under ${above === '' ? 'a heading' : `"${above}"`}, so it reads as another day`)
      }
    }
  }
  return found
}
