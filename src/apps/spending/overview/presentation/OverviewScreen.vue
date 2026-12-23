<script setup lang="ts">
import AskChatButton from '../../../../shared/ai/presentation/AskChatButton.vue'
import { askChat } from '../../../../shared/ai/presentation/chatDock'
import { words as chatWords } from '../../../../shared/ai/presentation/words'
import { stillNew } from '../../../../shared/app/setUpLines'
import { words as assistantWords } from '../../assistant/words'
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import type { RouteLocationRaw } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'

import { monthFlow } from '../../analytics/domain/monthFlow'
import { groupMonthsChart } from '../../analytics/presentation/groupMonthsChart'
import { monthFlowChart } from '../../analytics/presentation/monthFlowChart'
import MonthFlowCard from '../../analytics/presentation/MonthFlowCard.vue'
import { spendingFigures } from '../../analytics/domain/spendingFigures'
import { words as figureWords } from '../../analytics/presentation/words'
import { holdsMonthlyLimit, leftToSpend, limitsUnrated } from '../../budgets/domain/budgetCarry'
import { categoryTree, fixedCategories } from '../../categories/domain/categoryTree'
import { categoryColours } from '../../categories/presentation/categoryColours'
import { words as homeWords } from '../../home/presentation/words'
import { waitsForRates } from '../../rates/presentation/waitsForRates'
import { everydayRates } from '../../../../shared/rates/domain/ratesState'
import { unratedNote } from '../../rates/presentation/unratedNote'
import { useRates } from '../../../../shared/rates/application/pageRates'
import { words as rateWords } from '../../rates/presentation/words'
import { words as screenWords } from '../../screenWords'
import { useSpendingBooks } from '../../workbook/application/spendingStore'
import { words as bookWords } from '../../workbook/application/words'
import { labelInWords } from '../../../../shared/storage/application/words'
import AvailableTiles from './AvailableTiles.vue'
import EventCards from './EventCards.vue'
import LatestEntriesCard from './LatestEntriesCard.vue'
import QuickAddCard from '../../shortcuts/presentation/QuickAddCard.vue'
import LimitsCard from './LimitsCard.vue'
import { SPENDING_ANALYSIS_ROUTE, SPENDING_BUDGETS_ROUTE, SPENDING_OVERVIEW_ROUTE, categoryIdNamed, newAccountLink, overviewGroupLink, transactionsLink } from './spendingLinks'
import { bankLinkOffered } from '../../workbook/domain/account'
import type { SpendingSource } from '../../workbook/domain/account'
import { spendingRing } from './spendingRing'
import { spendingSetUp } from './spendingSetUp'
import { words } from './words'
import { today } from '../../../../shared/calendar/civilDate'
import { addMonths, firstDayOf, monthOf, monthsFrom } from '../../../../shared/calendar/monthKey'
import { monthLabel } from '../../../../shared/calendar/monthLabel'
import { chartTokens } from '../../../../shared/charts/chartTokens'
import { usePhoneLayout } from '../../../../shared/layout/viewport'
import { ZERO, negateMoney } from '../../../../shared/money/money'
import { formatMoney, formatPercent, percentAsShown } from '../../../../shared/money/moneyFormat'
import RecordProblemsAlert from '../../../../shared/storage/presentation/RecordProblemsAlert.vue'
import { fileKeptNote } from '../../../../shared/storage/presentation/fileKeptNote'
import { plural } from '../../../../shared/text/translation'
import type { ChartPointSelection } from '../../../../shared/ui/ChartCard.vue'
import AppCard from '../../../../shared/ui/AppCard.vue'
import ChartCard from '../../../../shared/ui/ChartCard.vue'
import ChartLegend from '../../../../shared/ui/ChartLegend.vue'
import DashboardGrid from '../../../../shared/ui/DashboardGrid.vue'
import DonutCard from '../../../../shared/ui/DonutCard.vue'
import EmptyState from '../../../../shared/ui/EmptyState.vue'
import GettingSetUpCard from '../../../../shared/ui/GettingSetUpCard.vue'
import KpiTile from '../../../../shared/ui/KpiTile.vue'
import MoneyText from '../../../../shared/ui/MoneyText.vue'
import { moneyToneClass } from '../../../../shared/ui/moneyTone'
import PageHeader from '../../../../shared/ui/PageHeader.vue'
import ScreenSkeleton from '../../../../shared/ui/ScreenSkeleton.vue'

