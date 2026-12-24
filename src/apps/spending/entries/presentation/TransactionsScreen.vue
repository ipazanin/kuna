<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import UAlert from '@nuxt/ui/components/Alert.vue'
import UButton from '@nuxt/ui/components/Button.vue'

import EntryFilters from './EntryFilters.vue'
import EntryList from './EntryList.vue'
import FilterTotals from './FilterTotals.vue'
import { useEntryFilters } from './useEntryFilters'
import { words } from './words'
import { words as accountWords } from '../../accounts/presentation/words'
import { newEntryLink, newSharedCostLink, sharedCostLink, sharedCostNamed, SPENDING_ACCOUNTS_ROUTE, SPENDING_REVIEW_TAB } from '../../overview/presentation/spendingLinks'
import EventPicker from './EventPicker.vue'
import LabelPicker from './LabelPicker.vue'
import SelectionBar from '../../../../shared/ui/SelectionBar.vue'
import QuickAddCard from '../../shortcuts/presentation/QuickAddCard.vue'
import { isBeforeItems } from '../../workbook/domain/beforeItems'
import { takesNewRowsByHand } from '../../workbook/domain/account'
import { entriesAndSharedCosts } from '../../sharedCosts/domain/sharedCostEntries'
import SharedCostJoinDialog from '../../sharedCosts/presentation/SharedCostJoinDialog.vue'
import { sharedCostHomes } from '../../sharedCosts/presentation/sharedCostNames'
import { useSharedCostJoin } from '../../sharedCosts/presentation/useSharedCostJoin'
import { words as sharedCostWords } from '../../sharedCosts/presentation/words'
import { usePhoneLayout } from '../../../../shared/layout/viewport'
import { roomAtLeast } from '../../../../shared/layout/pageRoom'
import { everydayRates } from '../../../../shared/rates/domain/ratesState'
import { useRates } from '../../../../shared/rates/application/pageRates'
import { words as screenWords } from '../../screenWords'
import ReceiptDialog from '../../receipts/presentation/ReceiptDialog.vue'
import ReceiptPhotoPicker from '../../receipts/presentation/ReceiptPhotoPicker.vue'
import { useReceiptRows } from '../../receipts/presentation/useReceiptRows'
import { receiptAccounts } from '../../receipts/domain/receiptMatch'
import { words as receiptWords } from '../../receipts/presentation/words'
import { toReviewCount } from '../../links/application/linkReview'
import ImportPanel from '../../statements/presentation/ImportPanel.vue'
import ReviewPanel from '../../statements/presentation/ReviewPanel.vue'
import { words as statementWords } from '../../statements/presentation/words'
import { useSpendingBooks } from '../../workbook/application/spendingStore'
import type { Transaction } from '../../workbook/domain/transaction'
import { today } from '../../../../shared/calendar/civilDate'
import { assistKeyKept } from '../../../../shared/ai/presentation/aiProvider'
import type { RecordId } from '../../../../shared/storage/domain/recordId'
import AppCard from '../../../../shared/ui/AppCard.vue'
import EmptyState from '../../../../shared/ui/EmptyState.vue'
import PageHeader from '../../../../shared/ui/PageHeader.vue'
import ItemsMoveNotice from '../../workbook/presentation/ItemsMoveNotice.vue'
import MenuButton from '../../../../shared/ui/MenuButton.vue'
import PageTabs from '../../../../shared/ui/PageTabs.vue'
import ScreenSkeleton from '../../../../shared/ui/ScreenSkeleton.vue'
import SearchField from '../../../../shared/ui/SearchField.vue'
import { useAddressSearch } from '../../../../shared/ui/useAddressSearch'
import { leaveDetailsPage } from '../../../../shared/ui/detailsPage'
import { TONE_ICONS } from '../../../../shared/ui/toneText'

/**
 * The entries of a month or of every month by day, newest first, found by account, category, label, event and payee and searched
 * by payee, note, category and amount, each opening the entry's page and, while a key is kept, taking a receipt photo to the chat,
 * with each shared cost and its entries under it, or picked to be labelled, put in an event, made a shared cost or added to one
 * while rows are being selected, with the rows to review and the statement import on tabs of their own. A shared cost's Add entries
 * opens it picking with `?join=`, and the picks join that shared cost and go back to its page.
 */
