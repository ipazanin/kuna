import { describe, expect, it } from 'vitest'

import { accountBalance } from '../src/apps/spending/accounts/domain/accountBalance'
import { spendingFigures } from '../src/apps/spending/analytics/domain/spendingFigures'
import { recipeStatement } from '../src/apps/spending/statements/domain/recipeStatement'
import { REVOLUT_STATEMENT } from '../src/apps/spending/statements/domain/revolutRecipe'
import { en as statementWords } from '../src/apps/spending/statements/application/words'
import { en as accountWords } from '../src/apps/spending/accounts/application/words'
import { en as receiptWords } from '../src/apps/spending/receipts/application/words'
import { reviewCount, reviewQueue } from '../src/apps/spending/statements/domain/reviewQueue'
import { statementDryRun } from '../src/apps/spending/statements/domain/statementDryRun'
import { isBankSyncKey } from '../src/apps/spending/statements/domain/statementRows'
import {
  SAMPLE_MISSING_FILE_NAME,
  SAMPLE_REVOLUT_FILE_NAME,
  sampleMissingAccountsCsv,
  sampleRefusedCsv,
  sampleRevolutCsv,
} from '../src/apps/spending/statements/infrastructure/fake/sampleRevolutFiles'
import { readFirstSheetCells } from '../src/shared/xlsx/sheetGrids'
import { fakeSpendingDocument, fakeStarterDocument } from '../src/apps/spending/workbook/infrastructure/fake/fakeSpending'
import type { FakeSpendingSet } from '../src/apps/spending/workbook/infrastructure/fake/fakeSpending'
import { SPENDING_DOCUMENT } from '../src/apps/spending/workbook/infrastructure/spendingDocument'
import type { WorkbookDocument } from '../src/shared/storage/infrastructure/documentFormat'
import { monthOf } from '../src/shared/calendar/monthKey'
import { NO_RATES } from '../src/shared/money/rateBook'
import { civil, euros, month } from './fixtures/ledger'
import { addDays } from '../src/shared/calendar/civilDate'
import { SAMPLE_DAY } from '../scripts/support/pageClock.mjs'
import { accountMoneyFromAmount } from '../src/shared/money/accountMoney'

const SAVED_AT = '2026-11-04T09:00:00.000Z'

function bookOf(document: WorkbookDocument) {
  return SPENDING_DOCUMENT.read({
    meta: { id: 'fake', source: 'browser', title: 'kuna-spending.json', syncedAt: SAVED_AT, lastExportedAt: null, unexportedSince: null },
    revision: '1',
    document,
  }).workbook
}

const SETS: readonly FakeSpendingSet[] = ['sample', 'foreign', 'over', 'statements', 'receipts', 'assets', 'years']

