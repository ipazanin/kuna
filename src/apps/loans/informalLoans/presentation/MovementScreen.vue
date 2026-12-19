<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'

import { entriesOf, movementEntries } from '../application/movementEntries'
import { words as movementWords } from '../application/words'
import { movementLines, whoOwes } from './informalLoanView'
import { words } from './words'
import { editMovementLink, informalLoanLink, LOANS_OVERVIEW_ROUTE, movementNamed } from '../../overview/presentation/loanLinks'
import { useLoansBooks } from '../../workbook/application/loansStore'
import { words as loansWords } from '../../words'
import { dayLabel } from '../../../../shared/calendar/dayLabel'
import { absMoney } from '../../../../shared/money/money'
import { formatMoney } from '../../../../shared/money/moneyFormat'
import AppCard from '../../../../shared/ui/AppCard.vue'
import DashboardGrid from '../../../../shared/ui/DashboardGrid.vue'
import DetailsPage from '../../../../shared/ui/DetailsPage.vue'
import FactGrid from '../../../../shared/ui/FactGrid.vue'
import type { Fact } from '../../../../shared/ui/FactGrid.vue'
import KpiTile from '../../../../shared/ui/KpiTile.vue'
import MoneyText from '../../../../shared/ui/MoneyText.vue'
import { detailsStateOf } from '../../../../shared/ui/detailsPage'

/** One movement of an informal loan: what happened and its amount, its day, what is owed after it, the entries in Spending linked to it and its note. Edit opens its edit page. */
const { state } = useLoansBooks()
const route = useRoute()

const named = computed(() => (state.workbook === null ? null : movementNamed(state.workbook, route.query.movement)))
const line = computed(() => {
  const shown = named.value
  return shown === null ? null : (movementLines(shown.book).find((held) => held.movement.id === shown.movement.id) ?? null)
})
const pageState = computed(() => detailsStateOf(state, line.value !== null))
const back = computed(() => (named.value === null ? { to: LOANS_OVERVIEW_ROUTE, label: words.allLoans } : { to: informalLoanLink(named.value.book.loan), label: named.value.book.loan.name }))
const missing = { title: words.movementPage.title, line: movementWords.movementMissing, icon: 'i-lucide-handshake' }

const facts = computed((): Fact[] => {
  const shown = line.value
  if (shown === null) return []
  return [
    { label: words.movementPage.date, value: dayLabel(shown.movement.date) },
    { label: words.movementPage.after, amount: { cents: absMoney(shown.owedAfter) }, caption: whoOwes(shown.owedAfter) },
    ...entriesOf(movementEntries(), shown.movement).map((entry) => ({
      label: words.movementPage.entry,
      value: entry.payee,
      links: [{ text: entry.payee, to: entry.to }],
      ...(entry.ownsMovement ? { caption: words.movementPage.paidForYou } : {}),
    })),
    ...(shown.movement.note === '' ? [] : [{ label: loansWords.form.note, value: shown.movement.note, wide: true }]),
  ]
})
</script>

<template>
  <DetailsPage
    :back="back"
    :state="pageState"
    :title="line?.kind ?? ''"
    :description="named === null ? '' : words.movementPage.description(named.book.loan.name)"
    :missing="missing"
    class="max-w-measure"
    data-testid="movement-page"
  >
    <template #actions>
      <UButton v-if="line !== null" :to="editMovementLink(line.movement)" :label="words.movementPage.edit" icon="i-lucide-pencil" color="neutral" variant="outline" data-testid="movement-page-edit" />
    </template>
    <template v-if="line !== null">
      <DashboardGrid layout="tiles">
        <KpiTile :label="words.movementPage.amount" :value="formatMoney(line.amount.cents)" :to="null" data-testid="movement-amount-shown">
          <template #value><MoneyText v-bind="line.amount" /></template>
        </KpiTile>
      </DashboardGrid>
      <AppCard :title="words.movementPage.details" data-testid="movement-details">
        <FactGrid :facts="facts" text class="px-4 pt-3 pb-4 sm:px-5" />
      </AppCard>
    </template>
  </DetailsPage>
</template>
