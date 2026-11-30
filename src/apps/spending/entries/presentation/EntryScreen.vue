<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'

import EntryDialog from './EntryDialog.vue'
import { entryFacts, partNames, partTags } from './entryFacts'
import { otherLeg } from '../domain/transfer'
import { words } from './words'
import AccountMoneyText from '../../accounts/presentation/AccountMoneyText.vue'
import { rowTone } from '../../categories/presentation/amountTone'
import { filedAsBought } from '../../links/domain/linkTarget'
import { LINK_TONE, linkOpenLabel, useLinkLines } from '../../links/presentation/linkLine'
import { words as linkWords } from '../../links/presentation/words'
import { entryLine } from './entryLine'
import { entryNamed, SPENDING_TRANSACTIONS_ROUTE, transactionsLink } from '../../overview/presentation/spendingLinks'
import { euroRowOf } from '../../rates/domain/euroRows'
import { mapLinkOf } from '../../receipts/domain/photoPlace'
import RowLines from '../../receipts/presentation/RowLines.vue'
import { words as receiptWords } from '../../receipts/presentation/words'
import { words as screenWords } from '../../screenWords'
import { sharedCostHomes } from '../../sharedCosts/presentation/sharedCostNames'
import { useSpendingBooks } from '../../workbook/application/spendingStore'
import { hasParts, linksOfItems } from '../../workbook/domain/rowItems'
import { dayLabel } from '../../../../shared/calendar/dayLabel'
import { monthOf } from '../../../../shared/calendar/monthKey'
import { sumAccountMoney } from '../../../../shared/money/accountMoney'
import { EURO } from '../../../../shared/money/currencyCode'
import { formatAccountMoney, formatMoney } from '../../../../shared/money/moneyFormat'
import { useRates } from '../../../../shared/rates/application/pageRates'
import { everydayRates } from '../../../../shared/rates/domain/ratesState'
import { plural } from '../../../../shared/text/translation'
import AppCard from '../../../../shared/ui/AppCard.vue'
import DashboardGrid from '../../../../shared/ui/DashboardGrid.vue'
import DetailsPage from '../../../../shared/ui/DetailsPage.vue'
import type { DetailsState } from '../../../../shared/ui/DetailsPage.vue'
import DrillLink from '../../../../shared/ui/DrillLink.vue'
import FactGrid from '../../../../shared/ui/FactGrid.vue'
import type { Fact } from '../../../../shared/ui/FactGrid.vue'
import KpiTile from '../../../../shared/ui/KpiTile.vue'
import NoteLine from '../../../../shared/ui/NoteLine.vue'
import { useHeldRecord } from '../../../../shared/ui/detailsPage'

/**
 * One entry: its amount, in euros too on a foreign account, what it is filed as with the records it names each opening its page,
 * the parts of a split entry, its receipt, the records in other apps it is linked to and where it came from. Edit opens the entry
 * dialog, whose Delete leaves the page with Undo in its toast.
 */
const { state } = useSpendingBooks()
const rates = useRates()
const route = useRoute()

const editing = ref(false)
const named = computed(() => {
  const book = state.workbook
  const entry = book === null ? null : entryNamed(book.transactions, route.query.entry)
  return book === null || entry === null ? null : euroRowOf(book, entry, everydayRates(rates.value))
})
/** The entry shown, held while its dialog is open so a Delete leaves without a not-found state between. */
const { record: row, leave } = useHeldRecord(
  () => named.value,
  () => editing.value,
)
const pageState = computed((): DetailsState => (state.workbook === null ? (state.status === 'error' ? 'failed' : 'opening') : row.value === null ? 'missing' : 'found'))
const back = computed(() => ({ to: row.value === null ? SPENDING_TRANSACTIONS_ROUTE : transactionsLink(monthOf(row.value.transaction.date)), label: words.page.allEntries }))
const missing = { title: screenWords.entry, line: words.page.missing, description: words.page.missingHelp, icon: 'i-lucide-search-x' }

const categories = computed(() => state.workbook?.categories ?? [])
/** The payee, or for a move between your accounts the two accounts in the direction the money went. */
const title = computed(() => {
  const shownRow = row.value
  const book = state.workbook
  if (shownRow === null || book === null) return ''
  const leg = otherLeg(book.transactions, shownRow.transaction)
  const other = leg === null ? undefined : book.accounts.find((account) => account.id === leg.account)
  if (other !== undefined) return shownRow.transaction.amount < 0 ? words.page.moved(shownRow.account.name, other.name) : words.page.moved(other.name, shownRow.account.name)
  return entryLine(shownRow, new Map(categories.value.map((category) => [category.id, category])), false).title || screenWords.entry
})
const kind = computed(() => (row.value === null ? '' : words.dialog.kinds[row.value.transaction.pair !== null ? 'transfer' : row.value.transaction.amount < 0 ? 'out' : 'in']))
const amountCaption = computed(() => {
  const shownRow = row.value
  if (shownRow === null) return ''
  const euros = shownRow.account.currency === EURO || shownRow.euros === null ? '' : words.page.inEuros(formatMoney(shownRow.euros, 'always'))
  return [euros, shownRow.transaction.pending ? words.notBookedYet : ''].filter((part) => part !== '').join(' · ')
})

