/**
 * Finds a table in date order that shows a day on two rows in a row, or a row that hides a day other than the one above it. Only the
 * first row of a day under each heading shows its day, and the rest keep it for a screen reader alone. A row whose first cell spans
 * columns and holds words is a heading, which starts the days again, and one that holds none is a virtual list's spacer, after which
 * the day above is unknown. A row with no day at all, such as a part under its payment, starts the days again too.
 */

/** From this window width, with no chat docked, every list the check names shows as a table and not as phone rows. */
export const EVERY_DATED_TABLE_FROM = 1024

/**
 * Each day the tables matching `selector` show twice in a row or hide wrongly, as a sentence. With `required`, the check also fails
 * when it finds no such table or no row that shows a day, so a renamed test id or an empty table cannot turn it off.
 */
export function repeatedDaysOn(page, selector, { required = false } = {}) {
  return page.evaluate(repeatedDaysOnScreen, selector, required)
}

/** Runs in the page, so it reads nothing from this module. */
export function repeatedDaysOnScreen(selector, required) {
  const textOf = (cell, hidden) => {
    const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT)
    let text = ''
    for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
      if ((node.parentElement?.closest('.sr-only') !== null) === hidden) text += node.textContent
    }
    return text.replace(/\s+/g, ' ').trim()
  }
  const tables = [...document.querySelectorAll(selector)]
  const found = []
  let datedRows = 0
  for (const table of tables) {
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
        datedRows += 1
        if (shown === above) found.push(`the table in date order shows "${shown}" on two rows in a row, though only the first row of a day shows it`)
        above = shown
      } else if (hidden === '') {
        above = ''
      } else if (above !== null && hidden !== above) {
        found.push(`a row of the table in date order hides its day "${hidden}" under ${above === '' ? 'a heading' : `"${above}"`}, so it reads as another day`)
      }
    }
  }
  if (required && tables.length === 0) found.push(`no table matches ${selector}, so no day was checked`)
  else if (required && datedRows === 0) found.push(`the table at ${selector} shows no row with a day, so no day was checked`)
  return found
}
