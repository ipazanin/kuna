<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'

import { dayLabel } from '../../../../shared/calendar/dayLabel'
import { monthOf } from '../../../../shared/calendar/monthKey'
import { monthLabel, monthRangeLabel } from '../../../../shared/calendar/monthLabel'
import { negateMoney } from '../../../../shared/money/money'
import { formatCount, formatMoney } from '../../../../shared/money/moneyFormat'
import AppCard from '../../../../shared/ui/AppCard.vue'
import DashboardGrid from '../../../../shared/ui/DashboardGrid.vue'
import DetailsPage from '../../../../shared/ui/DetailsPage.vue'
import type { DetailsState } from '../../../../shared/ui/DetailsPage.vue'
import EmptyState from '../../../../shared/ui/EmptyState.vue'
import FactGrid from '../../../../shared/ui/FactGrid.vue'
import type { Fact } from '../../../../shared/ui/FactGrid.vue'
import KpiTile from '../../../../shared/ui/KpiTile.vue'
import ListRow from '../../../../shared/ui/ListRow.vue'
import MoneyText from '../../../../shared/ui/MoneyText.vue'
import ShowAllButton, { FIRST_SHOWN } from '../../../../shared/ui/ShowAllButton.vue'
import { useHeldRecord } from '../../../../shared/ui/detailsPage'
import { DEFAULT_FILTERS } from '../../filters/domain/filterState'
import { installedPack } from '../../packs/packContribution'
import { useSettings } from '../../settings/application/useSettings'
import { lineLabel, lineShown } from '../../settings/domain/profitAndLossLabels'
import { LABELS_LINK, labelNamed } from '../../sorting/presentation/sortingLinks'
import { countedLedger } from '../../transactions/domain/countedLedger'
import { listedRows } from '../../transactions/domain/listedRows'
import { transactionLink } from '../../transactions/presentation/transactionsLinks'
import { words as transactionWords } from '../../transactions/presentation/words'
import { useDisplayNames } from '../../workbook/application/useDisplayNames'
import { useWorkbook } from '../../workbook/application/workbookStore'
import { directionOf } from '../../workbook/domain/bucket'
import type { ProfitAndLossLine } from '../../workbook/domain/bucketTotals'
import { labelSplit } from '../domain/labelTotals'
import LabelDialog from './LabelDialog.vue'
import { words } from './words'

/**
 * One label: its result, or only its costs while it has no income, its lines of profit and loss, its split by category and by
 * month from two lines each, and the parts that carry it newest first, each bank row opening its page and a part that counts in no
 * line of profit and loss saying so. Edit opens the label
 * dialog, whose Delete leaves the page with Undo in its toast.
 */
const { state } = useWorkbook()
const settings = useSettings()
const names = useDisplayNames()
const route = useRoute()

const editing = ref(false)
/** The label shown, held while its dialog is open so a Delete leaves without a not-found state between. */
const { record: label, leave } = useHeldRecord(
  () => (state.workbook === null ? null : labelNamed(state.workbook.labels, route.query.label)),
  () => editing.value,
)
const pageState = computed((): DetailsState => (state.workbook === null ? (state.status === 'error' ? 'failed' : 'opening') : label.value === null ? 'missing' : 'found'))
const back = { to: LABELS_LINK, label: words.page.allLabels }
const missing = { title: words.page.label, line: words.page.missing, description: words.page.missingHelp, icon: 'i-lucide-tag' }

const split = computed(() => {
  const workbook = state.workbook
  const shown = label.value
  if (workbook === null || shown === null) return null
  const ledger = countedLedger(workbook, DEFAULT_FILTERS, installedPack().vatOnPrivateShare)
  return ledger === null ? null : labelSplit(ledger.workbook.transactions, ledger.workbook.ownerAdvances, workbook.itemLabels, shown, ledger.window)
})
const result = computed(() => split.value?.figure.counts === 'result')
/** The months from its oldest part to its newest, as the Rows card lists them. */
const description = computed(() => {
  const newest = rows.value[0]
  const oldest = rows.value.at(-1)
  if (newest === undefined || oldest === undefined) return ''
  const [from, to] = [monthOf(oldest.listed.date), monthOf(newest.listed.date)]
  return from === to ? monthLabel(to) : monthRangeLabel(from, to)
})

/** The lines the facts list after the parts, each only when it holds money, and only when they say more than the figure above. */
const LINES: readonly ProfitAndLossLine[] = ['income', 'operating', 'taxes', 'ownerPay']

const facts = computed((): Fact[] => {
  const totals = split.value?.totals
  if (totals === undefined) return []
  const lines = LINES.filter((line) => lineShown(settings.value, line) && totals.profitAndLoss[line] !== 0)
  return [
    { label: words.page.partCount, value: formatCount(totals.parts) },
    ...(totals.latest === null ? [] : [{ label: words.page.newest, value: dayLabel(totals.latest) }]),
    ...(result.value || lines.length > 1 ? lines : []).map((line) => ({
      label: lineLabel(settings.value, line),
      amount: { cents: line === 'income' ? totals.profitAndLoss.income : negateMoney(totals.profitAndLoss[line]), tone: 'flow' as const },
    })),
  ]
})

