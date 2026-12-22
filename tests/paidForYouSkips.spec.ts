import { describe, expect, it } from 'vitest'
import { sourceHandover } from '../src/apps/spending/accounts/domain/sourceHandover'
import { startDayMove } from '../src/apps/spending/accounts/domain/startDayMove'
import { accountTotals } from '../src/apps/spending/analytics/domain/accountTotals'
import { countedRows } from '../src/apps/spending/analytics/domain/countedRow'
import { cashAccountsFor, isWithdrawal } from '../src/apps/spending/pairing/domain/cashWithdrawals'
import { typedRowsOf } from '../src/apps/spending/pairing/domain/sameMoney'
import { transferPairs } from '../src/apps/spending/pairing/domain/transferPairs'
import { accountOnDay } from '../src/apps/spending/rates/domain/euroRows'
import { receiptMatches, splittableRows } from '../src/apps/spending/receipts/domain/receiptMatch'
import { repeatsWithoutShortcut, shortcutDraftOf } from '../src/apps/spending/shortcuts/domain/shortcuts'
import type { StatementRow, StatementRows } from '../src/apps/spending/statements/domain/statementRows'
import { rowItemsOf } from '../src/apps/spending/workbook/domain/rowItems'
import { SOMEONE_ELSE_PAID, accountChoiceOf } from '../src/apps/spending/workbook/domain/transaction'
import { accountMoneyFromAmount } from '../src/shared/money/accountMoney'
import { NO_RATES } from '../src/shared/money/rateBook'
import { civil, euros } from './fixtures/ledger'
import { ACCOUNTS, CASH, CATEGORIES, FILE_THEN_LINK, OTP, category, fileBook, filedDryRun, paidForYouRow, row, spendingBook } from './fixtures/spending'

const DAY = civil('2026-10-30')

/** Petra paid €50 at Konzum for you on 20 Oct, which moved none of your accounts. */
const PAID = paidForYouRow('2026-10-20', -50, 'Food/Groceries', { payee: 'Konzum' })

function statementRow(date: string, amount: number, payee: string, importKey: string): StatementRow {
  return {
    account: OTP.id,
    date: civil(date),
    amount: accountMoneyFromAmount(amount),
    payee,
    category: null,
    description: payee,
    counterpartyIban: '',
    importKey,
    movedAt: '',
    pocket: false,
    cashWithdrawal: false,
    pending: false,
  }
}

const statementOf = (...rows: StatementRow[]): StatementRows => ({ label: 'export.csv', rows, fileNotes: [] })

describe('money someone else paid for you, which no account holds', () => {
  it('is never the typed row a statement fills, so a statement row of the same money comes in new', () => {
    const run = filedDryRun(fileBook([PAID]), statementOf(statementRow('2026-10-21', -50, 'KONZUM', 'otp-1')), DAY)

    expect(run).toMatchObject({ newRows: 1, filled: 0, changed: [] })
    expect(typedRowsOf({ transactions: [PAID] })).toEqual([])
  })

  it('is never the row a bank sync row looks like, so it asks nothing and the sync row comes in', () => {
    const paidOnLinkDays = { ...PAID, date: civil('2026-10-29') }
    const run = filedDryRun(spendingBook([paidOnLinkDays], { accounts: [FILE_THEN_LINK] }), statementOf(statementRow('2026-10-29', -50, 'Konzum', 'bank-1')), DAY)

    expect(run.questions).toEqual([])
    expect(run.held).toEqual([])
    expect(run).toMatchObject({ newRows: 1, filled: 0 })
  })

  it('is a row a receipt may split, in euros though it is on no account', () => {
    const book = spendingBook([PAID])

    expect(splittableRows(book)).toEqual([PAID])
    expect(receiptMatches({ merchant: 'Konzum', merchantOib: '', issuedOn: civil('2026-10-20'), total: euros(50), latitude: '', longitude: '' }, book, 'card')).toEqual({
      kind: 'ready',
      candidates: [{ row: PAID, difference: euros(0) }],
    })
  })

  it('is never a leg of a transfer, even beside money in of the same amount on the day', () => {
    const arrived = row(OTP, '2026-10-20', 50, null, { source: 'statement', importKey: 'otp-2', movedAt: 'move-1' })
    const book = spendingBook([PAID, arrived])

    expect(transferPairs([{ ...PAID, source: 'statement', movedAt: 'move-1' }, arrived], ACCOUNTS, rowItemsOf(book))).toEqual({ pairs: [], waiting: [arrived], offered: [] })
  })

  it('is never cash taken out, and has no cash account to take it to', () => {
    expect(isWithdrawal({ ...PAID, cashWithdrawal: true }, null, ACCOUNTS)).toBe(false)
    expect(cashAccountsFor(PAID, CASH.id, ACCOUNTS)).toEqual([])
  })

  it('never goes with an account whose days go to another source or whose start day moves', () => {
    const book = spendingBook([PAID, row(FILE_THEN_LINK, '2026-10-30', -9, 'Food/Groceries', { payee: 'Market' })], { accounts: [FILE_THEN_LINK] })

    expect(sourceHandover(book, FILE_THEN_LINK, [{ source: 'provider-file', from: null }])?.rows.map((going) => going.payee)).toEqual(['Market'])
    expect(startDayMove(book, FILE_THEN_LINK, civil('2026-11-01'))?.rows.map((going) => going.payee)).toEqual(['Market'])
  })

  it('makes no shortcut and counts toward none, since a shortcut writes on an account', () => {
    const book = spendingBook([PAID, { ...PAID, date: civil('2026-10-21') }])

    expect(shortcutDraftOf(PAID, rowItemsOf(book)(PAID))).toBeNull()
    expect(repeatsWithoutShortcut(book, { account: OTP.id, payee: 'Konzum', amount: PAID.amount, category: category('Food/Groceries').id }, civil('2026-10-22'))).toBe(false)
  })

  it("moves no account's balance and counts its money on a line of its own beside the accounts, apart from the shared costs' line", () => {
    const book = spendingBook([PAID, row(OTP, '2026-10-21', -20, 'Food/Groceries')])

    expect(accountOnDay(OTP, spendingBook([PAID]).transactions, DAY, NO_RATES).balance).toBe(OTP.opening)
    expect(accountTotals(countedRows(book, NO_RATES), CATEGORIES).map((totals) => [totals.account, totals.spent])).toEqual([
      [SOMEONE_ELSE_PAID, euros(50)],
      [OTP.id, euros(20)],
    ])
  })

  it('sits under Someone else paid where every other row sits under its account', () => {
    const onOtp = row(OTP, '2026-10-21', -20, 'Food/Groceries')

    expect([accountChoiceOf(PAID), accountChoiceOf(onOtp)]).toEqual([SOMEONE_ELSE_PAID, OTP.id])
  })
})
