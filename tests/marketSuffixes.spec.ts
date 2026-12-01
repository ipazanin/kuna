import { describe, expect, it } from 'vitest'

import { createCloseLookup } from '../src/apps/investments/prices/application/closeLookup'
import type { VendorAnswer } from '../src/apps/investments/prices/application/priceVendor'
import { alphaVantagePriceIn, marketOfSuffix } from '../src/apps/investments/prices/domain/marketSuffixes'
import { alphaVantage } from '../src/apps/investments/prices/infrastructure/vendors/alphaVantage'

describe('the London row of the market suffix table', () => {
  it("names London by Yahoo's L and Alpha Vantage's LON, with pounds quoted in pence", () => {
    expect(marketOfSuffix('yahoo', 'l')).toEqual(marketOfSuffix('alphaVantage', 'LON'))
    expect(marketOfSuffix('yahoo', 'L')).toEqual({ mic: 'XLON', yahoo: 'L', alphaVantage: 'LON', alphaVantageHundredths: { currency: 'GBP', searchCode: 'GBX' } })
  })
})

describe("an Alpha Vantage price in its listing's currency", () => {
  it.each([
    ['TSCO.LON', 'GBP', '420', '4.2'],
    ['TSCO.LON', 'GBP', '420.1234', '4.201234'],
    ['TSCO.LON', 'GBP', '0.8', '0.008'],
    ['tsco.lon', 'GBP', '9000.0000', '90'],
    ['ABC.LON', 'USD', '57.3100', '57.3100'],
    ['VWCE.DEX', 'EUR', '0.8', '0.8'],
    ['XYZ.AMS', 'GBP', '420', '420'],
    ['IBM', 'USD', '420', '420'],
  ])('reads %s in %s sent as %s as %s', (symbol, currency, sent, read) => {
    expect(alphaVantagePriceIn(symbol, currency, sent)).toBe(read)
  })
})

describe("an Alpha Vantage search's London listings", () => {
  const answering = (matches: readonly Readonly<Record<string, string>>[]) => async (): Promise<VendorAnswer> => ({ status: 200, text: JSON.stringify({ bestMatches: matches }) })

  it('names a listing in pence as one in pounds on XLON, and keeps the currency of any other', async () => {
    const found = await alphaVantage.search(
      answering([
        { '1. symbol': 'GBS.LON', '2. name': 'Example Share', '3. type': 'Equity', '4. region': 'United Kingdom', '8. currency': 'GBX' },
        { '1. symbol': 'USS.LON', '2. name': 'Example Fund', '3. type': 'ETF', '4. region': 'United Kingdom', '8. currency': 'USD' },
        { '1. symbol': 'GBS', '2. name': 'Example Share', '3. type': 'Equity', '4. region': 'United States', '8. currency': 'USD' },
      ]),
      'made-up-key',
      'example',
    )

    expect(found.kind === 'found' ? found.listings.map((listing) => [listing.symbol, listing.mic, listing.currency]) : found).toEqual([
      ['GBS.LON', 'XLON', 'GBP'],
      ['USS.LON', 'XLON', 'USD'],
      ['GBS', null, 'USD'],
    ])
  })
})

describe("a spin-off's close lookup on London", () => {
  it('reads the pence of a listing priced in pounds as pounds, and a listing in dollars as sent', async () => {
    const daily = { 'Time Series (Daily)': { '2026-11-13': { '4. close': '420.5000' } } }
    const lookup = createCloseLookup([alphaVantage], {
      fetch: async () => ({ status: 200, text: JSON.stringify(daily) }),
      pause: async () => {},
      key: () => 'made-up-key',
    })
    const found = await lookup.lookUp(
      [
        { source: 'alphavantage', symbol: 'GBS.LON', currency: 'GBP', from: '2026-11-13' },
        { source: 'alphavantage', symbol: 'USS.LON', currency: 'USD', from: '2026-11-13' },
      ],
      () => {},
    )

    expect([...found]).toEqual([
      ['alphavantage:GBS.LON', [['2026-11-13', '4.205']]],
      ['alphavantage:USS.LON', [['2026-11-13', '420.5000']]],
    ])
  })
})