const facts = computed(() => (state.workbook === null || row.value === null ? [] : entryFacts(state.workbook, row.value)))
/** How each part of a split entry is named, and the labels and event under it, by the part's id, each record linking to its page. */
const parts = computed(() => {
  const book = state.workbook
  const shownRow = row.value
  if (book === null || shownRow === null || !hasParts(shownRow.items)) return null
  return new Map(
    shownRow.items.map((part) => {
      const { labels, event } = partTags(book, shownRow, part)
      return [part.id, { names: partNames(book, shownRow, part), tags: event === null ? labels : [...labels, event] }]
    }),
  )
})
const homes = computed(() => sharedCostHomes(state.workbook))

const receipt = computed(() => {
  const ids = new Set(row.value?.items.flatMap((item) => (item.receipt === null ? [] : [item.receipt])) ?? [])
  const held = state.workbook?.receipts.find((candidate) => ids.has(candidate.id)) ?? null
  if (held === null) return null
  const receiptFacts: Fact[] = [
    ...(held.merchant === '' ? [] : [{ label: receiptWords.merchant, value: held.merchant }]),
    { label: words.page.issued, value: [dayLabel(held.issuedOn), held.issuedTime].filter((part) => part !== '').join(' ') },
    { label: receiptWords.total, amount: { cents: held.total } },
    ...(held.merchantOib === '' ? [] : [{ label: words.page.taxNumber, value: held.merchantOib }]),
  ]
  const map = mapLinkOf(held)
  return { facts: receiptFacts, map }
})

const linkLineOf = useLinkLines()
const links = computed(() => {
  const shownRow = row.value
  if (shownRow === null) return []
  return linksOfItems(shownRow.items).map(({ link, items }, place) => ({
    key: place,
    line: linkLineOf.value(link, { amount: sumAccountMoney(items.map((item) => item.amount)), currency: shownRow.account.currency, bought: filedAsBought(items, categories.value) }),
  }))
})
</script>

<template>
  <DetailsPage :back="back" :state="pageState" :title="title" :description="kind" :missing="missing" class="max-w-measure" data-testid="spending-entry-page">
    <template #actions>
      <UButton :label="words.page.edit" icon="i-lucide-pencil" color="neutral" variant="outline" data-testid="spending-entry-edit" @click="editing = true" />
    </template>
    <template v-if="row !== null">
      <DashboardGrid layout="tiles">
        <KpiTile :label="words.page.amount" :value="formatAccountMoney(row.transaction.amount, row.account.currency)" :caption="amountCaption" :to="null" data-testid="spending-entry-amount-tile">
          <template #value>
            <AccountMoneyText :cents="row.transaction.amount" :currency="row.account.currency" :tone="rowTone(row.items, categories)" :data-amount="row.transaction.amount" />
          </template>
        </KpiTile>
      </DashboardGrid>
      <AppCard :title="words.page.details" data-testid="spending-entry-details">
        <FactGrid :facts="facts" text class="px-4 pt-3 pb-4 sm:px-5" />
      </AppCard>
      <AppCard v-if="parts !== null" :title="words.page.parts" :subtitle="plural(words.page.partsSubtitle(parts.size), parts.size)" data-testid="spending-entry-parts">
        <div class="px-4 pt-2 pb-4 sm:px-5">
          <RowLines :lines="row.items" :categories="categories" :currency="row.account.currency" :homes="homes">
            <template #name="{ line }">
              <template v-for="(name, place) in parts.get(line.id)?.names ?? []" :key="place">
                <template v-if="place > 0"> · </template>
                <DrillLink v-if="name.to !== null" :to="name.to" marked class="text-highlighted" data-testid="spending-entry-part-link">{{ name.text }}</DrillLink>
                <template v-else>{{ name.text }}</template>
              </template>
            </template>
            <template #line="{ line }">
              <span v-if="(parts.get(line.id)?.tags ?? []).length > 0" class="flex flex-wrap gap-x-3 type-caption">
                <DrillLink v-for="tag in parts.get(line.id)?.tags" :key="tag.text" :to="tag.to" marked>{{ tag.text }}</DrillLink>
              </span>
            </template>
          </RowLines>
        </div>
      </AppCard>
      <AppCard v-if="receipt !== null" :title="words.page.receipt" data-testid="spending-entry-receipt">
        <div class="flex flex-col items-start gap-3 px-4 pt-3 pb-4 sm:px-5">
          <FactGrid :facts="receipt.facts" text class="w-full" />
          <a v-if="receipt.map !== null" :href="receipt.map" target="_blank" rel="noopener noreferrer" class="quiet-link inline-target" data-testid="spending-entry-page-place-link">{{
            receiptWords.openMap
          }}</a>
        </div>
      </AppCard>
      <AppCard v-if="links.length > 0" :title="linkWords.label" data-testid="spending-entry-links">
        <ul class="flex flex-col gap-3 px-4 pt-3 pb-4 sm:px-5">
          <li v-for="{ key, line } in links" :key="key" class="flex flex-col items-start gap-1" data-testid="spending-entry-page-link">
            <NoteLine as="span" size="body" :tone="LINK_TONE[line.look]" :icon="line.icon">{{ line.text }}</NoteLine>
            <UButton v-if="line.to !== null" :to="line.to" :label="linkOpenLabel(line.source)" color="neutral" variant="link" class="px-0" data-testid="spending-entry-page-link-open" />
          </li>
        </ul>
      </AppCard>
    </template>
    <template #dialogs>
      <EntryDialog v-if="state.workbook !== null" v-model:open="editing" :entry="row?.transaction ?? null" @deleted="leave(back.to)" />
    </template>
  </DetailsPage>
</template>
