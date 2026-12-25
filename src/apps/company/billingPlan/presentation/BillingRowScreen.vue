<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'

import { today, yearOf } from '../../../../shared/calendar/civilDate'
import { dayLabel } from '../../../../shared/calendar/dayLabel'
import { chartTokens } from '../../../../shared/charts/chartTokens'
import { formatMoney } from '../../../../shared/money/moneyFormat'
import AppCard from '../../../../shared/ui/AppCard.vue'
import DashboardGrid from '../../../../shared/ui/DashboardGrid.vue'
import DetailsPage from '../../../../shared/ui/DetailsPage.vue'
import EmptyState from '../../../../shared/ui/EmptyState.vue'
import FactGrid from '../../../../shared/ui/FactGrid.vue'
import type { Fact } from '../../../../shared/ui/FactGrid.vue'
import KpiTile from '../../../../shared/ui/KpiTile.vue'
import ListRow from '../../../../shared/ui/ListRow.vue'
import MoneyText from '../../../../shared/ui/MoneyText.vue'
import { detailsStateOf } from '../../../../shared/ui/detailsPage'
import { clientLink } from '../../invoicing/presentation/invoicingLinks'
import { useWorkbook } from '../../workbook/application/workbookStore'
import { newestBookingOf } from '../../workbook/domain/workbook'
import { useBillingPlan } from '../application/useBillingPlan'
import { billingRowIdNamed, editBillingRowLink, planLink } from './billingRowLinks'
import { BILLING_STATUS, billingRowView } from './billingView'
import { words } from './words'

/**
 * One row of the billing plan: its amount and how much of it is invoiced, when it becomes billable, its client, its
 * description, and the invoices that billed it, each opening its invoice's page. Edit opens its edit page.
 */
const { state } = useWorkbook()
const route = useRoute()

const id = computed(() => billingRowIdNamed(route.query.row))
const figures = useBillingPlan(() => newestBookingOf(state.workbook?.transactions ?? []) ?? today())
const row = computed(() => {
  const current = figures.value
  const workbook = state.workbook
  return current === null || workbook === null || id.value === null ? null : billingRowView(current, workbook.clients, id.value, chartTokens())
})
const pageState = computed(() => detailsStateOf(state, row.value !== null))
const back = computed(() => ({ to: planLink(row.value === null ? null : yearOf(row.value.date)), label: words.page.allRows }))
const missing = { title: words.page.row, line: words.page.missing, description: words.page.missingHelp, icon: 'i-lucide-calendar-x' }

const caption = computed(() => {
  const shown = row.value
  if (shown === null) return ''
  return shown.status === 'part' ? words.page.notInvoiced(formatMoney(shown.open)) : BILLING_STATUS[shown.status].label
})

const facts = computed((): Fact[] => {
  const shown = row.value
  if (shown === null) return []
  return [
    { label: words.rows.billableFrom, value: dayLabel(shown.date) },
    { label: words.rows.client, value: shown.clientName, links: [{ text: shown.clientName, to: clientLink(shown.client) }] },
    ...(shown.description === '' ? [] : [{ label: words.rows.description, value: shown.description, wide: true }]),
  ]
})
</script>

<template>
  <DetailsPage
    :back="back"
    :state="pageState"
    :title="row === null ? '' : row.item"
    :description="row === null ? '' : words.page.rowFrom(dayLabel(row.date))"
    :missing="missing"
    class="max-w-measure"
    data-testid="billing-row-page"
  >
    <template v-if="row !== null" #actions>
      <UButton :to="editBillingRowLink(row)" :label="words.page.edit" icon="i-lucide-pencil" color="neutral" variant="outline" data-testid="billing-row-page-edit" />
    </template>
    <template v-if="row !== null">
      <DashboardGrid layout="tiles">
        <KpiTile :label="words.page.amount" :value="formatMoney(row.amount)" :caption="caption" :to="null" data-testid="billing-row-amount">
          <template #value><MoneyText :cents="row.amount" :data-amount="row.amount" /></template>
        </KpiTile>
      </DashboardGrid>
      <AppCard :title="words.page.details" data-testid="billing-row-details">
        <FactGrid :facts="facts" text class="px-4 pb-4 sm:px-5" />
      </AppCard>
      <AppCard :title="words.page.invoicedBy" :subtitle="words.page.invoicedBySubtitle" data-testid="billing-row-invoices">
        <EmptyState v-if="row.invoices.length === 0" line :title="words.page.noInvoice" />
        <ul v-else class="row-list near-figures flex flex-col pb-2">
          <li v-for="share in row.invoices" :key="share.key" class="border-t border-default first:border-t-0">
            <ListRow :to="share.to" :title="words.months.invoice(share.number)" data-testid="billing-row-invoice-open">
              <template #amount><MoneyText :cents="share.amount" /></template>
            </ListRow>
          </li>
        </ul>
      </AppCard>
    </template>
  </DetailsPage>
</template>