const { state } = useSpendingBooks()
const route = useRoute()
const router = useRouter()
const rates = useRates()
const filters = useEntryFilters(() => state.workbook)

const accounts = computed(() => state.workbook?.accounts ?? [])
const categories = computed(() => state.workbook?.categories ?? [])
const transactions = computed(() => state.workbook?.transactions ?? [])
const labels = computed(() => state.workbook?.labels ?? [])

/** The entries and shared costs the filters leave, newest first, a shared cost with its entries under it. */
const rows = computed(() => {
  const book = state.workbook
  if (book === null) return []
  const { shows, showsSharedCost } = filters
  return entriesAndSharedCosts(book, everydayRates(rates.value)).filter((line) => (line.kind === 'entry' ? shows(line.row) : showsSharedCost(line.entry)))
})
const homes = computed(() => sharedCostHomes(state.workbook))

/** The entries picked to be labelled or put in an event, or null while a tap opens an entry. A file from before items keeps neither, so it offers its move instead. */
const picked = ref<ReadonlySet<RecordId> | null>(null)
const canLabel = computed(() => state.workbook !== null && !isBeforeItems(state.workbook.stored))
const pickedRows = computed(() => (picked.value === null ? [] : transactions.value.filter((row) => picked.value!.has(row.id))))
const pickerOpen = ref(false)
const phone = usePhoneLayout()
const selectShown = computed(() => canLabel.value && picked.value === null && rows.value.length > 0)
/** Select, which starts picking. From 640 px it ends the filters' line, and on a phone, where the filters sit in a sheet, the search's. */
const selectButton = computed(() => ({
  ...(phone.value ? {} : { label: words.labelling.select }),
  'aria-label': words.labelling.selectHelp,
  icon: 'i-lucide-list-checks',
  size: 'sm' as const,
  color: 'neutral' as const,
  variant: 'outline' as const,
  class: 'shrink-0 sm:ms-auto',
  'data-testid': 'spending-select',
  onClick: () => {
    picked.value = new Set()
  },
}))
const eventPickerOpen = ref(false)
const hasEvents = computed(() => (state.workbook?.events.length ?? 0) > 0)
const joinOpen = ref(false)
const hasSharedCosts = computed(() => (state.workbook?.sharedCosts.length ?? 0) > 0)

/** Whether the page has room for both shared-cost buttons beside Event and Label in Croatian on one line of the selection bar. */
const menuRoom = roomAtLeast(56)
/** Whether the selection bar holds both shared-cost actions in one Shared cost menu, as it does on a phone and where the page has no room for both buttons. */
const sharedCostMenu = computed(() => hasSharedCosts.value && (phone.value || !menuRoom.value))

/** The Shared cost menu, which holds both shared-cost actions under one labelled button. */
const sharedCostChoices = [
  { value: 'make', label: sharedCostWords.make, icon: 'i-lucide-users' },
  { value: 'join', label: sharedCostWords.join.action, icon: 'i-lucide-user-plus' },
] as const

function takeSharedCostChoice(choice: (typeof sharedCostChoices)[number]['value']): void {
  if (choice === 'make') void router.push(newSharedCostLink(pickedRows.value))
  else joinOpen.value = true
}

/** The shared cost the picks join, named by `?join=`, or null while picking ends on Entries. */
const joining = computed(() => (state.workbook === null ? null : sharedCostNamed(state.workbook.sharedCosts, route.query.join)))
const { refusal: joinRefused, join, writes: joinWrites } = useSharedCostJoin(() => pickedRows.value)

watch(
  joining,
  (target) => {
    if (target !== null && picked.value === null) picked.value = new Set()
  },
  { immediate: true },
)

/** Cancel goes back to the shared cost the picks were to join, or ends the picking on Entries. */
function cancelPicking(): void {
  if (joining.value === null) picked.value = null
  else leaveDetailsPage(router, sharedCostLink(joining.value))
}

async function joinPicked(): Promise<void> {
  const target = joining.value
  if (target !== null && (await join(target))) leaveDetailsPage(router, sharedCostLink(target))
}

