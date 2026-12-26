<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'

import { latestOf, today } from '../../../../shared/calendar/civilDate'
import { dayLabel, dayRangeLabel } from '../../../../shared/calendar/dayLabel'
import { chartTokens } from '../../../../shared/charts/chartTokens'
import { formatMoney } from '../../../../shared/money/moneyFormat'
import { capitalised } from '../../../../shared/text/capitalised'
import AppCard from '../../../../shared/ui/AppCard.vue'
import DashboardGrid from '../../../../shared/ui/DashboardGrid.vue'
import DetailsPage from '../../../../shared/ui/DetailsPage.vue'
import EmptyState from '../../../../shared/ui/EmptyState.vue'
import FactGrid from '../../../../shared/ui/FactGrid.vue'
import type { Fact } from '../../../../shared/ui/FactGrid.vue'
import FigureTable from '../../../../shared/ui/FigureTable.vue'
import KpiTile from '../../../../shared/ui/KpiTile.vue'
import ListRow from '../../../../shared/ui/ListRow.vue'
import MoneyText from '../../../../shared/ui/MoneyText.vue'
import { detailsStateOf } from '../../../../shared/ui/detailsPage'
import { useBillingPlan } from '../../billingPlan/application/useBillingPlan'
import { billedRowsOf } from '../../billingPlan/presentation/billingView'
import { invoiceLinesOf } from '../../invoicing/domain/registerInvoice'
import InvoiceRunDialog from '../../invoicing/presentation/InvoiceRunDialog.vue'
import { INVOICES_LINK, clientLink } from '../../invoicing/presentation/invoicingLinks'
import { useBookedWorkbook } from '../../transactions/application/useBookedWorkbook'
import { useWorkbook } from '../../workbook/application/workbookStore'
import { newestBookingOf } from '../../workbook/domain/workbook'
import { receivablesOf } from '../domain/invoiceMatching'
import { invoiceLineOf } from './invoiceLine'
import { editInvoiceLink, invoiceIdNamed } from './invoiceLinks'
import { words } from './words'

/**
 * One invoice: what it is for and what is still owed on it, its client, dates and status, its lines with their total, the plan
 * rows it billed, each opening its row's page, and the payments matched to it, each opening its bank row's page. Edit opens its
 * edit page, and Re-export draws its PDF again.
 */
const { state } = useWorkbook()
const booked = useBookedWorkbook()
const route = useRoute()

const id = computed(() => invoiceIdNamed(route.query.invoice))
const shown = computed(() => {
  const workbook = booked.value
  if (workbook === null || id.value === null) return null
  // Books with no booking yet count how late an invoice is from today.
  const asOf = latestOf(workbook.transactions.map((row) => row.date)) ?? today()
  for (const entry of receivablesOf(workbook).clients) {
    const matched = entry.invoices.find((candidate) => candidate.invoice.id === id.value)
    if (matched !== undefined) return { matched, client: entry.client, line: invoiceLineOf(matched, entry.client.name || entry.client.slug, asOf) }
  }
  return null
})
const pageState = computed(() => detailsStateOf(state, shown.value !== null))
const back = { to: INVOICES_LINK, label: words.page.allInvoices }
const missing = { title: words.page.invoice, line: words.page.missing, description: words.page.missingHelp, icon: 'i-lucide-file-x' }

const STATUS = { paid: words.list.status.paid, partial: words.list.status.partial, outstanding: words.list.status.outstanding } as const

const outcome = computed(() => {
  const line = shown.value?.line
  if (line === undefined) return ''
  if (line.status !== 'paid') return `${formatMoney(line.remaining)} ${words.list.stillOwed}`
  return line.received === null ? words.list.nothingToPay : words.list.paidOn(line.received)
})

const facts = computed((): Fact[] => {
  if (shown.value === null) return []
  const { matched, client, line } = shown.value
  const { invoice } = matched
  return [
    { label: words.form.client, value: line.client, links: [{ text: line.client, to: clientLink(client.slug) }] },
    { label: words.page.status, value: STATUS[line.status] },
    { label: words.form.issued, value: line.issued },
    {
      label: words.form.due,
      value: invoice.due === null ? capitalised(words.panel.noDueDate) : dayLabel(invoice.due),
      ...(line.late ? { caption: line.timing } : {}),
    },
    ...(invoice.deliveryPeriod === null ? [] : [{ label: words.page.workPeriod, value: dayRangeLabel(invoice.deliveryPeriod) }]),
  ]
})

