<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'

import type { ListedTransaction } from '../domain/listedTransactions'
import type { TransactionLine } from './transactionLine'
import { transactionLink } from './transactionPages'
import { monthItems } from './monthItems'
import { words } from './words'
import { dayLabel } from '../../../../shared/calendar/dayLabel'
import type { MonthKey } from '../../../../shared/calendar/monthKey'
import { monthLabel } from '../../../../shared/calendar/monthLabel'
import { roomAtLeast } from '../../../../shared/layout/pageRoom'
import { plural } from '../../../../shared/text/translation'
import DrillLink from '../../../../shared/ui/DrillLink.vue'
import FigureTable from '../../../../shared/ui/FigureTable.vue'
import MoneyText from '../../../../shared/ui/MoneyText.vue'
import RecordRow from '../../../../shared/ui/RecordRow.vue'
import { daysShown } from '../../../../shared/ui/tableDays'
import { useVirtualRows } from '../../../../shared/ui/virtualRows'

/**
 * Investments records under their month headings, newest first, each opening its page: a table with a column for each fact where
 * the page has room, a list on a narrower one. A long list renders only the rows near the window, in runs of a few within a month,
 * and keeps the heading of the month at the top rendered.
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
  /** Whether the table shows its day, which only the first record of a day does. The list shows it on every record. */
  readonly dayShown: boolean
  /** Its place in the list from 1, which a screen reader reads with the list's length. */
  readonly place: number
}

const rows = computed((): Row[] => {
  const shown = daysShown(props.records.map(({ entry }) => entry.record.date))
  return props.records.map(({ entry, line }, index) => ({ ...line, entry, date: dayLabel(entry.record.date), dayShown: shown[index] ?? true, place: index + 1 }))
})

/** Both forms render each month's heading and each run of its rows as items of their own. */
const cut = computed(() => monthItems(rows.value, (row) => row.entry.record.date))
const start = useTemplateRef<HTMLElement>('start')
const itemKeys = computed(() => cut.value.items.map((item) => item.key))
const { items, before, after, measure, focusIn, focusOut } = useVirtualRows({
  keys: () => itemKeys.value,
  estimate: (index) => {
    const item = cut.value.items[index]
    return item?.kind === 'part' ? 64 * item.records.length + (item.closesMonth && !wide.value ? 16 : 0) : 48
  },
  start,
  startEdge: () => (wide.value ? 'bottom' : 'top'),
  headingOf: (index) => cut.value.headings[index] ?? null,
})
const shown = computed(() =>
  items.value.flatMap(({ index, gap }) => {
    const item = cut.value.items[index]
    return item === undefined ? [] : [{ index, gap, item }]
  }),
)

/** The phone list puts each month's rendered items in one element, so its sticky heading stays at the top through the whole month. */
const shownMonths = computed(() => {
  const months: { month: MonthKey; items: typeof shown.value }[] = []
  for (const entry of shown.value) {
    const last = months.at(-1)
    if (last?.month === entry.item.month) last.items.push(entry)
    else months.push({ month: entry.item.month, items: [entry] })
  }
  return months
})

function placeAndAccount(row: Row): string {
  return [row.date, props.showAccount ? row.account : ''].filter((part) => part !== '').join(' · ')
}
</script>

<template>
  <FigureTable v-if="wide" class="px-1 pb-2 sm:px-2" :label="label" :row-count="1 + cut.months + rows.length" fixed data-testid="transactions-table" @focusin="focusIn" @focusout="focusOut">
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
    <template v-for="{ index, gap, item } in shown" :key="item.key">
      <tbody v-if="gap > 0" aria-hidden="true">
        <tr>
          <td :colspan="columns" class="p-0" :style="{ height: `${gap}px` }" />
        </tr>
      </tbody>
      <tbody v-if="item.kind === 'heading'" :ref="measure" :data-index="index">
        <tr class="group-row" :aria-rowindex="item.row" data-testid="transactions-month">
          <th scope="rowgroup" :colspan="columns" class="text-start">
            {{ monthLabel(item.month) }} <span class="type-caption font-normal">· {{ plural(words.inMonth(item.count), item.count) }}</span>
          </th>
        </tr>
      </tbody>
      <tbody v-else :ref="measure" :data-index="index" class="ruled-body">
        <RecordRow
          v-for="(row, place) in item.records"
          :key="row.entry.record.id"
          :to="transactionLink(row.entry)"
          :aria-rowindex="item.firstRow + place"
          data-testid="transaction-row"
          :data-kind="row.entry.kind"
        >
          <td class="align-top text-toned">
            <span :class="{ 'sr-only': !row.dayShown }">{{ row.date }}</span>
          </td>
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
    </template>
    <tbody v-if="after > 0" aria-hidden="true">
      <tr>
        <td :colspan="columns" class="p-0" :style="{ height: `${after}px` }" />
      </tr>
    </tbody>
  </FigureTable>
  <div v-else class="pb-2" data-testid="transactions-rows">
    <div ref="start" :style="{ paddingTop: `${before}px`, paddingBottom: `${after}px` }" @focusin="focusIn" @focusout="focusOut">
      <div v-for="month in shownMonths" :key="month.month">
        <template v-for="{ index, gap, item } in month.items" :key="item.key">
          <div v-if="gap > 0" aria-hidden="true" :style="{ height: `${gap}px` }" />
          <component
            :is="monthHeading"
            v-if="item.kind === 'heading'"
            :ref="measure"
            :data-index="index"
            class="group-row flex items-baseline justify-between gap-3 px-4 py-2.5 type-body"
            data-testid="transactions-month"
          >
            <span>{{ monthLabel(item.month) }}</span>
            <span class="type-caption font-normal">{{ plural(words.inMonth(item.count), item.count) }}</span>
          </component>
          <ul v-else :ref="measure" :data-index="index" :class="{ 'border-t border-default': !item.opensMonth, 'pb-4': item.closesMonth }">
            <RecordRow
              v-for="row in item.records"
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
        </template>
      </div>
    </div>
  </div>
</template>
