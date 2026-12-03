import { partsInEvent } from './eventMembership'
import { eventsNewestFirst } from './events'
import { keepsAnyPart, partTotals } from '../../analytics/domain/partTotals'
import type { KeepsPart, PartTotals } from '../../analytics/domain/partTotals'
import type { CountedRow } from '../../analytics/domain/countedRow'
import type { PayeeDirectory } from '../../payees/domain/payeeDirectory'
import { payeeTotals } from '../../payees/domain/payeeTotals'
import type { PayeeTotals } from '../../payees/domain/payeeTotals'
import type { Category } from '../../workbook/domain/category'
import type { SpendingEvent } from '../../workbook/domain/event'
import { addDays } from '../../../../shared/calendar/civilDate'
import type { CivilDate } from '../../../../shared/calendar/civilDate'
import type { Money } from '../../../../shared/money/money'
import type { RecordId } from '../../../../shared/storage/domain/recordId'

/** An event's figures, counted as Spending's month counts them, over every part in it. */
export interface EventTotals extends PartTotals {
  readonly event: SpendingEvent
}

/** What the parts of an event on one day count. */
export interface EventDay extends PartTotals {
  readonly day: CivilDate
}

/** One event as its page shows it: its figures, what each spending category and each day counts in it, and each payee with a part in it as Payees counts them over those parts alone. */
export interface EventSplit {
  readonly totals: EventTotals
  /** What each category counts as spent in the event, in the order of the categories, leaving out those at zero. */
  readonly byCategory: ReadonlyMap<RecordId, Money>
  /** Every day of the event, and each day outside it that holds a part put in by hand, in order. */
  readonly days: readonly EventDay[]
  readonly payees: readonly PayeeTotals[]
}

function totalsOfEvent(rows: readonly CountedRow[], byId: ReadonlyMap<RecordId, Category>, events: readonly SpendingEvent[], event: SpendingEvent): EventTotals {
  return { event, ...partTotals(rows, byId, partsInEvent(events, event.id)) }
}

function spentByCategory(held: readonly CountedRow[], categories: readonly Category[], byId: ReadonlyMap<RecordId, Category>, keeps: KeepsPart): ReadonlyMap<RecordId, Money> {
  return new Map(
    categories
      .map((category) => [category.id, partTotals(held, byId, (row, part, place) => part.category?.id === category.id && keeps(row, part, place)).spent] as const)
      .filter(([, spent]) => spent !== 0),
  )
}

function daysOfEvent(held: readonly CountedRow[], event: SpendingEvent, byId: ReadonlyMap<RecordId, Category>, keeps: KeepsPart): readonly EventDay[] {
  const days = new Set(held.map((row) => row.day))
  for (let day = event.days.from; day <= event.days.to; day = addDays(day, 1)) days.add(day)
  return [...days].sort().map((day) => ({
    day,
    ...partTotals(
      held.filter((row) => row.day === day),
      byId,
      keeps,
    ),
  }))
}

/** Every event with what it counts, newest first by its first day, then by name. Events move no month total or limit. */
export function eventTotals(rows: readonly CountedRow[], categories: readonly Category[], events: readonly SpendingEvent[]): readonly EventTotals[] {
  const byId = new Map(categories.map((category) => [category.id, category]))
  return eventsNewestFirst(events).map((event) => totalsOfEvent(rows, byId, events, event))
}

/** The event's figures, the same as `eventTotals` gives it, split by category, by day and by payee. A part with no payee counts under none. */
export function eventSplit(
  rows: readonly CountedRow[],
  categories: readonly Category[],
  directory: Pick<PayeeDirectory, 'payees'>,
  events: readonly SpendingEvent[],
  event: SpendingEvent,
): EventSplit {
  const byId = new Map(categories.map((category) => [category.id, category]))
  const keeps = partsInEvent(events, event.id)
  const held = rows.filter((row) => keepsAnyPart(row, byId, keeps))
  return {
    totals: totalsOfEvent(rows, byId, events, event),
    byCategory: spentByCategory(held, categories, byId, keeps),
    days: daysOfEvent(held, event, byId, keeps),
    payees: payeeTotals(rows, categories, directory, keeps),
  }
}
