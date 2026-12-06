import { describe, expect, it } from 'vitest'

import { investmentsReader } from '../src/apps/investments/assistant/investmentsReader'
import type { InvestmentsReading } from '../src/apps/investments/assistant/investmentsReader'
import { RECORD_NOTES_OF_EVERY_LANGUAGE } from '../src/apps/investments/imports/application/recordNotes'
import { HOLDING_ROUTE } from '../src/apps/investments/holdings/presentation/holdingLinks'
import type { PortfolioSources } from '../src/apps/investments/holdings/domain/holding'
import { portfolioFigures } from '../src/apps/investments/holdings/domain/portfolioFigures'
import { seriesKey } from '../src/apps/investments/prices/domain/pricesFile'
import { quotedPriceBook } from '../src/apps/investments/prices/domain/todaysQuotes'
import type { TodaysQuote } from '../src/apps/investments/prices/domain/todaysQuotes'
import { incomeByYear } from '../src/apps/investments/income/domain/incomeHistory'
import { capitalGainsYear } from '../src/apps/investments/tax/domain/taxYear'
import * as investmentKinds from '../src/apps/investments/workbook/domain/investmentKinds'
import { MAIL_READER_RECORDS } from '../src/apps/investments/workbook/domain/investmentKinds'
import { findRecords } from '../src/shared/ai/application/chatReads'
import type { ChatReads, FindRecordsInput } from '../src/shared/ai/application/chatReads'
import { chatRefs } from '../src/shared/ai/domain/chatRefs'
import type { ReportFigure } from '../src/shared/app/assistantReader'
import { OUTSIDE_SERVICES } from '../src/shared/app/outsideServices'
import { decimalOfText } from '../src/shared/money/decimal'
import { newPseudonyms } from '../src/shared/privacy/domain/pseudonyms'
import type { WorkbookRows } from '../src/apps/investments/imports/domain/importDryRun'
import type { AskedRow } from '../src/shared/recipes/domain/runRecipe'
import { mailedReport } from './fixtures/investmentsDesk'
import { STOCK_B, WORKED_PRICES, WORKED_RATES, decimal, workedPortfolio } from './fixtures/investments'
import { civil } from './fixtures/ledger'

const SOURCES: PortfolioSources = { book: workedPortfolio(), prices: WORKED_PRICES, rates: WORKED_RATES, today: civil('2026-10-29') }

function readingOf(taxShown: boolean, sources: PortfolioSources | null = SOURCES, mailReport: WorkbookRows | null = null): InvestmentsReading {
  return {
    status: () => 'open',
    book: () => sources?.book ?? null,
    sources: () => sources,
    taxShown: () => taxShown,
    mailReport: () => mailReport,
    vendors: () => [],
    prices: () => null,
    mailReader: () => null,
    gaps: () => null,
    importNotes: RECORD_NOTES_OF_EVERY_LANGUAGE,
  }
}

/** The kind that reads Porezna's 2023 table, which needs no books. */
const SURTAX_TABLE = 'surtax-city-2023'
/** The kind that reads the rows of the last mailed report that wait. */
const WAITING_ROWS = 'waiting-report-row'

function figure(figures: readonly ReportFigure[], label: string): ReportFigure | undefined {
  return figures.find((entry) => entry.label === label)
}

function centsOf(entry: ReportFigure | undefined): number | null {
  return entry !== undefined && 'cents' in entry ? entry.cents : null
}