describe("the fake build's Spending sets", () => {
  it.each(SETS.flatMap((set) => ['2026-11-04', '2026-12-01', '2027-03-31', '2027-06-01'].map((day) => [set, day] as const)))('read the %s set on %s with no problems', (set, day) => {
    expect(bookOf(fakeSpendingDocument(SAVED_AT, set, civil(day))).problems).toEqual([])
  })

  it.each(['2026-11-19', '2026-11-20', '2026-11-21', '2026-11-22', '2026-11-23'])("end the statements set's OTP file days two days before %s, so the fake bank sync brings OTP's newer rows", (day) => {
    const book = bookOf(fakeSpendingDocument(SAVED_AT, 'statements', civil(day), 'unlisted-pending'))
    const otp = book.accounts.find((account) => account.name === 'OTP current')!

    const fileDays = book.transactions.filter((row) => row.account === otp.id && row.importKey !== '' && !isBankSyncKey(row.importKey) && !row.pending).map((row) => row.date)
    expect(fileDays.sort().at(-1)).toEqual(addDays(civil(day), -2))
  })

  it("leave the sample's four accounts on the day with the worked example's balances, whatever the day", () => {
    for (const day of [civil('2026-11-04'), civil('2026-12-01')]) {
      const book = bookOf(fakeSpendingDocument(SAVED_AT, 'sample', day))

      expect(book.accounts.map((account) => [account.name, accountBalance(account, book.transactions, day)])).toEqual([
        ['OTP current', euros(1_850)],
        ['Revolut EUR', euros(320.5)],
        ['Revolut USD', euros(170)],
        ['Cash', euros(64)],
      ])
    }
  })

  it('keep every account by hand without the bank sync, take the bank accounts from the bank with it, and keep the dollar account by hand in the by-hand, by-hand-savings and iban-blank variants', () => {
    const rowsFrom = (bankSync: string | null) =>
      bookOf(fakeSpendingDocument(SAVED_AT, 'cash', civil('2026-11-04'), bankSync)).accounts.map((account) => [account.name, account.sources.at(-1)?.source])
    expect(new Set(rowsFrom(null).map(([, from]) => from))).toEqual(new Set(['by-hand']))
    expect(rowsFrom('saved')).toEqual([
      ['OTP current', 'bank-link'],
      ['Revolut EUR', 'bank-link'],
      ['Revolut USD', 'bank-link'],
      ['Cash', 'by-hand'],
      ['Dollars at home', 'by-hand'],
      ['Travel wallet', 'by-hand'],
      ['Revolut GBP', 'bank-link'],
    ])
    for (const variant of ['by-hand', 'by-hand-savings', 'iban-blank']) expect(rowsFrom(variant)).toContainEqual(['Revolut USD', 'by-hand'])
  })

  it("carry Food's limit as the worked example does, −€30.00 into the day's month, in the sample", () => {
    const day = civil('2026-11-04')
    const book = bookOf(fakeSpendingDocument(SAVED_AT, 'sample', day))

    expect(spendingFigures(book, NO_RATES).limitsIn(monthOf(day))).toContainEqual(expect.objectContaining({ limit: euros(400), carriedIn: euros(-30), available: euros(370) }))
  })

  it('pay the home insurance in the sample from what two months set aside, in the month it falls due, and set aside a twelfth since', () => {
    const day = civil('2026-11-04')
    const figures = spendingFigures(bookOf(fakeSpendingDocument(SAVED_AT, 'sample', day)), NO_RATES)
    const yearly = (asked: string) => figures.limitsIn(month(asked)).find((limit) => limit.yearly !== undefined)

    expect(yearly('2026-10')).toMatchObject({ limit: euros(180), available: euros(360), spent: euros(360), left: euros(0), yearly: { amount: euros(360), due: '2026-10' } })
    expect(yearly('2026-11')).toMatchObject({ limit: euros(30), available: euros(30), yearly: { due: '2027-10' } })
  })

  it('hold a top-up of 100.00 in the sample that reached Revolut EUR as 99.50, with the 0.50 as a Bank fees row of its own', () => {
    const book = bookOf(fakeSpendingDocument(SAVED_AT, 'sample', civil('2026-11-04')))
    const fee = book.transactions.find((row) => row.description === 'Fee on a transfer')!

    expect(fee).toMatchObject({ amount: accountMoneyFromAmount(-0.5), payee: 'Revolut', pair: null })
    expect(book.transactions.filter((row) => row.date === fee.date && row.pair !== null).map((row) => row.amount)).toEqual([accountMoneyFromAmount(-100), accountMoneyFromAmount(100)])
  })

  it('overspend both limits of the over set in the month before the day', () => {
    const book = bookOf(fakeSpendingDocument(SAVED_AT, 'over', civil('2026-11-04')))

    expect(
      spendingFigures(book, NO_RATES)
        .limitsIn(monthOf(civil('2026-10-04')))
        .map((limit) => limit.left < 0),
    ).toEqual([true, true])
  })

  it('run OTP current 240.00 below zero in the over set, so Overdrawn shows', () => {
    const day = civil('2026-11-04')
    const book = bookOf(fakeSpendingDocument(SAVED_AT, 'over', day))

    expect(book.accounts.map((account) => [account.name, accountBalance(account, book.transactions, day)])).toContainEqual(['OTP current', euros(-240)])
  })

  it.each(['2026-11-04', '2026-12-01', '2027-03-31', '2027-06-01'])('wait in the statements set with six rows, a pair, two lone legs and offers on %s', (day) => {
    const book = bookOf(fakeSpendingDocument(SAVED_AT, 'statements', civil(day)))
    const queue = reviewQueue(book, civil(day))

    expect(reviewCount(book)).toBe(6)
    expect(queue.pairs).toHaveLength(1)
    expect(queue.loneLegs).toHaveLength(2)
    expect(queue.wantingSavings).toBe(1)
    expect(queue.waiting.filter((waiting) => waiting.maybeTyped !== null).map((waiting) => waiting.row.payee)).toEqual(['Old Town Bookshop'])
    expect(queue.waiting.filter((waiting) => waiting.maybeTransfer !== null).map((waiting) => waiting.row.payee)).toEqual(['Top-up by card', 'Card top-up'])
  })

  it('seeds the rows from the day the checks build the sample files for', async () => {
    const book = bookOf(fakeSpendingDocument(SAVED_AT, 'statements', SAMPLE_DAY))
    const reading = recipeStatement(REVOLUT_STATEMENT, await readFirstSheetCells(sampleRevolutCsv(SAMPLE_DAY)), SAMPLE_REVOLUT_FILE_NAME, book, statementWords.feeOn, accountWords.draftName)
    if (!('statement' in reading)) throw new Error(reading.refused.kind)

    expect(statementDryRun(book, reading.statement, SAMPLE_DAY, receiptWords.difference)).toMatchObject({ newRows: 10, alreadyIn: 1, filled: 1 })
  })

  it.each(['2026-11-04', '2026-12-01', '2027-03-31', '2027-06-01'])("read the sample Revolut export through the csv path as the statements set's dry run on %s", async (day) => {
    const book = bookOf(fakeSpendingDocument(SAVED_AT, 'statements', civil(day)))
    const reading = recipeStatement(REVOLUT_STATEMENT, await readFirstSheetCells(sampleRevolutCsv(civil(day))), SAMPLE_REVOLUT_FILE_NAME, book, statementWords.feeOn, accountWords.draftName)
    if (!('statement' in reading)) throw new Error(reading.refused.kind)

    const run = statementDryRun(book, reading.statement, civil(day), receiptWords.difference)

    expect(reading.statement.fileNotes).toEqual([{ kind: 'not-completed', count: 1 }])
    expect(run).toMatchObject({ newRows: 10, alreadyIn: 1, filled: 1 })
    expect(run.notes).toContainEqual({ kind: 'pockets-waiting', count: 1 })
    expect(run.added.map((row) => row.payee)).toEqual([
      'Top-up from OTP',
      'Fuel station abroad',
      'Revolut',
      'Corner market',
      'Exchanged to USD',
      'Exchanged from EUR',
      'Pocket Summer trip',
      'Cash at Ilica ATM',
      'Cash at Ilica ATM',
      'Unknown shop',
      'Waiting bakery',
    ])
    const cash = run.lines.find((line) => line.row.payee === 'Cash at Ilica ATM')
    expect(cash?.outcome === 'new' && cash.withdrawal?.cashLeg).toMatchObject({ amount: accountMoneyFromAmount(40), payee: 'Cash at Ilica ATM' })
  })

  it('wait in the cash set with two withdrawals for the one euro cash account, one for a choice of two dollar ones and one for a pound one to add', () => {
    const day = civil('2026-11-04')
    const book = bookOf(fakeSpendingDocument(SAVED_AT, 'cash', day))
    const cashOf = (payee: string) =>
      reviewQueue(book, day)
        .withdrawals.find(({ row }) => row.payee === payee)
        ?.cashAccounts.map((account) => account.name)

    expect(book.problems).toEqual([])
    expect([cashOf('Bankomat Ilica'), cashOf('Bankomat Trg bana Jelačića'), cashOf('Cash at Boston ATM'), cashOf('Cash at London ATM')]).toEqual([
      ['Cash'],
      ['Cash'],
      ['Dollars at home', 'Travel wallet'],
      [],
    ])
    expect(reviewCount(book)).toBe(10)
  })

  it('refuse the sample export without its Fee column', async () => {
    const book = bookOf(fakeSpendingDocument(SAVED_AT, 'statements', civil('2026-11-04')))

    expect(recipeStatement(REVOLUT_STATEMENT, await readFirstSheetCells(sampleRefusedCsv(civil('2026-11-04'))), SAMPLE_REVOLUT_FILE_NAME, book, statementWords.feeOn, accountWords.draftName)).toEqual({
      refused: { kind: 'no-column', column: 'Fee' },
      missing: [],
      holdings: [],
    })
  })

  it('offer the two accounts the sample export in GBP and CHF needs, each opening at the balance before its first row', async () => {
    const day = civil('2026-11-04')
    const reading = recipeStatement(
      REVOLUT_STATEMENT,
      await readFirstSheetCells(sampleMissingAccountsCsv(day)),
      SAMPLE_MISSING_FILE_NAME,
      bookOf(fakeSpendingDocument(SAVED_AT, 'statements', day)),
      statementWords.feeOn,
      accountWords.draftName,
    )

    expect('refused' in reading && reading.refused).toEqual({ kind: 'missing-accounts' })
    expect(reading.missing.map(({ account }) => [account.name, account.openedOn, account.opening])).toEqual([
      // 331.50 less the rows, -18.50 and 100.00.
      ['Revolut GBP', civil('2026-10-29'), accountMoneyFromAmount(250)],
      // 57.50 less the row of -42.00 and its fee of 0.50.
      ['Revolut CHF', civil('2026-11-01'), accountMoneyFromAmount(100)],
    ])
  })

  it('hold only the dollar account and its row in the foreign set', () => {
    const book = bookOf(fakeSpendingDocument(SAVED_AT, 'foreign', civil('2026-11-04')))

    expect(book.accounts.map((account) => account.currency)).toEqual(['USD'])
    expect(book.transactions).toHaveLength(1)
    expect(book.budgets).toEqual([])
  })

  it('make a new file on the fake Drive with the starter categories alone', () => {
    const book = bookOf(fakeStarterDocument(SAVED_AT, null, civil('2026-11-04')))

    expect([book.problems, book.accounts, book.transactions, book.budgets]).toEqual([[], [], [], []])
    expect(book.categories).toHaveLength(66)
  })
})
