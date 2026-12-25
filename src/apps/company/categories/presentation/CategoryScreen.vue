<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'

import { latestOf } from '../../../../shared/calendar/civilDate'
import { dayLabel } from '../../../../shared/calendar/dayLabel'
import { monthLabel, monthRangeLabel } from '../../../../shared/calendar/monthLabel'
import { inTryingOrder } from '../../../../shared/categorising/domain/ruleOrder'
import { rulesFiling } from '../../../../shared/categorising/domain/rulesFiling'
import { negateMoney } from '../../../../shared/money/money'
import { formatCount, formatMoney } from '../../../../shared/money/moneyFormat'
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
import { detailsStateOf } from '../../../../shared/ui/detailsPage'
import { DEFAULT_FILTERS } from '../../filters/domain/filterState'
import { installedPack } from '../../packs/packContribution'
import { ruleTargetsOf } from '../../rules/domain/ruleTargets'
import { conditionInWords } from '../../rules/domain/ruleSummary'
import { useSettings } from '../../settings/application/useSettings'
import { bucketLabel } from '../../workbook/application/bucketWords'
import { CATEGORIES_LINK, categoryNamed, editCategoryLink, ruleLink } from '../../sorting/presentation/sortingLinks'
import { countedLedger } from '../../transactions/domain/countedLedger'
import { listedRows } from '../../transactions/domain/listedRows'
import LedgerRowsCard from '../../transactions/presentation/LedgerRowsCard.vue'
import { monthRowsLink } from '../../transactions/presentation/transactionsLinks'
import { useDisplayNames } from '../../workbook/application/useDisplayNames'
import { useWorkbook } from '../../workbook/application/workbookStore'
import { bookingOfAdvance } from '../../workbook/domain/workbook'
import { categoryFigures } from '../domain/categoryFigures'
import { words } from './words'
import { vatTreatmentLabel } from '../application/words'

/**
 * One category: what it counts over every month, its bucket, family and VAT treatment, what it counted each month, the rules that
 * file under it and its rows newest first, each bank row opening its page. A neutral or unclassified category counts in no figure,
 * so it shows only its facts, rules and rows. Edit opens its edit page.
 */
const { state } = useWorkbook()
const settings = useSettings()
const names = useDisplayNames()
const route = useRoute()

const category = computed(() => (state.workbook === null ? null : categoryNamed(state.workbook.categories, route.query.category)))
const pageState = computed(() => detailsStateOf(state, category.value !== null))
const back = { to: CATEGORIES_LINK, label: words.page.allCategories }
const missing = { title: words.page.category, line: words.page.missing, description: words.page.missingHelp, icon: 'i-lucide-folder-x' }

const ledger = computed(() => (state.workbook === null ? null : countedLedger(state.workbook, DEFAULT_FILTERS, installedPack().vatOnPrivateShare)))
const filed = computed(() => {
  const counted = ledger.value
  const shown = category.value
  if (counted === null || shown === null) return null
  return {
    rows: counted.workbook.transactions.filter((row) => row.category === shown.slug),
    advances: counted.workbook.ownerAdvances.filter((advance) => advance.category === shown.slug),
  }
})
const figures = computed(() => {
  const counted = ledger.value
  const held = filed.value
  if (counted === null || held === null || category.value === null) return null
  return categoryFigures([...held.rows, ...held.advances.map(bookingOfAdvance)], category.value.slug, counted.window)
})
const rows = computed(() => (filed.value === null ? [] : listedRows(filed.value.rows, filed.value.advances)))
const newest = computed(() => latestOf(rows.value.map((row) => row.date)))

const description = computed(() => (category.value === null ? '' : bucketLabel(settings.value, category.value.bucket)))

const figureLabel = computed(() => (figures.value?.counts === 'income' ? words.page.income : figures.value?.counts === 'cost' ? words.page.costs : words.page.moved))
const monthsTitle = computed(() => (figures.value?.counts === 'income' ? words.page.incomeByMonth : figures.value?.counts === 'cost' ? words.page.costsByMonth : words.page.movedByMonth))
const months = computed(() => figures.value?.months ?? [])
/** The months the figure spans, from its oldest month that counts any money to its newest. */
const span = computed(() => {
  const [newest, oldest] = [months.value[0]?.month, months.value.at(-1)?.month]
  if (newest === undefined || oldest === undefined) return undefined
  return newest === oldest ? monthLabel(newest) : monthRangeLabel(oldest, newest)
})
/** Income, and costs that went out, take the soft tone of money in or out. Money that came into a cost category, and financing, stay in ink with their sign. */
const toned = computed(() => figures.value?.counts === 'income' || (figures.value?.counts === 'cost' && figures.value.total >= 0))
const monthsExpanded = ref(false)
const listedMonths = computed(() => (monthsExpanded.value ? months.value : months.value.slice(0, FIRST_SHOWN)))