/** A split of one line would only repeat the figure above, so each split shows from two lines. */
const categories = computed(() => split.value?.categories ?? [])
const months = computed(() => split.value?.months ?? [])
const monthsExpanded = ref(false)
const listedMonths = computed(() => (monthsExpanded.value ? months.value : months.value.slice(0, FIRST_SHOWN)))

const rows = computed(() => {
  const carriers = split.value?.carriers
  if (carriers === undefined) return []
  return listedRows(carriers.rows, carriers.advances)
    .sort((one, other) => (one.date < other.date ? 1 : one.date > other.date ? -1 : 0))
    .map((listed) => ({
      listed,
      title: listed.counterparty || transactionWords.noCounterparty,
      caption: [
        dayLabel(listed.date),
        listed.category === '' ? transactionWords.noCategory : names.value.category(listed.category),
        ...(directionOf(listed.bucket) === null ? [words.page.inNoLine] : []),
      ].join(' · '),
      to: listed.kind === 'bank' ? transactionLink(listed) : null,
    }))
})
const expanded = ref(false)
const listed = computed(() => (expanded.value ? rows.value : rows.value.slice(0, FIRST_SHOWN)))
</script>

<template>
  <DetailsPage :back="back" :state="pageState" :title="label?.name ?? ''" :description="description" :missing="missing" class="max-w-measure" data-testid="company-label-page">
    <template #actions>
      <UButton :label="words.page.edit" icon="i-lucide-pencil" color="neutral" variant="outline" data-testid="company-label-edit" @click="editing = true" />
    </template>
    <template v-if="split !== null">
      <DashboardGrid layout="tiles">
        <KpiTile
          :label="result ? words.page.result : words.page.costs"
          :value="formatMoney(result ? split.figure.amount : negateMoney(split.figure.amount), 'always')"
          :to="null"
          data-testid="company-label-figure"
        >
          <template #value>
            <MoneyText v-if="result" :cents="split.figure.amount" tone="outcome" :data-amount="split.figure.amount" />
            <MoneyText v-else :cents="negateMoney(split.figure.amount)" tone="flow" :data-amount="split.figure.amount" />
          </template>
        </KpiTile>
      </DashboardGrid>
      <AppCard :title="words.page.details" data-testid="company-label-details">
        <FactGrid :facts="facts" text class="px-4 pt-3 pb-4 sm:px-5" />
      </AppCard>
      <AppCard v-if="categories.length > 1" :title="result ? words.page.byCategory : words.page.costsByCategory" data-testid="company-label-categories">
        <ul class="near-figures flex flex-col py-2">
          <ListRow
            v-for="category in categories"
            :key="category.category"
            :title="names.category(category.category)"
            class="border-t border-default first:border-t-0"
            data-testid="company-label-category"
          >
            <template #amount>
              <MoneyText :cents="category.direction === 'income' ? category.amount.amount : negateMoney(category.amount.amount)" tone="flow" :data-amount="category.amount.amount" />
            </template>
          </ListRow>
        </ul>
      </AppCard>
      <AppCard v-if="months.length > 1" :title="result ? words.page.resultByMonth : words.page.costsByMonth" :subtitle="words.page.newestFirst" data-testid="company-label-months">
        <ul class="near-figures flex flex-col py-2">
          <ListRow v-for="month in listedMonths" :key="month.month" :title="monthLabel(month.month)" class="border-t border-default first:border-t-0" data-testid="company-label-month">
            <template #amount>
              <MoneyText v-if="result" :cents="month.figure.amount" tone="outcome" :data-amount="month.figure.amount" />
              <MoneyText v-else :cents="month.figure.amount" :data-amount="month.figure.amount" />
            </template>
          </ListRow>
        </ul>
        <ShowAllButton v-if="months.length > FIRST_SHOWN" v-model:expanded="monthsExpanded" :total="months.length" class="px-4 pb-4 sm:px-5" />
      </AppCard>
      <EmptyState v-if="rows.length === 0" icon="i-lucide-list" :title="words.page.noRows" data-testid="company-label-no-rows" />
      <AppCard v-else :title="words.page.rows" :subtitle="words.page.newestFirst" data-testid="company-label-rows">
        <ul class="row-list near-figures flex flex-col py-2">
          <li v-for="row in listed" :key="row.listed.key" class="border-t border-default first:border-t-0">
            <ListRow v-bind="row.to === null ? { as: 'div' as const } : { to: row.to }" :title="row.title" :caption="row.caption" data-testid="company-label-row-open">
              <template #amount><MoneyText :cents="row.listed.amount" tone="flow" /></template>
            </ListRow>
          </li>
        </ul>
        <ShowAllButton v-if="rows.length > FIRST_SHOWN" v-model:expanded="expanded" :total="rows.length" class="px-4 pb-4 sm:px-5" />
      </AppCard>
    </template>
    <EmptyState v-else icon="i-lucide-list" :title="words.page.noRows" data-testid="company-label-no-rows" />
    <template #dialogs>
      <LabelDialog v-if="state.workbook !== null" v-model:open="editing" :label="label" @deleted="leave(back.to)" />
    </template>
  </DetailsPage>
</template>
