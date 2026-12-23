<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'

import { dayLabel } from '../../../../shared/calendar/dayLabel'
import { monthLabel } from '../../../../shared/calendar/monthLabel'
import { ZERO, negateMoney } from '../../../../shared/money/money'
import { formatCount, formatMoney } from '../../../../shared/money/moneyFormat'
import { groupedIban } from '../../../../shared/text/iban'
import AppCard from '../../../../shared/ui/AppCard.vue'
import DashboardGrid from '../../../../shared/ui/DashboardGrid.vue'
import DetailsPage from '../../../../shared/ui/DetailsPage.vue'
import FactGrid from '../../../../shared/ui/FactGrid.vue'
import type { Fact } from '../../../../shared/ui/FactGrid.vue'
import FigureTable from '../../../../shared/ui/FigureTable.vue'
import KpiTile from '../../../../shared/ui/KpiTile.vue'
import ListRow from '../../../../shared/ui/ListRow.vue'
import MoneyText from '../../../../shared/ui/MoneyText.vue'
import ShowAllButton, { FIRST_SHOWN } from '../../../../shared/ui/ShowAllButton.vue'
import { detailsStateOf } from '../../../../shared/ui/detailsPage'
import { DEFAULT_FILTERS } from '../../filters/domain/filterState'
import { installedPack } from '../../packs/packContribution'
import { categoryLink } from '../../sorting/presentation/sortingLinks'
import { countedLedger } from '../../transactions/domain/countedLedger'
import { listedRows } from '../../transactions/domain/listedRows'
import type { ListedRow } from '../../transactions/domain/listedRows'
import LedgerRowsCard from '../../transactions/presentation/LedgerRowsCard.vue'
import { COMPANY_TRANSACTIONS_ROUTE } from '../../transactions/presentation/transactionsLinks'
import { words as transactionWords } from '../../transactions/presentation/words'
import { useDisplayNames } from '../../workbook/application/useDisplayNames'
import { useWorkbook } from '../../workbook/application/workbookStore'
import { counterpartyFigures, rowsWithCounterparty } from '../domain/counterpartyFigures'
import { counterpartyReadingOf } from '../domain/counterpartyIdentity'
import { counterpartyKeyNamed, editCounterpartyLink } from './counterpartyLinks'
import { words } from './words'

/**
 * One counterparty over every month: what came in from it and went out to it, in all and by month, its IBANs and other spellings,
 * the categories its rows are filed under, each opening its page, and its rows newest first, each opening the bank row's page.
 * Edit opens its edit page, which merges it with others.
 */
const { state } = useWorkbook()
const names = useDisplayNames()
const route = useRoute()

const key = computed(() => counterpartyKeyNamed(route.query.counterparty))
const ledger = computed(() => (state.workbook === null ? null : countedLedger(state.workbook, DEFAULT_FILTERS, installedPack().vatOnPrivateShare)))
const reading = computed(() => (state.workbook === null ? null : counterpartyReadingOf(state.workbook)))
const figures = computed(() =>
  state.workbook === null || reading.value === null || key.value === null
    ? null
    : counterpartyFigures(state.workbook.transactions, ledger.value?.workbook.transactions ?? [], key.value, reading.value),
)
const pageState = computed(() => detailsStateOf(state, figures.value !== null))
const back = { to: COMPANY_TRANSACTIONS_ROUTE, label: words.page.allTransactions }
const missing = { title: words.page.counterparty, line: words.page.missing, description: words.page.missingHelp, icon: 'i-lucide-search-x' }

const facts = computed((): Fact[] => {
  const shown = figures.value
  if (shown === null) return []
  return [
    { label: words.page.rowCount, value: formatCount(shown.rowCount) },
    ...(shown.firstDay === shown.lastDay ? [] : [{ label: words.page.first, value: dayLabel(shown.firstDay) }]),
    { label: words.page.newest, value: dayLabel(shown.lastDay) },
    ...(shown.ibans.length === 0 ? [] : [{ label: shown.ibans.length === 1 ? words.page.iban : words.page.ibans, value: shown.ibans.map(groupedIban).join('\n'), wide: true }]),
    ...(shown.otherSpellings.length === 0 ? [] : [{ label: words.page.otherSpellings, value: shown.otherSpellings.join('\n'), wide: true }]),
    ...(shown.note === '' ? [] : [{ label: words.page.note, value: shown.note, wide: true }]),
  ]
})

const months = computed(() => figures.value?.months ?? [])
const monthsExpanded = ref(false)
const listedMonths = computed(() => (monthsExpanded.value ? months.value : months.value.slice(0, FIRST_SHOWN)))

