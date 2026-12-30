import type { CivilDate } from '../../../../shared/calendar/civilDate'
import { monthOf } from '../../../../shared/calendar/monthKey'
import type { MonthKey } from '../../../../shared/calendar/monthKey'
import { ZERO, addMoney, subtractMoney } from '../../../../shared/money/money'
import type { Money } from '../../../../shared/money/money'
import { counterpartyIbans, counterpartyIdentity, readsUnder, shownCounterpartyName } from './counterpartyIdentity'
import type { CounterpartyReading } from './counterpartyIdentity'
import type { Transaction } from '../../workbook/domain/workbook'

/** What came in from a counterparty and went out to it in one month, both read positive. */
export interface CounterpartyMonth {
  readonly month: MonthKey
  readonly moneyIn: Money
  readonly moneyOut: Money
}

/** What a counterparty's rows came to under one category, signed as booked. */
export interface CounterpartyCategory {
  /** Empty for rows with no category. */
  readonly category: string
  readonly amount: Money
  /** Bank rows, so the parts of a split row count as one. */
  readonly rowCount: number
}

/** Everything the books hold with one counterparty, over every month. */
export interface CounterpartyFigures {
  /** A merged counterparty's first name, else, also for one that keeps no spelling, the spelling its rows use most, as the bank wrote it. */
  readonly name: string
  /** A merged counterparty's IBANs, else the one its rows carry, and none when its name decides who it is. */
  readonly ibans: readonly string[]
  /** A merged counterparty's spellings after the name it shows under, and none for one its rows alone name. */
  readonly otherSpellings: readonly string[]
  /** A merged counterparty's note, blank for one its rows alone name. */
  readonly note: string
  /** What came in from it, read positive. */
  readonly moneyIn: Money
  /** What went out to it, read positive. */
  readonly moneyOut: Money
  /** Its rows as the cash screens count them, so a split row or an owner share is its parts. */
  readonly rows: readonly Transaction[]
  readonly firstDay: CivilDate
  readonly lastDay: CivilDate
  /** Each month that moved money, newest first. */
  readonly months: readonly CounterpartyMonth[]
  /** Each category its rows are filed under, the largest amount either way first. */
  readonly categories: readonly CounterpartyCategory[]
}

/** The rows, bank rows or their parts, whose other side is the counterparty a key reads under, so one spelling's key finds every row of its merge. */
export function rowsWithCounterparty(rows: readonly Transaction[], key: string, reading: CounterpartyReading): Transaction[] {
  const shown = readsUnder(reading, key)
  return rows.filter((row) => counterpartyIdentity(row, reading).key === shown)
}

/**
 * A counterparty's figures from the bank rows as booked, which give what came in and went out, and the rows as the cash screens
 * count them, which it lists and whose parts give the categories. Null when no bank row has that counterparty.
 */
export function counterpartyFigures(bankRows: readonly Transaction[], countedRows: readonly Transaction[], key: string, reading: CounterpartyReading): CounterpartyFigures | null {
  const own = rowsWithCounterparty(bankRows, key, reading)
  const first = own[0]
  if (first === undefined) return null
  const identity = counterpartyIdentity(first, reading)
  const counted = rowsWithCounterparty(countedRows, key, reading)
  const spellings = new Map<string, number>()
  const byMonth = new Map<MonthKey, { moneyIn: Money; moneyOut: Money }>()
  let [moneyIn, moneyOut, firstDay, lastDay] = [ZERO, ZERO, first.date, first.date]
  for (const row of own) {
    const written = counterpartyIdentity(row, reading).writtenName
    spellings.set(written, (spellings.get(written) ?? 0) + 1)
    const month = byMonth.get(monthOf(row.date)) ?? { moneyIn: ZERO, moneyOut: ZERO }
    if (row.amount > 0) {
      month.moneyIn = addMoney(month.moneyIn, row.amount)
      moneyIn = addMoney(moneyIn, row.amount)
    } else {
      month.moneyOut = subtractMoney(month.moneyOut, row.amount)
      moneyOut = subtractMoney(moneyOut, row.amount)
    }
    byMonth.set(monthOf(row.date), month)
    if (row.date < firstDay) firstDay = row.date
    if (row.date > lastDay) lastDay = row.date
  }
  return {
    name: shownCounterpartyName(identity.merged, spellings),
    ibans: counterpartyIbans(identity),
    otherSpellings: identity.merged?.names.slice(1) ?? [],
    note: identity.merged?.note ?? '',
    moneyIn,
    moneyOut,
    rows: counted,
    firstDay,
    lastDay,
    months: [...byMonth]
      .filter(([, month]) => month.moneyIn !== ZERO || month.moneyOut !== ZERO)
      .sort(([one], [other]) => (one < other ? 1 : -1))
      .map(([month, figures]) => ({ month, ...figures })),
    categories: categoriesOf(counted),
  }
}

function categoriesOf(parts: readonly Transaction[]): CounterpartyCategory[] {
  const byCategory = new Map<string, { amount: Money; readonly rows: Set<Transaction['id']> }>()
  for (const part of parts) {
    const held = byCategory.get(part.category) ?? { amount: ZERO, rows: new Set() }
    held.amount = addMoney(held.amount, part.amount)
    held.rows.add(part.id)
    byCategory.set(part.category, held)
  }
  return [...byCategory]
    .map(([category, held]) => ({ category, amount: held.amount, rowCount: held.rows.size }))
    .sort((one, other) => Math.abs(other.amount) - Math.abs(one.amount) || one.category.localeCompare(other.category))
}
