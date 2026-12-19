<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'

import { dayLabel } from '../../../../../shared/calendar/dayLabel'
import { formatMoney } from '../../../../../shared/money/moneyFormat'
import AppCard from '../../../../../shared/ui/AppCard.vue'
import DashboardGrid from '../../../../../shared/ui/DashboardGrid.vue'
import DetailsPage from '../../../../../shared/ui/DetailsPage.vue'
import EmptyState from '../../../../../shared/ui/EmptyState.vue'
import FactGrid from '../../../../../shared/ui/FactGrid.vue'
import type { Fact } from '../../../../../shared/ui/FactGrid.vue'
import KpiTile from '../../../../../shared/ui/KpiTile.vue'
import ListRow from '../../../../../shared/ui/ListRow.vue'
import MoneyText from '../../../../../shared/ui/MoneyText.vue'
import NoteLine from '../../../../../shared/ui/NoteLine.vue'
import { detailsStateOf } from '../../../../../shared/ui/detailsPage'
import { categoryLink, labelLink } from '../../../sorting/presentation/sortingLinks'
import { useBookedWorkbook } from '../../../transactions/application/useBookedWorkbook'
import { transactionLink } from '../../../transactions/presentation/transactionsLinks'
import { offersOwnerShare } from '../../../owner-share/domain/ownerShare'
import { words as shareWords } from '../../../owner-share/presentation/words'
import { useDisplayNames } from '../../../workbook/application/useDisplayNames'
import { useWorkbook } from '../../../workbook/application/workbookStore'
import { hrDooWorkbook } from '../domain/hrDooPart'
import { ownerAdvances } from '../domain/ownerAdvances'
import { tripCostsPaidAsAdvances } from '../domain/trips/tripAdvanceMatches'
import { advanceName } from './advanceName'
import { OWED_LINK, advanceIdNamed, editAdvanceLink } from './ownerLinks'
import { tripLink } from './trips/tripLinks'
import { tripLabel } from './trips/tripsView'
import { words } from './words'

/**
 * One cost the owner paid privately, over the whole ledger: what of it is still owed, its day, category, owner share where the cost
 * takes one, status and labels, a travel order that pays the same cost back, and the reimbursements that paid it back, each opening
 * its bank row's page. Edit opens its edit page.
 */
const { state } = useWorkbook()
const booked = useBookedWorkbook()
const names = useDisplayNames()
const route = useRoute()

const id = computed(() => advanceIdNamed(route.query.advance))
const shown = computed(() => {
  if (booked.value === null || id.value === null) return null
  const books = hrDooWorkbook(booked.value)
  const line = ownerAdvances(books.ownerAdvances, books.transactions, books.categories, books.repaidBy).advances.find((candidate) => candidate.advance.id === id.value)
  if (line === undefined) return null
  const trips = tripCostsPaidAsAdvances(books.trips, books.ownerAdvances, books.director).filter((match) => match.advance.id === id.value)
  const labels = (line.advance.labels ?? []).flatMap((label) => books.labels.filter((candidate) => candidate.id === label))
  const bucket = books.categories.find((candidate) => candidate.slug === line.advance.category)?.bucket
  const sharing = offersOwnerShare(bucket, books.settings.ownerPayModule === true)
  return { line, labels, sharing, trips: [...new Map(trips.map((match) => [match.trip.id, match.trip] as const)).values()] }
})
const pageState = computed(() => detailsStateOf(state, shown.value !== null))
const back = { to: OWED_LINK, label: words.advancePage.allAdvances }
const missing = { title: words.advancePage.advance, line: words.advancePage.missing, description: words.advancePage.missingHelp, icon: 'i-lucide-receipt' }

const title = computed(() => {
  const advance = shown.value?.line.advance
  return advance === undefined ? '' : advanceName(advance, names.value)
})

const outcome = computed(() => {
  const line = shown.value?.line
  if (line === undefined) return ''
  if (line.status === 'open') return words.advancePage.stillOwed(formatMoney(line.remaining))
  return line.repaidOn === null ? '' : words.advanceList.reimbursedOn(dayLabel(line.repaidOn))
})

const facts = computed((): Fact[] => {
  if (shown.value === null) return []
  const { line, labels, sharing } = shown.value
  const category = names.value.category(line.advance.category)
  return [
    { label: words.advancePage.paidOn, value: dayLabel(line.advance.date) },
    { label: words.advancePage.category, value: category, links: [{ text: category, to: categoryLink(line.advance.category) }] },
    ...(sharing ? [{ label: shareWords.shareField.share, value: shareWords.shareInWords(line.advance.ownerShare) }] : []),
    { label: words.advancePage.status, value: line.status === 'open' ? words.advanceList.owedToOwner : words.advanceList.reimbursed },
    ...(labels.length === 0
      ? []
      : [{ label: words.advancePage.labels, value: labels.map((label) => label.name).join(', '), links: labels.map((label) => ({ text: label.name, to: labelLink(label) })) }]),
  ]
})
</script>

<template>
  <DetailsPage :back="back" :state="pageState" :title="title" :description="words.advancePage.advance" :missing="missing" class="max-w-measure" data-testid="advance-page">
    <template v-if="shown !== null" #actions>
      <UButton :to="editAdvanceLink(shown.line.advance)" :label="words.advancePage.edit" icon="i-lucide-pencil" color="neutral" variant="outline" data-testid="advance-page-edit" />
    </template>
    <template v-if="shown !== null">
      <DashboardGrid layout="tiles">
        <KpiTile :label="words.advancePage.paid" :value="formatMoney(shown.line.advance.amount)" :caption="outcome" :to="null" data-testid="advance-amount">
          <template #value><MoneyText :cents="shown.line.advance.amount" /></template>
        </KpiTile>
      </DashboardGrid>
      <NoteLine v-for="trip in shown.trips" :key="trip.id" tone="warning" data-testid="advance-page-on-trip">
        {{ words.advancePage.onTrip(tripLabel(trip)) }}
        <RouterLink :to="tripLink(trip.id)" class="quiet-link">{{ words.advancePage.openTrip(tripLabel(trip)) }}</RouterLink>
      </NoteLine>
      <AppCard :title="words.advancePage.details" data-testid="advance-details">
        <FactGrid :facts="facts" text class="px-4 pt-3 pb-4 sm:px-5" />
      </AppCard>
      <AppCard :title="words.advancePage.reimbursements" :subtitle="words.advancePage.reimbursementsSubtitle" data-testid="advance-reimbursements">
        <EmptyState v-if="shown.line.repayments.length === 0" line :title="words.advancePage.notReimbursed" />
        <ul v-else class="row-list near-figures flex flex-col py-2">
          <li v-for="(share, place) in shown.line.repayments" :key="place" class="border-t border-default first:border-t-0">
            <ListRow :to="transactionLink(share.payment)" :title="dayLabel(share.repaidOn)" :caption="share.payment.description || share.payment.counterparty" data-testid="advance-reimbursement-open">
              <template #amount><MoneyText :cents="share.applied" /></template>
            </ListRow>
          </li>
        </ul>
      </AppCard>
    </template>
  </DetailsPage>
</template>
