<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'
import USelect from '@nuxt/ui/components/Select.vue'

import { latestOf } from '../../../../shared/calendar/civilDate'
import type { CivilDate } from '../../../../shared/calendar/civilDate'
import { rangeContains } from '../../../../shared/calendar/dateRange'
import { dayLabel } from '../../../../shared/calendar/dayLabel'
import { chartTokens } from '../../../../shared/charts/chartTokens'
import { usePhoneLayout } from '../../../../shared/layout/viewport'
import { ZERO, addMoney, sumMoney } from '../../../../shared/money/money'
import type { Money } from '../../../../shared/money/money'
import { formatMoney } from '../../../../shared/money/moneyFormat'
import AppCard from '../../../../shared/ui/AppCard.vue'
import ChartLegend from '../../../../shared/ui/ChartLegend.vue'
import DashboardGrid from '../../../../shared/ui/DashboardGrid.vue'
import DrillLink from '../../../../shared/ui/DrillLink.vue'
import MoneyText from '../../../../shared/ui/MoneyText.vue'
import ListRow from '../../../../shared/ui/ListRow.vue'
import ShowAllButton, { FIRST_SHOWN } from '../../../../shared/ui/ShowAllButton.vue'
import { useFilters } from '../../filters/application/filterStore'
import { drillToTransactions } from '../../filters/domain/drillTarget'
import type { DrillTarget } from '../../filters/domain/drillTarget'
import { periodRange } from '../../../../shared/calendar/period'
import type { FilterState, Period } from '../../filters/domain/filterState'
import { periodInWords } from '../../../../shared/calendar/periodInWords'
import DrillChartCard from '../../filters/presentation/DrillChartCard.vue'
import PeriodBar from '../../../../shared/ui/PeriodBar.vue'
import { CLIENTS_LINK } from '../../invoicing/presentation/invoicingLinks'
import type { InvoiceRunMode } from '../../invoicing/presentation/useInvoiceRun'
import { useFilteredLedger } from '../../transactions/application/useFilteredLedger'
import { useWorkbook } from '../../workbook/application/workbookStore'
import type { RecordId } from '../../../../shared/storage/domain/recordId'
import EmptyState from '../../../../shared/ui/EmptyState.vue'
import { plural } from '../../../../shared/text/translation'
import CutText from '../../../../shared/ui/CutText.vue'
import { itemIdOfRow, listedRowKey } from '../../workbook/domain/splits'
import { counterpartyIdentity } from '../../workbook/domain/counterpartyIdentity'
import { invoiceOrder, newestBookingOf } from '../../workbook/domain/workbook'
import LedgerGate from '../../workbook/presentation/LedgerGate.vue'
import { ageingOf, amountsOwed, daysPastDue } from '../domain/ageing'
import { daysToPaid } from '../domain/daysToPaid'
import { RECEIVABLE_ROLES, receivablesOf } from '../domain/invoiceMatching'
import { invoiceToPlace, paymentChoiceKey } from '../domain/invoicePayments'
import type { ClientReceivables, PaymentRow } from '../domain/invoiceMatching'
import DaysToPaidStrip from './DaysToPaidStrip.vue'
import type { DaysToPaidRow } from './DaysToPaidStrip.vue'
import InvoiceDialog from './InvoiceDialog.vue'
import type { InvoicePrefill } from './InvoiceDialog.vue'
import InvoiceList from './InvoiceList.vue'
import type { InvoiceLine, InvoicePaymentLine } from './InvoiceList.vue'
import { ageingChart, ageingLegend } from './receivablesCharts'
import { words } from './words'
import { transactionLink } from '../../transactions/presentation/transactionsLinks'

/** Every invoice and what is owed on it, matched against the revenue credits client by client. */
const emit = defineEmits<{
  /** Make an invoice, or export a recorded one again. */
  run: [mode: InvoiceRunMode]
}>()

