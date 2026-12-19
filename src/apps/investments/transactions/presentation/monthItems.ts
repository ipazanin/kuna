import type { CivilDate } from '../../../../shared/calendar/civilDate'
import { monthOf } from '../../../../shared/calendar/monthKey'
import type { MonthKey } from '../../../../shared/calendar/monthKey'

/** At most this many records render as one item, so a month of hundreds of trades renders only the part near the window. */
export const RECORDS_PER_PART = 10

/** A month's heading as an item of its own, so a long list keeps it rendered while the window is anywhere in its month. */
export interface MonthHeadingItem {
  readonly kind: 'heading'
  readonly key: string
  readonly month: MonthKey
  /** How many records the month holds. */
  readonly count: number
  /** Its row in a table, counted from 2 under the table's head. */
  readonly row: number
}

/** A run of up to `RECORDS_PER_PART` records of one month. */
export interface MonthPartItem<Record> {
  readonly kind: 'part'
  readonly key: string
  readonly month: MonthKey
  readonly records: readonly Record[]
  /** The table row of its first record. */
  readonly firstRow: number
  /** The month's first part, which follows its heading with no line between. */
  readonly opensMonth: boolean
  /** The month's last part where another month follows, which holds the room before that month's heading. */
  readonly closesMonth: boolean
}

export type MonthItem<Record> = MonthHeadingItem | MonthPartItem<Record>

export interface MonthItems<Record> {
  readonly items: readonly MonthItem<Record>[]
  /** For each item, the index of its month's heading. */
  readonly headings: readonly number[]
  readonly months: number
}

/** Records already in display order, cut at each new month into the month's heading and parts of up to `RECORDS_PER_PART` records. */
export function monthItems<Record>(records: readonly Record[], dayOf: (record: Record) => CivilDate): MonthItems<Record> {
  const months: { month: MonthKey; records: Record[] }[] = []
  for (const record of records) {
    const month = monthOf(dayOf(record))
    const last = months.at(-1)
    if (last?.month === month) last.records.push(record)
    else months.push({ month, records: [record] })
  }
  const items: MonthItem<Record>[] = []
  const headings: number[] = []
  let row = 2
  months.forEach(({ month, records: monthRecords }, monthIndex) => {
    const heading = items.length
    items.push({ kind: 'heading', key: `month:${month}`, month, count: monthRecords.length, row })
    headings.push(heading)
    row += 1
    for (let from = 0; from < monthRecords.length; from += RECORDS_PER_PART) {
      const partRecords = monthRecords.slice(from, from + RECORDS_PER_PART)
      const closesMonth = from + RECORDS_PER_PART >= monthRecords.length && monthIndex < months.length - 1
      items.push({ kind: 'part', key: `${month}:${from}`, month, records: partRecords, firstRow: row, opensMonth: from === 0, closesMonth })
      headings.push(heading)
      row += partRecords.length
    }
  })
  return { items, headings, months: months.length }
}
