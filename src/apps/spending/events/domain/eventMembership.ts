import { shortestFirst } from './events'
import { countedRowOf } from '../../analytics/domain/countedRow'
import type { CountedRow } from '../../analytics/domain/countedRow'
import { keepsAnyPart } from '../../analytics/domain/partTotals'
import type { KeepsPart } from '../../analytics/domain/partTotals'
import type { EntriesLine } from '../../sharedCosts/domain/sharedCostEntries'
import type { Category } from '../../workbook/domain/category'
import type { Side } from '../../categories/domain/rowSide'
import { BY_DAYS, OUT_OF_EVENTS } from '../../workbook/domain/event'
import type { SpendingEvent } from '../../workbook/domain/event'
import type { TransactionItem } from '../../workbook/domain/transactionItem'
import type { CivilDate } from '../../../../shared/calendar/civilDate'
import { rangeContains } from '../../../../shared/calendar/dateRange'
import type { RecordId } from '../../../../shared/storage/domain/recordId'

/** The event a part of a row is in, from the part's choice, the row's day and the side the part counts on, or null. */
export type EventOfPart = (part: Pick<TransactionItem, 'event'>, day: CivilDate, side: Side) => RecordId | null

/**
 * Which event each part is in. A part put in an event by hand is in it on any side, and one taken out is in none. Otherwise a
 * part on the spending side joins the shortest event whose days cover its row's day, on a tie the one that starts later, then by
 * name and id, so the file's order never decides. A part on any other side joins no event by its day. A part that names an
 * event the file lacks goes by its day.
 */
export function eventMembership(events: readonly SpendingEvent[]): EventOfPart {
  const known = new Set(events.map((event) => event.id))
  const candidates = [...events].sort(shortestFirst)
  return ({ event }, day, side) => {
    if (event === OUT_OF_EVENTS) return null
    if (event !== BY_DAYS && known.has(event)) return event
    if (side !== 'spending') return null
    return candidates.find((candidate) => rangeContains(candidate.days, day))?.id ?? null
  }
}

/** Picks the parts of rows that are in the event, for its totals and for the rows Entries lists under it. */
export function partsInEvent(events: readonly SpendingEvent[], event: RecordId): KeepsPart {
  const eventOf = eventMembership(events)
  return (row, part, place) => eventOf(row.parts[place]!, row.day, part.side) === event
}

/** Whether a row, an entry's or a shared cost's, has a part in the event, so Entries filtered to it and the event's page list it. */
export function holdsPartOf(events: readonly SpendingEvent[], event: RecordId, categories: readonly Category[]): (row: CountedRow) => boolean {
  const byId = new Map(categories.map((category) => [category.id, category]))
  const keeps = partsInEvent(events, event)
  return (row) => keepsAnyPart(row, byId, keeps)
}

/** The lines of Entries with a part in the event, in the order given. */
export function eventEntryLines(lines: readonly EntriesLine[], events: readonly SpendingEvent[], event: RecordId, categories: readonly Category[]): EntriesLine[] {
  const holds = holdsPartOf(events, event, categories)
  return lines.filter((line) => holds(line.kind === 'entry' ? countedRowOf(line.row) : line.entry.counted))
}
