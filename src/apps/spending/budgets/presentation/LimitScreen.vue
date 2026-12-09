<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'

import { budgetIn, limitRuns } from '../domain/budgetCarry'
import { limitMeter } from './limitMeter'
import { words } from './words'
import { spendingFigures } from '../../analytics/domain/spendingFigures'
import { categoryLink, categoryNamed, editLimitLink, SPENDING_BUDGETS_ROUTE, transactionsLink } from '../../overview/presentation/spendingLinks'
import { waitsForRates } from '../../rates/presentation/waitsForRates'
import { words as rateWords } from '../../rates/presentation/words'
import { words as screenWords } from '../../screenWords'
import { useSpendingBooks } from '../../workbook/application/spendingStore'
import { words as entryWords } from '../../entries/presentation/words'
import { earliestOf, today } from '../../../../shared/calendar/civilDate'
import { addMonths, monthOf, monthsFrom } from '../../../../shared/calendar/monthKey'
import { monthLabel } from '../../../../shared/calendar/monthLabel'
import { negateMoney } from '../../../../shared/money/money'
import { formatMoney } from '../../../../shared/money/moneyFormat'
import { useRates } from '../../../../shared/rates/application/pageRates'
import { everydayRates } from '../../../../shared/rates/domain/ratesState'
import AppCard from '../../../../shared/ui/AppCard.vue'
import DashboardGrid from '../../../../shared/ui/DashboardGrid.vue'
import DetailsPage from '../../../../shared/ui/DetailsPage.vue'
import FactGrid from '../../../../shared/ui/FactGrid.vue'
import type { Fact } from '../../../../shared/ui/FactGrid.vue'
import FigureTable from '../../../../shared/ui/FigureTable.vue'
import KpiTile from '../../../../shared/ui/KpiTile.vue'
import MoneyText from '../../../../shared/ui/MoneyText.vue'
import NoteLine from '../../../../shared/ui/NoteLine.vue'
import ProgressMeter from '../../../../shared/ui/ProgressMeter.vue'
import ShowAllButton, { FIRST_SHOWN } from '../../../../shared/ui/ShowAllButton.vue'
import { detailsStateOf } from '../../../../shared/ui/detailsPage'

/**
 * The limit of one group or category: what is left of it this month with what it spent against it, which opens the month's entries,
 * its amount and since when, and each earlier month of it with what carried in, was available, was spent and was left, newest
 * first. Edit opens its edit page.
 */
const { state } = useSpendingBooks()
const rates = useRates()
const route = useRoute()
const current = monthOf(today())

const budgets = computed(() => state.workbook?.budgets ?? [])
const category = computed(() => {
  const named = state.workbook === null ? null : categoryNamed(state.workbook.categories, route.query.category)
  return named !== null && budgets.value.some((budget) => budget.category === named.id) ? named : null
})
const pageState = computed(() => detailsStateOf(state, category.value !== null))
const back = { to: SPENDING_BUDGETS_ROUTE, label: words.page.allLimits }
const missing = { title: screenWords.limit, line: words.page.missing, description: words.page.missingHelp, icon: 'i-lucide-gauge' }

const waiting = computed(() => waitsForRates(state.workbook?.accounts ?? [], rates.value))
const figures = computed(() => (state.workbook === null ? null : spendingFigures(state.workbook, everydayRates(rates.value))))

const runs = computed(() => (category.value === null ? [] : limitRuns(budgets.value, category.value.id)))
/** The run that holds this month, or null once the limit ended or before it starts. */
const run = computed(() => runs.value.find((held) => held.from <= current && (held.until === null || current < held.until)) ?? null)
const budget = computed(() => (category.value === null ? undefined : budgetIn(budgets.value, category.value.id, current)))
const thisMonth = computed(() => figures.value?.limitsIn(current).find((held) => held.category === category.value?.id) ?? null)

const description = computed(() => (run.value === null ? words.page.ended : budget.value?.due === undefined ? words.page.monthly : words.page.yearly))
const meter = computed(() => (thisMonth.value === null || category.value === null ? null : limitMeter(thisMonth.value, category.value.name)))
/**
 * The line under the tile's figure: how far the month went over, when a yearly cost is due before its payment, or else what was
 * spent against what was available and any carry in.
 */
const caption = computed(() => {
  const held = thisMonth.value
  if (held === null || meter.value === null) return ''
  if (held.left < 0) return words.overBy(formatMoney(negateMoney(held.left)))
  if (held.yearly !== undefined && held.spent <= 0) return words.meters.dueIn(monthLabel(held.yearly.due))
  const spent = held.yearly === undefined ? words.page.spentOf(formatMoney(held.spent), formatMoney(held.available)) : meter.value.caption
  return held.carriedIn === 0 ? spent : `${spent} · ${words.table.carriedInAmount(formatMoney(held.carriedIn, 'always'))}`
})

