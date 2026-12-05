<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue'
import UButton from '@nuxt/ui/components/Button.vue'
import USelect from '@nuxt/ui/components/Select.vue'
import USelectMenu from '@nuxt/ui/components/SelectMenu.vue'

import { TRANSACTION_KINDS, listedTransactions, passesFilter } from '../domain/listedTransactions'
import type { ListedTransaction, TransactionKind } from '../domain/listedTransactions'
import { usePortfolio } from '../../holdings/presentation/usePortfolio'
import { useInvestmentsBooks } from '../../workbook/application/investmentsStore'
import { hasTransactions } from '../../workbook/domain/investmentBook'
import { transactionLine } from './transactionLine'
import { newTransactionLink, transactionLink } from './transactionPages'
import type { TransactionLine } from './transactionLine'
import { words } from './words'
import { dayLabel } from '../../../../shared/calendar/dayLabel'
import { monthOf } from '../../../../shared/calendar/monthKey'
import { monthLabel } from '../../../../shared/calendar/monthLabel'
import { roomAtLeast } from '../../../../shared/layout/pageRoom'
import { foundBy, searchQuery } from '../../../../shared/text/searchQuery'
import { plural } from '../../../../shared/text/translation'
import AppCard from '../../../../shared/ui/AppCard.vue'
import DrillLink from '../../../../shared/ui/DrillLink.vue'
import EmptyState from '../../../../shared/ui/EmptyState.vue'
import FigureTable from '../../../../shared/ui/FigureTable.vue'
import MoneyText from '../../../../shared/ui/MoneyText.vue'
import PageHeader from '../../../../shared/ui/PageHeader.vue'
import RecordRow from '../../../../shared/ui/RecordRow.vue'
import ScreenSkeleton from '../../../../shared/ui/ScreenSkeleton.vue'
import SearchField from '../../../../shared/ui/SearchField.vue'
import { useAddressSearch } from '../../../../shared/ui/useAddressSearch'
import { useVirtualRows } from '../../../../shared/ui/virtualRows'

/** Every record of the Investments file, newest first by month, found by kind, account, holding, words and amount, each opening its page. A long list renders only the months near the window. */
const { state } = useInvestmentsBooks()
const { sources } = usePortfolio()
const wide = roomAtLeast(45)

/** Every filter's "all" choice, since a select cannot hold null. */
const ALL = 'all'

const kind = ref<TransactionKind | typeof ALL>(ALL)
const account = ref<string>(ALL)
const instrument = ref<string>(ALL)
const search = useAddressSearch()

const kindItems = [{ value: ALL, label: words.filters.allKinds }, ...TRANSACTION_KINDS.map((value) => ({ value, label: words.filters.kinds[value] }))]
const accountItems = computed(() => [
  { value: ALL, label: words.filters.allAccounts },
  ...(state.workbook?.book.accounts ?? []).map((candidate) => ({ value: candidate.id as string, label: candidate.name })),
])
const instrumentItems = computed(() => [
  { value: ALL, label: words.filters.allHoldings },
  ...(state.workbook?.book.instruments ?? []).map((candidate) => ({ value: candidate.id as string, label: candidate.name, description: candidate.symbol })),
])

const noTransactions = computed(() => state.workbook !== null && !hasTransactions(state.workbook.book) && state.workbook.book.prices.length === 0)
const loading = computed(() => (state.workbook === null && state.status !== 'error') || (state.workbook !== null && !noTransactions.value && sources.value === null))

interface Row extends TransactionLine {
  readonly entry: ListedTransaction
  readonly date: string
  /** Its place in the list from 1, which a screen reader reads with the list's length. */
  readonly place: number
}

const listed = computed(() => (sources.value === null ? [] : listedTransactions(sources.value.book, sources.value.rates)))

/** The records the filters keep and the search finds by what happened, the holding, the account, the terms, the note or the euros. */
const rows = computed((): Row[] => {
  const book = state.workbook?.book
  const filter = {
    kind: kind.value === ALL ? null : kind.value,
    account: book?.accounts.find((candidate) => candidate.id === account.value)?.id ?? null,
    instrument: book?.instruments.find((candidate) => candidate.id === instrument.value)?.id ?? null,
  }
  const query = searchQuery(search.value)
  return listed.value
    .filter((entry) => passesFilter(entry, filter))
    .map((entry) => ({ entry, line: transactionLine(entry) }))
    .filter(({ entry, line }) => foundBy(query, [line.kind, line.subject, line.account, line.terms, line.moved, line.foreign, entry.record.note], line.euros === null ? [] : [line.euros]))
    .map(({ entry, line }, index) => ({ ...line, entry, date: dayLabel(entry.record.date), place: index + 1 }))
})

/** Each month with its rows, and the table's row its heading takes, counted from 2 under the table's head. */
const months = computed(() => {
  const groups: { key: string; label: string; rows: Row[]; firstRow: number }[] = []
  let next = 2
  for (const row of rows.value) {
    const month = monthOf(row.entry.record.date)
    const last = groups.at(-1)
    if (last?.key === month) last.rows.push(row)
    else {
      groups.push({ key: month, label: monthLabel(month), rows: [row], firstRow: next })
      next += 1
    }
    next += 1
  }
  return groups
})