describe('the Investments reader', () => {
  const reader = investmentsReader(readingOf(true))

  it('reads every kind but the mail reader, which holds a mailbox’s senders, Porezna’s 2023 surtax table, the waiting rows of the mailed report, the price gaps and the outside services', () => {
    const kinds = Object.values(investmentKinds).map((kind) => kind.name)
    expect(reader.kinds.map((kind) => kind.name).sort()).toEqual([...kinds.filter((name) => name !== MAIL_READER_RECORDS.name), SURTAX_TABLE, WAITING_ROWS, 'price-gap', OUTSIDE_SERVICES.name].sort())
  })

  it('numbers the rows of the last mailed report that wait, with their section and columns, and says which an add can book', () => {
    const report = mailedReport()
    const cancelled: AskedRow = {
      key: 'asked-cancelled',
      section: 'Trades',
      place: 0,
      shown: [
        ['buySell', 'BUY (Ca.)'],
        ['quantity', '-5'],
      ],
      dates: {},
      why: { kind: 'no-kind' },
    }
    const mailed = { ...report, report: { ...report.report!, asked: [...report.report!.asked, cancelled] } }
    const rows = investmentsReader(readingOf(true, SOURCES, mailed))
      .kinds.find((kind) => kind.name === WAITING_ROWS)!
      .rows()
      .map((row) => Object.fromEntries(row.fields.map((field) => [field.name, 'value' in field ? field.value : null])))

    expect(rows).toEqual([
      { row: 1, section: 'Trades', date: null, columns: 'Symbol XYZ', bookable: true },
      { row: 2, section: 'Trades', date: null, columns: 'buySell BUY (Ca.) · quantity -5', bookable: false },
    ])
    expect(reader.kinds.find((kind) => kind.name === WAITING_ROWS)!.rows()).toEqual([])
  })

  it.each([
    ['zagreb', ['133']],
    ['Grad Zagreb', ['133']],
    ['Sveti Ivan Zelina', ['550', '429']],
    ['sv. ivan zelina', ['550', '429']],
    ['Sv.Ivan Zelina', ['550', '429']],
    ['Sveti Petar u Šumi', ['433']],
    ['sv. petar u sumi', ['433']],
    ['Sv. Filip i Jakov', ['428']],
    ['Općina Bedenica', ['550']],
    ['Durmanec', ['108']],
  ])('looks a 2023 city up by %s, with its code, office and rate', async (query, codes) => {
    const reads: ChatReads = {
      readers: new Map([['investments', { name: 'Investments', reader }]]),
      pseudonyms: newPseudonyms(),
      refs: chatRefs(),
      anonymising: () => true,
      persons: () => [],
      mayRead: () => true,
    }

    const answer = await findRecords({ app: 'investments', kind: SURTAX_TABLE, query, from: null, to: null, refs: [], filters: [], sort: [], fields: [], only: null, limit: null, cursor: null }, reads)

    const records = (JSON.parse(answer.text) as { records: Record<string, unknown>[] }).records
    expect(records.map((record) => record['code'])).toEqual(codes)
    expect(Object.keys(records[0]!)).toEqual(expect.arrayContaining(['code', 'office', 'rate']))
  })

  it('gives the 2023 rate as written in the table', () => {
    const zagreb = reader.kinds
      .find((kind) => kind.name === SURTAX_TABLE)!
      .rows()
      .find((row) => row.id === '133')!
    expect(zagreb.fields.find((field) => field.name === 'rate')).toMatchObject({ value: '18%' })
  })

  it("hands every decimal over as text with its currency, and keeps an amount's decimal beside its text so a filter can range it", () => {
    const values = reader.kinds.flatMap((kind) => kind.rows()).flatMap((row) => row.fields.flatMap((field) => ('value' in field ? [field.value] : [])))
    expect(() => JSON.stringify(values)).not.toThrow()
    const trade = reader.kinds.find((kind) => kind.name === 'trade')!.rows()[1]!
    const fields = Object.fromEntries(trade.fields.map((field) => [field.name, 'value' in field ? field.value : 'id' in field ? field.id : null]))
    expect(fields).toMatchObject({ quantity: '20', price: '50 USD', fees: '1 USD', rate: '1.05 USD per EUR' })
    expect(trade.fields.find((field) => field.name === 'price')).toMatchObject({ decimal: decimalOfText('50') })
    expect(trade.fields.map((field) => field.name)).not.toContain('importKeys')
  })

  it('ranges and sorts a trade by its decimal price in its own currency, and sends the price as the same text', () => {
    const reads: ChatReads = {
      readers: new Map([['investments', { name: 'Investments', reader }]]),
      pseudonyms: newPseudonyms(),
      refs: chatRefs(),
      anonymising: () => true,
      persons: () => [],
      mayRead: () => true,
    }
    const all: FindRecordsInput = { app: 'investments', kind: 'trade', query: null, from: null, to: null, refs: [], filters: [], sort: [], fields: ['price'], only: null, limit: 200, cursor: null }
    const prices = (input: FindRecordsInput) => (JSON.parse(findRecords(input, reads).text) as { records: { price: string }[] }).records.map((record) => record.price)
    const every = prices(all)
    const cheapest = prices({ ...all, sort: [{ field: 'price', direction: 'ascending' }] })
    expect(cheapest).toHaveLength(every.length)
    expect(cheapest.map((price) => Number(price.split(' ')[0]))).toEqual(cheapest.map((price) => Number(price.split(' ')[0])).sort((one, other) => one - other))
    expect(prices({ ...all, filters: [{ field: 'price', op: 'at-least', values: ['50'] }] }).every((price) => Number(price.split(' ')[0]) >= 50)).toBe(true)
    expect(prices({ ...all, filters: [{ field: 'price', op: 'is', values: ['50'] }] })).toContain('50 USD')
  })

  it("links an instrument to its holding's page", () => {
    expect(reader.kinds.find((kind) => kind.name === 'instrument')!.page).toBe(HOLDING_ROUTE)
  })

  it('reports the portfolio and its holdings with the figures the Overview and Holdings screens show', () => {
    const screen = portfolioFigures(SOURCES)
    const portfolio = reader.reports.find((report) => report.id === 'portfolio')!.figures(null)
    expect(centsOf(figure(portfolio, 'value'))).toBe(screen.value)
    expect(centsOf(figure(portfolio, 'total gain'))).toBe(screen.totalGain)
    expect(centsOf(figure(portfolio, 'realised gain'))).toBe(screen.realised)
    const holdings = reader.reports.find((report) => report.id === 'holdings')!.figures(null)
    const etf = screen.holdings.find((holding) => holding.instrument.name === 'World ETF')!
    expect(centsOf(figure(holdings, 'World ETF: value'))).toBe(etf.valuation!.value)
    expect(centsOf(figure(holdings, 'World ETF: cost'))).toBe(etf.cost)
  })

  it('counts a past day from the records up to it, and gives nothing for a day after the figures', () => {
    const report = reader.reports.find((report) => report.id === 'portfolio')!
    expect(centsOf(figure(report.figures('2025-01-02'), 'put in, deposits less withdrawals'))).toBe(300000)
    expect(report.figures('2026-11-30')).toEqual([])
    expect(() => report.figures('soon')).toThrow(RangeError)
  })

  it("reports the day's change as the Last day tile shows it, with no quotes before Fetch today", () => {
    // From the close of 28 Oct to that of 29 Oct, +€16.82, as portfolioFigures.spec works it out.
    const portfolio = reader.reports.find((report) => report.id === 'portfolio')!.figures(null)
    expect(centsOf(figure(portfolio, "day's change, 2026-10-28 to 2026-10-29"))).toBe(1682)
    expect(figure(portfolio, "holdings counted at today's quote")).toBeUndefined()
    const holdings = reader.reports.find((report) => report.id === 'holdings')!.figures(null)
    expect(centsOf(figure(holdings, "World ETF: day's change"))).toBe(1500)
  })

  it("reports the day's change at today's quotes once Fetch today brought one, saying how many holdings it counts", () => {
    // Stock B 15 × $59.00 at 1.12 (790.18) − 15 × $58.00 at 1.12 (776.79) = +13.39, and the World ETF stays at its last close.
    const quote: TodaysQuote = { series: seriesKey(STOCK_B.prices, STOCK_B.sourceSymbol), day: civil('2026-10-30'), price: decimal('59'), at: '2026-10-30T15:40:00.000Z', marketOpen: true }
    const live = investmentsReader(readingOf(true, { ...SOURCES, prices: quotedPriceBook(WORKED_PRICES, [quote]), today: civil('2026-10-30') }))
    const portfolio = live.reports.find((report) => report.id === 'portfolio')!.figures(null)
    expect(centsOf(figure(portfolio, "day's change, 2026-10-29 to 2026-10-30, today's quotes"))).toBe(1339)
    expect(figure(portfolio, "holdings counted at today's quote")).toEqual({ label: "holdings counted at today's quote", count: 1 })
    expect(figure(portfolio, 'holdings still at their last close')).toEqual({ label: 'holdings still at their last close', count: 1 })
    const holdings = live.reports.find((report) => report.id === 'holdings')!.figures(null)
    expect(centsOf(figure(holdings, "Stock B: day's change, at today's quote"))).toBe(1339)
    expect(figure(live.reports.find((report) => report.id === 'portfolio')!.figures('2026-10-29'), "holdings counted at today's quote")).toBeUndefined()
  })

  it("reports a year's income as the Income tab adds it up", () => {
    const income = reader.reports.find((report) => report.id === 'income')!.figures('2025-06')
    const year = incomeByYear(SOURCES.book, SOURCES.today).find((entry) => entry.year === 2025)!
    expect(centsOf(figure(income, 'all income: received'))).toBe(year.total.received)
    expect(reader.reports.find((report) => report.id === 'income')!.figures('2024-06')).toEqual([])
  })

  it('reports tax only once the owner confirms the file holds every buy, as the Tax screen waits for that', () => {
    const tax = reader.reports.find((report) => report.id === 'tax')!.figures('2026-02')
    expect(centsOf(figure(tax, 'gains on lots held under two years'))).toBe(capitalGainsYear(SOURCES.book, SOURCES.rates, 2026).taxableGains)
    const hidden = investmentsReader(readingOf(false)).reports.find((report) => report.id === 'tax')!
    expect(hidden.figures('2026-02')).toEqual([])
  })

  it('reads no rows and no figures while the file or its prices are not read yet', () => {
    const empty = investmentsReader(readingOf(true, null))
    expect(empty.kinds.filter((kind) => kind.name !== SURTAX_TABLE).flatMap((kind) => kind.rows())).toEqual([])
    expect(empty.reports.flatMap((report) => report.figures(null))).toEqual([])
  })
})
