import { describe, expect, it } from 'vitest'

import { readPortfolioWorkbookFile } from '../src/apps/investments/imports/application/portfolioWorkbookFile'
import { NO_ANSWERS, workbookDryRun } from '../src/apps/investments/imports/domain/importDryRun'
import type { DryRunEntry, WorkbookAnswers, WorkbookRows } from '../src/apps/investments/imports/domain/importDryRun'
import { OPTIONAL_COLUMNS, WORKBOOK_COLUMNS, readPortfolioWorkbook } from '../src/apps/investments/imports/domain/portfolioWorkbook'
import { ratesWanted } from '../src/apps/investments/imports/domain/workbookRates'
import { portfolioTemplateFile } from '../src/apps/investments/imports/infrastructure/portfolioTemplate'
import { dryRunGroups, waitClause, waitText } from '../src/apps/investments/imports/presentation/dryRunLines'
import { NO_CHOICES, settledImport } from '../src/apps/investments/imports/domain/importChoices'
import type { SplitsAnswer } from '../src/apps/investments/imports/domain/importChoices'
import { words } from '../src/apps/investments/imports/presentation/words'
import { tradeTotal } from '../src/apps/investments/holdings/domain/lots'
import { MARKET_SUFFIXES } from '../src/apps/investments/prices/domain/marketSuffixes'
import { alphaVantage } from '../src/apps/investments/prices/infrastructure/vendors/alphaVantage'
import type { Trade } from '../src/apps/investments/workbook/domain/trade'
import { serialFromCivilDate } from '../src/shared/calendar/civilDate'
import { decimalText, roundedDecimal } from '../src/shared/money/decimal'
import { USD, account, book, decimal, instrument, rateBookOf } from './fixtures/investments'
import { civil } from './fixtures/ledger'
import { RECORD_NOTES } from '../src/apps/investments/imports/application/recordNotes'

type Column = keyof typeof WORKBOOK_COLUMNS | keyof typeof OPTIONAL_COLUMNS
type Cells = Partial<Record<Column, string | number>>

const COLUMNS = Object.keys({ ...WORKBOOK_COLUMNS, ...OPTIONAL_COLUMNS }) as Column[]
const TITLES: Record<Column, string> = { ...WORKBOOK_COLUMNS, ...OPTIONAL_COLUMNS }

const MAIN = { broker: 'Made-up Broker', account: 'MADE-UP-1' } as const
const ABC = { yahooSymbol: 'ABC', brokerSymbol: 'ABC', isin: 'US0000000001' } as const
const NEWCO = { yahooSymbol: 'NEWCO', brokerSymbol: 'NEWCO' } as const

function line(date: string, cells: Cells): (string | number)[] {
  return COLUMNS.map((column) => (column === 'date' ? serialFromCivilDate(civil(date)) : (cells[column] ?? '')))
}

/** The rows read from a Transactions tab with every column, the optional ones too. */
function rowsOf(...lines: (string | number)[][]): WorkbookRows {
  const reading = readPortfolioWorkbook([{ name: 'Transactions', grid: [COLUMNS.map((column) => TITLES[column]), ...lines] }])
  if (reading.kind !== 'read') throw new Error(`The rows were refused: ${reading.refusal.kind}.`)
  return reading
}

const RATES = rateBookOf(new Map([[USD, [['2024-12-31', '1.05']]]]))
const BROKER = account('broker', 'Broker')
const ABC_SHARE = instrument('abc', { name: 'ABC Corp', isin: 'US0000000001', symbol: 'ABC', currency: USD, prices: 'twelvedata', sourceSymbol: 'ABC' })
const NEWCO_SHARE = instrument('newco', { name: 'NewCo', symbol: 'NEWCO', currency: USD })

const answers = (overrides: Partial<WorkbookAnswers> = {}): WorkbookAnswers => ({
  ...NO_ANSWERS,
  accounts: new Map([['MADE-UP-1', BROKER]]),
  instruments: new Map([
    ['US0000000001', ABC_SHARE],
    ['NEWCO', NEWCO_SHARE],
  ]),
  ...overrides,
})