/** The money the accounts hold, this month's spending by group and against its limits, the newest entries, and income and saving month by month. */
const { state } = useSpendingBooks()
const rates = useRates()
const route = useRoute()
const router = useRouter()
const phone = usePhoneLayout()
const day = today()
const month = monthOf(day)

const offersBankLink = computed(() => state.workbook !== null && bankLinkOffered('bank', null, state.workbook.settings))

/** The page that adds the empty file's account, its balance from this month's first day and its rows coming in as the button says. */
function addAccountLink(source: SpendingSource): RouteLocationRaw {
  return newAccountLink({ day: firstDayOf(month), source })
}

const loading = computed(() => state.workbook === null && state.status !== 'error')
const fileNote = computed(() => fileKeptNote(state.choice, words.empty))

/** While the ECB rates load, a file with a foreign account shows no euro figure rather than one that leaves its rows out. */
const waiting = computed(() => waitsForRates(state.workbook?.accounts ?? [], rates.value))
const figures = computed(() => (state.workbook === null ? null : spendingFigures(state.workbook, everydayRates(rates.value))))
const totals = computed(() => figures.value?.totalsOf(month) ?? null)
/** What the month spent, as money out. */
const spent = computed(() => negateMoney(totals.value?.spent ?? ZERO))
const limits = computed(() => figures.value?.limitsIn(month) ?? [])
const savingsRate = computed(() => (totals.value === null ? null : (monthFlow([totals.value])[0]?.savingsRate ?? null)))
const unratedLine = computed(() => (waiting.value ? null : unratedNote(totals.value?.unrated ?? 0)))

const categories = computed(() => state.workbook?.categories ?? [])
const categoriesById = computed(() => new Map(categories.value.map((category) => [category.id, category])))
const colourOf = computed(() => categoryColours(categories.value))
const spendingGroups = computed(() => categoryTree(categories.value, ['spending']).map((entry) => entry.group))
const savingCategory = computed(() => fixedCategories(categories.value).find((category) => category.kind === 'saving') ?? null)

const openedGroup = computed(() => {
  const id = categoryIdNamed(route.query.group)
  return spendingGroups.value.find((group) => group.id === id) ?? null
})
const ring = computed(() =>
  totals.value === null
    ? null
    : spendingRing(totals.value, categories.value, colourOf.value, openedGroup.value, {
        drill: overviewGroupLink,
        open: (category) => transactionsLink(month, category),
        opens: words.donut.opensEntries,
        describe: (total, parts) => words.donut.description(monthLabel(month), total, parts),
      }),
)
const ringTitle = computed(() => {
  const group = ring.value?.group ?? null
  return group === null ? words.donut.title : words.donut.groupTitle(group.name)
})
const ringSubtitle = computed(() => (waiting.value ? rateWords.loading : monthLabel(month)))

/** From the month of the first entry, at most twelve months back, to this month. */
const chartMonths = computed(() => {
  const first = state.workbook?.transactions[0]
  const earliest = addMonths(month, -11)
  const from = first === undefined ? month : monthOf(first.date) > earliest ? monthOf(first.date) : earliest
  return monthsFrom(from, month)
})
const monthTotals = computed(() => {
  const counted = figures.value
  return counted === null ? [] : chartMonths.value.map((shown) => counted.totalsOf(shown))
})
const groupsChart = computed(() => groupMonthsChart(monthTotals.value, spendingGroups.value, colourOf.value, month, chartTokens()))
const flowChart = computed(() => monthFlowChart(monthFlow(monthTotals.value), month, chartTokens()))

function groupMonthLink(selection: ChartPointSelection): RouteLocationRaw | null {
  const group = groupsChart.value.groupAt(selection.seriesName)
  const shown = chartMonths.value[selection.dataIndex]
  return group === null || shown === undefined ? null : transactionsLink(shown, group)
}