/** Both forms render each month with its rows as one item, and a long list only the months near the window. */
const start = useTemplateRef<HTMLElement>('start')
const monthKeys = computed(() => months.value.map((month) => month.key))
const { items, before, after, measure, focusIn, focusOut } = useVirtualRows({
  keys: () => monthKeys.value,
  estimate: (index) => 48 + 64 * (months.value[index]?.rows.length ?? 1),
  start,
  startEdge: () => (wide.value ? 'bottom' : 'top'),
})
const shownMonths = computed(() =>
  items.value.flatMap(({ index }) => {
    const month = months.value[index]
    return month === undefined ? [] : [{ index, month }]
  }),
)
</script>

<template>
  <section class="flex max-w-measure flex-col gap-6">
    <PageHeader :title="words.title" v-bind="listed.length === 0 ? {} : { description: plural(words.description(listed.length), listed.length) }">
      <template v-if="state.workbook !== null && !noTransactions" #actions>
        <UButton :to="newTransactionLink()" :label="words.add" icon="i-lucide-plus" data-testid="transactions-add" />
      </template>
    </PageHeader>
    <ScreenSkeleton v-if="loading" :heading="false" :cards="1" data-testid="transactions-loading" />
    <EmptyState v-else-if="noTransactions" icon="i-lucide-arrow-left-right" :title="words.title" :description="words.emptyDescription" data-testid="transactions-empty">
      <template #actions>
        <UButton :to="newTransactionLink()" :label="words.add" icon="i-lucide-plus" data-testid="transactions-add" />
      </template>
    </EmptyState>
    <AppCard v-else-if="state.workbook !== null" data-testid="transactions">
      <template #header>
        <div class="flex flex-wrap items-center gap-2">
          <USelect v-model="kind" :items="kindItems" size="sm" :aria-label="words.filters.kind" class="w-full sm:w-52" data-testid="transactions-kind" />
          <USelect v-model="account" :items="accountItems" size="sm" :aria-label="words.filters.account" class="w-full sm:w-44" data-testid="transactions-account" />
          <USelectMenu
            v-model="instrument"
            :items="instrumentItems"
            value-key="value"
            :filter-fields="['label', 'description']"
            size="sm"
            :aria-label="words.filters.holding"
            class="w-full sm:w-52"
            data-testid="transactions-instrument"
          />
          <SearchField v-model="search" :label="words.filters.search" :placeholder="words.filters.searchPlaceholder" :short="words.filters.search" data-testid="transactions-search" />
        </div>
      </template>
      <EmptyState v-if="rows.length === 0" line :title="words.noMatch" data-testid="transactions-none" />
      <FigureTable
        v-else-if="wide"
        class="px-1 pt-3 pb-2 sm:px-2"
        :label="words.title"
        :row-count="1 + months.length + rows.length"
        data-testid="transactions-table"
        @focusin="focusIn"
        @focusout="focusOut"
      >
        <thead ref="start">
          <tr>
            <th scope="col" class="text-start">{{ words.columns.date }}</th>
            <th scope="col" class="text-start">{{ words.columns.what }}</th>
            <th scope="col" class="text-start">{{ words.columns.account }}</th>
            <th scope="col" class="text-end">{{ words.columns.amount }}</th>
          </tr>
        </thead>
        <tbody v-if="before > 0" aria-hidden="true">
          <tr>
            <td colspan="4" class="p-0" :style="{ height: `${before}px` }" />
          </tr>
        </tbody>
        <tbody v-for="{ index, month } in shownMonths" :key="month.key" :ref="measure" :data-index="index">
          <tr class="group-row" :aria-rowindex="month.firstRow" data-testid="transactions-month">
            <th scope="rowgroup" colspan="4" class="text-start">
              {{ month.label }} <span class="type-caption font-normal">· {{ plural(words.inMonth(month.rows.length), month.rows.length) }}</span>
            </th>
          </tr>
          <RecordRow
            v-for="(row, place) in month.rows"
            :key="row.entry.record.id"
            :to="transactionLink(row.entry)"
            :aria-rowindex="month.firstRow + 1 + place"
            data-testid="transaction-row"
            :data-kind="row.entry.kind"
          >
            <td class="align-top text-toned">{{ row.date }}</td>
            <th scope="row" class="cell-wraps text-start font-normal">
              <DrillLink kind="record" :to="transactionLink(row.entry)" class="text-highlighted" data-testid="transaction-open">{{ row.kind }}</DrillLink>
              <span class="block type-caption">{{ row.subject }}</span>
              <span v-if="row.terms !== ''" class="block type-caption">{{ row.terms }}</span>
            </th>
            <td class="cell-wraps text-start align-top text-toned">{{ row.account }}</td>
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
            <td colspan="4" class="p-0" :style="{ height: `${after}px` }" />
          </tr>
        </tbody>
      </FigureTable>
      <div v-else class="pt-3 pb-2" data-testid="transactions-rows">
        <div ref="start" :style="{ paddingTop: `${before}px`, paddingBottom: `${after}px` }" @focusin="focusIn" @focusout="focusOut">
          <section v-for="{ index, month } in shownMonths" :key="month.key" :ref="measure" :data-index="index" class="flow-root">
            <h2 class="group-row flex items-baseline justify-between gap-3 px-4 py-2.5 type-body" data-testid="transactions-month">
              <span>{{ month.label }}</span>
              <span class="type-caption font-normal">{{ plural(words.inMonth(month.rows.length), month.rows.length) }}</span>
            </h2>
            <ul>
              <RecordRow
                v-for="row in month.rows"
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
                    <span class="min-w-0 break-words">{{ [row.date, row.account].filter((part) => part !== '').join(' · ') }}</span>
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
    </AppCard>
  </section>
</template>
