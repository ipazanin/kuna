import type { Instrument } from '../../workbook/domain/instrument'
import { addDays, daysBetween, weekdaysBetween } from '../../../../shared/calendar/civilDate'
import type { CivilDate } from '../../../../shared/calendar/civilDate'

/** The days an instrument has a close on: weekdays for what trades on an exchange, every day for a coin held directly. */
export type TradingDays = 'weekdays' | 'every-day'

/** A coin trades every day, weekends included, whether its closes are fetched or typed by hand. */
export function tradingDaysOf(instrument: Pick<Instrument, 'type'>): TradingDays {
  return instrument.type === 'crypto' ? 'every-day' : 'weekdays'
}

/** The trading days from `from` to `to`, both included, or 0 when `to` is earlier. */
export function tradingDaysBetween(days: TradingDays, from: CivilDate, to: CivilDate): number {
  return days === 'weekdays' ? weekdaysBetween(from, to) : Math.max(daysBetween(from, to) + 1, 0)
}

export function isTradingDay(days: TradingDays, day: CivilDate): boolean {
  return tradingDaysBetween(days, day, day) === 1
}

/** The trading day before the day, the latest whose close a fetch on the day takes. */
export function tradingDayBefore(days: TradingDays, day: CivilDate): CivilDate {
  let candidate = addDays(day, -1)
  while (!isTradingDay(days, candidate)) {
    candidate = addDays(candidate, -1)
  }
  return candidate
}
