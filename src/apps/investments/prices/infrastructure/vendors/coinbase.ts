import { words } from './words'
import { answerOf, parsedJson, statusFailure } from './vendorAnswers'
import { isCloseText } from '../../domain/pricesFile'
import type { CloseRow } from '../../domain/pricesFile'
import type { ClosesVendor, Fetched, VendorCloses, VendorFetch } from '../../application/priceVendor'
import { addDays, parseCivilDate } from '../../../../../shared/calendar/civilDate'
import type { CivilDate } from '../../../../../shared/calendar/civilDate'

// Coinbase Exchange's public candles need no key. A candle is `[time, low, high, open, close, volume]` in JSON numbers,
// newest first, with `time` the start of its UTC day in seconds. The newest candle is the UTC day still open, whose close
// is the latest trade. A range of more than 300 candles is refused with 400.

const API = 'https://api.exchange.coinbase.com'

const DAY_SECONDS = 86_400

/** The most candles one answer may hold, so a range asked for spans at most this many days. */
const PAGE_DAYS = 300

type Page = Fetched<{ readonly kind: 'rows'; readonly closes: readonly CloseRow[] }>

/** A JSON number as decimal text without an exponent, so a coin's price such as 1.234e-5 reads as 0.00001234. */
function decimalText(price: number): string {
  const [mantissa = '', exponentText] = String(price).split('e')
  if (exponentText === undefined) {
    return mantissa
  }
  const [whole = '', fraction = ''] = mantissa.split('.')
  const digits = `${whole}${fraction}`
  const point = whole.length + Number(exponentText)
  if (point <= 0) {
    return `0.${'0'.repeat(-point)}${digits}`
  }
  return point >= digits.length ? `${digits}${'0'.repeat(point - digits.length)}` : `${digits.slice(0, point)}.${digits.slice(point)}`
}

/** A candle as the day it closed and its close, or null for one that is not a whole UTC day with a price above zero. */
function closeOf(candle: unknown): CloseRow | null {
  const start: unknown = Array.isArray(candle) ? candle[0] : undefined
  const price: unknown = Array.isArray(candle) ? candle[4] : undefined
  if (typeof start !== 'number' || typeof price !== 'number' || !Number.isInteger(start) || start % DAY_SECONDS !== 0 || !(price > 0)) {
    return null
  }
  const close = decimalText(price)
  return isCloseText(close) ? [new Date(start * 1000).toISOString().slice(0, 10), close] : null
}

/** One page of a pair's daily closes, oldest first: the latest the vendor has without a range, else the days asked for. */
async function page(fetch: VendorFetch, pair: string, range: { readonly start: CivilDate; readonly end: CivilDate } | null): Promise<Page> {
  const asked = range === null ? '' : `&start=${range.start}T00:00:00Z&end=${range.end}T00:00:00Z`
  const fetched = await answerOf(fetch, `${API}/products/${encodeURIComponent(pair)}/candles?granularity=${DAY_SECONDS}${asked}`)
  if (fetched.kind === 'failed') {
    return fetched
  }
  if (fetched.answer.status !== 200) {
    return { kind: 'failed', reason: statusFailure(fetched.answer.status) }
  }
  const parsed = parsedJson(fetched.answer.text)
  if (!Array.isArray(parsed)) {
    return { kind: 'failed', reason: 'unreadable' }
  }
  const closes: CloseRow[] = []
  for (const candle of parsed as unknown[]) {
    const close = closeOf(candle)
    if (close === null) {
      return { kind: 'failed', reason: 'unreadable' }
    }
    closes.push(close)
  }
  return { kind: 'rows', closes: closes.sort(([earlier], [later]) => (earlier < later ? -1 : 1)) }
}

/**
 * The daily closes of a pair such as BTC-EUR from the day on. The first page is the latest the vendor sends, and each
 * page after it asks for the 300 days before the earliest close so far, until the day asked from or a page with none,
 * as before the pair was listed. A day with no trades has no candle, so it has no close. Coinbase lists no splits.
 */
async function coinbaseCloses(fetch: VendorFetch, _key: string | null, pair: string, from: string): Promise<Fetched<VendorCloses>> {
  const first = parseCivilDate(from)
  if (first === null) {
    return { kind: 'failed', reason: 'unreadable' }
  }
  let closes: readonly CloseRow[] = []
  let range: { readonly start: CivilDate; readonly end: CivilDate } | null = null
  for (;;) {
    const fetched = await page(fetch, pair, range)
    if (fetched.kind === 'failed') {
      return closes.length === 0 ? fetched : { kind: 'closes', closes, splits: [], earlierFailure: fetched.reason }
    }
    const earliest = closes[0]?.[0] ?? null
    closes = [...fetched.closes.filter(([day]) => day >= first && (earliest === null || day < earliest)), ...closes]
    const reached = fetched.closes[0]?.[0]
    // A page that reaches no earlier than the one before would be asked again and again.
    if (reached === undefined || reached <= first || (earliest !== null && reached >= earliest)) {
      return { kind: 'closes', closes, splits: [], earlierFailure: null }
    }
    const end = addDays(parseCivilDate(reached)!, -1)
    const start = addDays(end, 1 - PAGE_DAYS)
    range = { start: start < first ? first : start, end }
  }
}

export const coinbase: ClosesVendor = {
  id: 'coinbase',
  name: words.coinbase.name,
  covers: words.coinbase.covers,
  prices: 'listings',
  needsKey: false,
  keyAddress: null,
  origin: `${API}/`,
  // Its public endpoints take 10 requests a second from one address.
  limits: { perMinute: 600, perDay: null, gapMilliseconds: 100 },
  limitOf: (answer) => (answer.status === 429 ? 'minute' : null),
  testSymbol: 'BTC-EUR',
  closes: coinbaseCloses,
  // A day's close is the price at midnight UTC, an hour or two into Zagreb's next day, so the open candle waits until then.
  dayEndsIn: 'UTC',
}
