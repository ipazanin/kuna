<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'

import { categoryColours } from './categoryColours'
import { words } from './words'
import { categoryEntryLines } from '../domain/categoryEntries'
import { categoryMonths } from '../../analytics/domain/categoryMonths'
import { spendingFigures } from '../../analytics/domain/spendingFigures'
import CategorySplitCard from '../../analytics/presentation/CategorySplitCard.vue'
import { words as analyticsWords } from '../../analytics/presentation/words'
import LimitDialog from '../../budgets/presentation/LimitDialog.vue'
import LimitMeters from '../../budgets/presentation/LimitMeters.vue'
import EntriesCard from '../../entries/presentation/EntriesCard.vue'
import { words as entryWords } from '../../entries/presentation/words'
import { categoryLink, categoryNamed, editCategoryLink, rulesIntoCategoryLink, SPENDING_SORTING_ROUTE } from '../../overview/presentation/spendingLinks'
import { unratedNote } from '../../rates/presentation/unratedNote'
import { waitsForRates } from '../../rates/presentation/waitsForRates'
import { words as rateWords } from '../../rates/presentation/words'
import { words as screenWords } from '../../screenWords'
import { dayOfLine, entriesAndSharedCosts } from '../../sharedCosts/domain/sharedCostEntries'
import { ruleTestOf } from '../../statements/presentation/words'
import { useSpendingBooks } from '../../workbook/application/spendingStore'
import { isFixedKind } from '../../workbook/domain/category'
import type { Category } from '../../workbook/domain/category'
import { today } from '../../../../shared/calendar/civilDate'
import { dayLabel } from '../../../../shared/calendar/dayLabel'
import { monthOf, monthsFrom } from '../../../../shared/calendar/monthKey'
import { monthLabel } from '../../../../shared/calendar/monthLabel'
import { inTryingOrder } from '../../../../shared/categorising/domain/ruleOrder'
import { rulesFiling } from '../../../../shared/categorising/domain/rulesFiling'
import { ZERO, negateMoney } from '../../../../shared/money/money'
import type { Money } from '../../../../shared/money/money'
import { formatCount, formatMoney } from '../../../../shared/money/moneyFormat'
import { useRates } from '../../../../shared/rates/application/pageRates'
import { everydayRates } from '../../../../shared/rates/domain/ratesState'
import { plural } from '../../../../shared/text/translation'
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

/**
 * One category: its average month, or this month while the book has no whole month, and this month's limit where it has one, a
 * group's categories, what it counted each month from its first entry, the rules that file under it and its entries newest first.
 * A category outside spending, income and saving counts in no figure, so it shows only its rules and entries. Edit opens the
 * category's edit page.
 */
const { state } = useSpendingBooks()
const rates = useRates()
const route = useRoute()
const day = today()
const current = monthOf(day)
const overTimeWords = analyticsWords.analysis.overTime

const category = computed(() => (state.workbook === null ? null : categoryNamed(state.workbook.categories, route.query.category)))
const pageState = computed(() => detailsStateOf(state, category.value !== null))
const back = { to: SPENDING_SORTING_ROUTE, label: words.page.allCategories }
const missing = { title: screenWords.category, line: words.page.missing, description: words.page.missingHelp, icon: 'i-lucide-folder-x' }

const waiting = computed(() => waitsForRates(state.workbook?.accounts ?? [], rates.value))
const categories = computed(() => state.workbook?.categories ?? [])
const figures = computed(() => (state.workbook === null ? null : spendingFigures(state.workbook, everydayRates(rates.value))))
const group = computed(() => categories.value.find((held) => held.id === category.value?.parent) ?? null)
const children = computed(() => categories.value.filter((held) => category.value !== null && held.parent === category.value.id))

/** The side the category's money counts on, or null for a category that counts in no figure. */
const side = computed(() => {
  const kind = category.value?.kind
  return kind === 'spending' || kind === 'income' || kind === 'saving' ? kind : null
})
/** Money in on an income category, money out on any other, as Over time shows it. */
const shownAsFlow = (amount: Money): Money => (side.value === 'income' ? amount : negateMoney(amount))

