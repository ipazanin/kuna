import { monthCase } from './monthCase'
import { monthLabel, monthNoYearLabel } from './monthLabel'
import { yearOfMonth } from './monthKey'
import type { MonthKey } from './monthKey'
import { words } from './words'

/**
 * A span of months worded "from X to Y" inside a sentence, its year once within a year: "from Jan to Jun 2026" and
 * "from Nov 2025 to Feb 2026", or "od siječnja do lipnja 2026." in Croatian, where each month stands in the genitive after od and do.
 */
export function monthSpanInText(from: MonthKey, to: MonthKey): string {
  const first = yearOfMonth(from) === yearOfMonth(to) && from !== to ? monthNoYearLabel(from) : monthLabel(from)
  return words.span(monthCase(first, 'genitive'), monthCase(monthLabel(to), 'genitive'))
}
