<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'

import ChangeCategoryDialog from './ChangeCategoryDialog.vue'
import SeenInSpending from './SeenInSpending.vue'
import SplitDialog from './SplitDialog.vue'
import { transactionFacts } from './transactionFacts'
import { COMPANY_TRANSACTIONS_ROUTE, categoryLink, transactionNamed } from './transactionsLinks'
import { words } from './words'
import { isLinkedElsewhere, linkedElsewhere } from '../application/spendingSightings'
import { useFilteredLedger } from '../application/useFilteredLedger'
import { categoryChangeOf, filedInOneCategory } from '../domain/categoryChange'
import { bookedRowOf, listedOwnerPart, listedRows, partPlace } from '../domain/listedRows'
import type { ListedRow } from '../domain/listedRows'
import { shownShareTarget } from '../domain/ownerShareChange'
import type { ShareTarget } from '../../owner-share/domain/ownerShare'
import { ownerPartOrigin } from '../../owner-share/domain/ownerParts'
import OwnerShareDialog from '../../owner-share/presentation/OwnerShareDialog.vue'
import { labelLink } from '../../sorting/presentation/sortingLinks'
import { useDisplayNames } from '../../workbook/application/useDisplayNames'
import { useWorkbook } from '../../workbook/application/workbookStore'
import { needsReview } from '../../workbook/domain/needsReview'
import { itemIdOfRow, rowFiledAs, rowItemsOf } from '../../workbook/domain/splits'
import type { Transaction } from '../../workbook/domain/workbook'
import type { Label } from '../../../../shared/categorising/domain/labels'
import { formatMoney } from '../../../../shared/money/moneyFormat'
import { plural } from '../../../../shared/text/translation'
import AppCard from '../../../../shared/ui/AppCard.vue'
import DashboardGrid from '../../../../shared/ui/DashboardGrid.vue'
import DetailsPage from '../../../../shared/ui/DetailsPage.vue'
import type { DetailsState } from '../../../../shared/ui/DetailsPage.vue'
import DrillLink from '../../../../shared/ui/DrillLink.vue'
import FactGrid from '../../../../shared/ui/FactGrid.vue'
import KpiTile from '../../../../shared/ui/KpiTile.vue'
import ListRow from '../../../../shared/ui/ListRow.vue'
import MoneyText from '../../../../shared/ui/MoneyText.vue'
import { useHeldRecord } from '../../../../shared/ui/detailsPage'

/**
 * One bank row: its amount as the bank booked it, what Company knows of it with the records it names each opening its page or
 * its rows, and the parts of a split or shared row. Change category, Split and Owner share open their dialogs from here.
 */
const { state } = useWorkbook()
const ledger = useFilteredLedger()
const names = useDisplayNames()
const route = useRoute()

const splitOpen = ref(false)
const changeOpen = ref(false)
const shareOpen = ref(false)

const { record: row } = useHeldRecord(
  () => (state.workbook === null ? null : transactionNamed(state.workbook.transactions, route.query.transaction)),
  () => splitOpen.value || changeOpen.value || shareOpen.value,
)
const pageState = computed((): DetailsState => (state.workbook === null ? (state.status === 'error' ? 'failed' : 'opening') : row.value === null ? 'missing' : 'found'))
const back = { to: COMPANY_TRANSACTIONS_ROUTE, label: words.page.allTransactions }
const missing = { title: words.page.transaction, line: words.page.missing, description: words.page.missingHelp, icon: 'i-lucide-search-x' }

/** The row as Transactions lists it: itself, or its parts where a split or an owner share counts it as parts. */
const listed = computed((): readonly ListedRow[] => {
  const shown = row.value
  return shown === null || ledger.value === null
    ? []
    : listedRows(
        ledger.value.workbook.transactions.filter((counted) => counted.id === shown.id),
        [],
      )
})
const split = computed(() => listed.value.some((part) => part.kind === 'bank' && part.split !== undefined))
const parts = computed(() => (listed.value.length > 1 ? listed.value : []))