function entryAt(entries: readonly DryRunEntry[], fileRow: number): DryRunEntry {
  const entry = entries.find((candidate) => candidate.rows[0].fileRow === fileRow)
  if (entry === undefined) throw new Error(`No entry starts at row ${fileRow}.`)
  return entry
}

function tradeAt(entries: readonly DryRunEntry[], fileRow: number): Trade {
  const outcome = entryAt(entries, fileRow).outcome
  if (outcome.kind !== 'new' || outcome.imported.kind !== 'trade') throw new Error(`Row ${fileRow} is no new trade.`)
  return outcome.imported.record
}

const keyed = (keys: ReadonlyMap<string, string>) => (key: string) => keys.get(key) ?? `new-${key}`

describe('a trade whose price the broker rounded to the cent', () => {
  const rows = rowsOf(
    line('2025-01-02', { ...MAIN, type: 'DEPOSIT', currency: 'USD', netCash: 5000, revolutRate: 1.04 }),
    // 40 × 21.17 = 846.80, three cents above what the statement took.
    line('2025-01-06', { ...MAIN, ...ABC, type: 'BUY', quantity: 40, price: 21.17, currency: 'USD', gross: -846.8, netCash: -846.77 }),
    // 30 × 9.87 = 296.10, three cents below what the statement paid.
    line('2025-02-03', { ...MAIN, ...ABC, type: 'SELL', quantity: -30, price: 9.87, currency: 'USD', gross: 296.1, commission: 0, netCash: 296.13 }),
    // A dollar off is no rounding of a price to the cent on ten units.
    line('2025-02-04', { ...MAIN, ...ABC, type: 'BUY', quantity: 10, price: 50, currency: 'USD', gross: -500, netCash: -499 }),
  )
  const dryRun = workbookDryRun(rows, { book: book({}), rates: RATES, notes: RECORD_NOTES, answers: answers() })

  it('takes a buy at its net cash, with no fees, so its cost lands on the cent the statement took', () => {
    const buy = tradeAt(dryRun.entries, 3)
    expect([decimalText(buy.price), buy.fees]).toEqual(['21.16925', decimal('0')])
    expect(decimalText(roundedDecimal(tradeTotal(buy, ABC_SHARE.quoted), 2))).toBe('846.77')
  })

  it('takes a sale at its net cash in the same way', () => {
    const sale = tradeAt(dryRun.entries, 4)
    expect([decimalText(sale.price), sale.fees]).toEqual(['9.871', decimal('0')])
    expect(decimalText(roundedDecimal(tradeTotal(sale, ABC_SHARE.quoted), 2))).toBe('296.13')
  })

  it('keeps the rules for a gap bigger than the rounding, which leaves fees below zero to skip', () => {
    expect(dryRun.skipped.map((skip) => skip.fileRow)).toEqual([5])
    expect(dryRunGroups(dryRun, book({}), RATES, () => 'Broker').skipped[0]?.note).toContain('fees')
  })
})

describe('an exchange of less than a cent', () => {
  it('is skipped with a plain reason, not the reader of exchanges', () => {
    const rows = rowsOf(line('2025-03-03', { ...MAIN, type: 'FX', currency: 'USD', netCash: -0.0037, counterCurrency: 'EUR', counterAmount: 0.0034 }))
    const dryRun = workbookDryRun(rows, { book: book({}), rates: RATES, notes: RECORD_NOTES, answers: answers() })
    expect(dryRun.skipped).toEqual([{ fileRow: 2, reason: { kind: 'below-a-cent' } }])
    expect(dryRunGroups(dryRun, book({}), RATES, () => 'Broker').skipped[0]?.note).toBe(words.skips.belowACent)
  })
})

