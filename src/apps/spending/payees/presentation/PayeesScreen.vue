<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import AllPayeesCard from './AllPayeesCard.vue'
import LookalikePayeesCard from './LookalikePayeesCard.vue'
import MergePayeesDialog from './MergePayeesDialog.vue'
import RankedPayeesCard from './RankedPayeesCard.vue'
import { words } from './words'
import { PAYEE_PERIODS, inPeriod, periodNamed } from '../domain/payeePeriod'
import type { PayeePeriod } from '../domain/payeePeriod'
import { isPerson, payeeDirectory } from '../domain/payeeDirectory'
import { lookalikePayees } from '../domain/payeeLookalikes'
import { payeeTotals } from '../domain/payeeTotals'
import type { PayeeTotals } from '../domain/payeeTotals'
import { payeesLink } from '../../overview/presentation/spendingLinks'
import { countedRows } from '../../analytics/domain/countedRow'
import { unratedNote } from '../../rates/presentation/unratedNote'
import { waitsForRates } from '../../rates/presentation/waitsForRates'
import { words as rateWords } from '../../rates/presentation/words'
import { words as screenWords } from '../../screenWords'
import { useSpendingBooks } from '../../workbook/application/spendingStore'
import ItemsMoveNotice from '../../workbook/presentation/ItemsMoveNotice.vue'
import { today } from '../../../../shared/calendar/civilDate'
import { useRates } from '../../../../shared/rates/application/pageRates'
import { everydayRates } from '../../../../shared/rates/domain/ratesState'
import ChoiceButtons from '../../../../shared/ui/ChoiceButtons.vue'
import DashboardGrid from '../../../../shared/ui/DashboardGrid.vue'
import EmptyState from '../../../../shared/ui/EmptyState.vue'
import PageHeader from '../../../../shared/ui/PageHeader.vue'
import ScreenSkeleton from '../../../../shared/ui/ScreenSkeleton.vue'

/** Whom money goes to and who pays you over a period, counted as Overview counts: the largest payees on each side, then every payee with their IBANs, each opening their entries. */
const { state } = useSpendingBooks()
const rates = useRates()
const route = useRoute()
const router = useRouter()

const loading = computed(() => state.workbook === null && state.status !== 'error')
const waiting = computed(() => waitsForRates(state.workbook?.accounts ?? [], rates.value))

const period = computed<PayeePeriod>({
  get: () => periodNamed(route.query.period),
  set: (picked) => void router.replace(payeesLink(picked)),
})
const periodOptions = PAYEE_PERIODS.map((value) => ({ value, label: words.period[value] }))

const rows = computed(() => (state.workbook === null ? [] : countedRows(state.workbook, everydayRates(rates.value))))
const categories = computed(() => state.workbook?.categories ?? [])
const directory = computed(() => (state.workbook === null ? payeeDirectory([], []) : payeeDirectory(state.workbook.payees, state.workbook.readings.settings.facts)))
const everyPayee = computed(() => payeeTotals(rows.value, categories.value, directory.value))
const totals = computed(() => {
  const counted = inPeriod(period.value, today())
  return payeeTotals(
    rows.value.filter((row) => counted(row.day)),
    categories.value,
    directory.value,
  )
})
const subtitle = computed(() => {
  if (waiting.value) return rateWords.loading
  return unratedNote(totals.value.reduce((sum, payee) => sum + payee.unrated, 0))
})
const people = computed(() => new Set(totals.value.filter((payee) => isPerson(directory.value, payee.name)).map((payee) => payee.key)))

/** The payees over all time that look like one firm, as groups. */
const lookalikes = computed(() => {
  const book = state.workbook
  if (book === null) return []
  const byKey = new Map(everyPayee.value.map((payee) => [payee.key, payee]))
  const everyPerson = new Set(everyPayee.value.filter((payee) => isPerson(directory.value, payee.name)).map((payee) => payee.key))
  return lookalikePayees(everyPayee.value, book.payees, everyPerson, book.settings.payeesNotSame).map((keys) => keys.flatMap((key) => byKey.get(key) ?? []))
})

/** The keys of the payees picked on All payees to merge, or null while a tap opens a payee. */
const picked = ref<ReadonlySet<string> | null>(null)
const merging = ref<readonly PayeeTotals[]>([])
const mergeOpen = ref(false)

function merge(payees: readonly PayeeTotals[]): void {
  merging.value = payees
  mergeOpen.value = true
}
</script>

<template>
  <section class="flex max-w-measure flex-col gap-6">
    <PageHeader :title="screenWords.payees" :description="words.description" />
    <ItemsMoveNotice />
    <ScreenSkeleton v-if="loading" :heading="false" :cards="2" data-testid="spending-payees-loading" />
    <template v-else-if="state.workbook !== null">
      <EmptyState v-if="everyPayee.length === 0" icon="i-lucide-users-round" :title="words.empty.title" :description="words.empty.description" data-testid="spending-payees-empty" />
      <template v-else>
        <LookalikePayeesCard v-if="lookalikes.length > 0 && picked === null" :groups="lookalikes" @merge="merge" />
        <ChoiceButtons v-model="period" :options="periodOptions" :label="words.period.label" data-testid="spending-payees-period" />
        <DashboardGrid>
          <RankedPayeesCard :totals="totals" side="paid" :period="period" :subtitle="subtitle" />
          <RankedPayeesCard :totals="totals" side="received" :period="period" :subtitle="subtitle" />
        </DashboardGrid>
        <AllPayeesCard v-model:picked="picked" :totals="totals" :period="period" :people="people" :payees="directory.payees" @merge="merge" />
      </template>
      <MergePayeesDialog v-model:open="mergeOpen" :payees="merging" @merged="picked = null" />
    </template>
  </section>
</template>
