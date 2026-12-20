import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { afterEach, describe, expect, it } from 'vitest'

import { portfolioFigures } from '../src/apps/investments/holdings/domain/portfolioFigures'
import type { PricesCache, PricesCopy } from '../src/apps/investments/prices/application/pricesPorts'
import { pricesAge } from '../src/apps/investments/prices/domain/priceBook'
import { NO_FETCHED_FACTS, OLDER_SHAPE_ASKED, decodePricesFile, emptyPricesFile, encodePricesFile, rateSeriesKey, seriesKey } from '../src/apps/investments/prices/domain/pricesFile'
import type { PricesFile } from '../src/apps/investments/prices/domain/pricesFile'
import { pricesFileBook, pricesFileRateBook } from '../src/apps/investments/prices/domain/pricesFileBooks'
import { FAKE_SERIES, fakePricesFile } from '../src/apps/investments/prices/infrastructure/fake/fakePrices'
import { openPricesCache } from '../src/apps/investments/prices/infrastructure/pricesCache'
import type { HandPrice } from '../src/apps/investments/workbook/domain/handPrice'
import type { Instrument } from '../src/apps/investments/workbook/domain/instrument'
import { PRICE_RECORDS } from '../src/apps/investments/workbook/domain/investmentKinds'
import { EURO } from '../src/shared/money/currencyCode'
import { decimalText } from '../src/shared/money/decimal'
import { recordIdOf } from '../src/shared/storage/domain/recordId'
import { BROKER, STOCK_B, USD, WORLD_ETF, book, cashMovement, decimal, instrument, trade, workedPortfolio } from './fixtures/investments'
import { fundFact, profileFact } from './fixtures/facts'
import { civil, euros } from './fixtures/ledger'

/** The worked portfolio's closes and rates as a fetch would have written them. */
const WORKED_FILE: PricesFile = {
  writtenAt: '2026-10-30T05:41:00.000Z',
  answered: { twelvedata: '2026-10-30T05:41:00.000Z', ecb: '2026-10-28T06:10:00.000Z' },
  lastFetch: { asked: 3, upToDate: 0, factsAsked: 0, factsLeft: 0, factsKeyless: ['finnhub'] },
  series: {
    [seriesKey('alphavantage', 'WORLD-ETF')]: {
      currency: 'EUR',
      from: '2025-01-02',
      checked: '2026-10-30',
      closes: [
        ['2026-10-28', '124.00'],
        ['2026-10-29', '125.00'],
      ],
    },
    [seriesKey('twelvedata', 'STOCK-B')]: {
      currency: 'USD',
      from: '2025-03-03',
      checked: '2026-10-30',
      closes: [
        ['2026-10-28', '57.50'],
        ['2026-10-29', '58.00'],
      ],
    },
    [rateSeriesKey('USD')]: {
      currency: 'USD',
      from: '2015-01-01',
      checked: '2026-10-30',
      closes: [
        ['2025-03-03', '1.05'],
        ['2025-09-15', '1.17'],
        ['2026-02-02', '1.18'],
        ['2026-10-28', '1.115'],
        ['2026-10-29', '1.12'],
      ],
    },
  },
  splits: [{ series: seriesKey('twelvedata', 'STOCK-B'), date: '2024-06-10', newUnits: '10', oldUnits: '1' }],
  failures: [{ series: seriesKey('twelvedata', 'STOCK-C'), day: '2026-10-30', reason: 'unknown-symbol' }],
  facts: {
    profiles: {
      'finnhub:US0000000002': profileFact('2026-10-30', {
        industry: 'Semiconductors',
        country: 'US',
        exchange: 'NASDAQ NMS - GLOBAL MARKET',
        marketCap: '2125400.5',
        currency: 'USD',
        ipo: '2004-08-19',
      }),
      'finnhub:FUND': profileFact('2026-10-30'),
      'finnhub:US0000000003': profileFact('2026-10-30', { failed: 'not-on-free-key' }),
    },
    funds: {
      'alphavantage:WORLD-ETF': fundFact('2026-10-30', {
        expenseRatio: '0.0019',
        netAssets: '18200000000',
        inception: '2019-07-23',
        leveraged: 'NO',
        holdings: 120,
        dividendYield: '0.0145',
        sectors: [['INFORMATION TECHNOLOGY', '0.25']],
      }),
      'alphavantage:STOCK-B': fundFact('2026-10-30', { failed: 'limit' }),
    },
    dividends: { 'alphavantage:STOCK-B': { asked: '2026-10-30', dividends: [['2026-11-14', '2026-12-15', '0.3100']] } },
    types: { 'twelvedata:STOCK-B': { asked: '2026-10-30', type: 'Common Stock' }, 'twelvedata:STOCK-C': { asked: '2026-10-30', type: null } },
  },
}

