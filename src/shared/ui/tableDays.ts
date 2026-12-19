import type { CivilDate } from '../calendar/civilDate'

/**
 * A row of a table in date order: the day it shows, or null for a heading or a row that shows no day, after which the days start
 * again. A row with lines under it
 * that show days of their own, such as a shared cost's entries, gives the day of its last line too, which the next row follows.
 */
export type TableDay = CivilDate | null | { readonly day: CivilDate; readonly lastLine: CivilDate }

/**
 * Whether each row of a table in date order shows its day, which only the first row of a day under each heading does. A row
 * that hides its day keeps it for a screen reader, so every row still reads its day. A null row's own answer means nothing.
 */
export function daysShown(rows: readonly TableDay[]): readonly boolean[] {
  let above: CivilDate | null = null
  return rows.map((row) => {
    if (row === null) {
      above = null
      return false
    }
    const day = typeof row === 'string' ? row : row.day
    const shows = day !== above
    above = typeof row === 'string' ? row : row.lastLine
    return shows
  })
}
