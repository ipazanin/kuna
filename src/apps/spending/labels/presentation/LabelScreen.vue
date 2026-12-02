<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'

import LabelDialog from './LabelDialog.vue'
import { words } from './words'
import { labelEntryLines, labelSplit } from '../domain/labelTotals'
import { countedRows } from '../../analytics/domain/countedRow'
import CategorySplitCard from '../../analytics/presentation/CategorySplitCard.vue'
import { groupLines } from '../../analytics/presentation/groupLines'
import { words as analyticsWords } from '../../analytics/presentation/words'
import EntriesCard from '../../entries/presentation/EntriesCard.vue'
import { words as entryWords } from '../../entries/presentation/words'
import { labelNamed, SPENDING_LABELS_LINK } from '../../overview/presentation/spendingLinks'
import { unratedNote } from '../../rates/presentation/unratedNote'
import { waitsForRates } from '../../rates/presentation/waitsForRates'
import { words as rateWords } from '../../rates/presentation/words'
import { words as screenWords } from '../../screenWords'
import { dayOfLine, entriesAndSharedCosts } from '../../sharedCosts/domain/sharedCostEntries'
import { useSpendingBooks } from '../../workbook/application/spendingStore'
import { dayLabel } from '../../../../shared/calendar/dayLabel'
import { monthOf } from '../../../../shared/calendar/monthKey'
import { monthLabel, monthRangeLabel } from '../../../../shared/calendar/monthLabel'
import { negateMoney } from '../../../../shared/money/money'
import { formatCount, formatMoney } from '../../../../shared/money/moneyFormat'
import { useRates } from '../../../../shared/rates/application/pageRates'
import { everydayRates } from '../../../../shared/rates/domain/ratesState'
import AppCard from '../../../../shared/ui/AppCard.vue'
import DashboardGrid from '../../../../shared/ui/DashboardGrid.vue'
import DetailsPage from '../../../../shared/ui/DetailsPage.vue'
import EmptyState from '../../../../shared/ui/EmptyState.vue'
import FactGrid from '../../../../shared/ui/FactGrid.vue'
import type { Fact } from '../../../../shared/ui/FactGrid.vue'
import KpiTile from '../../../../shared/ui/KpiTile.vue'
import ListRow from '../../../../shared/ui/ListRow.vue'
import MoneyText from '../../../../shared/ui/MoneyText.vue'
import ShowAllButton, { FIRST_SHOWN } from '../../../../shared/ui/ShowAllButton.vue'
import { detailsStateOf, useHeldRecord } from '../../../../shared/ui/detailsPage'

/**
 * One label: its result, or what it spent while it has no income, its split by group and by month from two lines each, and its
 * entries newest first, each opening its page. Edit opens the label dialog, whose Delete leaves the page with Undo in its toast.
 */
const { state } = useSpendingBooks()
const rates = useRates()
const route = useRoute()

const editing = ref(false)
/** The label shown, held while its dialog is open so a Delete leaves without a not-found state between. */
const { record: label, leave } = useHeldRecord(
  () => (state.workbook === null ? null : labelNamed(state.workbook.labels, route.query.label)),
  () => editing.value,
)
const pageState = computed(() => detailsStateOf(state, label.value !== null))
const back = { to: SPENDING_LABELS_LINK, label: words.page.allLabels }
const missing = { title: screenWords.label, line: words.page.missing, description: words.page.missingHelp, icon: 'i-lucide-tag' }

const waiting = computed(() => waitsForRates(state.workbook?.accounts ?? [], rates.value))
const categories = computed(() => state.workbook?.categories ?? [])
const split = computed(() => {
  const book = state.workbook
  const shown = label.value
  return book === null || shown === null ? null : labelSplit(countedRows(book, everydayRates(rates.value)), book.categories, shown)
})
const result = computed(() => split.value?.figure.counts === 'result')
const unrated = computed(() => (waiting.value ? null : unratedNote(split.value?.totals.unrated ?? 0)))
/** The months from its oldest entry to its newest, as the Entries card lists them. */
const description = computed(() => {
  const newest = lines.value[0]
  const oldest = lines.value.at(-1)
  if (newest === undefined || oldest === undefined) return ''
  const [from, to] = [monthOf(dayOfLine(oldest)), monthOf(dayOfLine(newest))]
  return from === to ? monthLabel(to) : monthRangeLabel(from, to)
})

