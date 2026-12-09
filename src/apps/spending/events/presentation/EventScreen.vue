<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'

import { eventCaption } from './eventCaption'
import { eventDaysChart } from './eventDaysChart'
import { words } from './words'
import { eventEntryLines } from '../domain/eventMembership'
import { eventLength } from '../domain/events'
import { eventSplit } from '../domain/eventTotals'
import { countedRows } from '../../analytics/domain/countedRow'
import { words as analyticsWords } from '../../analytics/presentation/words'
import { categoryTree } from '../../categories/domain/categoryTree'
import { categoryColours } from '../../categories/presentation/categoryColours'
import EntriesCard from '../../entries/presentation/EntriesCard.vue'
import { spendingRing } from '../../overview/presentation/spendingRing'
import { categoryIdNamed, categoryLink, editEventLink, eventGroupLink, eventLink, eventNamed, SPENDING_EVENTS_ROUTE } from '../../overview/presentation/spendingLinks'
import { payeesRanked } from '../../payees/domain/payeeTotals'
import RankedPayeesCard from '../../payees/presentation/RankedPayeesCard.vue'
import { unratedNote } from '../../rates/presentation/unratedNote'
import { waitsForRates } from '../../rates/presentation/waitsForRates'
import { words as rateWords } from '../../rates/presentation/words'
import { words as screenWords } from '../../screenWords'
import { entriesAndSharedCosts } from '../../sharedCosts/domain/sharedCostEntries'
import { useSpendingBooks } from '../../workbook/application/spendingStore'
import { today } from '../../../../shared/calendar/civilDate'
import { dayLabel } from '../../../../shared/calendar/dayLabel'
import { chartTokens } from '../../../../shared/charts/chartTokens'
import { dayOfCategory } from '../../../../shared/charts/dayAxis'
import { negateMoney } from '../../../../shared/money/money'
import { formatCount, formatMoney } from '../../../../shared/money/moneyFormat'
import { useRates } from '../../../../shared/rates/application/pageRates'
import { everydayRates } from '../../../../shared/rates/domain/ratesState'
import { plural } from '../../../../shared/text/translation'
import AppCard from '../../../../shared/ui/AppCard.vue'
import ChartCard from '../../../../shared/ui/ChartCard.vue'
import ChartLegend from '../../../../shared/ui/ChartLegend.vue'
import DashboardGrid from '../../../../shared/ui/DashboardGrid.vue'
import DetailsPage from '../../../../shared/ui/DetailsPage.vue'
import DonutCard from '../../../../shared/ui/DonutCard.vue'
import EmptyState from '../../../../shared/ui/EmptyState.vue'
import FactGrid from '../../../../shared/ui/FactGrid.vue'
import type { Fact } from '../../../../shared/ui/FactGrid.vue'
import KpiTile from '../../../../shared/ui/KpiTile.vue'
import MoneyText from '../../../../shared/ui/MoneyText.vue'
import { detailsStateOf } from '../../../../shared/ui/detailsPage'

/**
 * One event: what it spent, its days and entries, a ring of what it spent by group from two groups that opens on a group's categories, each
 * category opening its page, a chart of each day by group with what it received and saved, the split by payee from two
 * lines, each payee opening their page, and its entries newest first, each opening its page. Edit opens the event's edit page.
 */
const { state } = useSpendingBooks()
const rates = useRates()
const route = useRoute()

const event = computed(() => (state.workbook === null ? null : eventNamed(state.workbook.events, route.query.event)))
const pageState = computed(() => detailsStateOf(state, event.value !== null))
const back = { to: SPENDING_EVENTS_ROUTE, label: words.page.allEvents }
const missing = { title: screenWords.event, line: words.page.missing, description: words.page.missingHelp, icon: 'i-lucide-calendar-x' }

const waiting = computed(() => waitsForRates(state.workbook?.accounts ?? [], rates.value))
const categories = computed(() => state.workbook?.categories ?? [])
const split = computed(() => {
  const book = state.workbook
  const shown = event.value
  return book === null || shown === null ? null : eventSplit(countedRows(book, everydayRates(rates.value)), book.categories, book, book.events, shown)
})
const description = computed(() => (event.value === null ? '' : eventCaption(event.value, today())))
const unrated = computed(() => (waiting.value ? null : unratedNote(split.value?.totals.unrated ?? 0)))

const facts = computed((): Fact[] => {
  const shown = event.value
  const totals = split.value?.totals
  if (shown === null || totals === undefined) return []
  const length = eventLength(shown)
  return [
    { label: words.page.length, value: plural(words.page.days(length), length) },
    { label: words.page.entryCount, value: formatCount(totals.rows) },
    ...(totals.latest === null ? [] : [{ label: words.page.newest, value: dayLabel(totals.latest) }]),
    ...(totals.income === 0 ? [] : [{ label: words.page.received, amount: { cents: totals.income, tone: 'flow' as const } }]),
    ...(totals.saved === 0 ? [] : [{ label: analyticsWords.saved, amount: { cents: totals.saved, tone: 'outcome' as const } }]),
  ]
})