const categories = computed(() =>
  (figures.value?.categories ?? []).map((part) => ({
    key: part.category,
    title: part.category === '' ? transactionWords.noCategory : names.value.category(part.category),
    amount: part.amount,
    to: part.category === '' ? null : categoryLink(part.category),
  })),
)

const rows = computed(() =>
  ledger.value === null || reading.value === null || key.value === null ? [] : listedRows(rowsWithCounterparty(ledger.value.workbook.transactions, key.value, reading.value), []),
)

function rowTitle(listed: ListedRow): string {
  return listed.category === '' ? transactionWords.noCategory : names.value.category(listed.category)
}
</script>

<template>
  <DetailsPage
    :back="back"
    :state="pageState"
    :title="figures?.name || transactionWords.noCounterparty"
    :description="words.page.counterparty"
    :missing="missing"
    class="max-w-measure"
    data-testid="company-counterparty-page"
  >
    <template #actions>
      <UButton
        v-if="figures !== null && key !== null"
        :to="editCounterpartyLink(key)"
        :label="words.page.edit"
        icon="i-lucide-pencil"
        color="neutral"
        variant="outline"
        data-testid="company-counterparty-edit"
      />
    </template>
    <template v-if="figures !== null">
      <DashboardGrid layout="tiles">
        <KpiTile v-if="figures.moneyIn !== ZERO" :label="words.page.moneyIn" :value="formatMoney(figures.moneyIn, 'always')" :to="null" data-testid="company-counterparty-in">
          <template #value><MoneyText :cents="figures.moneyIn" tone="flow" :data-amount="figures.moneyIn" /></template>
        </KpiTile>
        <KpiTile v-if="figures.moneyOut !== ZERO" :label="words.page.moneyOut" :value="formatMoney(negateMoney(figures.moneyOut), 'always')" :to="null" data-testid="company-counterparty-out">
          <template #value><MoneyText :cents="negateMoney(figures.moneyOut)" tone="flow" :data-amount="figures.moneyOut" /></template>
        </KpiTile>
      </DashboardGrid>
      <AppCard :title="words.page.details" data-testid="company-counterparty-details">
        <FactGrid :facts="facts" text class="px-4 pb-4 sm:px-5" />
      </AppCard>
      <AppCard v-if="months.length > 1" :title="words.page.byMonth" :subtitle="words.page.newestFirst" data-testid="company-counterparty-months">
        <FigureTable class="px-1 pb-2 sm:px-2">
          <thead>
            <tr>
              <th scope="col" class="text-start">{{ words.page.month }}</th>
              <th v-if="figures.moneyIn !== ZERO" scope="col" class="text-end">{{ words.page.moneyIn }}</th>
              <th v-if="figures.moneyOut !== ZERO" scope="col" class="text-end">{{ words.page.moneyOut }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="month in listedMonths" :key="month.month" data-testid="company-counterparty-month">
              <th scope="row" class="text-start font-normal">{{ monthLabel(month.month) }}</th>
              <td v-if="figures.moneyIn !== ZERO" class="text-end"><MoneyText v-if="month.moneyIn !== ZERO" :cents="month.moneyIn" /></td>
              <td v-if="figures.moneyOut !== ZERO" class="text-end"><MoneyText v-if="month.moneyOut !== ZERO" :cents="month.moneyOut" /></td>
            </tr>
          </tbody>
        </FigureTable>
        <ShowAllButton v-if="months.length > FIRST_SHOWN" v-model:expanded="monthsExpanded" :total="months.length" class="px-4 pb-4 sm:px-5" />
      </AppCard>
      <AppCard :title="words.page.byCategory" :subtitle="words.page.byCategorySubtitle" data-testid="company-counterparty-categories">
        <ul class="row-list near-figures flex flex-col pb-2">
          <li v-for="category in categories" :key="category.key" class="border-t border-default first:border-t-0">
            <ListRow v-bind="category.to === null ? { as: 'div' as const } : { to: category.to }" :title="category.title" data-testid="company-counterparty-category">
              <template #amount><MoneyText :cents="category.amount" tone="flow" :data-amount="category.amount" /></template>
            </ListRow>
          </li>
        </ul>
      </AppCard>
      <LedgerRowsCard
        :rows="rows"
        :title="words.page.rows"
        :subtitle="words.page.newestFirst"
        :row-title="rowTitle"
        :caption="(row) => dayLabel(row.date)"
        row-test-id="company-counterparty-row-open"
        data-testid="company-counterparty-rows"
      />
    </template>
  </DetailsPage>
</template>
