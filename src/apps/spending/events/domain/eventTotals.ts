import { partsInEvent } from './eventMembership'
import { eventsNewestFirst } from './events'
import { partTotals } from '../../analytics/domain/partTotals'
import type { PartTotals } from '../../analytics/domain/partTotals'
import type { CountedRow } from '../../analytics/domain/countedRow'
import type { PayeeDirectory } from '../../payees/domain/payeeDirectory'
import { payeeTotals } from '../../payees/domain/payeeTotals'
import type { PayeeTotals } from '../../payees/domain/payeeTotals'
import type { Category } from '../../workbook/domain/category'
import type { SpendingEvent } from '../../workbook/domain/event'
import type { RecordId } from '../../../../shared/storage/domain/recordId'

/** An event's figures, counted as Spending's month counts them, over every part in it. */
export interface EventTotals extends PartTotals {
  readonly event: SpendingEvent
}

/** One event as its page shows it: its figures, and each payee with a part in it as Payees counts them over those parts alone. */
export interface EventSplit {
  readonly totals: EventTotals
  readonly payees: readonly PayeeTotals[]
}

function totalsOfEvent(rows: readonly CountedRow[], byId: ReadonlyMap<RecordId, Category>, events: readonly SpendingEvent[], event: SpendingEvent): EventTotals {
  return { event, ...partTotals(rows, byId, partsInEvent(events, event.id)) }
}

/** Every event with what it counts, newest first by its first day, then by name. Events move no month total or limit. */
export function eventTotals(rows: readonly CountedRow[], categories: readonly Category[], events: readonly SpendingEvent[]): readonly EventTotals[] {
  const byId = new Map(categories.map((category) => [category.id, category]))
  return eventsNewestFirst(events).map((event) => totalsOfEvent(rows, byId, events, event))
}

/** The event's figures, the same as `eventTotals` gives it, with what each payee counts in it. A part with no payee counts under none. */
export function eventSplit(
  rows: readonly CountedRow[],
  categories: readonly Category[],
  directory: Pick<PayeeDirectory, 'payees'>,
  events: readonly SpendingEvent[],
  event: SpendingEvent,
): EventSplit {
  const byId = new Map(categories.map((category) => [category.id, category]))
  return { totals: totalsOfEvent(rows, byId, events, event), payees: payeeTotals(rows, categories, directory, partsInEvent(events, event.id)) }
}