describe('the ECB rates the rows need', () => {
  it('names each foreign currency with a row before its first rate, from the earliest such row', () => {
    const rows = rowsOf(
      line('2024-11-04', { ...MAIN, type: 'DEPOSIT', currency: 'USD', netCash: 100, revolutRate: 1.08 }),
      line('2024-12-02', { ...MAIN, type: 'INTEREST', currency: 'USD', gross: 1, netCash: 1 }),
      line('2024-12-03', { ...MAIN, type: 'FEE', currency: 'GBP', netCash: -1 }),
      line('2025-01-06', { ...MAIN, ...ABC, type: 'BUY', quantity: 1, price: 10, currency: 'USD', netCash: -10 }),
      line('2024-10-01', { ...MAIN, type: 'FX', currency: 'EUR', netCash: -10, counterCurrency: 'USD', counterAmount: 11 }),
    )
    expect(ratesWanted(rows.rows, RATES)).toEqual({ currencies: ['USD', 'GBP'], from: '2024-12-02' })
    expect(ratesWanted(rows.rows, rateBookOf(new Map([[USD, [['2024-01-02', '1.1']]]])))).toEqual({ currencies: ['GBP'], from: '2024-12-03' })
  })
})

describe("a spin-off's share proposed from the market closes of both holdings", () => {
  const rows = (cells: Cells = {}) =>
    rowsOf(
      line('2025-01-02', { ...MAIN, type: 'DEPOSIT', currency: 'USD', netCash: 5000, revolutRate: 1.04 }),
      line('2025-01-06', { ...MAIN, ...ABC, type: 'BUY', quantity: 10, price: 100, currency: 'USD', gross: -1000, commission: 1, netCash: -1001 }),
      line('2025-07-01', { ...MAIN, ...NEWCO, type: 'SPINOFF', quantity: 4, price: 12, currency: 'USD', spinOffFrom: 'ABC', ...cells }),
    )
  const marketCloses = (newcoFrom: string) => (listed: { readonly symbol: string }) =>
    listed.symbol === 'ABC'
      ? ([
          ['2025-06-30', '100'],
          ['2025-07-01', '90'],
          ['2025-07-14', '91'],
        ] as const)
      : ([[newcoFrom, '25']] as const)
  const settle = (cells: Cells, newcoFrom: string) => settledImport(rows(cells), book({}), RATES, RECORD_NOTES, NO_CHOICES, keyed(new Map()), undefined, marketCloses(newcoFrom))

  it('proposes the new units at their close over them and the parent units held at theirs, on the first day both closed', () => {
    const step = settle({}, '2025-07-01').spinOffs[0]!
    // 4 × 25 = 100 against 10 × 90 = 900, so a tenth of the cost moves to NewCo.
    expect([decimalText(step.proposed!), step.proposedOn, step.costShare]).toEqual(['0.1', '2025-07-01', '10'])
  })

  it("keeps the worth over the cost held when no close of both falls in the spin-off's first week", () => {
    const step = settle({}, '2025-07-14').spinOffs[0]!
    // 4 × 12 = 48 over the 1,001 the parent cost.
    expect([decimalText(roundedDecimal(step.proposed!, 6)), step.proposedOn]).toEqual(['0.047952', null])
  })

  it("lets the workbook's Cost share win over the closes", () => {
    const settled = settle({ costShare: 5 }, '2025-07-01')
    expect(settled.spinOffs[0]?.answeredByRow).toBe(true)
    expect(settled.dryRun.added.spinOffs.map((spinOff) => decimalText(spinOff.costShare))).toEqual(['0.05'])
  })
})

