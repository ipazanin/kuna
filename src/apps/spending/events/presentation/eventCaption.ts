import { words } from './words'
import { eventStage } from '../domain/eventsShown'
import type { SpendingEvent } from '../../workbook/domain/event'
import type { CivilDate } from '../../../../shared/calendar/civilDate'
import { dayLabel, dayRangeLabel } from '../../../../shared/calendar/dayLabel'

/** An event's days, then when it starts while it is ahead or which of its days the day is while it runs. */
export function eventCaption(event: Pick<SpendingEvent, 'days'>, day: CivilDate): string {
  const stage = eventStage(event, day)
  const when = stage.kind === 'ahead' ? words.starts(dayLabel(event.days.from)) : stage.kind === 'running' ? words.dayOf(stage.day, stage.days) : null
  return [dayRangeLabel(event.days), when].filter((part) => part !== null).join(' · ')
}