const title = computed(() => row.value?.counterparty || words.noCounterparty)
const description = computed(() => {
  const shown = row.value
  if (shown === null) return ''
  const kind = words.page.kinds[shown.amount < 0 ? 'out' : 'in']
  return needsReview(shown) ? `${kind} · ${words.page.waits}` : kind
})
const facts = computed(() => (state.workbook === null || ledger.value === null || row.value === null ? [] : transactionFacts(state.workbook, ledger.value.booked, row.value, split.value, names.value)))
const seen = computed(() => row.value !== null && isLinkedElsewhere(linkedElsewhere(), row.value))

/** The row whose category Change category files: the row as listed, or a split row's parts filed as one when they are all in one category. */
const filing = computed((): Transaction | null => {
  const workbook = state.workbook
  const first = listed.value[0]
  if (workbook === null || row.value === null || first === undefined || first.kind !== 'bank') return null
  const change = categoryChangeOf(first)
  if (change === 'ledger') return first.ownerPart?.whole ?? first
  if (change !== 'split') return null
  const items = rowItemsOf(workbook.splits)(row.value)
  return filedInOneCategory(items) ? rowFiledAs(row.value, items) : null
})

function shareTargetOf(row: ListedRow): ShareTarget | null {
  return shownShareTarget(row, ledger.value?.workbook.settings.ownerPayModule === true)
}

const wholeShare = computed(() => {
  const first = listed.value[0]
  return split.value || first === undefined ? null : shareTargetOf(first)
})

const sharing = ref<{ readonly target: ShareTarget; readonly row: ListedRow } | null>(null)

function setOwnerShare(listedRow: ListedRow): void {
  const target = shareTargetOf(listedRow)
  if (target === null) return
  sharing.value = { target, row: bookedRowOf(listedRow) }
  shareOpen.value = true
}

/** How a part is named: its place among the parts, with a split part's note or the share an owner's part takes. */
function partCaption(part: ListedRow): string {
  const note = part.kind === 'bank' ? (part.split?.note ?? '') : ''
  const origin = ownerPartOrigin(listedOwnerPart(part), names.value.category, (amount) => formatMoney(amount))
  return [note, origin ?? ''].filter((said) => said !== '').join(' · ')
}

/** The labels a part carries, each opening its page. */
function partLabels(part: ListedRow): readonly Label[] {
  const workbook = state.workbook
  if (workbook === null || part.kind !== 'bank') return []
  return (workbook.itemLabels.get(itemIdOfRow(part)) ?? []).flatMap((id) => workbook.labels.filter((label) => label.id === id))
}

/** Whether a part is the owner's share of a split part, which sits under that part as Transactions lists it. */
function underSplitPart(part: ListedRow): boolean {
  const owner = listedOwnerPart(part)
  return split.value && owner !== undefined && owner.side !== 'business'
}

/** A part's line: its place among the split's parts or the shared row's, or for an owner's share of a split part what that share is. */
function partTitle(part: ListedRow): string {
  if (underSplitPart(part)) return ownerPartOrigin(listedOwnerPart(part), names.value.category, (amount) => formatMoney(amount)) ?? names.value.category(part.category)
  const place = partPlace(part)
  return place === null ? names.value.category(part.category) : words.part(place.number, place.count)
}

const partsSubtitle = computed(() => {
  const shown = row.value
  const first = listed.value[0]
  const count = first?.kind === 'bank' ? (first.split?.count ?? 0) : 0
  if (split.value) return plural(words.splitInParts(count), count)
  return shown === null || shown.ownerShare === null ? '' : words.sharedWithOwner(shown.ownerShare)
})
</script>