describe('a spin-off whose row names its parent and its share of the cost', () => {
  function spinOffWith(cells: Cells) {
    const rows = rowsOf(
      line('2025-01-02', { ...MAIN, type: 'DEPOSIT', currency: 'USD', netCash: 5000, revolutRate: 1.04 }),
      line('2025-01-06', { ...MAIN, ...ABC, type: 'BUY', quantity: 10, price: 100, currency: 'USD', gross: -1000, commission: 1, netCash: -1001 }),
      line('2025-07-01', { ...MAIN, ...NEWCO, type: 'SPINOFF', quantity: 4, price: 12, currency: 'USD', ...cells }),
    )
    return settledImport(rows, book({}), RATES, RECORD_NOTES, NO_CHOICES, keyed(new Map()))
  }

  it('reads the share as a percent from 1 up, and as a percent in text with a percent sign, whatever its size', () => {
    for (const costShare of [5.2051, '5.2051%', '5,2051 %']) {
      const settled = spinOffWith({ spinOffFrom: 'ABC', costShare })
      expect(settled.spinOffs[0]).toMatchObject({ answeredByRow: true, rowFault: null })
      expect(settled.dryRun.added.spinOffs.map((spinOff) => decimalText(spinOff.costShare))).toEqual(['0.052051'])
    }
  })

  it('imports a spin-off that moves all of the cost, whether the cell says 100 or 100%', () => {
    const shares = [100, '100%'].map((costShare) => spinOffWith({ spinOffFrom: 'ABC', costShare }).dryRun.added.spinOffs.map((spinOff) => decimalText(spinOff.costShare)))
    expect(shares).toEqual([['1'], ['1']])
  })

  it('reads 1.2, 1 and 0.8% as they say, so the scale does not flip at 1', () => {
    const shares = [1.2, 1, '0.8%'].map((costShare) => spinOffWith({ spinOffFrom: 'ABC', costShare }).dryRun.added.spinOffs.map((spinOff) => decimalText(spinOff.costShare)))
    expect(shares).toEqual([['0.012'], ['0.01'], ['0.008']])
  })

  it('asks about a number below 1 with no percent sign, showing both readings, and adds nothing until it is answered', () => {
    for (const [costShare, readings] of [
      [0.8, ['0.8', '80']],
      ['0,8', ['0.8', '80']],
      [0.052051, ['0.052051', '5.2051']],
    ] as const) {
      const settled = spinOffWith({ spinOffFrom: 'ABC', costShare })
      expect(settled.spinOffs[0]).toMatchObject({ answeredByRow: false, rowFault: null, costShare: '', costShareReadings: readings })
      expect(settled.spinOffs[0]?.costShareFault).toBe('reading-missing')
      // A proposal stands by the field, and is not taken in place of the answer.
      expect(settled.spinOffs[0]?.proposed).not.toBeNull()
      expect(settled.dryRun.added.spinOffs).toEqual([])
    }
  })

  it('takes the reading the person picks', () => {
    const asked = spinOffWith({ spinOffFrom: 'ABC', costShare: 0.8 }).spinOffs[0]!
    const rows = rowsOf(
      line('2025-01-02', { ...MAIN, type: 'DEPOSIT', currency: 'USD', netCash: 5000, revolutRate: 1.04 }),
      line('2025-01-06', { ...MAIN, ...ABC, type: 'BUY', quantity: 10, price: 100, currency: 'USD', gross: -1000, commission: 1, netCash: -1001 }),
      line('2025-07-01', { ...MAIN, ...NEWCO, type: 'SPINOFF', quantity: 4, price: 12, currency: 'USD', spinOffFrom: 'ABC', costShare: 0.8 }),
    )
    const answered = (reading: string) =>
      settledImport(
        rows,
        book({}),
        RATES,
        RECORD_NOTES,
        { ...NO_CHOICES, spinOffs: { [asked.question.key]: { parent: asked.parent, costShare: reading } } },
        keyed(new Map()),
      ).dryRun.added.spinOffs.map((spinOff) => decimalText(spinOff.costShare))
    expect(answered(asked.costShareReadings![0])).toEqual(['0.008'])
    expect(answered(asked.costShareReadings![1])).toEqual(['0.8'])
  })

  it('proposes no share for a spin-off row worth nothing and with no closes, so the person answers it before it adds anything', () => {
    const settled = spinOffWith({ spinOffFrom: 'ABC', price: 0 })
    expect(settled.spinOffs[0]).toMatchObject({ answeredByRow: false, proposed: null, costShare: '', costShareFault: 'out-of-range' })
    expect(settled.dryRun.added.spinOffs).toEqual([])
  })

  it('finds the parent by its ISIN as well', () => {
    expect(spinOffWith({ spinOffFrom: 'us0000000001', costShare: 5 }).spinOffs[0]?.answeredByRow).toBe(true)
  })

  it('asks as before when a cell is blank, cannot be read or names no holding, saying which', () => {
    const blank = spinOffWith({})
    expect(blank.spinOffs[0]).toMatchObject({ answeredByRow: false, rowFault: null, parent: null })

    const unreadable = spinOffWith({ spinOffFrom: 'ABC', costShare: 'about five' })
    expect(unreadable.spinOffs[0]).toMatchObject({ answeredByRow: false, rowFault: { kind: 'cost-share-unreadable', text: 'about five' } })
    // The parent the row names is still picked, so the share is proposed from its cost.
    expect(unreadable.spinOffs[0]?.parent).not.toBeNull()
    expect(unreadable.spinOffs[0]?.proposed).not.toBeNull()

    const stranger = spinOffWith({ spinOffFrom: 'ZZZ', costShare: 5 })
    expect(stranger.spinOffs[0]).toMatchObject({ answeredByRow: false, parent: null, rowFault: { kind: 'parent-not-found', from: 'ZZZ' } })

    expect(spinOffWith({ spinOffFrom: 'ABC', costShare: 120 }).spinOffs[0]?.answeredByRow).toBe(false)
  })
})

