import { RATES_FROM } from '../../domain/priceDemand'
import { ECB_SOURCE, rateSeriesKey, seriesKey } from '../../domain/pricesFile'
import type { CloseRow, FetchedFacts, FundFact, PriceFailure, PricesFile, ProfileFact } from '../../domain/pricesFile'
import { isTradingDay } from '../../domain/tradingDays'
import { addDays, civilDate, weekdaysBetween } from '../../../../../shared/calendar/civilDate'
import type { CivilDate } from '../../../../../shared/calendar/civilDate'

/**
 * `sample` has the closes up to the day before, `late-prices` stops four weekdays back with every vendor failing on the
 * last fetch, `no-benchmark` is the sample without the benchmark's series, which its vendor did not know, and
 * `refused-symbol` is the sample with the dividend payer's closes stopped four weekdays back, the last fetch told its
 * vendor does not know the symbol, and `unknown-listing` is the sample with the last fetch told Twelve Data does not
 * know the symbol the `wrong-symbol` books give the dividend payer. `no-key` has the Alpha Vantage and Twelve Data series
 * stopped four weekdays back, the last fetch told this browser keeps no key for either vendor, and the ECB rates current.
 */
export const FAKE_PRICES_VARIANTS = ['sample', 'late-prices', 'no-benchmark', 'refused-symbol', 'unknown-listing', 'no-key'] as const

export type FakePricesVariant = (typeof FAKE_PRICES_VARIANTS)[number]

/**
 * The made-up series of the fake prices file: two US shares, a Xetra ETF and the US index fund the sample compares with,
 * by the keys their instruments name, and a US fund a chart compared with through a search and one of the funds Compare
 * with offers by name, which no instrument names.
 */
export const FAKE_SERIES = {
  shareA: seriesKey('twelvedata', 'ABC'),
  shareB: seriesKey('twelvedata', 'DEF'),
  worldEtf: seriesKey('alphavantage', 'XYZ.DEX'),
  benchmark: seriesKey('twelvedata', 'IDX'),
  compared: seriesKey('twelvedata', 'EXQ'),
  indexFund: seriesKey('twelvedata', 'SPY'),
} as const

/** The dividend payer's symbol at Twelve Data in the `wrong-symbol` books, which Twelve Data does not know. */
export const FAKE_WRONG_SYMBOL = 'DEF.US'

/** A fall in a straight line over the weekdays from place `from` to place `bottom`, by `steps`, and back up by place `to`. */
interface Dip {
  readonly from: number
  readonly bottom: number
  readonly to: number
  readonly steps: number
}

const FIRST_DAY = civilDate(2023, 1, 2)

/** A dip from the weekday `from` to `bottom` and back up by `to`, by the places of those days in the made-up series. */
function dipOver(from: CivilDate, bottom: CivilDate, to: CivilDate, steps: number): Dip {
  return { from: placeOf(from), bottom: placeOf(bottom), to: placeOf(to), steps }
}

/** How each made-up series walks: its currency, its first close in steps of its last decimal place, its drift a weekday in steps, how far it wobbles, its places and a dip. */
interface Walk {
  readonly currency: string
  readonly start: number
  readonly drift: number
  readonly swing: number
  readonly places: number
  readonly dip?: Dip
}

const WALKS: Readonly<Record<string, Walk>> = {
  [FAKE_SERIES.shareA]: { currency: 'USD', start: 14_250, drift: 3, swing: 1, places: 2 },
  [FAKE_SERIES.shareB]: { currency: 'USD', start: 4_810, drift: 1, swing: 1, places: 2 },
  [FAKE_SERIES.worldEtf]: {
    currency: 'EUR',
    start: 9_875,
    drift: 2,
    swing: 1,
    places: 2,
    dip: dipOver(civilDate(2024, 9, 2), civilDate(2024, 10, 31), civilDate(2024, 12, 31), 1_300),
  },
  [FAKE_SERIES.benchmark]: { currency: 'USD', start: 38_240, drift: 7, swing: 40, places: 2 },
  [FAKE_SERIES.compared]: { currency: 'USD', start: 26_410, drift: 9, swing: 6, places: 2 },
  [FAKE_SERIES.indexFund]: { currency: 'USD', start: 38_150, drift: 11, swing: 30, places: 2 },
  [rateSeriesKey('USD')]: { currency: 'USD', start: 10_850, drift: 0, swing: 1, places: 4 },
  [rateSeriesKey('GBP')]: { currency: 'GBP', start: 8_520, drift: 0, swing: 1, places: 4 },
  [rateSeriesKey('CHF')]: { currency: 'CHF', start: 9_410, drift: 0, swing: 1, places: 4 },
}

