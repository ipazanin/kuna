import { describe, expect, it } from 'vitest'

import { accountsOutOfCash, balanceSeries, dayBalances, latestBalances } from '../src/apps/company/cash/domain/balances'
import type { CashBook } from '../src/apps/company/cash/domain/balances'
import { civil, euros, ledger, windowOf } from './fixtures/ledger'
import { splitLedger } from '../src/apps/company/workbook/domain/splits'
import { ACCOUNT_RECORDS, ITEM_RECORDS } from '../src/apps/company/workbook/domain/coreKinds'
import type { Transaction, WorkbookProblem } from '../src/apps/company/workbook/domain/workbook'
import { recordIdOf } from '../src/shared/storage/domain/recordId'

/** The rows as books whose accounts tab reads every account. */
function readBook(transactions: readonly Transaction[]): CashBook {
  return { transactions, problems: [] }
}

/** The problem the accounts tab gives each of two accounts that share a short name. */
function namedTwice(account: string): WorkbookProblem {
  return { tab: 'accounts', id: recordIdOf(ACCOUNT_RECORDS, account), label: [], reason: { kind: 'account-named-twice', account } }
}

const rows = ledger([
  { date: '2026-06-10', account: 'legacy', amount: 5000, category: 'share-capital' },
  { date: '2026-07-04', account: 'legacy', amount: 1000, category: 'revenue' },
  { date: '2026-08-01', account: 'main', amount: 200, category: 'revenue' },
  // Two bookings on one day: the later one carries the day's closing balance.
  { date: '2026-08-20', account: 'legacy', amount: -6000, category: 'internal-transfer' },
  { date: '2026-08-20', account: 'main', amount: 6000, category: 'internal-transfer' },
  { date: '2026-08-20', account: 'main', amount: -100, category: 'equipment' },
  { date: '2026-09-15', account: 'savings', amount: 50, category: 'revenue' },
  { date: '2026-10-02', account: 'main', amount: -10, category: 'ai-services' },
])
const window = windowOf('2026-06-10', '2026-10-02')

describe('latestBalances', () => {
  const balances = latestBalances(readBook(rows))

  it('takes each account’s closing balance from its last booking on its newest day', () => {
    expect(balances.accounts.map((account) => [account.account, account.balance.amount, account.asOf, account.firstSeen, account.transactionCount])).toEqual([
      ['legacy', euros(0), '2026-08-20', '2026-06-10', 3],
      ['main', euros(6090), '2026-10-02', '2026-08-01', 4],
      ['savings', euros(50), '2026-09-15', '2026-09-15', 1],
    ])
  })

  it('adds every account into cash on hand, however many there are', () => {
    expect(balances.cashOnHand.amount).toBe(euros(6140))
    expect(balances.cashOnHand.drill.filters).toEqual({ period: { preset: 'all' }, accounts: ['legacy', 'main', 'savings'] })
  })

  it('calls an emptied account closed once the ledger has moved past the month it went silent in', () => {
    expect(balances.accounts.map((account) => [account.account, account.closed])).toEqual([
      ['legacy', true],
      ['main', false],
      ['savings', false],
    ])
  })

  it('counts a bank row of several items once', () => {
    const payment = rows.find((row) => row.account === 'main' && row.amount === euros(200))!
    const parts = [euros(150), euros(50)].map((amount, index) => ({
      amount,
      category: 'revenue',
      family: payment.family,
      bucket: payment.bucket,
      note: '',
      ownerShare: null,
      id: recordIdOf(ITEM_RECORDS, `part-${index}`),
    }))
    const split = splitLedger(rows, [{ row: payment, parts }])

    expect(split).toHaveLength(rows.length + 1)
    expect(latestBalances(readBook(split)).accounts.map((account) => account.transactionCount)).toEqual([3, 4, 1])
  })

  it('reads the closing row by sequence, not by the order rows arrive in', () => {
    expect(latestBalances(readBook([...rows].reverse())).accounts[1].balance.amount).toBe(euros(6090))
  })
})

describe('an account whose short name the accounts tab gives twice', () => {
  const book: CashBook = { transactions: rows, problems: [namedTwice('main'), namedTwice('main')] }

  it('is named once among the accounts out of cash', () => {
    expect(accountsOutOfCash(book.problems)).toEqual(['main'])
  })

  it('leaves its balance out of the accounts and out of cash on hand, and the drill with it', () => {
    const balances = latestBalances(book)

    expect(balances.accounts.map((account) => account.account)).toEqual(['legacy', 'savings'])
    // 6,140.00 less main's 6,090.00.
    expect(balances.cashOnHand.amount).toBe(euros(50))
    expect(balances.cashOnHand.drill.filters).toEqual({ period: { preset: 'all' }, accounts: ['legacy', 'savings'] })
  })

  it('still dates a closed account against the newest row of the whole ledger', () => {
    const closedOn = ledger([
      { date: '2026-06-10', account: 'legacy', amount: 100, category: 'revenue' },
      { date: '2026-07-01', account: 'legacy', amount: -100, category: 'internal-transfer' },
      { date: '2026-07-01', account: 'main', amount: 100, category: 'internal-transfer' },
      { date: '2026-10-02', account: 'main', amount: -10, category: 'ai-services' },
    ])

    expect(latestBalances({ transactions: closedOn, problems: [namedTwice('main')] }).accounts.map((account) => [account.account, account.closed])).toEqual([['legacy', true]])
  })

  it('leaves it out of every month end and draws no balance line for it', () => {
    const series = balanceSeries(book, window)

    expect(series.accounts).toEqual(['legacy', 'savings'])
    expect(series.months.map((month) => month.total.amount)).toEqual([5000, 6000, 0, 50, 50].map(euros))
    expect(dayBalances(book, 'main', civil('2026-09-01'), civil('2026-10-02'))).toEqual([])
    expect(dayBalances(readBook(rows), 'main', civil('2026-10-01'), civil('2026-10-02'))).toEqual([euros(6100), euros(6090)])
  })
})

describe('balanceSeries', () => {
  const series = balanceSeries(readBook(rows), window)

  it('gives a month-end balance per account, blank before its first row and carried forward after its last', () => {
    expect(series.accounts).toEqual(['legacy', 'main', 'savings'])
    expect(series.months.map((month) => [month.month, ...series.accounts.map((account) => month.byAccount[account]?.amount ?? null)])).toEqual([
      ['2026-06', euros(5000), null, null],
      ['2026-07', euros(6000), null, null],
      ['2026-08', euros(0), euros(6100), null],
      ['2026-09', euros(0), euros(6100), euros(50)],
      ['2026-10', euros(0), euros(6090), euros(50)],
    ])
  })

  it('totals what the accounts hold and marks the month still filling up', () => {
    expect(series.months.map((month) => month.total.amount)).toEqual([5000, 6000, 6100, 6150, 6140].map(euros))
    expect(series.months.map((month) => month.complete)).toEqual([false, true, true, true, false])
  })
})
