import { tradingDaysBetween } from './tradingDays'
import type { TradingDays } from './tradingDays'
import type { Instrument } from '../../workbook/domain/instrument'
import { addDays, daysBetween, latestOf } from '../../../../shared/calendar/civilDate'
import type { CivilDate } from '../../../../shared/calendar/civilDate'
import type { Decimal } from '../../../../shared/money/decimal'

/**
 * The price a day is valued at, in the instrument's quote currency and before any later split: the day's close, or for
 * today the quote a click on Fetch today brought, which the next day's fetch replaces with the close.
 */
export interface Close {
  readonly date: CivilDate
  readonly price: Decimal
  readonly byHand: boolean
  /** Only on a price from today's quote, which stays in the page and never in the prices file. */
  readonly quote?: CloseQuote
}

/** When a quoted price is from and whether its market was still open, so the screens can say the figure is live. */
export interface CloseQuote {
  /** ISO timestamp of the last trade, or null where the vendor gives the day alone. */
  readonly at: string | null
  readonly marketOpen: boolean
}

/** Where the figures read closes: the fetched ones, and those entered by hand where no fetched close exists for the day. */
export interface PriceBook {
  closeOnOrBefore(instrument: Instrument, day: CivilDate): Close | null
  /** Every close from the first day to the last, both included, oldest first and one a day. */
  closesBetween(instrument: Instrument, from: CivilDate, to: CivilDate): readonly Close[]
  /** The oldest close, fetched or by hand, or null for an instrument with none. */
  firstClose(instrument: Instrument): Close | null
}

/** Trading days a fetched close may lag before it is late, which leaves room for exchange holidays. */
const LISTED_TRADING_DAYS = 3
/** Days a price entered by hand may lag before it is late, about one monthly statement. */
const BY_HAND_DAYS = 35

/**
 * A fetched close is late once three of its instrument's trading days have passed between it and today, so a share's
 * Friday close is late on Thursday and a coin's Saturday close on Wednesday. A close entered by hand is late after 35 days.
 */
export function closeIsLate(close: Close, today: CivilDate, days: TradingDays): boolean {
  if (close.byHand) {
    return daysBetween(close.date, today) > BY_HAND_DAYS
  }
  return tradingDaysBetween(days, addDays(close.date, 1), addDays(today, -1)) >= LISTED_TRADING_DAYS
}

/** The newest fetched close among the holdings' closes, and whether every fetched close is late, so the prices themselves are behind. */
export interface PricesAge {
  readonly newest: CivilDate
  readonly late: boolean
}

/** A holding as the age reads it: the close it is valued at, if any, and whether that close is late by its instrument's trading days. */
export interface ValuedHolding {
  readonly valuation: { readonly close: Close } | null
  readonly late: boolean
}

/** Null when no holding has a fetched close, as when every price is entered by hand. */
export function pricesAge(holdings: readonly ValuedHolding[]): PricesAge | null {
  const fetched = holdings.flatMap((holding) => (holding.valuation === null || holding.valuation.close.byHand ? [] : [{ date: holding.valuation.close.date, late: holding.late }]))
  const newest = latestOf(fetched.map((close) => close.date))
  return newest === null ? null : { newest, late: fetched.every((close) => close.late) }
}
