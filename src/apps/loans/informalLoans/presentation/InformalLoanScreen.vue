<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import UBadge from '@nuxt/ui/components/Badge.vue'
import UButton from '@nuxt/ui/components/Button.vue'

import { balanceChart } from '../../balances/presentation/balanceChart'
import { DIRECTION_LOOKS } from '../../directions/presentation/loanDirection'
import { planStanding } from '../domain/expectedPlan'
import { editInformalLoanLink, informalLoanNamed, LOANS_OVERVIEW_ROUTE, newMovementLink } from '../../overview/presentation/loanLinks'
import { useLoansBooks } from '../../workbook/application/loansStore'
import { informalLoanChartMonths, informalLoanFigures } from '../domain/informalLoanFigures'
import { informalLoanMoves, movementLines, standingWords } from './informalLoanView'
import MovementsCard from './MovementsCard.vue'
import { words } from './words'
import { today } from '../../../../shared/calendar/civilDate'
import { dayLabel } from '../../../../shared/calendar/dayLabel'
import { monthOf } from '../../../../shared/calendar/monthKey'
import { monthInRange, wholeMonthsSpan } from '../../../../shared/charts/chartRange'
import { chartTokens } from '../../../../shared/charts/chartTokens'
import { useChartRange } from '../../../../shared/charts/useChartRange'
import { usePhoneLayout } from '../../../../shared/layout/viewport'
import { absMoney } from '../../../../shared/money/money'
import { formatMoney } from '../../../../shared/money/moneyFormat'
import { plural } from '../../../../shared/text/translation'
import AppCard from '../../../../shared/ui/AppCard.vue'
import ChartCard from '../../../../shared/ui/ChartCard.vue'
import ChartLegend from '../../../../shared/ui/ChartLegend.vue'
import DashboardGrid from '../../../../shared/ui/DashboardGrid.vue'
import DetailsPage from '../../../../shared/ui/DetailsPage.vue'
import { detailsStateOf } from '../../../../shared/ui/detailsPage'
import FactGrid from '../../../../shared/ui/FactGrid.vue'
import type { Fact } from '../../../../shared/ui/FactGrid.vue'
import KpiTile from '../../../../shared/ui/KpiTile.vue'
import MoneyText from '../../../../shared/ui/MoneyText.vue'
import NoteLine from '../../../../shared/ui/NoteLine.vue'

/** One informal loan: who owes how much and what made it so, how repayments stand against its expected plan, the balance over time, and its movements newest first. */
const { state } = useLoansBooks()
const route = useRoute()
const day = today()

const book = computed(() => (state.workbook === null ? null : informalLoanNamed(state.workbook, route.query.loan)))
const figures = computed(() => (book.value === null ? null : informalLoanFigures(book.value, day)))
const pageState = computed(() => detailsStateOf(state, figures.value !== null))
const back = { to: LOANS_OVERVIEW_ROUTE, label: words.allLoans }
const missing = { title: words.informalLoan, line: words.missing, icon: 'i-lucide-handshake' }
const phone = usePhoneLayout()
const look = computed(() => DIRECTION_LOOKS[book.value?.loan.direction ?? 'you-owe'])
const chartMonths = computed(() => (book.value === null ? null : informalLoanChartMonths(book.value, day)))
const owedRange = useChartRange(
  () => {
    const months = chartMonths.value?.months ?? []
    const [first] = months
    const last = months.at(-1)
    return first === undefined || last === undefined ? null : wholeMonthsSpan(first.month, last.month)
  },
  () => day,
)
const chart = computed(() => {
  if (book.value === null || chartMonths.value === null) return null
  return balanceChart(
    chartMonths.value.months.filter((entry) => monthInRange(owedRange.window.value, entry.month)),
    monthOf(day),
    chartTokens(),
    phone.value,
    { token: look.value.token, moves: informalLoanMoves(book.value), expected: chartMonths.value.expected },
  )
})
const standing = computed(() => (book.value === null ? null : planStanding(book.value.loan, book.value.movements, day)))
const standingLine = computed(() => (book.value === null || standing.value === null ? null : standingWords(book.value.loan, standing.value)))
const planFacts = computed((): Fact[] => {
  const expected = book.value?.loan.expected ?? null
  if (expected === null || standing.value === null) return []
  const { next } = standing.value
  return [
    { label: words.plan.plan, value: words.plan.monthly(formatMoney(expected.monthly), expected.day), caption: words.plan.from(dayLabel(expected.from)) },
    { label: words.plan.expected, value: formatMoney(standing.value.expected) },
    { label: words.plan.repaid, value: formatMoney(standing.value.repaid) },
    next === null ? { label: words.plan.next, value: words.plan.nothingNext } : { label: words.plan.next, value: dayLabel(next.date), caption: formatMoney(next.amount) },
  ]
})
const lines = computed(() => (book.value === null ? [] : movementLines(book.value)))
const lastLine = computed(() => lines.value[0] ?? null)