const lines = computed(() => (shown.value === null ? [] : invoiceLinesOf(shown.value.matched.invoice)))
const payments = computed(() => {
  const line = shown.value?.line
  if (line === undefined) return []
  return [...line.payments.map((payment) => ({ ...payment, title: payment.date })), ...line.overpayments.map((payment) => ({ ...payment, title: words.list.overpaidOn(payment.date) }))]
})

const figures = useBillingPlan(() => newestBookingOf(state.workbook?.transactions ?? []) ?? today())
const planRows = computed(() => {
  const current = figures.value
  const workbook = state.workbook
  return current === null || workbook === null || id.value === null ? [] : billedRowsOf(current, workbook.clients, id.value, chartTokens())
})

const runOpen = ref(false)
</script>

<template>
  <DetailsPage
    :back="back"
    :state="pageState"
    :title="shown === null ? '' : shown.matched.invoice.number"
    :description="words.page.invoice"
    :missing="missing"
    class="max-w-measure"
    data-testid="invoice-page"
  >
    <template v-if="shown !== null" #actions>
      <UButton :to="editInvoiceLink(shown.matched.invoice)" :label="words.page.edit" icon="i-lucide-pencil" color="neutral" variant="outline" data-testid="invoice-page-edit" />
      <UButton :label="words.page.reexport" :title="words.page.reexportHelp" icon="i-lucide-file-output" color="neutral" variant="outline" data-testid="invoice-reexport" @click="runOpen = true" />
    </template>
    <template v-if="shown !== null">
      <DashboardGrid layout="tiles">
        <KpiTile :label="words.page.amount" :value="formatMoney(shown.matched.invoice.amount)" :caption="outcome" :to="null" data-testid="invoice-amount">
          <template #value><MoneyText :cents="shown.matched.invoice.amount" :data-amount="shown.matched.invoice.amount" /></template>
        </KpiTile>
      </DashboardGrid>
      <AppCard :title="words.page.details" data-testid="invoice-details">
        <FactGrid :facts="facts" text class="px-4 pb-4 sm:px-5" />
      </AppCard>
      <AppCard :title="words.page.lines" data-testid="invoice-page-lines">
        <FigureTable :label="words.page.linesLabel(shown.matched.invoice.number)" class="px-1 pb-2 sm:px-2">
          <thead>
            <tr>
              <th scope="col" class="text-start">{{ words.page.line }}</th>
              <th scope="col" class="text-end">{{ words.page.amount }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(line, place) in lines" :key="place" data-testid="invoice-page-line">
              <th scope="row" class="cell-wraps text-start font-normal">
                {{ line.description }}
                <span v-if="line.items.length > 0" class="block type-caption">{{ words.page.planItems(line.items) }}</span>
              </th>
              <td class="text-end"><MoneyText :cents="line.amount" /></td>
            </tr>
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" class="text-start">{{ words.page.total }}</th>
              <td class="text-end"><MoneyText :cents="shown.matched.invoice.amount" /></td>
            </tr>
          </tfoot>
        </FigureTable>
      </AppCard>
      <AppCard v-if="planRows.length > 0" :title="words.page.planRows" :subtitle="words.page.planRowsSubtitle" data-testid="invoice-plan-rows">
        <ul class="row-list near-figures flex flex-col pb-2">
          <li v-for="{ row, billed } in planRows" :key="row.id" class="border-t border-default first:border-t-0">
            <ListRow :to="row.to" :title="row.item" :caption="dayLabel(row.date)" data-testid="invoice-plan-row-open">
              <template #lead><span class="swatch swatch-bar" :style="{ '--swatch': row.colour }" aria-hidden="true" /></template>
              <template #amount><MoneyText :cents="billed" /></template>
            </ListRow>
          </li>
        </ul>
      </AppCard>
      <AppCard :title="words.page.payments" :subtitle="words.page.paymentsSubtitle" data-testid="invoice-payments">
        <EmptyState v-if="payments.length === 0" line :title="words.page.noPayments" />
        <ul v-else class="row-list near-figures flex flex-col pb-2">
          <li v-for="payment in payments" :key="payment.key" class="border-t border-default first:border-t-0">
            <ListRow :to="payment.to" :title="payment.title" data-testid="invoice-payment-open">
              <template #amount><MoneyText :cents="payment.amount" tone="flow" /></template>
            </ListRow>
          </li>
        </ul>
      </AppCard>
    </template>
    <template #dialogs>
      <InvoiceRunDialog v-if="id !== null" v-model:open="runOpen" :mode="{ kind: 'reexport', id }" />
    </template>
  </DetailsPage>
</template>
