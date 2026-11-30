<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue'
import { useRoute } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'

import EventDialog from './EventDialog.vue'
import { eventCaption } from './eventCaption'
import { words } from './words'
import { eventEntryLines } from '../domain/eventMembership'
import { eventLength } from '../domain/events'
import { eventSplit } from '../domain/eventTotals'
import { countedRows } from '../../analytics/domain/countedRow'
import { groupLines } from '../../analytics/presentation/groupLines'
import { words as analyticsWords } from '../../analytics/presentation/words'
import EntryList from '../../entries/presentation/EntryList.vue'
import { words as entryWords } from '../../entries/presentation/words'
import { eventNamed, SPENDING_EVENTS_ROUTE } from '../../overview/presentation/spendingLinks'
import { payeesRanked } from '../../payees/domain/payeeTotals'
import RankedPayeesCard from '../../payees/presentation/RankedPayeesCard.vue'
import { unratedNote } from '../../rates/presentation/unratedNote'
import { waitsForRates } from '../../rates/presentation/waitsForRates'
import { words as rateWords } from '../../rates/presentation/words'
import ReceiptPhotoPicker from '../../receipts/presentation/ReceiptPhotoPicker.vue'
import { useReceiptRows } from '../../receipts/presentation/useReceiptRows'
import { words as screenWords } from '../../screenWords'
import { entriesAndSharedCosts } from '../../sharedCosts/domain/sharedCostEntries'
import SharedCostDialog from '../../sharedCosts/presentation/SharedCostDialog.vue'
import { sharedCostHomes } from '../../sharedCosts/presentation/sharedCostNames'
import { useSpendingBooks } from '../../workbook/application/spendingStore'
import type { SharedCost } from '../../workbook/domain/sharedCost'
import { assistKeyKept } from '../../../../shared/ai/presentation/aiProvider'
import { today } from '../../../../shared/calendar/civilDate'
import { dayLabel } from '../../../../shared/calendar/dayLabel'
import { negateMoney } from '../../../../shared/money/money'
import { formatCount, formatMoney } from '../../../../shared/money/moneyFormat'
import { useRates } from '../../../../shared/rates/application/pageRates'
import { everydayRates } from '../../../../shared/rates/domain/ratesState'
import { plural } from '../../../../shared/text/translation'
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

/**
 * One event: what it spent, its days and entries, the split by group and by payee from two lines each, each payee opening their page, and its entries
 * newest first, each opening its page. Edit opens the event dialog, whose Delete leaves the page with Undo in its toast.
 */
const { state } = useSpendingBooks()
const rates = useRates()
const route = useRoute()

const editing = ref(false)
/** The event shown, held while its dialog is open so a Delete leaves without a not-found state between. */
const { record: event, leave } = useHeldRecord(
  () => (state.workbook === null ? null : eventNamed(state.workbook.events, route.query.event)),
  () => editing.value,
)
const pageState = computed((): DetailsState => (state.workbook === null ? (state.status === 'error' ? 'failed' : 'opening') : event.value === null ? 'missing' : 'found'))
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
const groups = computed(() => (split.value === null ? [] : groupLines(split.value.totals.groups, categories.value)))

const lines = computed(() => {
  const book = state.workbook
  const shown = event.value
  if (book === null || shown === null) return []
  return eventEntryLines(entriesAndSharedCosts(book, everydayRates(rates.value)), book.events, shown.id, book.categories)
})
const expanded = ref(false)
const listed = computed(() => (expanded.value ? lines.value : lines.value.slice(0, FIRST_SHOWN)))
const homes = computed(() => sharedCostHomes(state.workbook))

const sharedCostOpen = ref(false)
const openedSharedCost = ref<SharedCost | null>(null)
const takesReceipt = useReceiptRows()
const receiptPicker = useTemplateRef('receiptPicker')

function openSharedCost(picked: SharedCost): void {
  openedSharedCost.value = picked
  sharedCostOpen.value = true
}
</script>

<template>
  <DetailsPage :back="back" :state="pageState" :title="event?.name ?? ''" :description="description" :missing="missing" class="max-w-measure" data-testid="spending-event-page">
    <template #actions>
      <UButton :label="words.page.edit" icon="i-lucide-pencil" color="neutral" variant="outline" data-testid="spending-event-edit" @click="editing = true" />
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
      <AppCard v-if="groups.length > 1" :title="words.page.byGroup" :subtitle="waiting ? rateWords.loading : undefined" data-testid="spending-event-groups">
        <ul class="near-figures flex flex-col py-2">
          <ListRow v-for="group in groups" :key="group.id" :title="group.name" class="border-t border-default first:border-t-0" data-testid="spending-event-group">
            <template #lead>
              <span class="size-2.5 rounded-full" :style="{ background: group.colour }" aria-hidden="true" />
            </template>
            <template #amount>
              <MoneyText :cents="group.spent" :data-amount="group.spent" />
            </template>
          </ListRow>
        </ul>
      </AppCard>
      <RankedPayeesCard v-if="splitsByPayee" :totals="split.payees" side="paid" period="all" :title="words.page.byPayee" :subtitle="waiting ? rateWords.loading : null" />
      <EmptyState v-if="lines.length === 0" icon="i-lucide-receipt" :title="words.page.noEntries" data-testid="spending-event-no-entries" />
      <AppCard v-else :title="words.page.entries" :subtitle="entryWords.newestFirst" data-testid="spending-event-entries">
        <EntryList
          :lines="listed"
          :categories="state.workbook.categories"
          :labels="state.workbook.labels"
          :homes="homes"
          heading="h3"
          :takes-receipt="takesReceipt"
          @open-shared-cost="openSharedCost"
          @receipt="receiptPicker?.take($event)"
        />
        <ShowAllButton v-if="lines.length > FIRST_SHOWN" v-model:expanded="expanded" :total="lines.length" class="px-4 pb-4 sm:px-5" />
      </AppCard>
    </template>
    <template #dialogs>
      <EventDialog v-if="state.workbook !== null" v-model:open="editing" :event="event" @deleted="leave(back.to)" />
      <SharedCostDialog v-if="state.workbook !== null" v-model:open="sharedCostOpen" :shared-cost="openedSharedCost" :rows="[]" />
      <ReceiptPhotoPicker v-if="assistKeyKept" ref="receiptPicker" />
    </template>
  </DetailsPage>
</template>