describe('a split answered from the splits its vendor lists', () => {
  const rows = rowsOf(
    line('2025-01-02', { ...MAIN, type: 'DEPOSIT', currency: 'USD', netCash: 5000, revolutRate: 1.04 }),
    line('2025-01-06', { ...MAIN, ...ABC, type: 'BUY', quantity: 10, price: 100, currency: 'USD', gross: -1000, commission: 1, netCash: -1001 }),
    // The rows add 30 to the 10 held, which a lookup can still call 3 for 1 as the vendor lists it.
    line('2025-06-10', { ...MAIN, ...ABC, type: 'SPLIT', quantity: 30 }),
  )
  const settle = (answer: SplitsAnswer) =>
    settledImport(rows, book({}), RATES, RECORD_NOTES, NO_CHOICES, keyed(new Map()), (symbol) => (symbol === 'ABC' ? answer : { kind: 'failed', reason: 'unknown-symbol' }))

  it('takes the ratio of a split listed within a few days of the row, so the question is not asked', () => {
    const settled = settle({ kind: 'splits', splits: [{ date: '2025-06-13', newUnits: '3', oldUnits: '1' }] })
    expect(settled.splits[0]).toMatchObject({ symbol: 'ABC', listed: { newUnits: '3', oldUnits: '1' }, unlisted: null })
    expect(settled.dryRun.added.splits.map((split) => [split.newUnits, split.oldUnits])).toEqual([[3, 1]])
  })

  it('falls back to the ratio of the units held, saying why, without a key, on a failure or with no split near the day', () => {
    const cases: [SplitsAnswer, string][] = [
      [{ kind: 'no-key' }, 'no-key'],
      [{ kind: 'pending' }, 'pending'],
      [{ kind: 'failed' }, 'failed'],
      [{ kind: 'splits', splits: [{ date: '2024-06-10', newUnits: '2', oldUnits: '1' }] }, 'none-near'],
    ]
    for (const [answer, unlisted] of cases) {
      const settled = settle(answer)
      expect(settled.splits[0]).toMatchObject({ listed: null, unlisted, texts: { newUnits: '4', oldUnits: '1' } })
    }
  })
})

describe('the price source guessed for a listing', () => {
  it("takes Alpha Vantage's AMS suffix for an Amsterdam listing, as it takes DEX for Xetra", () => {
    const rows = rowsOf(
      line('2025-01-06', { ...MAIN, yahooSymbol: 'FUND.AS', brokerSymbol: 'FUND', type: 'BUY', quantity: 1, price: 10, currency: 'EUR', netCash: -10 }),
      line('2025-01-06', { ...MAIN, yahooSymbol: 'ETF.DE', brokerSymbol: 'ETF', type: 'BUY', quantity: 1, price: 10, currency: 'EUR', netCash: -10 }),
    )
    const { instruments } = workbookDryRun(rows, { book: book({}), rates: RATES, notes: RECORD_NOTES, answers: NO_ANSWERS }).questions
    expect(instruments.map(({ proposal }) => [proposal.exchange, proposal.prices, proposal.sourceSymbol])).toEqual([
      ['XAMS', 'alphavantage', 'FUND.AMS'],
      ['XETR', 'alphavantage', 'ETF.DEX'],
    ])
  })

  it('proposes for every market of the suffix table the symbol whose Alpha Vantage listing names the same market', async () => {
    for (const market of MARKET_SUFFIXES) {
      const rows = rowsOf(line('2025-01-06', { ...MAIN, yahooSymbol: `fund.${market.yahoo.toLowerCase()}`, brokerSymbol: 'FUND', type: 'BUY', quantity: 1, price: 10, currency: 'EUR', netCash: -10 }))
      const [question] = workbookDryRun(rows, { book: book({}), rates: RATES, notes: RECORD_NOTES, answers: NO_ANSWERS }).questions.instruments
      const match = { '1. symbol': question!.proposal.sourceSymbol, '2. name': 'Example Fund', '3. type': 'ETF', '8. currency': 'EUR' }
      const searched = await alphaVantage.search(async () => ({ status: 200, text: JSON.stringify({ bestMatches: [match] }) }), 'made-up-key', 'FUND')
      expect([question!.proposal.exchange, question!.proposal.prices]).toEqual([market.mic, 'alphavantage'])
      expect(searched.kind === 'found' ? searched.listings.map((listing) => listing.mic) : searched).toEqual([market.mic])
    }
  })
})