const owedLabel = computed(() => {
  const owed = figures.value?.owedByYou ?? 0
  const name = book.value?.loan.counterparty ?? ''
  return owed === 0 ? words.hero.settled : owed < 0 ? words.hero.nameOwesYou(name) : words.hero.youOweName(name)
})

const facts = computed((): Fact[] => {
  if (book.value === null || figures.value === null) return []
  const { totals } = figures.value
  return [
    { label: words.hero.opening, value: formatMoney(book.value.loan.openingBalance), caption: dayLabel(book.value.loan.start) },
    { label: words.hero.raised, value: formatMoney(totals.raised) },
    { label: words.hero.repaid, value: formatMoney(totals.repaid) },
    { label: words.hero.forgiven, value: formatMoney(totals.forgiven) },
  ]
})
</script>

<template>
  <DetailsPage
    :back="back"
    :state="pageState"
    :title="book?.loan.name ?? ''"
    :description="book === null ? '' : [book.loan.counterparty, book.loan.expected === null ? words.noPlan : words.noInterest, book.loan.note].filter((part) => part !== '').join('. ')"
    :missing="missing"
    data-testid="informal-loan-page"
  >
    <template v-if="book !== null" #actions>
      <UButton :to="editInformalLoanLink(book.loan)" :label="words.changeLoan" icon="i-lucide-pencil" color="neutral" variant="outline" data-testid="informal-loan-edit" />
      <UButton :to="newMovementLink(book.loan)" :label="words.addMovement" icon="i-lucide-plus" data-testid="movement-add" />
    </template>
    <template v-if="book !== null && figures !== null">
      <AppCard as="article" class="gap-5 p-4 sm:flex-row sm:gap-0 sm:p-5" data-testid="informal-loan-hero">
        <div class="flex min-w-0 flex-col gap-2 sm:flex-1 sm:pe-6">
          <UBadge :label="look.label" :icon="look.icon" :color="look.tone" variant="subtle" class="self-start" data-testid="loan-direction" />
          <p class="type-aside">{{ owedLabel }}</p>
          <MoneyText :cents="absMoney(figures.owedByYou)" class="block text-figure-lg font-semibold text-highlighted sm:text-figure-xl" />
          <p class="type-caption">{{ words.hero.atTheEnd(dayLabel(day)) }}</p>
        </div>
        <FactGrid :facts="facts" class="border-t border-default pt-5 sm:flex-1 sm:border-t-0 sm:border-s sm:ps-6 sm:pt-0" />
      </AppCard>
      <AppCard v-if="standingLine !== null" :title="words.plan.title" :subtitle="words.plan.subtitle" data-testid="loan-plan-standing">
        <div class="flex flex-col gap-4 px-4 pt-3 pb-4 sm:px-5">
          <NoteLine size="body" :tone="standingLine.tone ?? undefined" :icon="standingLine.tone === 'warning' ? 'i-lucide-clock-alert' : 'i-lucide-circle-check'" class="font-medium">{{
            standingLine.text
          }}</NoteLine>
          <FactGrid :facts="planFacts" />
        </div>
      </AppCard>
      <DashboardGrid layout="tiles">
        <KpiTile
          :label="words.tiles.lastMovement"
          :value="lastLine === null ? words.tiles.noneYet : formatMoney(lastLine.amount.cents, 'always')"
          :caption="lastLine === null ? words.tiles.startedOn(dayLabel(book.loan.start)) : words.tiles.kindOn(lastLine.kind, dayLabel(lastLine.movement.date))"
          :to="null"
        >
          <template v-if="lastLine !== null" #value><MoneyText v-bind="lastLine.amount" /></template>
        </KpiTile>
        <KpiTile :label="words.tiles.since" :value="dayLabel(book.loan.start)" :caption="plural(words.tiles.movements(lines.length), lines.length)" :to="null" />
      </DashboardGrid>
      <DashboardGrid layout="pair">
        <ChartCard
          v-if="chart !== null"
          :range-choice="owedRange"
          :title="words.balance.title"
          :subtitle="book.loan.direction === 'owed-to-you' ? words.balance.subtitleOwedToYou : words.balance.subtitle"
          :option="chart.option"
          :description="chart.description"
          :height="260"
          :phone-height="220"
          data-testid="loan-balance-chart"
        >
          <template #legend>
            <ChartLegend :entries="chart.legend" />
          </template>
        </ChartCard>
        <MovementsCard :book="book" :lines="lines" />
      </DashboardGrid>
    </template>
  </DetailsPage>
</template>