function handPrice(what: Instrument, date: string, price: string, note = ''): HandPrice {
  return { id: recordIdOf(PRICE_RECORDS, `price-${what.symbol}-${date}`), instrument: what.id, date: civil(date), price: decimal(price), note }
}

function read(text: string): PricesFile {
  const result = decodePricesFile(text)
  if (result.kind !== 'read') {
    throw new Error(`Refused: ${result.reason}`)
  }
  return result.file
}

describe('the prices file', () => {
  it('reads back what it writes, one series a line sorted by key', () => {
    const text = encodePricesFile(WORKED_FILE)
    expect(read(text)).toEqual(WORKED_FILE)
    const lines = text.split('\n')
    expect(lines.slice(0, 5)).toEqual([
      '{',
      '  "format": "kuna-prices",',
      '  "version": 3,',
      '  "written_at": "2026-10-30T05:41:00.000Z",',
      '  "answered": {"ecb":"2026-10-28T06:10:00.000Z","twelvedata":"2026-10-30T05:41:00.000Z"},',
    ])
    expect(lines.filter((line) => /^ {4}"[a-z]+:/.test(line)).map((line) => line.slice(5, line.indexOf('":')))).toEqual(['alphavantage:WORLD-ETF', 'ecb:USD', 'twelvedata:STOCK-B'])
    expect(lines.filter((line) => line.startsWith('      "')).map((line) => line.slice(7, line.indexOf('":')))).toEqual([
      'finnhub:FUND',
      'finnhub:US0000000002',
      'finnhub:US0000000003',
      'alphavantage:STOCK-B',
      'alphavantage:WORLD-ETF',
      'alphavantage:STOCK-B',
      'twelvedata:STOCK-B',
      'twelvedata:STOCK-C',
    ])
    expect(text).toContain('"alphavantage:STOCK-B": {"asked":"2026-10-30","dividends":[["2026-11-14","2026-12-15","0.3100"]]}')
    expect(text).toContain('{"series":"twelvedata:STOCK-B","date":"2024-06-10","new":"10","old":"1"}')
    expect(text).toContain('{"series":"twelvedata:STOCK-C","day":"2026-10-30","reason":"unknown-symbol"}')
  })

  it('reads the empty file Kuna makes, before a fetch has written it', () => {
    expect(read(encodePricesFile(emptyPricesFile()))).toEqual({
      writtenAt: null,
      answered: {},
      lastFetch: null,
      series: {},
      splits: [],
      failures: [],
      facts: { profiles: {}, funds: {}, dividends: {}, types: {} },
    })
  })

  it('writes profiles and fund profiles under their JSON names, a failure among them, and reads them back', () => {
    const text = encodePricesFile(WORKED_FILE)
    expect(text).toContain(
      '"finnhub:US0000000002": {"asked":"2026-10-30","industry":"Semiconductors","country":"US","exchange":"NASDAQ NMS - GLOBAL MARKET","market_cap":"2125400.5","currency":"USD","ipo":"2004-08-19","failed":null}',
    )
    expect(text).toContain('"finnhub:US0000000003": {"asked":"2026-10-30","industry":null,"country":null,"exchange":null,"market_cap":null,"currency":null,"ipo":null,"failed":"not-on-free-key"}')
    expect(text).toContain(
      '"alphavantage:WORLD-ETF": {"asked":"2026-10-30","expense_ratio":"0.0019","net_assets":"18200000000","inception":"2019-07-23","leveraged":"NO","holdings":120,"dividend_yield":"0.0145","sectors":[["INFORMATION TECHNOLOGY","0.25"]],"failed":null}',
    )
    expect(read(text).facts).toEqual(WORKED_FILE.facts)
  })

  it('reads a version 2 file’s sector weights as fund profiles and its profiles as they were, both asked on a day the next fetch asks again', () => {
    const versionTwo = JSON.stringify({
      format: 'kuna-prices',
      version: 2,
      written_at: '2026-10-30T05:41:00.000Z',
      series: {},
      splits: [],
      failures: [],
      facts: {
        profiles: { 'finnhub:US0000000002': { asked: '2026-10-30', industry: 'Semiconductors', country: 'US' } },
        sectors: { 'alphavantage:WORLD-ETF': { asked: '2026-10-30', sectors: [['FINANCIALS', '0.4']] } },
        dividends: { 'alphavantage:STOCK-B': { asked: '2026-10-30', dividends: [] } },
        types: { 'twelvedata:STOCK-B': { asked: '2026-10-30', type: 'Common Stock' } },
      },
    })
    expect(OLDER_SHAPE_ASKED).toBe('2000-01-01')
    expect(read(versionTwo).facts).toEqual({
      profiles: { 'finnhub:US0000000002': profileFact('2000-01-01', { industry: 'Semiconductors', country: 'US' }) },
      funds: { 'alphavantage:WORLD-ETF': fundFact('2000-01-01', { sectors: [['FINANCIALS', '0.4']] }) },
      dividends: { 'alphavantage:STOCK-B': { asked: '2026-10-30', dividends: [] } },
      types: { 'twelvedata:STOCK-B': { asked: '2026-10-30', type: 'Common Stock' } },
    })
  })

  it('refuses a version 3 fact whose failure is no word it keeps', () => {
    const withFacts = (facts: unknown): string => JSON.stringify({ format: 'kuna-prices', version: 3, written_at: null, series: {}, splits: [], failures: [], facts })
    const empty = { profiles: {}, funds: {}, dividends: {}, types: {} }
    expect(decodePricesFile(withFacts({ ...empty, profiles: { 'finnhub:ABC': { asked: '2026-10-30', failed: 'premium' } } }))).toEqual({ kind: 'refused', reason: 'not-in-shape' })
    expect(decodePricesFile(withFacts({ ...empty, funds: { 'alphavantage:ABC': { asked: '2026-10-30', sectors: [], failed: 'no-key' } } }))).toEqual({ kind: 'refused', reason: 'not-in-shape' })
    expect(decodePricesFile(withFacts({ ...empty, funds: { 'alphavantage:ABC': { asked: '2026-10-30', sectors: [], holdings: -1 } } }))).toEqual({ kind: 'refused', reason: 'not-in-shape' })
    expect(read(withFacts({ ...empty, profiles: { 'finnhub:ABC': { asked: '2026-10-30', failed: 'refused' } } })).facts.profiles).toEqual({
      'finnhub:ABC': profileFact('2026-10-30', { failed: 'refused' }),
    })
  })

  it('reads a file written before each vendor’s answer was kept as each vendor with a checked series or a fact answered at its last write, and the others never asked', () => {
    const before = JSON.stringify({
      format: 'kuna-prices',
      version: 3,
      written_at: '2026-10-30T05:41:00.000Z',
      series: {
        'twelvedata:ABC': { currency: 'USD', from: '2026-01-02', checked: '2026-10-30', closes: [] },
        'coinbase:XYZ-EUR': { currency: 'EUR', from: '2026-01-02', checked: null, closes: [] },
      },
      splits: [],
      failures: [],
      facts: { profiles: {}, funds: {}, dividends: {}, types: { 'finnhub:ABC': { asked: '2026-10-29', type: 'ETF' } } },
    })
    expect(read(before).answered).toEqual({ twelvedata: '2026-10-30T05:41:00.000Z', finnhub: '2026-10-30T05:41:00.000Z' })
    expect(read(JSON.stringify({ ...JSON.parse(before), written_at: null })).answered).toEqual({})
  })

  it('refuses answers that are not text by vendor', () => {
    const withAnswered = (answered: unknown): string => JSON.stringify({ format: 'kuna-prices', version: 3, written_at: null, answered, series: {}, splits: [], failures: [] })
    expect(decodePricesFile(withAnswered({ ecb: 5 }))).toEqual({ kind: 'refused', reason: 'not-in-shape' })
    expect(decodePricesFile(withAnswered([]))).toEqual({ kind: 'refused', reason: 'not-in-shape' })
  })

  it('refuses a version 4 file as newer', () => {
    expect(decodePricesFile(JSON.stringify({ format: 'kuna-prices', version: 4, written_at: null, series: {}, splits: [], failures: [], facts: {} }))).toEqual({ kind: 'refused', reason: 'newer' })
  })

  it('reads a version 1 file with no facts and a last fetch that counted none', () => {
    const versionOne = JSON.stringify({ format: 'kuna-prices', version: 1, written_at: '2026-10-30T05:41:00.000Z', last_fetch: { asked: 2, up_to_date: 5 }, series: {}, splits: [], failures: [] })
    expect(read(versionOne)).toMatchObject({ lastFetch: { asked: 2, upToDate: 5, factsAsked: 0, factsLeft: 0, factsKeyless: [] }, facts: { profiles: {}, funds: {}, dividends: {}, types: {} } })
  })

  it('refuses facts out of shape', () => {
    const withFacts = (facts: unknown): string => JSON.stringify({ format: 'kuna-prices', version: 3, written_at: null, series: {}, splits: [], failures: [], facts })
    const empty = { profiles: {}, funds: {}, dividends: {}, types: {} }
    expect(decodePricesFile(withFacts(empty)).kind).toBe('read')
    expect(decodePricesFile(withFacts({ ...empty, types: { 'twelvedata:ABC': { asked: '2026-13-01', type: 'ETF' } } }))).toEqual({ kind: 'refused', reason: 'not-in-shape' })
    expect(decodePricesFile(withFacts({ ...empty, funds: { 'alphavantage:ABC': { asked: '2026-10-30', sectors: [['ENERGY', 0.5]] } } }))).toEqual({ kind: 'refused', reason: 'not-in-shape' })
    expect(decodePricesFile(withFacts({ ...empty, dividends: { 'alphavantage:ABC': { asked: '2026-10-30', dividends: [['2026-11-14', 'None', '0.31']] } } }))).toEqual({
      kind: 'refused',
      reason: 'not-in-shape',
    })
    expect(decodePricesFile(withFacts({ ...empty, profiles: [] }))).toEqual({ kind: 'refused', reason: 'not-in-shape' })
  })

  it('reads a file an older Kuna wrote, with no last fetch and no day each series was checked', () => {
    const older = JSON.stringify({
      format: 'kuna-prices',
      version: 1,
      written_at: null,
      series: { 'twelvedata:ABC': { currency: 'USD', from: '2026-01-02', closes: [['2026-01-02', '10.5']] } },
      splits: [],
      failures: [],
    })
    expect(read(older)).toMatchObject({ lastFetch: null, series: { 'twelvedata:ABC': { checked: null } } })
  })

  it('refuses text that is no prices file, a newer one and one out of shape', () => {
    const withSeries = (closes: unknown): string =>
      JSON.stringify({ format: 'kuna-prices', version: 1, written_at: null, series: { 'twelvedata:ABC': { currency: 'USD', from: '2026-01-02', closes } }, splits: [], failures: [] })
    expect(decodePricesFile('not json')).toEqual({ kind: 'refused', reason: 'not-json' })
    expect(decodePricesFile(JSON.stringify({ format: 'kuna', app: 'investments' }))).toEqual({ kind: 'refused', reason: 'not-prices' })
    expect(decodePricesFile(encodePricesFile(emptyPricesFile()).replace('"version": 3', '"version": 4'))).toEqual({ kind: 'refused', reason: 'newer' })
    expect(decodePricesFile(withSeries([['2026-01-02', '10.5']])).kind).toBe('read')
    expect(decodePricesFile(withSeries([['2026-01-02', 10.5]]))).toEqual({ kind: 'refused', reason: 'not-in-shape' })
    expect(decodePricesFile(withSeries([['2026-02-30', '10.5']]))).toEqual({ kind: 'refused', reason: 'not-in-shape' })
    expect(decodePricesFile(withSeries([['2026-01-02', '1e3']]))).toEqual({ kind: 'refused', reason: 'not-in-shape' })
    expect(
      decodePricesFile(
        withSeries([
          ['2026-01-05', '10.5'],
          ['2026-01-02', '10.4'],
        ]),
      ),
    ).toEqual({ kind: 'refused', reason: 'not-in-shape' })
    expect(
      decodePricesFile(
        withSeries([
          ['2026-01-02', '10.5'],
          ['2026-01-02', '10.4'],
        ]),
      ),
    ).toEqual({ kind: 'refused', reason: 'not-in-shape' })
  })
})

describe("the prices file's books", () => {
  const worldEtf = { ...WORLD_ETF, sourceSymbol: 'WORLD-ETF' }
  const stockB = { ...STOCK_B, sourceSymbol: 'STOCK-B' }

  it('gives the stage 4 figures of the worked portfolio, €3,414.75 of value and +€16.82 on the last day', () => {
    const records = { ...workedPortfolio(), instruments: [worldEtf, stockB] }
    const figures = portfolioFigures({ book: records, prices: pricesFileBook(WORKED_FILE, []), rates: pricesFileRateBook(WORKED_FILE), today: civil('2026-10-29') })
    expect(figures.value).toBe(euros(3414.75))
    expect(figures.totalGain).toBe(euros(414.75))
    expect(figures.lastDay?.change).toBe(euros(16.82))
  })

  it('takes the latest close on or before the day, and none before the first', () => {
    const prices = pricesFileBook(WORKED_FILE, [])
    expect(prices.closeOnOrBefore(stockB, civil('2026-10-31'))).toEqual({ date: civil('2026-10-29'), price: decimal('58'), byHand: false })
    expect(prices.closeOnOrBefore(stockB, civil('2026-10-28'))).toEqual({ date: civil('2026-10-28'), price: decimal('57.5'), byHand: false })
    expect(prices.closeOnOrBefore(stockB, civil('2026-10-27'))).toBeNull()
    expect(prices.closeOnOrBefore(instrument('unlisted'), civil('2026-10-29'))).toBeNull()
  })

  it('lets the fetched close win over a hand price on the same day, and a later hand price win over an older close', () => {
    const prices = pricesFileBook(WORKED_FILE, [handPrice(stockB, '2026-10-29', '99'), handPrice(stockB, '2026-10-30', '59.25', 'statement')])
    expect(prices.closeOnOrBefore(stockB, civil('2026-10-29'))).toEqual({ date: civil('2026-10-29'), price: decimal('58'), byHand: false })
    expect(prices.closeOnOrBefore(stockB, civil('2026-10-30'))).toEqual({ date: civil('2026-10-30'), price: decimal('59.25'), byHand: true })
  })

  it('gives every close from one day to another, both included, a hand price only on a day with no fetched close', () => {
    const prices = pricesFileBook(WORKED_FILE, [handPrice(stockB, '2026-10-29', '99'), handPrice(stockB, '2026-10-30', '59.25', 'statement'), handPrice(stockB, '2026-10-27', '57')])
    expect(prices.closesBetween(stockB, civil('2026-10-28'), civil('2026-10-30'))).toEqual([
      { date: civil('2026-10-28'), price: decimal('57.5'), byHand: false },
      { date: civil('2026-10-29'), price: decimal('58'), byHand: false },
      { date: civil('2026-10-30'), price: decimal('59.25'), byHand: true },
    ])
    expect(prices.closesBetween(stockB, civil('2026-10-29'), civil('2026-10-29'))).toEqual([{ date: civil('2026-10-29'), price: decimal('58'), byHand: false }])
    expect(prices.closesBetween(instrument('unlisted'), civil('2026-10-01'), civil('2026-10-31'))).toEqual([])
  })

  it('prices a manual instrument by hand alone, in date order whatever the file order', () => {
    const fund = instrument('money-fund', { class: 'money-market', prices: 'manual', sourceSymbol: '' })
    const prices = pricesFileBook(WORKED_FILE, [handPrice(fund, '2026-09-30', '10.1234'), handPrice(fund, '2026-08-31', '10.0987')])
    expect(prices.closeOnOrBefore(fund, civil('2026-09-15'))).toEqual({ date: civil('2026-08-31'), price: decimal('10.0987'), byHand: true })
    expect(prices.closeOnOrBefore(fund, civil('2026-10-29'))?.price).toBe(decimal('10.1234'))
  })

  it("reads the ECB's units per euro on or before the day, and none for a currency it has no series of", () => {
    const rates = pricesFileRateBook(WORKED_FILE)
    expect(decimalText(rates.unitsPerEuroOnOrBefore(USD, civil('2025-12-31'))!)).toBe('1.17')
    expect(rates.unitsPerEuroOnOrBefore(USD, civil('2025-03-02'))).toBeNull()
    expect(rates.unitsPerEuroOnOrBefore(EURO, civil('2026-10-29'))).toBeNull()
  })
})

describe('late prices', () => {
  const fakeBook = (today: string) => {
    const shareA = instrument('share-a', { currency: USD, sourceSymbol: 'ABC' })
    const shareB = instrument('share-b', { currency: USD, sourceSymbol: 'DEF' })
    const etf = instrument('world-etf', { prices: 'alphavantage', sourceSymbol: 'XYZ.DEX' })
    const fund = instrument('money-fund', { class: 'money-market', prices: 'manual', sourceSymbol: '' })
    const records = book({
      accounts: [BROKER],
      instruments: [shareA, shareB, etf, fund],
      cashMovements: [cashMovement('deposit', BROKER, '2025-01-02', '10000')],
      trades: [
        trade('buy', BROKER, shareA, '2025-01-03', '5', '150', '1', '1.04'),
        trade('buy', BROKER, shareB, '2025-01-03', '20', '50', '1', '1.04'),
        trade('buy', BROKER, etf, '2025-01-03', '10', '100', '2'),
        trade('buy', BROKER, fund, '2025-01-03', '100', '10', '0'),
      ],
      prices: [handPrice(fund, '2026-08-31', '10.25')],
    })
    return { records, today: civil(today) }
  }

  it('finds the sample current: its newest close is the day before, and only the hand price from August late', () => {
    const { records, today } = fakeBook('2026-10-30')
    const file = fakePricesFile('sample', today)
    const figures = portfolioFigures({ book: records, prices: pricesFileBook(file, records.prices), rates: pricesFileRateBook(file), today })
    expect(pricesAge(figures.holdings)).toEqual({ newest: civil('2026-10-29'), late: false })
    expect(figures.holdings.filter((holding) => holding.late).map((holding) => holding.instrument.name)).toEqual(['money-fund'])
    expect(file.failures).toEqual([])
  })

  it('finds the late-prices set late: on Friday 30 Oct its newest close is Monday 26 Oct, and every vendor failed on the day fetch', () => {
    const { records, today } = fakeBook('2026-10-30')
    const file = fakePricesFile('late-prices', today)
    const figures = portfolioFigures({ book: records, prices: pricesFileBook(file, records.prices), rates: pricesFileRateBook(file), today })
    expect(pricesAge(figures.holdings)).toEqual({ newest: civil('2026-10-26'), late: true })
    expect(figures.holdings.every((holding) => holding.late)).toBe(true)
    expect(figures.unpriced).toEqual([])
    // A day's fetch asks nothing for the series charts compared with.
    const named = Object.values(FAKE_SERIES).filter((key) => key !== FAKE_SERIES.compared && key !== FAKE_SERIES.indexFund)
    expect(new Set(file.failures.map((failure) => failure.series))).toEqual(new Set([...named, 'ecb:USD', 'ecb:GBP', 'ecb:CHF']))
    expect(file.failures.every((failure) => failure.day === today)).toBe(true)
  })

  it('finds the no-key set late on Friday 30 Oct with Monday 26 Oct closes, the keyed vendors failed for want of a key and the ECB rates current', () => {
    const { records, today } = fakeBook('2026-10-30')
    const file = fakePricesFile('no-key', today)
    const figures = portfolioFigures({ book: records, prices: pricesFileBook(file, records.prices), rates: pricesFileRateBook(file), today })
    expect(pricesAge(figures.holdings)).toEqual({ newest: civil('2026-10-26'), late: true })
    expect(file.failures.map((failure) => [failure.series, failure.reason])).toEqual([
      [FAKE_SERIES.worldEtf, 'no-key'],
      [FAKE_SERIES.shareA, 'no-key'],
      [FAKE_SERIES.shareB, 'no-key'],
      [FAKE_SERIES.benchmark, 'no-key'],
    ])
    expect(file.series[rateSeriesKey('USD')]?.closes.at(-1)?.[0]).toBe('2026-10-29')
    expect(file.answered).toEqual({ twelvedata: '2026-10-27T05:41:00.000Z', alphavantage: '2026-10-27T05:41:00.000Z', finnhub: '2026-10-30T05:41:00.000Z', ecb: '2026-10-30T05:41:00.000Z' })
  })

  it("finds the prices behind only once every fetched close is late, so a coin's late close is not hidden by a share's newer one, nor the other way", () => {
    const close = (date: string, byHand = false) => ({ date: civil(date), price: decimal('1'), byHand })
    const share = { valuation: { close: close('2026-10-30') }, late: false }
    const coin = { valuation: { close: close('2026-10-27') }, late: true }
    expect(pricesAge([share, coin])).toEqual({ newest: civil('2026-10-30'), late: false })
    expect(pricesAge([{ ...share, late: true }, coin])).toEqual({ newest: civil('2026-10-30'), late: true })
    expect(pricesAge([coin, { valuation: { close: close('2026-10-31', true) }, late: false }, { valuation: null, late: false }])).toEqual({ newest: civil('2026-10-27'), late: true })
  })

  it('has no age when every close is by hand', () => {
    expect(pricesAge([{ valuation: { close: { date: civil('2026-01-30'), price: decimal('1'), byHand: true } }, late: true }])).toBeNull()
  })

  it("leaves the benchmark's series out of the no-benchmark set, with the failure that says why, and keeps every other close of the sample", () => {
    const today = civil('2026-10-30')
    const sample = fakePricesFile('sample', today)
    const file = fakePricesFile('no-benchmark', today)
    expect(file.series[FAKE_SERIES.benchmark]).toBeUndefined()
    expect(file.failures).toEqual([{ series: FAKE_SERIES.benchmark, day: today, reason: 'unknown-symbol' }])
    const { [FAKE_SERIES.benchmark]: benchmark, ...others } = sample.series
    expect(benchmark?.closes.at(-1)?.[0]).toBe('2026-10-29')
    expect(file.series).toEqual(others)
  })

  it('writes the fake sets as files Kuna reads back, with weekday closes only', () => {
    const file = fakePricesFile('sample', civil('2026-10-30'))
    expect(read(encodePricesFile(file))).toEqual(file)
    const closes = file.series[FAKE_SERIES.shareB]!.closes
    expect(closes.every(([day]) => ![0, 6].includes(new Date(`${day}T00:00:00Z`).getUTCDay()))).toBe(true)
  })
})

describe('the prices cache', () => {
  const opened: PricesCache[] = []

  function cacheFor(investmentsFileId: string): PricesCache {
    const cache = openPricesCache(investmentsFileId)
    opened.push(cache)
    return cache
  }

  afterEach(async () => {
    for (const cache of opened.splice(0)) {
      await cache.delete()
    }
  })

  const copy: PricesCopy = { fileId: 'prices-1', revision: 'rev-7', readAt: '2026-10-30T07:02:00.000Z', file: WORKED_FILE }

  it("keeps the copy whole, in a database of the Investments file's own, until it is deleted", async () => {
    const cache = cacheFor('investments-1')
    expect(await cache.read()).toBeNull()
    await cache.replace(copy)
    expect(await cache.read()).toEqual(copy)
    expect(await Dexie.getDatabaseNames()).toContain('kuna-prices-investments-1')
    await cache.replace({ ...copy, revision: 'rev-8', file: emptyPricesFile() })
    expect((await cache.read())?.revision).toBe('rev-8')
    await cache.delete()
    expect(await Dexie.getDatabaseNames()).not.toContain('kuna-prices-investments-1')
  })

  it('keeps the copy of an Investments file kept in this browser, which names no file on Drive', async () => {
    const cache = cacheFor('local-investments')
    await cache.replace({ ...copy, fileId: null, revision: 'browser-1' })
    expect(await cache.read()).toMatchObject({ fileId: null, revision: 'browser-1' })
    expect(await cacheFor('other-investments').read()).toBeNull()
  })

  it('reads a copy the first version kept as an object, from before the file had facts, with no facts and no fact counts', async () => {
    const { facts: _facts, answered: _answered, ...withoutFacts } = WORKED_FILE
    const firstVersion = new Dexie('kuna-prices-investments-old')
    firstVersion.version(1).stores({ copy: 'key' })
    await firstVersion.table('copy').put({ key: 'prices', ...copy, file: { ...withoutFacts, lastFetch: { asked: 3, upToDate: 0 } } })
    firstVersion.close()

    const read = await cacheFor('investments-old').read()

    // Every series was checked, so each of its vendors reads as answered when the file was written.
    const answered = { alphavantage: WORKED_FILE.writtenAt, ecb: WORKED_FILE.writtenAt, twelvedata: WORKED_FILE.writtenAt }
    expect(read?.file).toEqual({ ...WORKED_FILE, answered, lastFetch: { asked: 3, upToDate: 0, factsAsked: 0, factsLeft: 0, factsKeyless: [] }, facts: NO_FETCHED_FACTS })
    expect(read?.revision).toBe('rev-7')
    expect(() => encodePricesFile(read!.file)).not.toThrow()
  })

  it('refuses a copy it cannot read instead of handing back none, so a fetch never writes an empty file over it', async () => {
    const cache = cacheFor('investments-newer')
    await cache.replace(copy)
    cache.close()
    const raw = new Dexie('kuna-prices-investments-newer')
    raw.version(2).stores({ copy: 'key' })
    await raw.table('copy').update('prices', { text: encodePricesFile(WORKED_FILE).replace('"version": 3', '"version": 99') })
    raw.close()

    await expect(cacheFor('investments-newer').read()).rejects.toThrow('newer')
  })
})
