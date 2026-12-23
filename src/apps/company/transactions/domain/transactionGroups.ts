import { isCompleteMonth } from '../../../../shared/calendar/ledgerWindow'
import type { LedgerWindow } from '../../../../shared/calendar/ledgerWindow'
import { monthOf } from '../../../../shared/calendar/monthKey'
import type { MonthKey } from '../../../../shared/calendar/monthKey'
import { ZERO, addMoney, negateMoney, ratioOf, sumMoney } from '../../../../shared/money/money'
import type { Money } from '../../../../shared/money/money'
import { shareOfScale } from '../../../../shared/money/percent'
import type { Share } from '../../../../shared/money/percent'
import { directionOf } from '../../workbook/domain/bucket'
import type { Bucket } from '../../workbook/domain/bucket'
import { bucketTotals } from '../../workbook/domain/bucketTotals'
import { counterpartyIbans, counterpartyIdentity } from '../../counterparties/domain/counterpartyIdentity'
import type { CounterpartyReading } from '../../counterparties/domain/counterpartyIdentity'
import type { ListedRow } from './listedRows'

export type Grouping = 'none' | 'month' | 'category' | 'counterparty'

/**
 * A group's part of the selection on its own side. A category counts against all income or all
 * costs, as every share in the app does. A counterparty counts against all money in or all money out.
 */
export interface GroupShare {
  readonly of: 'income' | 'cost' | 'money-in' | 'money-out'
  readonly fraction: Share
}

interface GroupMembers {
  /** Unique within one grouping, so a collapsed group is remembered by it. */
  readonly key: string
  /** In the order the rows were given. */
  readonly rows: readonly ListedRow[]
  readonly total: Money
}

export interface CategoryGroup extends GroupMembers {
  readonly kind: 'category'
  /** Empty for rows with no category. */
  readonly category: string
  readonly bucket: Bucket
  /** Null for financing, neutral and unclassified rows, and when the side's total is zero. */
  readonly share: GroupShare | null
}

export interface MonthGroup extends GroupMembers {
  readonly kind: 'month'
  readonly month: MonthKey
  readonly income: Money
  /** Reads positive, as costs do everywhere else. */
  readonly cost: Money
  readonly net: Money
  /** The ledger's newest month is still filling up, and its first may have started late. */
  readonly coverage: 'complete' | 'month-so-far' | 'part-month'
}

export interface CounterpartyGroup extends GroupMembers {
  readonly kind: 'counterparty'
  readonly label: string
  /** Every IBAN its rows count under it by, as `counterpartyIbans` says, none when the counterparty is known by name only. */
  readonly ibans: readonly string[]
  readonly share: GroupShare | null
}

export type TransactionGroup = CategoryGroup | MonthGroup | CounterpartyGroup

export interface GroupingContext {
  readonly window: LedgerWindow
  /** The label of every counterparty key, from the whole ledger so a label does not change with the filters. */
  readonly counterpartyLabels: ReadonlyMap<string, string>
  /** How the books read counterparties, so a card purchase groups under its merchant and a merged counterparty groups once. */
  readonly counterpartyReading: CounterpartyReading
}

/**
 * The rows split into groups that keep the rows' order. Months come newest first. Categories and
 * counterparties come largest first by the size of their total, whichever its sign.
 */
export function groupTransactions(rows: readonly ListedRow[], grouping: Exclude<Grouping, 'none'>, context: GroupingContext): TransactionGroup[] {
  switch (grouping) {
    case 'month':
      return monthGroups(rows, context.window)
    case 'category':
      return categoryGroups(rows)
    case 'counterparty':
      return counterpartyGroups(rows, context.counterpartyLabels, context.counterpartyReading)
  }
}

function monthGroups(rows: readonly ListedRow[], window: LedgerWindow): MonthGroup[] {
  return [...partition(rows, (transaction) => monthOf(transaction.date))]
    .map(([month, members]): MonthGroup => {
      const profitAndLoss = bucketTotals(members)
      return {
        kind: 'month',
        key: month,
        rows: members,
        total: totalOf(members),
        month,
        income: profitAndLoss.income,
        cost: profitAndLoss.cost,
        net: profitAndLoss.net,
        coverage: isCompleteMonth(window, month) ? 'complete' : month === window.partMonth ? 'month-so-far' : 'part-month',
      }
    })
    .sort((left, right) => right.month.localeCompare(left.month))
}

function categoryGroups(rows: readonly ListedRow[]): CategoryGroup[] {
  const profitAndLoss = bucketTotals(rows)
  return largestFirst(
    [...partition(rows, (transaction) => transaction.category)].map(([category, members]): CategoryGroup => {
      const total = totalOf(members)
      const bucket = members[0].bucket
      const direction = directionOf(bucket)
      const fraction = direction === 'income' ? ratioOf(total, profitAndLoss.income) : direction === 'cost' ? ratioOf(negateMoney(total), profitAndLoss.cost) : null
      return {
        kind: 'category',
        key: category,
        rows: members,
        total,
        category,
        bucket,
        share: direction === null || fraction === null ? null : { of: direction, fraction },
      }
    }),
    (group) => group.category,
  )
}

function counterpartyGroups(rows: readonly ListedRow[], labels: ReadonlyMap<string, string>, reading: CounterpartyReading): CounterpartyGroup[] {
  const groups = [...partition(rows, (transaction) => counterpartyIdentity(transaction, reading).key)].map(([key, members]) => ({
    key,
    members,
    total: totalOf(members),
  }))
  let moneyIn = ZERO
  let moneyOut = ZERO
  for (const group of groups) {
    if (group.total > 0) moneyIn = addMoney(moneyIn, group.total)
    if (group.total < 0) moneyOut = addMoney(moneyOut, negateMoney(group.total))
  }
  return largestFirst(
    groups.map(({ key, members, total }): CounterpartyGroup => ({
      kind: 'counterparty',
      key,
      rows: members,
      total,
      label: labels.get(key) ?? '',
      ibans: counterpartyIbans(counterpartyIdentity(members[0], reading)),
      share: total > 0 ? { of: 'money-in', fraction: shareOfScale(total, moneyIn) } : total < 0 ? { of: 'money-out', fraction: shareOfScale(-total, moneyOut) } : null,
    })),
    (group) => group.label,
  )
}

function partition<Key>(rows: readonly ListedRow[], keyOf: (row: ListedRow) => Key): Map<Key, ListedRow[]> {
  const groups = new Map<Key, ListedRow[]>()
  for (const row of rows) {
    const key = keyOf(row)
    const members = groups.get(key)
    if (members === undefined) {
      groups.set(key, [row])
    } else {
      members.push(row)
    }
  }
  return groups
}

function totalOf(rows: readonly ListedRow[]): Money {
  return sumMoney(rows.map((row) => row.amount))
}

function largestFirst<Group extends GroupMembers>(groups: Group[], labelOf: (group: Group) => string): Group[] {
  return groups.sort((left, right) => Math.abs(right.total) - Math.abs(left.total) || labelOf(left).localeCompare(labelOf(right)))
}