/** The weekdays from the first day to the last, both included. */
function weekdays(last: CivilDate): CivilDate[] {
  const days: CivilDate[] = []
  for (let day = FIRST_DAY; day <= last; day = addDays(day, 1)) {
    if (isTradingDay('weekdays', day)) {
      days.push(day)
    }
  }
  return days
}

/** The weekday that is late by today: three weekdays lie between it and today. */
function lateDay(today: CivilDate): CivilDate {
  let day = addDays(today, -1)
  let between = 0
  while (between < 3 || !isTradingDay('weekdays', day)) {
    if (isTradingDay('weekdays', day)) {
      between += 1
    }
    day = addDays(day, -1)
  }
  return day
}

/** A weekday's place in the made-up series, the first day's being 0. */
function placeOf(day: CivilDate): number {
  return weekdaysBetween(FIRST_DAY, day) - 1
}

/** How many steps the dip takes off on a weekday. */
function dipOn(dip: Dip | undefined, place: number): number {
  if (dip === undefined) {
    return 0
  }
  const { from, bottom, to, steps } = dip
  if (place <= from || place >= to) {
    return 0
  }
  return Math.round(steps * (place <= bottom ? (place - from) / (bottom - from) : (to - place) / (to - bottom)))
}

/** A made-up close in whole steps of the last decimal place, which drifts by `drift` steps a weekday, wobbles and dips. */
function walkedClose(walk: Walk, place: number): string {
  const unit = 10 ** walk.places
  const steps = walk.start + place * walk.drift + walk.swing * (((place * 37) % 23) - 11) - dipOn(walk.dip, place)
  return `${Math.floor(steps / unit)}.${String(steps % unit).padStart(walk.places, '0')}`
}

/** A made-up series' close on a weekday, as the fake prices file holds it, so a made-up trade can pay what the day closed at. */
export function fakeClose(series: string, day: CivilDate): string {
  return walkedClose(WALKS[series]!, placeOf(day))
}

/**
 * What made-up vendors answered about the sample's holdings on `today`. The tech share's profile names its exchange,
 * market capitalisation and IPO. Finnhub refused the dividend payer's profile as premium data, so its country comes
 * from its ISIN. The spinco's profile gives its country but not its industry, so the spinco still has no sector. The
 * money fund has a whole fund profile and the world fund's came back empty, though the fake Alpha Vantage answers it
 * now, so Ask again fills it. The payer has an announced dividend a few days before the copy of its January payment,
 * and a search named what three of the listings are.
 */
function fakeFacts(today: CivilDate): FetchedFacts {
  const profile: ProfileFact = { asked: today, industry: null, country: null, exchange: null, marketCap: null, currency: null, ipo: null, failed: null }
  const fund: FundFact = { asked: today, expenseRatio: null, netAssets: null, inception: null, leveraged: null, holdings: null, dividendYield: null, sectors: [], failed: null }
  return {
    profiles: {
      [seriesKey('finnhub', 'XX000000ABC1')]: {
        ...profile,
        industry: 'Technology',
        country: 'US',
        exchange: 'NASDAQ NMS - GLOBAL MARKET',
        marketCap: '2125400.5',
        currency: 'USD',
        ipo: '2004-08-19',
      },
      [seriesKey('finnhub', 'US000000DEF2')]: { ...profile, failed: 'not-on-free-key' },
      [seriesKey('finnhub', 'GHI')]: { ...profile, country: 'US', exchange: 'NEW YORK STOCK EXCHANGE, INC.', currency: 'USD' },
    },
    funds: {
      [seriesKey('alphavantage', 'EMF')]: {
        ...fund,
        expenseRatio: '0.0015',
        netAssets: '2450000000',
        inception: '2012-03-19',
        leveraged: 'NO',
        holdings: 48,
        dividendYield: '0.031',
        sectors: [
          ['FINANCIALS', '0.900'],
          ['INDUSTRIALS', '0.100'],
        ],
      },
      [seriesKey('alphavantage', 'XYZ.DEX')]: fund,
    },
    dividends: { [seriesKey('alphavantage', 'DEF')]: { asked: today, dividends: [['2026-12-28', '2027-01-12', '0.3400']] } },
    types: {
      [FAKE_SERIES.shareA]: { asked: today, type: 'Common Stock' },
      [FAKE_SERIES.shareB]: { asked: today, type: 'Common Stock' },
      [FAKE_SERIES.worldEtf]: { asked: today, type: 'ETF' },
    },
  }
}