const description = computed(() => {
  const shown = category.value
  if (shown === null) return ''
  if (isFixedKind(shown.kind)) return words.fixedCounts[shown.kind]
  return children.value.length > 0 ? plural(words.page.groupOf(children.value.length), children.value.length) : words.kinds[shown.kind]
})

const average = computed(() => (category.value === null || side.value === null ? null : (figures.value?.averageOf(category.value, day) ?? null)))
/** The headline: the average month, or this month so far while the book has no whole month, as the Categories in it card counts. */
const headline = computed(() => {
  const counted = average.value
  if (counted === null) return null
  if (counted.average !== null) {
    const unrated = counted.months.reduce((count, month) => count + month.unrated, 0)
    return { label: overTimeWords.average, amount: counted.average, unrated, caption: plural(overTimeWords.averageCaption(counted.months.length), counted.months.length) }
  }
  return { label: overTimeWords.thisMonth, amount: counted.thisMonth.counted, unrated: counted.thisMonth.unrated, caption: monthLabel(counted.thisMonth.month) }
})
const headlineCaption = computed(() => (headline.value === null ? '' : waiting.value ? headline.value.caption : (unratedNote(headline.value.unrated) ?? headline.value.caption)))

const limit = computed(() => (category.value === null ? undefined : figures.value?.limitsIn(current).find((held) => held.category === category.value?.id)))
const limited = computed(() => new Map(category.value === null ? [] : [[category.value.id, category.value]]))
const colourOf = computed(() => categoryColours(categories.value))
const changingLimit = ref(false)

/** A group's categories, each with its average month, or this month's figure while the book has no whole month. */
const childLines = computed(() =>
  children.value.map((child) => {
    const counted = figures.value?.averageOf(child, day)
    return { id: child.id, name: child.name, spent: counted?.average ?? counted?.thisMonth.counted ?? ZERO, colour: `var(${colourOf.value(child)})` }
  }),
)

const lines = computed(() => {
  const book = state.workbook
  const shown = category.value
  if (book === null || shown === null) return []
  return categoryEntryLines(entriesAndSharedCosts(book, everydayRates(rates.value)), book.categories, shown)
})

/** What it counted each month from its oldest entry's to this one, newest first. */
const months = computed(() => {
  const oldest = lines.value.at(-1)
  const shown = category.value
  if (oldest === undefined || shown === null || side.value === null || figures.value === null) return []
  return categoryMonths(figures.value.totalsOf, shown, monthsFrom(monthOf(dayOfLine(oldest)), current)).reverse()
})
const monthsExpanded = ref(false)
const listedMonths = computed(() => (monthsExpanded.value ? months.value : months.value.slice(0, FIRST_SHOWN)))

const rules = computed(() => {
  const book = state.workbook
  const shown = category.value
  if (book === null || shown === null) return []
  const accountName = (id: string): string => book.accounts.find((account) => account.id === id)?.name ?? ''
  return rulesFiling(inTryingOrder(book.rules), shown.id, (rule) => rule).map((rule) => ({ id: rule.id, test: ruleTestOf(rule, accountName) }))
})

const facts = computed((): Fact[] => {
  const shown = category.value
  if (shown === null) return []
  const newest = lines.value[0]
  return [
    ...(group.value === null ? [] : [{ label: words.page.group, value: group.value.name, links: [{ text: group.value.name, to: categoryLink(group.value) }] }]),
    ...(lines.value.length === 0 ? [] : [{ label: words.page.entryCount, value: formatCount(lines.value.length) }]),
    ...(newest === undefined ? [] : [{ label: words.page.newest, value: dayLabel(dayOfLine(newest)) }]),
    ...(shown.hidden ? [{ label: words.page.shown, value: words.page.hiddenFromPickers }] : []),
  ]
})

function byMonthTitle(shown: Category['kind']): string {
  return shown === 'income' ? words.page.byMonth.income : shown === 'saving' ? words.page.byMonth.saving : words.page.byMonth.spending
}
</script>