const ledger = useFilteredLedger()
const { filters: shared, setFilters, drillLocation } = useFilters()
const filters = computed(() => shared.value as FilterState)
const route = useRoute()
const router = useRouter()
const phone = usePhoneLayout()
const { state } = useWorkbook()

/** The invoice the dialog edits, or null to add one. */
const editing = ref<RecordId | null>(null)
const dialogOpen = ref(false)
/** The payment Place opens the dialog with, or null. */
const prefill = ref<InvoicePrefill | null>(null)

function openInvoice(id: RecordId | null, placing: InvoicePrefill | null = null): void {
  editing.value = id
  prefill.value = placing
  dialogOpen.value = true
}

function reexport(id: RecordId): void {
  dialogOpen.value = false
  emit('run', { kind: 'reexport', id })
}

const invoiceDialog = computed(() => {
  const workbook = state.workbook
  if (workbook === null) return null
  const latest = [...workbook.invoices].sort((upper, lower) => invoiceOrder(lower, upper))[0]
  return {
    clients: workbook.clients.map((client) => ({ slug: client.slug, name: client.name })),
    defaultIssued: newestBookingOf(workbook.transactions) ?? latest?.issued,
    latestNumber: latest?.number ?? '',
  }
})

const ALL_CLIENTS = 'all'
const PRESETS = ['l3', 'l12', 'year', 'all'] as const

const period = computed({
  get: () => filters.value.period,
  set: (next: Period) => void setFilters({ ...filters.value, period: next }),
})

/** The client in view lives in the query, so a link opens the same client. */
const chosenClient = computed({
  get: () => (typeof route.query.client === 'string' ? route.query.client : ALL_CLIENTS),
  set: (client: string) => {
    const { client: _previous, ...others } = route.query
    void router.replace({ query: client === ALL_CLIENTS ? others : { ...others, client } })
  },
})

const showAllInvoices = ref(false)

function clientName(entry: ClientReceivables): string {
  return entry.client.name || entry.client.slug
}

/** The revenue rows a client paid from, which is where a figure about what it owes leads. */
function paymentsDrill(entries: readonly ClientReceivables[], revenue: readonly string[], range: { from: CivilDate; to: CivilDate } | null): DrillTarget {
  return drillToTransactions({
    period: range === null ? { preset: 'all' } : { preset: 'custom', range },
    categories: [...revenue],
    counterparties: entries.flatMap((entry) => entry.client.ibans.map((iban) => counterpartyIdentity({ counterparty: '', counterpartyIban: iban }).key)),
  })
}