/** A split of one line would only repeat Spent, so each split shows from two lines. */
const splitsByPayee = computed(() => split.value !== null && payeesRanked(split.value.payees, 'paid').top.length > 1)

const colourOf = computed(() => categoryColours(categories.value))
const spendingGroups = computed(() => categoryTree(categories.value, ['spending']).map((entry) => entry.group))
const openedGroup = computed(() => {
  const id = categoryIdNamed(route.query.group)
  return spendingGroups.value.find((group) => group.id === id) ?? null
})
const ring = computed(() => {
  const shown = event.value
  const counted = split.value
  if (shown === null || counted === null) return null
  const byGroup = new Map(counted.totals.groups.map(({ group, spent }) => [group, spent]))
  return spendingRing({ byGroup, byCategory: counted.byCategory }, categories.value, colourOf.value, openedGroup.value, {
    drill: (group) => eventGroupLink(shown, group),
    open: categoryLink,
    opens: words.page.opensPage,
    describe: words.page.ring,
  })
})
const daysChart = computed(() => (split.value === null ? null : eventDaysChart(split.value.days, spendingGroups.value, colourOf.value, today(), chartTokens())))

const lines = computed(() => {
  const book = state.workbook
  const shown = event.value
  if (book === null || shown === null) return []
  return eventEntryLines(entriesAndSharedCosts(book, everydayRates(rates.value)), book.events, shown.id, book.categories)
})
</script>

<template>
  <DetailsPage :back="back" :state="pageState" :title="event?.name ?? ''" :description="description" :missing="missing" class="max-w-measure" data-testid="spending-event-page">
    <template #actions>
      <UButton v-if="event !== null" :to="editEventLink(event)" :label="words.page.edit" icon="i-lucide-pencil" color="neutral" variant="outline" data-testid="spending-event-edit" />
    </template>
    <template v-if="state.workbook !== null && split !== null">
      <DashboardGrid layout="tiles">
        <KpiTile
          :label="words.page.spent"
          :value="formatMoney(negateMoney(split.totals.spent), 'always')"
          v-bind="unrated === null ? {} : { caption: unrated }"
          :to="null"
          data-testid="spending-event-spent"
        >
          <template #value>
            <span v-if="waiting" class="block type-body font-normal">{{ rateWords.loading }}</span>
            <MoneyText v-else :cents="negateMoney(split.totals.spent)" tone="flow" :data-spent="split.totals.spent" />
          </template>
        </KpiTile>
      </DashboardGrid>
      <AppCard :title="words.page.details" data-testid="spending-event-details">
        <FactGrid :facts="facts" text class="px-4 pt-3 pb-4 sm:px-5" />
      </AppCard>
      <DonutCard
        v-if="ring !== null && event !== null && (ring.parts.length > 1 || (ring.group !== null && ring.parts.length > 0))"
        :title="ring.group === null ? words.page.byGroup : words.page.groupByCategory(ring.group.name)"
        v-bind="waiting ? { subtitle: rateWords.loading } : {}"
        :description="ring.description"
        :parts="ring.parts"
        :total="formatMoney(ring.total)"
        :total-label="words.page.ringTotal"
        :opens="ring.opens"
        data-testid="spending-event-groups"
      >
        <template v-if="ring.group !== null" #actions>
          <UButton :to="eventLink(event)" :label="words.page.allGroups" icon="i-lucide-arrow-left" color="neutral" variant="ghost" size="sm" data-testid="spending-event-groups-back" />
        </template>
      </DonutCard>
      <ChartCard
        v-if="daysChart !== null && daysChart.legend.length > 0"
        :title="words.page.byDay.title"
        :description="daysChart.description"
        :option="daysChart.option"
        :loading="waiting"
        :category-label="dayOfCategory"
        :height="300"
        :phone-height="260"
        data-testid="spending-event-days"
      >
        <template #legend><ChartLegend :entries="daysChart.legend" /></template>
      </ChartCard>
      <RankedPayeesCard v-if="splitsByPayee" :totals="split.payees" side="paid" period="all" :title="words.page.byPayee" :subtitle="waiting ? rateWords.loading : null" />
      <EmptyState v-if="lines.length === 0" icon="i-lucide-receipt" :title="words.page.noEntries" data-testid="spending-event-no-entries" />
      <EntriesCard v-else :lines="lines" :title="words.page.entries" data-testid="spending-event-entries" />
    </template>
  </DetailsPage>
</template>