<template>
  <DetailsPage :back="back" :state="pageState" :title="category?.name ?? ''" :description="description" :missing="missing" class="max-w-measure" data-testid="spending-category-page">
    <template #actions>
      <UButton v-if="category !== null" :to="editCategoryLink(category)" :label="words.page.edit" icon="i-lucide-pencil" color="neutral" variant="outline" data-testid="spending-category-page-edit" />
    </template>
    <template v-if="state.workbook !== null && category !== null">
      <DashboardGrid v-if="headline !== null && lines.length > 0" layout="tiles">
        <KpiTile :label="headline.label" :value="formatMoney(shownAsFlow(headline.amount), 'always')" :caption="headlineCaption" :to="null" data-testid="spending-category-average">
          <template #value>
            <span v-if="waiting" class="block type-body font-normal">{{ rateWords.loading }}</span>
            <MoneyText v-else :cents="shownAsFlow(headline.amount)" tone="flow" :data-amount="headline.amount" />
          </template>
        </KpiTile>
      </DashboardGrid>
      <AppCard v-if="limit !== undefined" :title="words.page.limit(monthLabel(current))" :subtitle="waiting ? rateWords.loading : undefined" data-testid="spending-category-limit">
        <template #actions>
          <UButton :label="words.page.changeLimit" icon="i-lucide-gauge" color="neutral" variant="outline" size="sm" data-testid="spending-category-limit-change" @click="changingLimit = true" />
        </template>
        <LimitMeters :limits="[limit]" :categories="limited" :colour-of="colourOf" />
      </AppCard>
      <AppCard :title="words.page.details" data-testid="spending-category-details">
        <FactGrid :facts="facts" text class="px-4 pt-3 pb-4 sm:px-5" />
      </AppCard>
      <CategorySplitCard
        v-if="childLines.length > 0"
        :groups="childLines"
        :title="words.page.children"
        :subtitle="waiting ? rateWords.loading : average?.average === null ? overTimeWords.thisMonth : overTimeWords.average"
        row-test-id="spending-category-child"
        data-testid="spending-category-children"
      />
      <AppCard v-if="months.length > 1" :title="byMonthTitle(category.kind)" :subtitle="waiting ? rateWords.loading : entryWords.newestFirst" data-testid="spending-category-months">
        <ul class="near-figures flex flex-col py-2">
          <ListRow v-for="month in listedMonths" :key="month.month" :title="monthLabel(month.month)" class="border-t border-default first:border-t-0" data-testid="spending-category-month">
            <template #amount>
              <MoneyText :cents="month.counted" :data-amount="month.counted" />
            </template>
          </ListRow>
        </ul>
        <ShowAllButton v-if="months.length > FIRST_SHOWN" v-model:expanded="monthsExpanded" :total="months.length" class="px-4 pb-4 sm:px-5" />
      </AppCard>
      <AppCard v-if="rules.length > 0" :title="words.page.rules" :subtitle="words.page.rulesSubtitle" data-testid="spending-category-rules">
        <ul class="flex flex-col py-2">
          <ListRow v-for="rule in rules" :key="rule.id" :title="rule.test" class="border-t border-default first:border-t-0" data-testid="spending-category-rule" />
        </ul>
        <div class="px-4 pt-1 pb-4 sm:px-5">
          <UButton
            :to="rulesIntoCategoryLink(category)"
            :label="words.page.allRules"
            trailing-icon="i-lucide-arrow-right"
            color="neutral"
            variant="link"
            class="px-0"
            data-testid="spending-category-all-rules"
          />
        </div>
      </AppCard>
      <EmptyState v-if="lines.length === 0" icon="i-lucide-receipt" :title="words.page.noEntries" data-testid="spending-category-no-entries" />
      <EntriesCard v-else :lines="lines" :title="words.page.entries" data-testid="spending-category-entries" />
    </template>
    <template #dialogs>
      <LimitDialog v-if="state.workbook !== null" v-model:open="changingLimit" :category="category" :month="current" :current="current" />
    </template>
  </DetailsPage>
</template>