const view = computed(() => {
  const current = ledger.value
  if (current === null) {
    return null
  }
  const { booked: workbook, window } = current
  const asOf = latestOf(workbook.transactions.map((transaction) => transaction.date))
  if (asOf === null) {
    return null
  }
  const receivables = receivablesOf(workbook)
  const revenue = workbook.categories.filter((category) => category.roles.includes(RECEIVABLE_ROLES.revenue)).map((category) => category.slug)
  const range = periodRange(period.value, window)
  const inView = receivables.clients.filter((entry) => chosenClient.value === ALL_CLIENTS || entry.client.slug === chosenClient.value)
  const matched = inView.flatMap((entry) => entry.invoices.map((invoice) => ({ entry, invoice })))
  const everyInvoice = matched.map(({ invoice }) => invoice)
  const paid = daysToPaid(everyInvoice, range)
  const { outstanding } = amountsOwed(everyInvoice, asOf)
  const unattributed = receivables.unattributedCredits
  const unattributedTotal = sumMoney(unattributed.map((credit) => credit.transaction.amount))
  const payers = new Set(unattributed.map((credit) => counterpartyIdentity(credit.transaction).key)).size
  const tokens = chartTokens()

  const paymentLine =
    (prefix: string) =>
    (allocation: { payment: PaymentRow; amount: Money }, index: number): InvoicePaymentLine => ({
      key: `${prefix}-${listedRowKey(allocation.payment.transaction)}-${index}`,
      date: dayLabel(allocation.payment.transaction.date),
      amount: allocation.amount,
      to: transactionLink(allocation.payment.transaction),
    })

  const listed = matched
    .filter(({ invoice }) => invoice.remaining > 0 || range === null || rangeContains(range, invoice.invoice.issued))
    .sort((upper, lower) => invoiceOrder(lower.invoice.invoice, upper.invoice.invoice))
    .map(({ entry, invoice }): InvoiceLine => {
      const days = daysPastDue(invoice, asOf)
      const { due } = invoice.invoice
      const open = invoice.remaining > 0
      const timing =
        !open || days < 0
          ? due === null
            ? words.panel.noDueDate
            : words.panel.due(dayLabel(due))
          : due === null
            ? plural(words.panel.sinceIssue(days), days)
            : days === 0
              ? words.panel.dueToday
              : plural(words.panel.pastDue(days), days)
      return {
        id: invoice.invoice.id,
        number: invoice.invoice.number,
        client: clientName(entry),
        item: invoice.invoice.item,
        issued: dayLabel(invoice.invoice.issued),
        timing,
        late: open && due !== null && days > 0,
        amount: invoice.invoice.amount,
        remaining: invoice.remaining,
        status: invoice.status,
        received: invoice.received === null ? null : dayLabel(invoice.received),
        payments: invoice.allocations.map(paymentLine('paid')),
        overpayments: invoice.overpayments.map(paymentLine('over')),
      }
    })

  const daysRows = inView
    .filter((entry) => entry.invoices.length > 0)
    .map((entry): DaysToPaidRow => {
      const own = daysToPaid(entry.invoices, range)
      return { key: entry.client.slug, name: clientName(entry), days: own.days, median: own.median, mean: own.mean, to: drillLocation(paymentsDrill([entry], revenue, range)) }
    })

  const ageingClients = inView
    .filter((entry) => entry.outstanding > 0)
    .map((entry) => ({ name: clientName(entry), byBucket: ageingOf(entry.invoices, asOf), drill: paymentsDrill([entry], revenue, null) }))

  const sums = [
    { label: words.panel.overpaid, amount: inView.reduce((total, entry) => addMoney(total, entry.overpaid), ZERO) },
    { label: words.panel.refunded, amount: inView.reduce((total, entry) => addMoney(total, entry.refunded), ZERO) },
    { label: words.panel.noInvoice, amount: inView.reduce((total, entry) => addMoney(total, entry.creditsWithNoInvoice), ZERO) },
  ]

  const unplaced = inView.flatMap((entry) =>
    (entry.unplaced ?? []).map(({ transaction }) => ({
      key: listedRowKey(transaction),
      client: clientName(entry),
      date: dayLabel(transaction.date),
      amount: transaction.amount,
      to: transactionLink(transaction),
      invoice: invoiceToPlace(workbook, entry.client.slug, transaction)?.id ?? null,
      prefill: { client: entry.client.slug, amount: transaction.amount, payment: paymentChoiceKey(itemIdOfRow(transaction), false) },
    })),
  )

  return {
    hasInvoices: workbook.invoices.length > 0,
    placed: workbook.paidInvoices !== undefined,
    asOf: dayLabel(asOf),
    periodText: periodInWords(period.value, window),
    window,
    clientItems: [{ label: words.panel.allClients, value: ALL_CLIENTS }, ...receivables.clients.map((entry) => ({ label: clientName(entry), value: entry.client.slug }))],
    showClientPicker: receivables.clients.length > 1,
    showClient: inView.length > 1,
    ageing: ageingChart(ageingClients, tokens),
    ageingEmpty: ageingClients.length === 0,
    ageingLegend: ageingLegend(tokens),
    ageingHeight: Math.max(140, ageingClients.length * 48 + 56),
    daysRows,
    daysSummary: paid.median === null ? words.panel.noneDaysPaid : words.panel.daysSummary(paid.median, paid.mean ?? 0, paid.days.length),
    invoices: listed,
    invoicesSummary: plural(words.panel.invoicesSummary(listed.length, formatMoney(outstanding)), listed.length),
    sums,
    unplaced,
    unplacedSummary: plural(words.panel.unplacedSummary(unplaced.length), unplaced.length),
    unattributedSummary: plural(words.panel.unattributedSummary(payers, formatMoney(unattributedTotal)), payers),
    unattributed: unattributed.map((credit) => ({
      key: listedRowKey(credit.transaction),
      date: dayLabel(credit.transaction.date),
      counterparty: credit.transaction.counterparty || words.panel.noCounterparty,
      amount: credit.transaction.amount,
      to: transactionLink(credit.transaction),
    })),
  }
})