/** Each month a run of the limit held before this one, from the last to its first, since the tile shows this month. */
const months = computed(() => {
  const shown = category.value
  const counted = figures.value
  const first = earliestOf(runs.value.map((held) => held.from))
  const last = addMonths(current, -1)
  if (shown === null || counted === null || first === null || first > last) return []
  return monthsFrom(first, last)
    .reverse()
    .flatMap((month) => {
      const limit = counted.limitsIn(month).find((held) => held.category === shown.id)
      return limit === undefined ? [] : [{ month, limit }]
    })
})
const monthsExpanded = ref(false)
const listedMonths = computed(() => (monthsExpanded.value ? months.value : months.value.slice(0, FIRST_SHOWN)))

const facts = computed((): Fact[] => {
  const shown = category.value
  const held = budget.value
  if (shown === null) return []
  const ended = runs.value.at(-1)?.until ?? null
  return [
    { label: words.page.category, value: shown.name, links: [{ text: shown.name, to: categoryLink(shown) }] },
    ...(run.value === null || held === undefined
      ? []
      : [
          held.due === undefined ? { label: words.page.limit, amount: { cents: held.amount } } : { label: words.page.yearlyAmount, amount: { cents: held.amount } },
          { label: words.page.since, value: monthLabel(run.value.from) },
          ...(thisMonth.value?.yearly === undefined ? [] : [{ label: words.page.due, value: monthLabel(thisMonth.value.yearly.due) }]),
        ]),
    ...(run.value === null && ended !== null ? [{ label: words.page.endedIn, value: monthLabel(ended) }] : []),
  ]
})
</script>

<template>
  <DetailsPage :back="back" :state="pageState" :title="category?.name ?? ''" :description="description" :missing="missing" class="max-w-measure" data-testid="spending-limit-page">
    <template #actions>
      <UButton v-if="category !== null" :to="editLimitLink(category, null)" :label="words.page.edit" icon="i-lucide-pencil" color="neutral" variant="outline" data-testid="spending-limit-page-edit" />
    </template>
    <template v-if="category !== null">
      <DashboardGrid v-if="thisMonth !== null && meter !== null" layout="tiles">
        <KpiTile
          :label="thisMonth.yearly === undefined ? words.page.left : words.page.setAside"
          :value="formatMoney(thisMonth.left)"
          :caption="waiting ? '' : caption"
          :to="transactionsLink(current, category)"
          data-testid="spending-limit-left"
        >
          <template #value>
            <span v-if="waiting" class="block type-body font-normal">{{ rateWords.loading }}</span>
            <MoneyText v-else :cents="thisMonth.left" tone="balance" :data-amount="thisMonth.left" />
          </template>
          <ProgressMeter v-if="!waiting" :parts="meter.parts" :label="meter.label" :height="8" :marker="meter.marker" />
        </KpiTile>
      </DashboardGrid>
      <AppCard :title="words.page.details" data-testid="spending-limit-details">
        <FactGrid :facts="facts" text class="px-4 pt-3 pb-4 sm:px-5" />
      </AppCard>
      <AppCard v-if="months.length > 0" :title="words.page.byMonth" :subtitle="waiting ? rateWords.loading : entryWords.newestFirst" data-testid="spending-limit-months">
        <FigureTable class="mt-2 px-1 sm:px-2" :label="words.page.byMonthLabel(category.name)">
          <thead>
            <tr>
              <th scope="col" class="text-start">{{ words.page.month }}</th>
              <th scope="col" class="hidden text-end @2xl:table-cell">{{ budget?.due === undefined ? words.table.monthlyLimit : words.table.limitOrSetAside }}</th>
              <th scope="col" class="hidden text-end @2xl:table-cell">{{ words.table.carriedIn }}</th>
              <th scope="col" class="text-end">{{ words.table.available }}</th>
              <th scope="col" class="hidden text-end @sm:table-cell">{{ words.table.spent }}</th>
              <th scope="col" class="text-end">{{ words.table.left }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="{ month, limit } in listedMonths" :key="month" data-testid="spending-limit-month">
              <th scope="row" class="cell-wraps text-start font-normal">
                {{ monthLabel(month) }}
                <span v-if="limit.carriedIn !== 0" class="block type-caption @2xl:hidden">{{ words.table.carriedInAmount(formatMoney(limit.carriedIn, 'always')) }}</span>
              </th>
              <td class="figure hidden text-end @2xl:table-cell">{{ formatMoney(limit.limit) }}</td>
              <td class="figure hidden text-end @2xl:table-cell">{{ formatMoney(limit.carriedIn, limit.carriedIn === 0 ? 'negative' : 'always') }}</td>
              <td class="figure text-end">{{ formatMoney(limit.available) }}</td>
              <td class="figure hidden text-end @sm:table-cell">{{ formatMoney(limit.spent) }}</td>
              <td class="figure cell-wraps text-end">
                <NoteLine v-if="limit.left < 0" as="span" size="body" tone="error" inline>{{ words.overBy(formatMoney(negateMoney(limit.left))) }}</NoteLine>
                <template v-else>{{ formatMoney(limit.left) }}</template>
              </td>
            </tr>
          </tbody>
        </FigureTable>
        <ShowAllButton v-if="months.length > FIRST_SHOWN" v-model:expanded="monthsExpanded" :total="months.length" class="px-4 pb-4 sm:px-5" />
      </AppCard>
    </template>
  </DetailsPage>
</template>