<template>
  <DetailsPage :back="back" :state="pageState" :title="title" :description="description" :missing="missing" class="max-w-measure" data-testid="company-transaction-page">
    <template #actions>
      <UButton v-if="filing !== null" :label="words.changeCategory" icon="i-lucide-tag" color="neutral" variant="outline" data-testid="change-category-row" @click="changeOpen = true" />
      <UButton
        v-if="row !== null && row.amount !== 0"
        :label="split ? words.review.item.editSplit : words.split"
        icon="i-lucide-split"
        color="neutral"
        variant="outline"
        :data-testid="split ? 'edit-split' : 'split-row'"
        @click="splitOpen = true"
      />
      <UButton
        v-if="wholeShare !== null && listed[0] !== undefined"
        :label="words.ownerShare"
        icon="i-lucide-hand-coins"
        color="neutral"
        variant="outline"
        data-testid="owner-share-row"
        @click="setOwnerShare(listed[0])"
      />
    </template>
    <template v-if="row !== null">
      <DashboardGrid layout="tiles">
        <KpiTile
          :label="words.page.amount"
          :value="formatMoney(row.amount, 'always')"
          :caption="row.signals.instructedCurrency === '' ? '' : words.page.orderedIn(row.signals.instructedCurrency)"
          :to="null"
          data-testid="company-transaction-amount"
        >
          <template #value><MoneyText :cents="row.amount" tone="flow" :data-amount="row.amount" /></template>
        </KpiTile>
      </DashboardGrid>
      <AppCard :title="words.page.details" data-testid="company-transaction-details">
        <div class="flex flex-col gap-3 px-4 pt-3 pb-4 sm:px-5">
          <FactGrid :facts="facts" text />
          <SeenInSpending v-if="seen" />
        </div>
      </AppCard>
      <AppCard v-if="parts.length > 0" :title="words.page.parts" :subtitle="partsSubtitle" data-testid="company-transaction-parts">
        <ul class="near-figures divide-y divide-default">
          <ListRow v-for="part in parts" :key="part.key" :title="partTitle(part)" :nested="underSplitPart(part)" data-testid="company-transaction-part">
            <template #amount><MoneyText :cents="part.amount" tone="flow" /></template>
            <template #details>
              <span class="type-caption">
                <!-- On a phone the link is 44 px tall, and the margin keeps the caption's line its text's height. -->
                <DrillLink v-if="part.category !== ''" :to="categoryLink(part.category)" marked class="text-highlighted max-sm:-my-3.5">{{ names.category(part.category) }}</DrillLink>
                <template v-else>{{ words.noCategory }}</template>
                <template v-if="!underSplitPart(part) && partCaption(part) !== ''"> · {{ partCaption(part) }}</template>
              </span>
              <span v-if="partLabels(part).length > 0" class="type-caption">
                <template v-for="(label, place) in partLabels(part)" :key="label.id">
                  <template v-if="place > 0">, </template>
                  <DrillLink :to="labelLink(label)" marked class="max-sm:-my-3.5">{{ label.name }}</DrillLink>
                </template>
              </span>
              <UButton
                v-if="split && !underSplitPart(part) && shareTargetOf(part) !== null"
                :label="words.ownerShare"
                icon="i-lucide-hand-coins"
                color="neutral"
                variant="link"
                class="inline-target self-start px-0"
                :aria-label="words.ownerShareOf(words.partName(partPlace(part)?.number ?? 1, row.counterparty))"
                data-testid="owner-share-row"
                @click="setOwnerShare(part)"
              />
            </template>
          </ListRow>
        </ul>
      </AppCard>
    </template>
    <template #dialogs>
      <template v-if="row !== null && ledger !== null">
        <SplitDialog v-model:open="splitOpen" :row="row" :categories="ledger.workbook.categories" />
        <ChangeCategoryDialog v-if="filing !== null" v-model:open="changeOpen" :row="filing" />
        <OwnerShareDialog
          v-if="sharing !== null"
          v-model:open="shareOpen"
          :target="sharing.target"
          :row="{ ...sharing.row, ownerShare: sharing.row.kind === 'bank' ? sharing.row.ownerShare : sharing.row.advance.ownerShare }"
        />
      </template>
    </template>
  </DetailsPage>
</template>
