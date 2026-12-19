<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'

import type { ListedTransaction } from '../domain/listedTransactions'
import type { TransactionLine } from './transactionLine'
import { transactionLink } from './transactionPages'
import { words } from './words'
import { dayLabel } from '../../../../shared/calendar/dayLabel'
import { monthOf } from '../../../../shared/calendar/monthKey'
import type { MonthKey } from '../../../../shared/calendar/monthKey'
import { monthLabel } from '../../../../shared/calendar/monthLabel'
import { roomAtLeast } from '../../../../shared/layout/pageRoom'
import { plural } from '../../../../shared/text/translation'
import DrillLink from '../../../../shared/ui/DrillLink.vue'
import FigureTable from '../../../../shared/ui/FigureTable.vue'
import MoneyText from '../../../../shared/ui/MoneyText.vue'
import RecordRow from '../../../../shared/ui/RecordRow.vue'
import { useVirtualRows } from '../../../../shared/ui/virtualRows'

/**
 * Investments records under their month headings, newest first, each opening its page: a table with a column for each fact where
 * the page has room, a list on a narrower one. A long list renders only the rows near the window, in runs of a few within a month.
 */
const props = defineProps<{
  /** Already in display order. */
  records: readonly { readonly entry: ListedTransaction; readonly line: TransactionLine }[]
  /** What a screen reader calls the table. */
  label: string
  /** Off on one account's page, where naming the account on every row says nothing. */
  showAccount: boolean
  /** One level under the heading of the card around the list. */
  monthHeading: 'h2' | 'h3'
}>()

const wide = roomAtLeast(props.showAccount ? 45 : 42)
const columns = computed(() => (props.showAccount ? 4 : 3))

interface Row extends TransactionLine {
  readonly entry: ListedTransaction
  readonly date: string
  /** Its place in the list from 1, which a screen reader reads with the list's length. */
  readonly place: number
}

const rows = computed((): Row[] => props.records.map(({ entry, line }, index) => ({ ...line, entry, date: dayLabel(entry.record.date), place: index + 1 })))

/** At most this many rows render as one item, so a month of hundreds of trades renders only the part near the window. */
const ROWS_PER_PART = 10

/** A run of up to `ROWS_PER_PART` rows of one month, the first led by the month's heading, with its first row counted from 2 under the table's head. */
interface MonthPart {
  readonly key: string
  /** The month's heading with its count of rows on its first part, null on the parts after it. */
  readonly heading: { readonly label: string; readonly count: number } | null
  readonly rows: readonly Row[]
  readonly firstRow: number
}

/** Each month cut into parts of its rows, and how many months the list holds, whose headings the table counts as rows. */
const parts = computed(() => {
  const months: { key: MonthKey; rows: Row[] }[] = []
  for (const row of rows.value) {
    const month = monthOf(row.entry.record.date)
    const last = months.at(-1)
    if (last?.key === month) last.rows.push(row)
    else months.push({ key: month, rows: [row] })
  }
  const cut: MonthPart[] = []
  let next = 2
  for (const month of months) {
    for (let from = 0; from < month.rows.length; from += ROWS_PER_PART) {
      const heading = from === 0 ? { label: monthLabel(month.key), count: month.rows.length } : null
      const partRows = month.rows.slice(from, from + ROWS_PER_PART)
      cut.push({ key: `${month.key}:${from}`, heading, rows: partRows, firstRow: next })
      next += Number(heading !== null) + partRows.length
    }
  }
  return { cut, months: months.length }
})

/** Both forms render each part with its rows, and the month's heading on its first, as one item. */
const start = useTemplateRef<HTMLElement>('start')
const partKeys = computed(() => parts.value.cut.map((part) => part.key))
const { items, before, after, measure, focusIn, focusOut } = useVirtualRows({
  keys: () => partKeys.value,
  estimate: (index) => {
    const part = parts.value.cut[index]
    return (part?.heading === null ? 0 : 48) + 64 * (part?.rows.length ?? 1)
  },
  start,
  startEdge: () => (wide.value ? 'bottom' : 'top'),
})
const shownParts = computed(() =>
  items.value.flatMap(({ index }) => {
    const part = parts.value.cut[index]
    return part === undefined ? [] : [{ index, part }]
  }),
)

function placeAndAccount(row: Row): string {
  return [row.date, props.showAccount ? row.account : ''].filter((part) => part !== '').join(' · ')
}
</script>