/** The search over the listed entries, kept in the address. Picks stay through a change of it, so entries found one search after another can be picked together. */
const search = useAddressSearch()

/** A new filter drops the picks, so no entry out of sight stays picked. */
watch(
  [() => filters.month, () => filters.span?.from, () => filters.span?.to, () => filters.account, () => filters.category, () => filters.label, () => filters.event, () => filters.pickedPayee?.key],
  () => {
    if (picked.value !== null) picked.value = new Set()
  },
)

function pick(entry: Transaction): void {
  const current = new Set(picked.value ?? [])
  if (current.has(entry.id)) current.delete(entry.id)
  else current.add(entry.id)
  picked.value = current
}

const tabs = computed(() => [
  { value: 'entries', label: screenWords.entries, icon: 'i-lucide-list' },
  { value: SPENDING_REVIEW_TAB, label: statementWords.tabs.review, icon: 'i-lucide-inbox', count: state.workbook === null ? 0 : toReviewCount(state.workbook, today()) },
  { value: 'import', label: statementWords.tabs.import, icon: 'i-lucide-file-up' },
])

const canAdd = computed(() => accounts.value.some((account) => takesNewRowsByHand(account, today())))
/** Whether the open accounts are all ones the bank fills, so no entry can be typed until one kept by hand is added. */
const allFromBank = computed(() => !canAdd.value && accounts.value.some((candidate) => !candidate.closed))
const canAddReceipt = computed(() => receiptAccounts(accounts.value).length > 0)

const receiptOpen = ref(false)

const receiptPicker = useTemplateRef('receiptPicker')
const takesReceipt = useReceiptRows()

const receiptChoices = [
  { value: 'type', label: words.receipt.typeIn, icon: 'i-lucide-keyboard' },
  { value: 'chat', label: words.receipt.readInChat, icon: 'i-lucide-camera' },
] as const

function addReceipt(way: (typeof receiptChoices)[number]['value']): void {
  if (way === 'type') receiptOpen.value = true
  else receiptPicker.value?.take(null)
}
</script>