/** A made-up prices file as a fetch started at `writtenAt` would have written it on `today`, every figure invented. */
export function fakePricesFile(variant: FakePricesVariant, today: CivilDate, writtenAt = `${today}T05:41:00.000Z`): PricesFile {
  const last = variant === 'late-prices' ? lateDay(today) : addDays(today, -1)
  const keyed = (key: string): boolean => !key.startsWith(`${ECB_SOURCE}:`)
  // The refused listing and the keyed vendors' series without a key stop where every listing stops in `late-prices`, the others run to the day before.
  const lastOf = (key: string): CivilDate => ((variant === 'refused-symbol' && key === FAKE_SERIES.shareB) || (variant === 'no-key' && keyed(key)) ? lateDay(today) : last)
  const failures: PriceFailure[] =
    variant === 'late-prices'
      ? [
          { series: FAKE_SERIES.shareA, day: today, reason: 'refused' },
          { series: FAKE_SERIES.shareB, day: today, reason: 'refused' },
          { series: FAKE_SERIES.worldEtf, day: today, reason: 'limit' },
          { series: FAKE_SERIES.benchmark, day: today, reason: 'refused' },
          ...['USD', 'GBP', 'CHF'].map((currency): PriceFailure => ({ series: rateSeriesKey(currency), day: today, reason: 'no-answer' })),
        ]
      : variant === 'no-benchmark'
        ? [{ series: FAKE_SERIES.benchmark, day: today, reason: 'unknown-symbol' }]
        : variant === 'refused-symbol'
          ? [{ series: FAKE_SERIES.shareB, day: today, reason: 'unknown-symbol' }]
          : variant === 'unknown-listing'
            ? [{ series: seriesKey('twelvedata', FAKE_WRONG_SYMBOL), day: today, reason: 'unknown-symbol' }]
            : variant === 'no-key'
              ? // Alpha Vantage comes first, as the prices file does not keep the vendors in the order the screens list them.
                [FAKE_SERIES.worldEtf, FAKE_SERIES.shareA, FAKE_SERIES.shareB, FAKE_SERIES.benchmark].map((series): PriceFailure => ({ series, day: today, reason: 'no-key' }))
              : []
  const kept = Object.keys(WALKS).filter((key) => variant !== 'no-benchmark' || key !== FAKE_SERIES.benchmark)
  return {
    writtenAt,
    // The ECB gave no answer to the late fetch, and Coinbase prices no fake listing. A vendor without a key last answered the fetch that got its last close.
    answered: Object.fromEntries(
      ['twelvedata', 'alphavantage', 'finnhub', ...(variant === 'late-prices' ? [] : [ECB_SOURCE])].map((vendorId) => [
        vendorId,
        variant === 'no-key' && (vendorId === 'twelvedata' || vendorId === 'alphavantage') ? `${addDays(lateDay(today), 1)}T05:41:00.000Z` : writtenAt,
      ]),
    ),
    // The day's fetch asks for the series the records name, and a compared one only when its chart is open.
    lastFetch: { asked: kept.filter((key) => key !== FAKE_SERIES.compared && key !== FAKE_SERIES.indexFund).length, upToDate: 0, factsAsked: 0, factsLeft: 0, factsKeyless: [] },
    series: Object.fromEntries(
      kept.map((key) => {
        const walk = WALKS[key]!
        // A fetch asks the ECB from 2015 and keeps that start, though the made-up rates begin later.
        const from = key.startsWith(`${ECB_SOURCE}:`) ? RATES_FROM : FIRST_DAY
        // A series the last fetch failed for was last answered on the day of its last close.
        const checked = failures.some((failure) => failure.series === key) ? addDays(lastOf(key), 1) : today
        return [key, { currency: walk.currency, from, checked, closes: weekdays(lastOf(key)).map((day, place): CloseRow => [day, walkedClose(walk, place)]) }]
      }),
    ),
    splits: [],
    failures,
    facts: fakeFacts(today),
  }
}