<template>
  <FigureTable v-if="wide" class="px-1 pt-3 pb-2 sm:px-2" :label="label" :row-count="1 + parts.months + rows.length" data-testid="transactions-table" @focusin="focusIn" @focusout="focusOut">
    <thead ref="start">
      <tr>
        <th scope="col" class="w-30 text-start">{{ words.columns.date }}</th>
        <th scope="col" class="text-start">{{ words.columns.what }}</th>
        <th v-if="showAccount" scope="col" class="w-28 text-start @4xl:w-44">{{ words.columns.account }}</th>
        <th scope="col" class="w-48 text-end">{{ words.columns.amount }}</th>
      </tr>
    </thead>
    <tbody v-if="before > 0" aria-hidden="true">
      <tr>
        <td :colspan="columns" class="p-0" :style="{ height: `${before}px` }" />
      </tr>
    </tbody>
    <tbody v-for="{ index, part } in shownParts" :key="part.key" :ref="measure" :data-index="index" :class="{ 'ruled-body': part.heading === null }">
      <tr v-if="part.heading !== null" class="group-row" :aria-rowindex="part.firstRow" data-testid="transactions-month">
        <th scope="rowgroup" :colspan="columns" class="text-start">
          {{ part.heading.label }} <span class="type-caption font-normal">· {{ plural(words.inMonth(part.heading.count), part.heading.count) }}</span>
        </th>
      </tr>
      <RecordRow
        v-for="(row, place) in part.rows"
        :key="row.entry.record.id"
        :to="transactionLink(row.entry)"
        :aria-rowindex="part.firstRow + Number(part.heading !== null) + place"
        data-testid="transaction-row"
        :data-kind="row.entry.kind"
      >
        <td class="align-top text-toned">{{ row.date }}</td>
        <th scope="row" class="cell-wraps text-start font-normal">
          <DrillLink kind="record" :to="transactionLink(row.entry)" in-cell class="text-highlighted" data-testid="transaction-open">{{ row.kind }}</DrillLink>
          <span class="block type-caption">{{ row.subject }}</span>
          <span v-if="row.terms !== ''" class="block type-caption">{{ row.terms }}</span>
        </th>
        <td v-if="showAccount" class="cell-wraps text-start align-top text-toned wrap-anywhere">{{ row.account }}</td>
        <td class="cell-wraps text-end align-top">
          <MoneyText v-if="row.euros !== null" :cents="row.euros" v-bind="row.flows ? { tone: 'flow' } : { sign: 'magnitude' }" />
          <span v-else class="figure text-muted">{{ row.moved }}</span>
          <span v-if="row.euros !== null && row.moved !== ''" class="block type-caption">{{ row.moved }}</span>
          <span v-if="row.foreign !== ''" class="block type-caption">{{ row.foreign }}</span>
        </td>
      </RecordRow>
    </tbody>
    <tbody v-if="after > 0" aria-hidden="true">
      <tr>
        <td :colspan="columns" class="p-0" :style="{ height: `${after}px` }" />
      </tr>
    </tbody>
  </FigureTable>
  <div v-else class="pt-3 pb-2" data-testid="transactions-rows">
    <div ref="start" :style="{ paddingTop: `${before}px`, paddingBottom: `${after}px` }" @focusin="focusIn" @focusout="focusOut">
      <section v-for="{ index, part } in shownParts" :key="part.key" :ref="measure" :data-index="index" class="flow-root">
        <component :is="monthHeading" v-if="part.heading !== null" class="group-row flex items-baseline justify-between gap-3 px-4 py-2.5 type-body" data-testid="transactions-month">
          <span>{{ part.heading.label }}</span>
          <span class="type-caption font-normal">{{ plural(words.inMonth(part.heading.count), part.heading.count) }}</span>
        </component>
        <ul :class="{ 'border-t border-default': part.heading === null }">
          <RecordRow
            v-for="row in part.rows"
            :key="row.entry.record.id"
            as="li"
            :aria-setsize="rows.length"
            :aria-posinset="row.place"
            :to="transactionLink(row.entry)"
            class="flex items-center gap-1 border-t border-default px-4 first:border-t-0"
            data-testid="transaction-row"
            :data-kind="row.entry.kind"
          >
            <span class="flex min-w-0 flex-1 flex-col gap-0.5 py-2.5">
              <span class="flex items-baseline justify-between gap-3 type-body">
                <DrillLink kind="record" :to="transactionLink(row.entry)" class="min-w-0 break-words text-highlighted" data-testid="transaction-open">{{ row.kind }} · {{ row.subject }}</DrillLink>
                <MoneyText v-if="row.euros !== null" :cents="row.euros" v-bind="row.flows ? { tone: 'flow' } : { sign: 'magnitude' }" class="shrink-0" />
                <span v-else class="figure shrink-0 text-muted">{{ row.moved }}</span>
              </span>
              <span class="flex items-baseline justify-between gap-3 type-caption">
                <span class="min-w-0 break-words">{{ placeAndAccount(row) }}</span>
                <span v-if="row.euros !== null && row.moved !== ''" class="shrink-0">{{ row.moved }}</span>
              </span>
              <span v-if="row.terms !== '' || row.foreign !== ''" class="flex flex-wrap items-baseline gap-x-3 type-caption">
                <span v-if="row.terms !== ''" class="min-w-0 break-words">{{ row.terms }}</span>
                <span v-if="row.foreign !== ''" class="ms-auto">{{ row.foreign }}</span>
              </span>
            </span>
          </RecordRow>
        </ul>
      </section>
    </div>
  </div>
</template>
