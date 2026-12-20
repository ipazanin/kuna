import { addDays, daysBetween } from '../../../../shared/calendar/civilDate'
import type { CivilDate } from '../../../../shared/calendar/civilDate'
import { isCompleteMonth } from '../../../../shared/calendar/ledgerWindow'
import type { LedgerWindow } from '../../../../shared/calendar/ledgerWindow'
import { lastDayOf, monthOf, monthsFrom } from '../../../../shared/calendar/monthKey'
import type { MonthKey } from '../../../../shared/calendar/monthKey'
import { sumMoney } from '../../../../shared/money/money'
import type { Money } from '../../../../shared/money/money'
import { drillToTransactions, monthPeriod } from '../../filters/domain/drillTarget'
import type { DrillTarget, Figure } from '../../filters/domain/drillTarget'
import type { Transaction, Workbook } from '../../workbook/domain/workbook'

/** Rows to count cash over, with the book's problems, which say what accounts the books cannot tell apart. */
export type CashBook = Pick<Workbook, 'transactions' | 'problems'>

export interface AccountBalance {
  readonly account: string
  /** The closing balance of the account's newest day. */
  readonly balance: Figure
  readonly asOf: CivilDate
  readonly firstSeen: CivilDate
  /** The bank rows, each once however many items or owner parts it counts as. */
  readonly transactionCount: number
  /** Emptied, and silent through the month the ledger's newest row falls in. */
  readonly closed: boolean
}

export interface LatestBalances {
  /** Sorted by account name. */
  readonly accounts: readonly AccountBalance[]
  /** Every account at its latest balance. */
  readonly cashOnHand: Figure
}

export interface BalanceMonth {
  readonly month: MonthKey
  /** False for the month still filling up, whose balance is the latest so far. */
  readonly complete: boolean
  /** Null for an account that had no row yet. */
  readonly byAccount: Readonly<Record<string, Figure | null>>
  readonly total: Figure
}

export interface BalanceSeries {
  readonly accounts: readonly string[]
  readonly months: readonly BalanceMonth[]
}

/**
 * The short names the accounts tab gives more than one account, sorted. The books cannot tell which of those accounts a row is
 * on, so their rows count in no balance until one is renamed, though they still count as income and costs.
 */
export function accountsOutOfCash(problems: CashBook['problems']): readonly string[] {
  return [...new Set(problems.flatMap((problem) => (problem.reason.kind === 'account-named-twice' ? [problem.reason.account] : [])))].sort()
}

/** How many bank rows the rows are, each once however many items or owner parts it counts as. */
export function bankRowCount(rows: readonly Transaction[]): number {
  return new Set(rows.map((row) => row.split?.whole.id ?? row.id)).size
}

/** The book's rows on the accounts that count in cash. */
function rowsInCash(book: CashBook): readonly Transaction[] {
  const left = new Set(accountsOutOfCash(book.problems))
  return left.size === 0 ? book.transactions : book.transactions.filter((transaction) => !left.has(transaction.account))
}

/**
 * Each account's latest balance. Pass every row of the accounts in view, not rows narrowed by
 * category or period, or the closing row may be missing.
 */
export function latestBalances(book: CashBook): LatestBalances {
  const newestMonth = book.transactions.reduce<MonthKey | null>((newest, transaction) => {
    const month = monthOf(transaction.date)
    return newest === null || month > newest ? month : newest
  }, null)
  const accounts = [...rowsByAccount(rowsInCash(book))].map(([account, rows]): AccountBalance => {
    const closing = rows[rows.length - 1]
    return {
      account,
      balance: { amount: closing.balance, drill: accountRowsDrill([account]) },
      asOf: closing.date,
      firstSeen: rows[0].date,
      transactionCount: bankRowCount(rows),
      closed: closing.balance === 0 && monthOf(closing.date) !== newestMonth,
    }
  })
  return {
    accounts,
    cashOnHand: {
      amount: sumMoney(accounts.map((account) => account.balance.amount)),
      drill: accountRowsDrill(accounts.map((account) => account.account)),
    },
  }
}

/** Every row the bank booked on the accounts, on every day, which a balance and an account's page open. */
export function accountRowsDrill(accounts: readonly string[]): DrillTarget {
  return drillToTransactions({ period: { preset: 'all' }, accounts })
}

/**
 * Month-end balance per account from the ledger's first month to its newest. A month without rows
 * carries the previous balance forward, so a closed account keeps its last balance. Any number of
 * accounts. The same row rule as `latestBalances` applies to what to pass.
 */
export function balanceSeries(book: CashBook, window: LedgerWindow): BalanceSeries {
  const byAccount = rowsByAccount(rowsInCash(book))
  const accounts = [...byAccount.keys()]
  const months = monthsFrom(window.firstMonth, window.partMonth).map((month): BalanceMonth => {
    const monthEnd = lastDayOf(month)
    const period = monthPeriod(month)
    const balances = accounts.map((account) => {
      const closing = closingRowBy(byAccount.get(account) ?? [], monthEnd)
      return [account, closing === null ? null : { amount: closing.balance, drill: drillToTransactions({ period, accounts: [account] }) }] as const
    })
    return {
      month,
      complete: isCompleteMonth(window, month),
      byAccount: Object.fromEntries(balances),
      total: {
        amount: sumMoney(balances.flatMap(([, balance]) => (balance === null ? [] : [balance.amount]))),
        drill: drillToTransactions({ period, accounts }),
      },
    }
  })
  return { accounts, months }
}

/**
 * The account's closing balance on each day from its first row or `from`, whichever is later, through `to`. A day without rows
 * carries the balance before it. Empty when the account has no row on or before `to` or counts in no cash. The same row rule as `latestBalances`
 * applies to what to pass.
 */
export function dayBalances(book: CashBook, account: string, from: CivilDate, to: CivilDate): readonly Money[] {
  const rows = rowsByAccount(rowsInCash(book).filter((transaction) => transaction.account === account)).get(account) ?? []
  const first = rows[0]
  if (first === undefined || first.date > to) return []
  const start = first.date > from ? first.date : from
  return Array.from({ length: daysBetween(start, to) + 1 }, (_, offset) => closingRowBy(rows, addDays(start, offset))!.balance)
}

/** Each account's rows in booking order, oldest first. Accounts sorted by name. */
function rowsByAccount(transactions: readonly Transaction[]): Map<string, Transaction[]> {
  const ordered = [...transactions].sort((earlier, later) => earlier.date.localeCompare(later.date) || earlier.sequence - later.sequence)
  const byAccount = new Map<string, Transaction[]>()
  for (const account of [...new Set(ordered.map((transaction) => transaction.account))].sort()) {
    byAccount.set(account, [])
  }
  for (const transaction of ordered) {
    byAccount.get(transaction.account)?.push(transaction)
  }
  return byAccount
}

/** The last booking on or before a day, from rows in booking order. */
function closingRowBy(rows: readonly Transaction[], day: CivilDate): Transaction | null {
  let closing: Transaction | null = null
  for (const row of rows) {
    if (row.date > day) {
      break
    }
    closing = row
  }
  return closing
}