describe('the type the workbook shows', () => {
  it('types a spin-off and the parent its Spin-off from cell names as shares, and leaves every other instrument untyped', () => {
    const rows = rowsOf(
      line('2025-01-06', { ...MAIN, ...ABC, type: 'BUY', quantity: 10, price: 100, currency: 'USD', netCash: -1000 }),
      line('2025-01-06', { ...MAIN, yahooSymbol: 'ETF.DE', brokerSymbol: 'ETF', type: 'BUY', quantity: 1, price: 10, currency: 'EUR', netCash: -10 }),
      line('2025-07-01', { ...MAIN, ...NEWCO, type: 'SPINOFF', quantity: 2, price: 12, currency: 'USD', spinOffFrom: 'abc' }),
    )
    const { instruments } = workbookDryRun(rows, { book: book({}), rates: RATES, notes: RECORD_NOTES, answers: NO_ANSWERS }).questions
    expect(instruments.map(({ identity, proposal }) => [identity, proposal.type, proposal.class])).toEqual([
      ['US0000000001', 'share', 'stocks'],
      ['ETF.DE', null, 'stocks'],
      ['NEWCO', 'share', 'stocks'],
    ])
  })
})

describe('the template download', () => {
  it('reads back through the reader with its example rows, every column and a How to fill tab', async () => {
    const bytes = await portfolioTemplateFile(words.template)
    const XLSX = await import('xlsx')
    expect(XLSX.read(bytes, { type: 'array' }).SheetNames).toEqual(['Transactions', words.template.tabName])
    const reading = await readPortfolioWorkbookFile(bytes)
    if (reading.kind !== 'read') throw new Error(reading.refusal.kind)
    expect(reading.skipped).toEqual([])
    expect(reading.rows.map((row) => row.type)).toEqual(['DEPOSIT', 'FX', 'BUY', 'DIVIDEND', 'WITHHOLDING TAX', 'SPLIT', 'SPINOFF'])
    const spinOff = reading.rows.at(-1)!
    expect([spinOff.spinOffFrom, spinOff.costShare === null ? null : decimalText(spinOff.costShare)]).toEqual(['ABC', '0.052051'])

    const settled = settledImport(reading, book({}), RATES, RECORD_NOTES, NO_CHOICES, keyed(new Map()))
    expect(settled.spinOffs[0]?.answeredByRow).toBe(true)
    expect(settled.splits[0]?.texts).toEqual({ newUnits: '4', oldUnits: '1' })
    expect(settled.dryRun.entries.every((entry) => entry.outcome.kind === 'new')).toBe(true)
  })

  it('words a waiting row without a closing full stop for a sentence that ends it itself', () => {
    expect(waitText({ kind: 'differs-from-kuna' }).endsWith('.')).toBe(true)
    expect(waitClause({ kind: 'differs-from-kuna' }).endsWith('.')).toBe(false)
    expect(waitClause({ kind: 'no-rate', currency: USD }).endsWith('.')).toBe(false)
    expect(waitClause({ kind: 'account' })).toBe(waitText({ kind: 'account' }))
  })
})
