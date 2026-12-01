import { describe, expect, it } from 'vitest'

import type { VendorAnswer, VendorFetch } from '../src/apps/investments/prices/application/priceVendor'
import { coinbase } from '../src/apps/investments/prices/infrastructure/vendors/coinbase'
import { addDays, daysBetween } from '../src/shared/calendar/civilDate'
import { civil } from './fixtures/ledger'

function json(status: number, body: unknown): VendorAnswer {
  return { status, text: JSON.stringify(body) }
}

function secondsOf(day: string): number {
  return Date.parse(`${day}T00:00:00Z`) / 1000
}

/** Candles newest first, as Coinbase sends them, one a day from the last day back to the first, both included. */
function candles(first: string, last: string, close: (day: string) => number = () => 54_711.01): (readonly number[])[] {
  const rows: (readonly number[])[] = []
  for (let day = civil(last); day >= first; day = addDays(day, -1)) {
    rows.push([secondsOf(day), 1, 3, 2, close(day), 286.35])
  }
  return rows
}

/** A Coinbase that lists BTC-EUR from `listed` to `today`, refusing a range of more than 300 days, and records every address asked. */
function exchange(listed: string, today: string): { readonly fetch: VendorFetch; readonly asked: URL[] } {
  const asked: URL[] = []
  const fetch: VendorFetch = async (url) => {
    const address = new URL(url)
    asked.push(address)
    if (!address.pathname.startsWith('/products/BTC-EUR/')) {
      return json(404, { message: 'NotFound' })
    }
    const start = address.searchParams.get('start')?.slice(0, 10)
    const end = address.searchParams.get('end')?.slice(0, 10)
    if (start === undefined || end === undefined) {
      const from = addDays(civil(today), -299)
      return json(200, candles(from < listed ? listed : from, today))
    }
    if (daysBetween(civil(start), civil(end)) >= 300) {
      return json(400, { message: 'granularity too small for the requested time range. Count of aggregations requested exceeds 300' })
    }
    return json(200, candles(start < listed ? listed : start, end))
  }
  return { fetch, asked }
}

describe('Coinbase Exchange', () => {
  it('reads the daily candles of a pair, newest first, as closes oldest first from the day asked, each on the UTC day it started', async () => {
    const { fetch, asked } = exchange('2015-04-23', '2026-12-01')
    const answer = await coinbase.closes(fetch, null, 'BTC-EUR', '2026-11-28')
    expect(answer).toEqual({
      kind: 'closes',
      closes: [
        ['2026-11-28', '54711.01'],
        ['2026-11-29', '54711.01'],
        ['2026-11-30', '54711.01'],
        ['2026-12-01', '54711.01'],
      ],
      splits: [],
      earlierFailure: null,
    })
    expect(asked.map((address) => `${address.origin}${address.pathname}?${address.searchParams}`)).toEqual(['https://api.exchange.coinbase.com/products/BTC-EUR/candles?granularity=86400'])
  })

  it('brings a longer history in ranges of at most 300 days going back, until the day asked from', async () => {
    const { fetch, asked } = exchange('2015-04-23', '2026-12-01')
    const answer = await coinbase.closes(fetch, null, 'BTC-EUR', '2025-01-01')
    expect(answer.kind === 'closes' ? [answer.closes.length, answer.closes[0], answer.closes.at(-1)?.[0]] : answer).toEqual([
      daysBetween(civil('2025-01-01'), civil('2026-12-01')) + 1,
      ['2025-01-01', '54711.01'],
      '2026-12-01',
    ])
    // The latest page reaches back to 5 Feb 2026, the next 300 days to 11 Apr 2025, and the last from 1 Jan 2025.
    expect(asked.map((address) => [address.searchParams.get('start'), address.searchParams.get('end')])).toEqual([
      [null, null],
      ['2025-04-11T00:00:00Z', '2026-02-04T00:00:00Z'],
      ['2025-01-01T00:00:00Z', '2025-04-10T00:00:00Z'],
    ])
  })

  it('stops at a range with no candles, as before the pair was listed, and says nothing failed', async () => {
    const { fetch, asked } = exchange('2026-01-10', '2026-12-01')
    const answer = await coinbase.closes(fetch, null, 'BTC-EUR', '2024-01-01')
    expect(answer.kind === 'closes' ? [answer.closes[0]?.[0], answer.earlierFailure] : answer).toEqual(['2026-01-10', null])
    // The latest page, the 300 days before it from the listing on, and the empty range before the listing.
    expect(asked).toHaveLength(3)
  })

  it('keeps the closes it has when an earlier range fails, and says why the ones before are missing', async () => {
    const { fetch } = exchange('2015-04-23', '2026-12-01')
    const failingEarlier: VendorFetch = async (url) => (url.includes('start=') ? json(429, { message: 'Public rate limit exceeded' }) : fetch(url))
    const answer = await coinbase.closes(failingEarlier, null, 'BTC-EUR', '2025-01-01')
    expect(answer.kind === 'closes' ? [answer.closes[0]?.[0], answer.earlierFailure] : answer).toEqual(['2026-02-05', 'limit'])
  })

  it('writes a small price as decimal text with no exponent, as JSON numbers below a millionth come', async () => {
    const tiny = [0.00001234, 1.234e-7, 0.5, 12]
    const fetch: VendorFetch = async () =>
      json(
        200,
        candles('2026-11-27', '2026-11-30', (day) => tiny[Number(day.slice(8)) - 27]!),
      )
    const answer = await coinbase.closes(fetch, null, 'SHIB-EUR', '2026-11-27')
    expect(answer.kind === 'closes' ? answer.closes.map(([, close]) => close) : answer).toEqual(['0.00001234', '0.0000001234', '0.5', '12'])
  })

  it("reads an unknown pair, a refusal of its limit, a server error and an answer that is no candles by Coinbase's statuses", async () => {
    const answers: readonly VendorAnswer[] = [
      json(404, { message: 'NotFound' }),
      json(429, { message: 'Public rate limit exceeded' }),
      json(503, { message: 'Service Unavailable' }),
      json(200, { message: 'not candles' }),
      json(200, [[secondsOf('2026-11-30') + 3600, 1, 3, 2, 54_711.01, 1]]),
    ]
    const reasons = await Promise.all(answers.map(async (given) => coinbase.closes(async () => given, null, 'BTC-EUR', '2026-11-28')))
    expect(reasons.map((answer) => (answer.kind === 'failed' ? answer.reason : answer.kind))).toEqual(['unknown-symbol', 'limit', 'no-answer', 'unreadable', 'unreadable'])
    expect([coinbase.limitOf(json(429, {})), coinbase.limitOf(json(200, []))]).toEqual(['minute', null])
  })

  it('needs no key and asks no more than 10 requests a second', () => {
    expect([coinbase.needsKey, coinbase.keyAddress, coinbase.limits]).toEqual([false, null, { perMinute: 600, perDay: null, gapMilliseconds: 100 }])
  })
})
