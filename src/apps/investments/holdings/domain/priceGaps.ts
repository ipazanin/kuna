import type { PortfolioFigures } from './portfolioFigures'
import { closeIsLate } from '../../prices/domain/priceBook'
import { tradingDaysOf } from '../../prices/domain/tradingDays'
import type { Close, PriceBook } from '../../prices/domain/priceBook'
import { needsThePerson, seriesKey } from '../../prices/domain/pricesFile'
import type { FailureReason, PricesFile } from '../../prices/domain/pricesFile'
import type { Instrument } from '../../workbook/domain/instrument'
import { parseCivilDate } from '../../../../shared/calendar/civilDate'
import { DECIMAL_ZERO } from '../../../../shared/money/decimal'

/**
 * What is wrong with a held instrument's price: it has none the value can count, it is valued at a late close, or the
 * last fetch failed for it for a reason only the person can fix while its close is still current.
 */
export type PriceGapState = 'missing' | 'stale' | 'refused'

/**
 * Why: the last fetch's failure for its series, its price entered by hand, a listed source with no symbol at it, a
 * close with no ECB rate for its day, an answer with no newer close though the one held was already late, or no fetch
 * asked for it since its close turned late.
 */
export type PriceGapReason = FailureReason | 'by-hand' | 'no-symbol' | 'no-rate' | 'no-newer-close' | 'not-asked'

export interface PriceGap {
  readonly instrument: Instrument
  readonly state: PriceGapState
  readonly reason: PriceGapReason
  /** The close it is valued at, null when it has none the value counts. */
  readonly close: Close | null
}

/** The prices file's part the gaps read: when each series was last answered, and the failures of the last fetch. */
export type GapsFile = Pick<PricesFile, 'series' | 'failures'>

function staleReason(instrument: Instrument, close: Close, file: GapsFile, failure: FailureReason | null): PriceGapReason {
  if (close.byHand) {
    return 'by-hand'
  }
  if (failure !== null) {
    return failure
  }
  const checked = file.series[seriesKey(instrument.prices, instrument.sourceSymbol)]?.checked ?? null
  const answered = checked === null ? null : parseCivilDate(checked)
  return answered !== null && closeIsLate(close, answered, tradingDaysOf(instrument)) ? 'no-newer-close' : 'not-asked'
}

function missingReason(instrument: Instrument, prices: PriceBook, failure: FailureReason | null): PriceGapReason {
  if (instrument.prices === 'manual') {
    return 'by-hand'
  }
  if (instrument.sourceSymbol === '') {
    return 'no-symbol'
  }
  if (prices.firstClose(instrument) !== null) {
    return 'no-rate'
  }
  return failure ?? 'not-asked'
}

/** Every held instrument whose price is missing, stale or refused, with why, in the file's order. */
export function priceGaps(figures: PortfolioFigures, prices: PriceBook, file: GapsFile): PriceGap[] {
  return figures.holdings
    .filter((holding) => holding.quantity > DECIMAL_ZERO)
    .flatMap((holding): PriceGap[] => {
      const { instrument } = holding
      const failed = instrument.prices === 'manual' ? undefined : file.failures.find((failure) => failure.series === seriesKey(instrument.prices, instrument.sourceSymbol))
      const failure = failed?.reason ?? null
      const close = holding.valuation?.close ?? null
      if (close === null) {
        return [{ instrument, state: 'missing', reason: missingReason(instrument, prices, failure), close }]
      }
      if (holding.late) {
        return [{ instrument, state: 'stale', reason: staleReason(instrument, close, file, failure), close }]
      }
      return failed !== undefined && needsThePerson(failed) ? [{ instrument, state: 'refused', reason: failed.reason, close }] : []
    })
}

/** The gaps whose figures are not current: a holding left out of the value or valued at a late close. */
export function gapsInFigures(gaps: readonly PriceGap[]): PriceGap[] {
  return gaps.filter((gap) => gap.state !== 'refused')
}

/** Reasons a listing found at a price source fixes: a symbol the vendor does not know or keeps for paid keys, none at all, a listing that stopped, or a price kept by hand. */
const FIXED_BY_A_LISTING: readonly PriceGapReason[] = ['unknown-symbol', 'not-on-free-key', 'no-symbol', 'no-newer-close', 'by-hand']

/** Whether picking another listing in the instrument dialog would fix the gap or the fetch's failure, as against a key, a rate or a later fetch. */
export function fixedByAListing(gap: Pick<PriceGap, 'reason'>): boolean {
  return FIXED_BY_A_LISTING.includes(gap.reason)
}
