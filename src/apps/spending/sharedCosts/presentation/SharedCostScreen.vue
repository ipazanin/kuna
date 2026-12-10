<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'

import { sharedCostName } from './sharedCostNames'
import { words } from './words'
import { entriesAndSharedCosts } from '../domain/sharedCostEntries'
import AccountMoneyText from '../../accounts/presentation/AccountMoneyText.vue'
import { sideOf } from '../../categories/domain/rowSide'
import { payeeLinkOf } from '../../entries/presentation/entryFacts'
import { eventMembership } from '../../events/domain/eventMembership'
import {
  addToSharedCostLink,
  categoryLink,
  editSharedCostLink,
  entryLink,
  eventLink,
  labelLink,
  sharedCostNamed,
  SPENDING_TRANSACTIONS_ROUTE,
  transactionsLink,
} from '../../overview/presentation/spendingLinks'
import { waitsForRates } from '../../rates/presentation/waitsForRates'
import { words as rateWords } from '../../rates/presentation/words'
import { words as screenWords } from '../../screenWords'
import { useSpendingBooks } from '../../workbook/application/spendingStore'
import { words as spendingWords } from '../../words'
import { dayLabel } from '../../../../shared/calendar/dayLabel'
import { monthOf } from '../../../../shared/calendar/monthKey'
import { sumAccountMoney } from '../../../../shared/money/accountMoney'
import { formatMoney } from '../../../../shared/money/moneyFormat'
import { useRates } from '../../../../shared/rates/application/pageRates'
import { everydayRates } from '../../../../shared/rates/domain/ratesState'
import { plural } from '../../../../shared/text/translation'
import AppCard from '../../../../shared/ui/AppCard.vue'
import DashboardGrid from '../../../../shared/ui/DashboardGrid.vue'
import DetailsPage from '../../../../shared/ui/DetailsPage.vue'
import FactGrid from '../../../../shared/ui/FactGrid.vue'
import type { Fact } from '../../../../shared/ui/FactGrid.vue'
import KpiTile from '../../../../shared/ui/KpiTile.vue'
import ListRow from '../../../../shared/ui/ListRow.vue'
import MoneyText from '../../../../shared/ui/MoneyText.vue'
import { detailsStateOf } from '../../../../shared/ui/detailsPage'

/**
 * One shared cost: what it counts and under which category, its day, who it counts under, its labels, event, whether it is settled
 * and its note, and each of its entries with what it brings to it, each opening the entry's page. Add entries opens Entries of its
 * month picking entries to join it, and Edit opens its edit page.
 */
const { state } = useSpendingBooks()
const rates = useRates()
const route = useRoute()

const sharedCost = computed(() => (state.workbook === null ? null : sharedCostNamed(state.workbook.sharedCosts, route.query.cost)))
const pageState = computed(() => detailsStateOf(state, sharedCost.value !== null))
const back = computed(() => ({ to: sharedCost.value === null ? SPENDING_TRANSACTIONS_ROUTE : transactionsLink(monthOf(sharedCost.value.day)), label: words.page.allEntries }))
const missing = { title: screenWords.sharedCost, line: words.page.missing, description: words.page.missingHelp, icon: 'i-lucide-users' }

const waiting = computed(() => waitsForRates(state.workbook?.accounts ?? [], rates.value))
const category = computed(() => state.workbook?.categories.find((held) => held.id === sharedCost.value?.category) ?? null)
const name = computed(() => (sharedCost.value === null ? '' : sharedCostName(sharedCost.value, state.workbook?.categories ?? [])))

/** The shared cost as Entries lists it, with what it counts and its entries, or null while it holds none. */
const listed = computed(() => {
  const book = state.workbook
  const shown = sharedCost.value
  if (book === null || shown === null) return null
  const line = entriesAndSharedCosts(book, everydayRates(rates.value)).find((candidate) => candidate.kind === 'shared-cost' && candidate.entry.sharedCost.id === shown.id)
  return line?.kind === 'shared-cost' ? line.entry : null
})
const euros = computed(() => listed.value?.counted.parts[0]?.euros ?? null)