const facts = computed((): Fact[] => {
  const totals = split.value?.totals
  if (totals === undefined) return []
  return [
    { label: words.page.entryCount, value: formatCount(totals.rows) },
    ...(totals.latest === null ? [] : [{ label: words.page.newest, value: dayLabel(totals.latest) }]),
    ...(totals.income === 0 ? [] : [{ label: words.page.received, amount: { cents: totals.income, tone: 'flow' as const } }]),
    ...(result.value && totals.spent !== 0 ? [{ label: words.page.spent, amount: { cents: negateMoney(totals.spent), tone: 'flow' as const } }] : []),
    ...(totals.saved === 0 ? [] : [{ label: analyticsWords.saved, amount: { cents: totals.saved, tone: 'outcome' as const } }]),
  ]
})

/** A split of one line would only repeat the figure above, so each split shows from two lines. */
const groups = computed(() => (split.value === null ? [] : groupLines(split.value.totals.groups, categories.value)))
const months = computed(() => split.value?.months ?? [])
const monthsExpanded = ref(false)
const listedMonths = computed(() => (monthsExpanded.value ? months.value : months.value.slice(0, FIRST_SHOWN)))

const lines = computed(() => {
  const book = state.workbook
  const shown = label.value
  if (book === null || shown === null) return []
  return labelEntryLines(entriesAndSharedCosts(book, everydayRates(rates.value)), shown.id, book.categories)
})
/** Every entry here carries the label, so its rows name only the others they carry. */
const otherLabels = computed(() => (state.workbook?.labels ?? []).filter((held) => held.id !== label.value?.id))
</script>

<template>
  <DetailsPage :back="back" :state="pageState" :title="label?.name ?? ''" :description="description" :missing="missing" class="max-w-measure" data-testid="spending-label-page">
    <template #actions>
      <UButton :label="words.page.edit" icon="i-lucide-pencil" color="neutral" variant="outline" data-testid="spending-label-edit" @click="editing = true" />
    </template>
    <template v-if="state.workbook !== null && split !== null">
      <DashboardGrid layout="tiles">
        <KpiTile
          :label="result ? words.page.result : words.page.spent"
          :value="formatMoney(result ? split.figure.amount : negateMoney(split.figure.amount), 'always')"
          v-bind="unrated === null ? {} : { caption: unrated }"
          :to="null"
          data-testid="spending-label-figure"
        >
          <template #value>
            <span v-if="waiting" class="block type-body font-normal">{{ rateWords.loading }}</span>
            <MoneyText v-else-if="result" :cents="split.figure.amount" tone="outcome" :data-amount="split.figure.amount" />
            <MoneyText v-else :cents="negateMoney(split.figure.amount)" tone="flow" :data-amount="split.figure.amount" />
          </template>
        </KpiTile>
      </DashboardGrid>
      <AppCard :title="words.page.details" data-testid="spending-label-details">
        <FactGrid :facts="facts" text class="px-4 pt-3 pb-4 sm:px-5" />
      </AppCard>
      <CategorySplitCard
        v-if="groups.length > 1"
        :groups="groups"
        :title="words.page.byGroup"
        :subtitle="waiting ? rateWords.loading : undefined"
        row-test-id="spending-label-group"
        data-testid="spending-label-groups"
      />
      <AppCard
        v-if="months.length > 1"
        :title="result ? words.page.resultByMonth : words.page.spentByMonth"
        :subtitle="waiting ? rateWords.loading : entryWords.newestFirst"
        data-testid="spending-label-months"
      >
        <ul class="near-figures flex flex-col py-2">
          <ListRow v-for="month in listedMonths" :key="month.month" :title="monthLabel(month.month)" class="border-t border-default first:border-t-0" data-testid="spending-label-month">
            <template #amount>
              <MoneyText v-if="result" :cents="month.figure.amount" tone="outcome" :data-amount="month.figure.amount" />
              <MoneyText v-else :cents="month.figure.amount" :data-amount="month.figure.amount" />
            </template>
          </ListRow>
        </ul>
        <ShowAllButton v-if="months.length > FIRST_SHOWN" v-model:expanded="monthsExpanded" :total="months.length" class="px-4 pb-4 sm:px-5" />
      </AppCard>
      <EmptyState v-if="lines.length === 0" icon="i-lucide-receipt" :title="words.page.noEntries" data-testid="spending-label-no-entries" />
      <EntriesCard v-else :lines="lines" :title="words.page.entries" :labels="otherLabels" data-testid="spending-label-entries" />
    </template>
    <template #dialogs>
      <LabelDialog v-if="state.workbook !== null" v-model:open="editing" :label="label" @deleted="leave(back.to)" />
    </template>
  </DetailsPage>
</template>