const facts = computed((): Fact[] => {
  const shown = category.value
  if (shown === null) return []
  return [
    ...(shown.family === '' ? [] : [{ label: words.categories.columns.family, value: shown.family }]),
    { label: words.categories.columns.vat, value: vatTreatmentLabel(shown.vat) },
    ...(rows.value.length === 0 ? [] : [{ label: words.page.rowCount, value: formatCount(rows.value.length) }]),
    ...(newest.value === null ? [] : [{ label: words.page.newest, value: dayLabel(newest.value) }]),
  ]
})

const rules = computed(() => {
  const shown = category.value
  if (state.workbook === null || shown === null) return []
  return rulesFiling(inTryingOrder(state.workbook.rules), shown.slug, ruleTargetsOf).map((rule) => ({
    id: rule.id,
    title: rule.conditions.map(conditionInWords).join(' · '),
    caption: rule.note,
  }))
})
</script>

<template>
  <DetailsPage
    :back="back"
    :state="pageState"
    :title="category === null ? '' : names.category(category.slug)"
    :description="description"
    :missing="missing"
    class="max-w-measure"
    data-testid="company-category-page"
  >
    <template #actions>
      <UButton
        v-if="category !== null"
        :to="editCategoryLink(category.slug)"
        :label="words.page.edit"
        icon="i-lucide-pencil"
        color="neutral"
        variant="outline"
        data-testid="company-category-page-edit"
      />
    </template>
    <template v-if="category !== null">
      <DashboardGrid v-if="figures !== null && figures.counts !== null && rows.length > 0" layout="tiles">
        <KpiTile
          :label="figureLabel"
          :value="formatMoney(figures.counts === 'cost' ? negateMoney(figures.total) : figures.total, 'always')"
          v-bind="span === undefined ? {} : { caption: span }"
          :to="null"
          data-testid="company-category-figure"
        >
          <template #value>
            <MoneyText v-if="toned" :cents="figures.counts === 'cost' ? negateMoney(figures.total) : figures.total" tone="flow" :data-amount="figures.total" />
            <MoneyText v-else :cents="figures.counts === 'cost' ? negateMoney(figures.total) : figures.total" sign="always" :data-amount="figures.total" />
          </template>
        </KpiTile>
      </DashboardGrid>
      <AppCard :title="words.page.details" data-testid="company-category-details">
        <FactGrid :facts="facts" text class="px-4 pb-4 sm:px-5" />
      </AppCard>
      <AppCard v-if="months.length > 1" :title="monthsTitle" :subtitle="words.page.newestFirst" data-testid="company-category-months">
        <ul class="near-figures flex flex-col pb-2">
          <li v-for="month in listedMonths" :key="month.month" class="border-t border-default first:border-t-0">
            <ListRow :to="monthRowsLink(month.month, { categories: [category.slug] })" :title="monthLabel(month.month)" data-testid="company-category-month">
              <template #amount>
                <MoneyText v-if="figures?.counts === 'outside'" :cents="month.amount" sign="always" :data-amount="month.amount" />
                <MoneyText v-else :cents="month.amount" :data-amount="month.amount" />
              </template>
            </ListRow>
          </li>
        </ul>
        <ShowAllButton v-if="months.length > FIRST_SHOWN" v-model:expanded="monthsExpanded" :total="months.length" class="px-4 pb-4 sm:px-5" />
      </AppCard>
      <AppCard v-if="rules.length > 0" :title="words.page.rules" :subtitle="words.page.rulesSubtitle" data-testid="company-category-rules">
        <ul class="flex flex-col pb-2">
          <li v-for="rule in rules" :key="rule.id" class="border-t border-default first:border-t-0">
            <ListRow :to="ruleLink(rule.id)" :title="rule.title" :caption="rule.caption" data-testid="company-category-rule" />
          </li>
        </ul>
      </AppCard>
      <EmptyState v-if="rows.length === 0" icon="i-lucide-list" :title="words.page.noRows" data-testid="company-category-no-rows" />
      <LedgerRowsCard
        v-else
        :rows="rows"
        :title="words.page.rows"
        :subtitle="words.page.newestFirst"
        :caption="(row) => dayLabel(row.date)"
        row-test-id="company-category-row-open"
        data-testid="company-category-rows"
      />
    </template>
  </DetailsPage>
</template>