<template>
  <section class="flex max-w-measure flex-col gap-6">
    <PageHeader :title="screenWords.entries" :description="allFromBank ? words.allFromBank : ''">
      <template v-if="allFromBank && transactions.length > 0" #actions>
        <UButton :label="accountWords.add" icon="i-lucide-landmark" color="neutral" variant="outline" :to="SPENDING_ACCOUNTS_ROUTE" data-testid="spending-header-go-to-accounts" />
      </template>
      <template v-else-if="canAdd" #actions>
        <template v-if="canAddReceipt && assistKeyKept">
          <MenuButton :label="receiptWords.add" icon="i-lucide-receipt" :choices="receiptChoices" data-testid="spending-add-receipt" @pick="addReceipt" />
        </template>
        <UButton v-else-if="canAddReceipt" :label="receiptWords.add" icon="i-lucide-receipt" color="neutral" variant="outline" data-testid="spending-add-receipt" @click="receiptOpen = true" />
        <UButton :label="words.add" icon="i-lucide-plus" :to="newEntryLink()" data-testid="spending-add-entry" />
      </template>
    </PageHeader>
    <ItemsMoveNotice />
    <ScreenSkeleton v-if="state.workbook === null && state.status !== 'error'" :heading="false" :cards="1" />
    <PageTabs v-else-if="state.workbook !== null" :tabs="tabs" :label="statementWords.tabs.label">
      <template #entries>
        <div class="flex flex-col gap-6">
          <QuickAddCard v-if="picked === null" />
          <EmptyState
            v-if="transactions.length === 0"
            icon="i-lucide-list"
            :title="words.noEntries"
            :description="canAdd ? words.noEntriesDescription : allFromBank ? words.allFromBank : words.needsAccount"
            data-testid="spending-transactions-empty"
          >
            <template #actions>
              <UButton v-if="canAdd" :label="words.add" icon="i-lucide-plus" :to="newEntryLink()" data-testid="spending-add-entry" />
              <UButton v-else :label="accountWords.add" icon="i-lucide-landmark" :to="SPENDING_ACCOUNTS_ROUTE" data-testid="spending-go-to-accounts" />
            </template>
          </EmptyState>
          <SelectionBar v-if="picked !== null && transactions.length > 0" :count="picked.size" @cancel="cancelPicking">
            <UButton
              v-if="joining !== null"
              :label="sharedCostWords.join.here"
              icon="i-lucide-plus"
              :loading="joinWrites.saving(joining.id)"
              :disabled="picked.size === 0 || joinRefused !== null || joinWrites.busy.value || joinWrites.refused.value"
              data-testid="spending-selection-join"
              @click="joinPicked"
            />
            <template v-else>
              <UButton
                v-if="hasEvents"
                :label="words.inEvent.action"
                icon="i-lucide-calendar-range"
                color="neutral"
                variant="outline"
                :disabled="picked.size === 0"
                data-testid="spending-selection-event"
                @click="eventPickerOpen = true"
              />
              <MenuButton
                v-if="sharedCostMenu"
                :label="sharedCostWords.menu"
                icon="i-lucide-users"
                :choices="sharedCostChoices"
                :disabled="picked.size === 0"
                data-testid="spending-selection-shared-cost-menu"
                @pick="takeSharedCostChoice"
              />
              <template v-else>
                <UButton
                  :label="sharedCostWords.make"
                  icon="i-lucide-users"
                  color="neutral"
                  variant="outline"
                  :to="newSharedCostLink(pickedRows)"
                  :disabled="picked.size === 0"
                  data-testid="spending-selection-shared-cost"
                />
                <UButton
                  v-if="hasSharedCosts"
                  :label="sharedCostWords.join.action"
                  icon="i-lucide-user-plus"
                  color="neutral"
                  variant="outline"
                  :disabled="picked.size === 0"
                  data-testid="spending-selection-join-shared-cost"
                  @click="joinOpen = true"
                />
              </template>
              <UButton :label="words.labelling.label" icon="i-lucide-tag" :disabled="picked.size === 0" data-testid="spending-selection-label" @click="pickerOpen = true" />
            </template>
          </SelectionBar>
          <UAlert v-if="joining !== null && joinRefused !== null" color="warning" variant="subtle" :icon="TONE_ICONS.warning" :title="joinRefused" data-testid="spending-selection-join-refused" />
          <AppCard v-if="transactions.length > 0" data-testid="spending-transactions">
            <template #header>
              <div class="flex flex-col gap-3">
                <EntryFilters :filters="filters">
                  <UButton v-if="selectShown && !phone" v-bind="selectButton" />
                </EntryFilters>
                <div v-if="rows.length > 0" class="flex items-center gap-2">
                  <SearchField v-model="search" :label="words.search.label" :placeholder="words.search.placeholder" :short="words.search.short" data-testid="spending-entries-search" />
                  <UButton v-if="selectShown && phone" v-bind="selectButton" />
                </div>
                <FilterTotals :filters="filters" />
              </div>
            </template>
            <EmptyState v-if="rows.length === 0" line :title="words.noMatch" data-testid="spending-transactions-none" />
            <EntryList
              v-else
              :lines="rows"
              :search="search"
              :homes="homes"
              :categories="categories"
              :labels="labels"
              :picked="picked"
              :offers-picking="canLabel"
              :takes-receipt="takesReceipt"
              data-testid="spending-transactions-list"
              @pick="pick"
              @receipt="receiptPicker?.take($event)"
            />
          </AppCard>
        </div>
      </template>
      <template #review>
        <ReviewPanel :takes-receipt="takesReceipt" @receipt="receiptPicker?.take($event)" />
      </template>
      <template #import>
        <ImportPanel />
      </template>
    </PageTabs>
    <ReceiptDialog v-if="state.workbook !== null" v-model:open="receiptOpen" />
    <LabelPicker v-if="state.workbook !== null" v-model:open="pickerOpen" :rows="pickedRows" @done="picked = null" />
    <EventPicker v-if="state.workbook !== null && hasEvents" v-model:open="eventPickerOpen" :rows="pickedRows" @done="picked = null" />
    <SharedCostJoinDialog v-if="state.workbook !== null && hasSharedCosts" v-model:open="joinOpen" :rows="pickedRows" @done="picked = null" />
    <ReceiptPhotoPicker v-if="assistKeyKept" ref="receiptPicker" />
  </section>
</template>