/** A click on a bar opens the group's entries of that month. A phone's tap only shows the tooltip, and the table view holds the links. */
function openGroupMonth(selection: ChartPointSelection): void {
  if (phone.value) return
  const link = groupMonthLink(selection)
  if (link !== null) void router.push(link)
}
</script>

<template>
  <section class="flex flex-col gap-6">
    <PageHeader :title="screenWords.overview" :description="words.description" />
    <ScreenSkeleton v-if="loading" :heading="false" :cards="3" data-testid="spending-loading" />
    <template v-else-if="state.workbook !== null && totals !== null && ring !== null">
      <RecordProblemsAlert
        v-if="state.workbook.problems.length > 0"
        :title="plural(words.problems.title(state.workbook.problems.length), state.workbook.problems.length)"
        :problems="state.workbook.problems"
        :worded="bookWords.bookProblem"
        :label-in-words="labelInWords"
        data-testid="spending-problems"
      />
      <EmptyState v-if="state.workbook.accounts.length === 0" icon="i-lucide-wallet" :title="words.empty.title" data-testid="spending-empty">
        <template #description>
          <span class="block">{{ offersBankLink ? words.empty.descriptionWithBank : words.empty.description }}</span>
        </template>
        <template #actions>
          <div class="flex flex-col items-center gap-4">
            <div class="flex flex-wrap justify-center gap-2">
              <template v-if="offersBankLink">
                <UButton :label="words.empty.linkABank" icon="i-lucide-landmark" data-testid="spending-overview-link-bank" :to="addAccountLink('bank-link')" />
                <UButton :label="words.empty.addByHand" icon="i-lucide-plus" color="neutral" variant="outline" data-testid="spending-overview-add-account" :to="addAccountLink('by-hand')" />
              </template>
              <UButton v-else :label="words.empty.addAccount" icon="i-lucide-plus" data-testid="spending-overview-add-account" :to="addAccountLink('by-hand')" />
              <AskChatButton :text="chatWords.ask.setUp" size="md" data-testid="set-up-chat" @ask="askChat(assistantWords.guides.setUp.title)" />
            </div>
            <span class="type-caption">{{ fileNote }}</span>
          </div>
        </template>
      </EmptyState>
      <template v-else>
        <GettingSetUpCard :lines="spendingSetUp(state.workbook)">
          <template v-if="stillNew(spendingSetUp(state.workbook))" #actions>
            <AskChatButton :text="chatWords.ask.setUp" data-testid="set-up-chat" @ask="askChat(assistantWords.guides.setUp.title)" />
          </template>
        </GettingSetUpCard>
        <AvailableTiles :book="state.workbook" :rates="rates" :day="day" />
        <DashboardGrid layout="tiles" data-testid="spending-tiles">
          <KpiTile :label="figureWords.spent" :value="formatMoney(spent, 'always')" :caption="monthLabel(month)" :to="transactionsLink(month)" data-testid="spending-spent">
            <template #value>
              <span v-if="waiting" class="block type-body font-normal">{{ rateWords.loading }}</span>
              <MoneyText v-else :cents="spent" tone="flow" />
            </template>
          </KpiTile>
          <KpiTile :label="figureWords.income" :value="formatMoney(totals.income, 'always')" :caption="monthLabel(month)" :to="transactionsLink(month)" data-testid="spending-income">
            <template #value>
              <span v-if="waiting" class="block type-body font-normal">{{ rateWords.loading }}</span>
              <MoneyText v-else :cents="totals.income" tone="flow" />
            </template>
          </KpiTile>
          <KpiTile :label="figureWords.saved" :value="formatMoney(totals.saved, 'always')" :caption="monthLabel(month)" :to="transactionsLink(month, savingCategory)" data-testid="spending-saved">
            <template #value>
              <span v-if="waiting" class="block type-body font-normal">{{ rateWords.loading }}</span>
              <MoneyText v-else :cents="totals.saved" tone="outcome" />
            </template>
          </KpiTile>
          <KpiTile
            :label="figureWords.savingsRate"
            :value="savingsRate === null ? words.tiles.noIncome : formatPercent(savingsRate, 'always')"
            :definition="words.tiles.savingsRateDefinition"
            :to="null"
            data-testid="spending-savings-rate"
          >
            <template #value>
              <span v-if="waiting || savingsRate === null" class="block type-body font-normal">{{ waiting ? rateWords.loading : words.tiles.noIncome }}</span>
              <span v-else class="figure" :class="moneyToneClass(percentAsShown(savingsRate), 'outcome')">{{ formatPercent(savingsRate, 'always') }}</span>
            </template>
          </KpiTile>
          <KpiTile v-if="holdsMonthlyLimit(limits)" :label="homeWords.leftThisMonth" :value="formatMoney(leftToSpend(limits))" :to="SPENDING_BUDGETS_ROUTE" data-testid="spending-left">
            <template #value>
              <span v-if="waiting" class="block type-body font-normal">{{ rateWords.loading }}</span>
              <MoneyText v-else :cents="leftToSpend(limits)" tone="balance" />
            </template>
          </KpiTile>
        </DashboardGrid>
        <p v-if="unratedLine !== null" class="type-caption" data-testid="spending-unrated">{{ unratedLine }}</p>
        <DashboardGrid class="empty:hidden">
          <QuickAddCard />
        </DashboardGrid>
        <DashboardGrid v-if="state.workbook.transactions.length > 0">
          <LatestEntriesCard :book="state.workbook" :rates="everydayRates(rates)" :day="day" />
        </DashboardGrid>
        <EventCards :book="state.workbook" :rates="everydayRates(rates)" :rated="!waiting" :day="day" />
        <DashboardGrid data-testid="spending-cards">
          <DonutCard
            v-if="ring.compares"
            :title="ringTitle"
            :subtitle="ringSubtitle"
            :description="ring.description"
            :parts="ring.parts"
            :total="formatMoney(ring.total)"
            :total-label="words.donut.totalLabel"
            :opens="ring.opens"
            data-testid="spending-donut"
          >
            <template v-if="ring.group !== null" #actions>
              <UButton :to="SPENDING_OVERVIEW_ROUTE" :label="words.donut.allGroups" icon="i-lucide-arrow-left" color="neutral" variant="ghost" size="sm" data-testid="spending-donut-back" />
            </template>
          </DonutCard>
          <AppCard v-else-if="ring.parts.length === 0" :title="ringTitle" :subtitle="ringSubtitle" data-testid="spending-donut-empty">
            <template v-if="ring.group !== null" #actions>
              <UButton :to="SPENDING_OVERVIEW_ROUTE" :label="words.donut.allGroups" icon="i-lucide-arrow-left" color="neutral" variant="ghost" size="sm" data-testid="spending-donut-back" />
            </template>
            <EmptyState
              class="mx-4 mb-4 grow sm:mx-5"
              icon="i-lucide-chart-pie"
              :title="ring.group === null ? words.donut.nothing : words.donut.nothingInGroup(ring.group.name)"
              :description="ring.group === null ? words.donut.nothingNote : words.donut.nothingInGroupNote"
            />
          </AppCard>
          <LimitsCard v-if="limits.length > 0" :limits="limits" :note="waiting ? null : unratedNote(limitsUnrated(limits))" :categories="categoriesById" :colour-of="colourOf" />
          <ChartCard
            :title="words.months.title"
            :subtitle="words.months.subtitle"
            :description="groupsChart.description"
            :option="groupsChart.option"
            :loading="waiting"
            :empty="groupsChart.legend.length === 0"
            :link-at="groupMonthLink"
            :height="300"
            :phone-height="260"
            data-testid="spending-months"
            @select="openGroupMonth"
          >
            <template #legend><ChartLegend :entries="groupsChart.legend" /></template>
            <template #footer>
              <div class="px-4 pb-4 sm:px-5">
                <UButton
                  :to="SPENDING_ANALYSIS_ROUTE"
                  :label="words.months.allAnalysis"
                  trailing-icon="i-lucide-arrow-right"
                  color="neutral"
                  variant="link"
                  class="px-0"
                  data-testid="spending-months-analysis"
                />
              </div>
            </template>
          </ChartCard>
          <MonthFlowCard :title="words.flow.title" :subtitle="words.flow.subtitle" :chart="flowChart" :loading="waiting" data-testid="spending-flow" />
        </DashboardGrid>
      </template>
    </template>
  </section>
</template>