const members = computed(() =>
  (listed.value?.members ?? []).map(({ row, parts }) => ({
    id: row.transaction.id,
    to: entryLink(row.transaction),
    amount: sumAccountMoney(parts.map((part) => part.amount)),
    currency: row.account.currency,
    line: [dayLabel(row.transaction.date), row.transaction.payee, row.account.name].filter((part) => part !== '').join(' · '),
  })),
)

const plainCount = computed(() => plural(words.row.entries(members.value.length), members.value.length))

const facts = computed((): Fact[] => {
  const book = state.workbook
  const shown = sharedCost.value
  if (book === null || shown === null) return []
  const labels = shown.labels.flatMap((id) => book.labels.filter((label) => label.id === id)).map((label) => ({ text: label.name, to: labelLink(label) }))
  const eventId = eventMembership(book.events)(shown, shown.day, sideOf(category.value))
  const event = book.events.find((candidate) => candidate.id === eventId)
  const payee = shown.payee.trim()
  const payeeLink = payee === '' ? null : payeeLinkOf(book, payee)
  return [
    { label: spendingWords.form.date, value: dayLabel(shown.day) },
    ...(category.value === null ? [] : [{ label: words.dialog.category, value: category.value.name, links: [{ text: category.value.name, to: categoryLink(category.value) }] }]),
    ...(payeeLink === null ? [] : [{ label: words.page.countsUnder, value: payeeLink.text, links: [payeeLink] }]),
    ...(labels.length === 0 ? [] : [{ label: words.page.labels, value: labels.map((label) => label.text).join(', '), links: labels }]),
    ...(event === undefined ? [] : [{ label: words.page.event, value: event.name, links: [{ text: event.name, to: eventLink(event) }] }]),
    ...(shown.settled ? [{ label: words.page.settled, value: words.page.settledYes }] : []),
    ...(shown.note === '' ? [] : [{ label: spendingWords.form.note, value: shown.note, wide: true }]),
  ]
})
</script>

<template>
  <DetailsPage :back="back" :state="pageState" :title="name" :description="category?.name ?? words.dialog.title" :missing="missing" class="max-w-measure" data-testid="spending-shared-cost-page">
    <template v-if="sharedCost !== null" #actions>
      <UButton :to="addToSharedCostLink(sharedCost)" :label="words.join.addEntries" icon="i-lucide-list-plus" color="neutral" variant="outline" data-testid="spending-shared-cost-page-add" />
      <UButton :to="editSharedCostLink(sharedCost)" :label="words.page.edit" icon="i-lucide-pencil" color="neutral" variant="outline" data-testid="spending-shared-cost-page-edit" />
    </template>
    <template v-if="sharedCost !== null">
      <DashboardGrid layout="tiles">
        <KpiTile :label="words.page.counts" :value="euros === null ? words.row.notRated : formatMoney(euros, 'always')" :caption="plainCount" :to="null" data-testid="spending-shared-cost-counts">
          <template #value>
            <span v-if="waiting" class="block type-body font-normal">{{ rateWords.loading }}</span>
            <span v-else-if="euros === null" class="block type-body font-normal">{{ words.row.notRated }}</span>
            <MoneyText v-else :cents="euros" tone="flow" :data-amount="euros" />
          </template>
        </KpiTile>
      </DashboardGrid>
      <AppCard :title="words.page.details" data-testid="spending-shared-cost-details">
        <FactGrid :facts="facts" text class="px-4 pt-3 pb-4 sm:px-5" />
      </AppCard>
      <AppCard v-if="members.length > 0" :title="words.dialog.entries" :subtitle="words.page.entriesLine" data-testid="spending-shared-cost-entries">
        <ul class="near-figures flex flex-col py-2">
          <ListRow v-for="member in members" :key="member.id" :title="member.line" :to="member.to" class="border-t border-default first:border-t-0" data-testid="spending-shared-cost-entry">
            <template #amount><AccountMoneyText :cents="member.amount" :currency="member.currency" tone="flow" /></template>
          </ListRow>
        </ul>
      </AppCard>
    </template>
  </DetailsPage>
</template>