const shownInvoices = computed(() => {
  const invoices = view.value?.invoices ?? []
  return showAllInvoices.value ? invoices : invoices.slice(0, FIRST_SHOWN)
})

const noClients = computed(() => (invoiceDialog.value?.clients.length ?? 0) === 0)
</script>

<template>
  <div class="flex flex-col gap-6">
    <LedgerGate>
      <template v-if="view">
        <EmptyState
          v-if="!view.hasInvoices"
          icon="i-lucide-receipt-text"
          :title="words.panel.emptyTitle"
          :description="noClients ? words.panel.emptyNoClients : words.panel.emptyWithClients"
          :actions="
            noClients
              ? [{ label: words.panel.addClient, icon: 'i-lucide-users', color: 'neutral', variant: 'outline', to: CLIENTS_LINK }]
              : [{ label: words.panel.recordElsewhere, icon: 'i-lucide-plus', color: 'neutral', variant: 'outline', onClick: () => openInvoice(null) }]
          "
          data-testid="receivables-empty"
        />
        <template v-else>
          <div class="flex flex-wrap items-center gap-3" data-testid="receivables-controls">
            <PeriodBar v-model:period="period" :window="view.window" :presets="PRESETS" :stacked="phone" />
            <USelect v-if="view.showClientPicker" v-model="chosenClient" :items="view.clientItems" :aria-label="words.panel.client" class="w-full sm:w-48" data-testid="client-picker" />
          </div>

          <DashboardGrid layout="pair">
            <AppCard
              id="invoices-card"
              :title="words.panel.invoicesTitle"
              collapse-id="invoicing.invoices"
              :summary="view.invoicesSummary"
              :reveal="route.hash === '#invoices-card'"
              data-testid="invoices"
            >
              <template #subtitle>
                {{ (view.placed ? words.panel.invoicesSubtitlePlaced : words.panel.invoicesSubtitle)(view.periodText) }}
              </template>
              <template #actions>
                <UButton
                  :label="words.panel.record"
                  icon="i-lucide-plus"
                  color="neutral"
                  variant="outline"
                  size="sm"
                  :disabled="noClients"
                  :title="noClients ? words.panel.clientFirst : words.panel.recordHelp"
                  data-testid="invoice-add"
                  @click="openInvoice(null)"
                />
              </template>
              <template #header>
                <dl class="grid grid-cols-1 gap-2 sm:grid-cols-3 sm:gap-3">
                  <div v-for="sum in view.sums" :key="sum.label" class="min-w-0">
                    <dt class="type-caption">{{ sum.label }}</dt>
                    <dd class="type-card-title"><MoneyText :cents="sum.amount" /></dd>
                  </div>
                </dl>
              </template>
              <EmptyState v-if="view.invoices.length === 0" line :title="words.panel.noneInPeriod" />
              <template v-else>
                <div class="px-4 pt-1 pb-2 sm:px-5">
                  <InvoiceList :invoices="shownInvoices" :show-client="view.showClient" @edit="openInvoice" />
                </div>
                <ShowAllButton v-if="view.invoices.length > FIRST_SHOWN" v-model:expanded="showAllInvoices" :total="view.invoices.length" class="px-4 pb-4 sm:px-5" />
              </template>
            </AppCard>

            <DashboardGrid>
              <AppCard
                v-if="view.unplaced.length > 0"
                class="@max-8xl:basis-full"
                :title="words.panel.unplacedTitle"
                :subtitle="words.panel.unplacedSubtitle"
                collapse-id="invoicing.unplaced"
                :summary="view.unplacedSummary"
                data-testid="unplaced-payments"
              >
                <ul class="near-figures divide-y divide-default">
                  <ListRow v-for="payment in view.unplaced" :key="payment.key" :title="payment.client" :caption="words.panel.unplacedCaption(payment.date)" data-testid="unplaced-payment">
                    <template #amount>
                      <DrillLink :to="payment.to" :label="words.panel.openCredit(payment.date, payment.client)">
                        <MoneyText :cents="payment.amount" tone="flow" class="font-medium" />
                      </DrillLink>
                    </template>
                    <UButton
                      class="self-start"
                      :label="words.panel.place"
                      :aria-label="words.panel.placeLabel(payment.date, payment.client)"
                      icon="i-lucide-link"
                      color="neutral"
                      variant="outline"
                      size="sm"
                      data-testid="unplaced-place"
                      @click="openInvoice(payment.invoice, payment.prefill)"
                    />
                  </ListRow>
                </ul>
              </AppCard>

              <DrillChartCard
                id="invoices-ageing"
                class="@max-8xl:basis-full"
                :chart="view.ageing"
                :title="words.panel.ageingTitle"
                :subtitle="words.panel.ageingSubtitle(view.asOf)"
                :empty="view.ageingEmpty"
                :height="view.ageingHeight"
              >
                <template #legend><ChartLegend :entries="view.ageingLegend" /></template>
              </DrillChartCard>

              <AppCard
                id="invoices-days"
                :title="words.panel.daysTitle"
                :subtitle="words.panel.daysSubtitle(view.periodText)"
                collapse-id="invoicing.days"
                :summary="view.daysSummary"
                start-collapsed
                :reveal="route.hash === '#invoices-days'"
              >
                <EmptyState v-if="view.daysRows.length === 0" line :title="words.panel.noClientInvoices" />
                <div v-else class="overflow-x-auto px-1 pt-2 pb-2 sm:px-2">
                  <DaysToPaidStrip :rows="view.daysRows" />
                </div>
              </AppCard>

              <AppCard
                v-if="view.unattributed.length > 0"
                :title="words.panel.unattributedTitle"
                :subtitle="words.panel.unattributedSubtitle"
                collapse-id="invoicing.unattributed"
                :summary="view.unattributedSummary"
                start-collapsed
                data-testid="unattributed-credits"
              >
                <ul class="flex flex-col px-4 pt-1 pb-2 sm:px-5">
                  <li v-for="credit in view.unattributed" :key="credit.key" class="credit-row">
                    <span class="figure type-caption">{{ credit.date }}</span>
                    <CutText class="min-w-0 type-body">{{ credit.counterparty }}</CutText>
                    <DrillLink :to="credit.to" :label="words.panel.openCredit(credit.date, credit.counterparty)" class="justify-self-end type-card-title">
                      <MoneyText :cents="credit.amount" tone="flow" />
                    </DrillLink>
                  </li>
                </ul>
              </AppCard>
            </DashboardGrid>
          </DashboardGrid>
        </template>
      </template>
    </LedgerGate>
    <InvoiceDialog
      v-if="invoiceDialog && invoiceDialog.defaultIssued"
      :id="editing"
      v-model:open="dialogOpen"
      :clients="invoiceDialog.clients"
      :default-issued="invoiceDialog.defaultIssued"
      :latest-number="invoiceDialog.latestNumber"
      :prefill="prefill"
      @reexport="reexport"
    />
  </div>
</template>

<style scoped>
.credit-row {
  display: grid;
  grid-template-columns: 7rem minmax(0, 1fr) auto;
  align-items: center;
  column-gap: 0.75rem;
  padding: 0.5rem 0;
}

.credit-row + .credit-row {
  border-top: 1px solid var(--border-default);
}
</style>
