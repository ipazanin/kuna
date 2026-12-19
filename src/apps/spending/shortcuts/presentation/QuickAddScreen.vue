<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'

import { shortcutAmount, shortcutsShown, shortcutsWithParts } from '../domain/shortcuts'
import { words } from './words'
import AccountMoneyText from '../../accounts/presentation/AccountMoneyText.vue'
import { payeeLinkOf } from '../../entries/presentation/entryFacts'
import { accountLink, categoryLink, editQuickAddLink, labelLink, quickAddNamed, SPENDING_QUICK_ADDS_ROUTE } from '../../overview/presentation/spendingLinks'
import { words as screenWords } from '../../screenWords'
import { useSpendingBooks } from '../../workbook/application/spendingStore'
import { today } from '../../../../shared/calendar/civilDate'
import { EURO } from '../../../../shared/money/currencyCode'
import { formatAccountMoney } from '../../../../shared/money/moneyFormat'
import AppCard from '../../../../shared/ui/AppCard.vue'
import DashboardGrid from '../../../../shared/ui/DashboardGrid.vue'
import DetailsPage from '../../../../shared/ui/DetailsPage.vue'
import DrillLink from '../../../../shared/ui/DrillLink.vue'
import FactGrid from '../../../../shared/ui/FactGrid.vue'
import type { Fact } from '../../../../shared/ui/FactGrid.vue'
import FigureTable from '../../../../shared/ui/FigureTable.vue'
import KpiTile from '../../../../shared/ui/KpiTile.vue'
import { detailsStateOf } from '../../../../shared/ui/detailsPage'

/**
 * One quick add: what one tap adds, on which account and to whom, whether its button shows, and each part of the entry it writes
 * with its category, note and labels. Edit opens its edit page.
 */
const { state } = useSpendingBooks()
const route = useRoute()

const held = computed(() => (state.workbook === null ? null : quickAddNamed(shortcutsWithParts(state.workbook), route.query['quick-add'])))
const pageState = computed(() => detailsStateOf(state, held.value !== null))
const back = { to: SPENDING_QUICK_ADDS_ROUTE, label: words.page.allQuickAdds }
const missing = { title: screenWords.quickAdd, line: words.page.missing, description: words.page.missingHelp, icon: 'i-lucide-zap' }

const account = computed(() => state.workbook?.accounts.find((candidate) => candidate.id === held.value?.shortcut.account) ?? null)
const currency = computed(() => account.value?.currency ?? EURO)
const name = computed(() => (held.value === null ? '' : held.value.shortcut.name === '' ? held.value.shortcut.payee : held.value.shortcut.name))
const amount = computed(() => shortcutAmount(held.value?.parts ?? []))
const hidden = computed(() => state.workbook !== null && held.value !== null && !shortcutsShown(state.workbook, today()).some(({ shortcut }) => shortcut.id === held.value?.shortcut.id))

const facts = computed((): Fact[] => {
  const book = state.workbook
  const shown = held.value
  if (book === null || shown === null) return []
  const payee = shown.shortcut.payee.trim()
  const payeeLink = payee === '' ? null : payeeLinkOf(book, payee)
  return [
    ...(account.value === null ? [] : [{ label: words.page.account, value: account.value.name, links: [{ text: account.value.name, to: accountLink(account.value) }] }]),
    ...(payeeLink === null ? [] : [{ label: words.page.payee, value: payeeLink.text, links: [payeeLink] }]),
    ...(hidden.value ? [{ label: words.title, value: words.list.hidden, wide: true }] : []),
  ]
})

const parts = computed(() => {
  const book = state.workbook
  if (book === null || held.value === null) return []
  return held.value.parts.map((part) => ({
    id: part.id,
    amount: part.amount,
    note: part.note,
    category: book.categories.find((candidate) => candidate.id === part.category) ?? null,
    labels: part.labels.flatMap((id) => book.labels.filter((label) => label.id === id)),
  }))
})
const labelled = computed(() => parts.value.some((part) => part.labels.length > 0))
</script>

<template>
  <DetailsPage :back="back" :state="pageState" :title="name" :description="screenWords.quickAdd" :missing="missing" class="max-w-measure" data-testid="spending-quick-add-page">
    <template #actions>
      <UButton
        v-if="held !== null"
        :to="editQuickAddLink(held.shortcut)"
        :label="words.page.edit"
        icon="i-lucide-pencil"
        color="neutral"
        variant="outline"
        data-testid="spending-quick-add-page-edit"
      />
    </template>
    <template v-if="held !== null">
      <DashboardGrid layout="tiles">
        <KpiTile :label="words.page.adds" :value="formatAccountMoney(amount, currency, 'always')" :to="null" data-testid="spending-quick-add-amount">
          <template #value>
            <AccountMoneyText :cents="amount" :currency="currency" tone="flow" />
          </template>
        </KpiTile>
      </DashboardGrid>
      <AppCard :title="words.page.details" data-testid="spending-quick-add-details">
        <FactGrid :facts="facts" text class="px-4 pt-3 pb-4 sm:px-5" />
      </AppCard>
      <AppCard :title="words.page.parts" data-testid="spending-quick-add-parts">
        <FigureTable class="mt-2 px-1 sm:px-2" :label="words.page.partsLabel(name)">
          <thead>
            <tr>
              <th scope="col" class="text-start">{{ words.page.category }}</th>
              <th v-if="labelled" scope="col" class="hidden text-start @md:table-cell">{{ words.page.labels }}</th>
              <th scope="col" class="text-end">{{ words.page.amount }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="part in parts" :key="part.id" data-testid="spending-quick-add-part">
              <td class="cell-wraps text-start align-baseline">
                <DrillLink v-if="part.category !== null" kind="record" :to="categoryLink(part.category)" in-cell>{{ part.category.name }}</DrillLink>
                <span v-if="part.note !== ''" class="block type-caption">{{ part.note }}</span>
                <span v-if="part.labels.length > 0" class="block type-caption @md:hidden">{{ part.labels.map((label) => label.name).join(', ') }}</span>
              </td>
              <td v-if="labelled" class="cell-wraps hidden text-start align-baseline @md:table-cell">
                <template v-for="(label, index) in part.labels" :key="label.id"
                  ><template v-if="index > 0">, </template><DrillLink kind="record" :to="labelLink(label)" in-cell>{{ label.name }}</DrillLink></template
                >
              </td>
              <td class="text-end align-baseline"><AccountMoneyText :cents="part.amount" :currency="currency" tone="flow" /></td>
            </tr>
          </tbody>
        </FigureTable>
      </AppCard>
    </template>
  </DetailsPage>
</template>
