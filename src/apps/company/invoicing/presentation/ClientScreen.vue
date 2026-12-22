<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'

import { today } from '../../../../shared/calendar/civilDate'
import { dayLabel } from '../../../../shared/calendar/dayLabel'
import { monthLabel } from '../../../../shared/calendar/monthLabel'
import { formatMoney } from '../../../../shared/money/moneyFormat'
import { groupedIban } from '../../../../shared/text/iban'
import { plural } from '../../../../shared/text/translation'
import AppCard from '../../../../shared/ui/AppCard.vue'
import DashboardGrid from '../../../../shared/ui/DashboardGrid.vue'
import DetailsPage from '../../../../shared/ui/DetailsPage.vue'
import EmptyState from '../../../../shared/ui/EmptyState.vue'
import FactGrid from '../../../../shared/ui/FactGrid.vue'
import type { Fact } from '../../../../shared/ui/FactGrid.vue'
import KpiTile from '../../../../shared/ui/KpiTile.vue'
import ListRow from '../../../../shared/ui/ListRow.vue'
import MoneyText from '../../../../shared/ui/MoneyText.vue'
import ShowAllButton, { FIRST_SHOWN } from '../../../../shared/ui/ShowAllButton.vue'
import { detailsStateOf } from '../../../../shared/ui/detailsPage'
import { rowsWithCounterparty } from '../../counterparties/domain/counterpartyFigures'
import { cardSettlementAccounts } from '../../settings/domain/cardSettlementAccounts'
import { counterpartyLink } from '../../counterparties/presentation/counterpartyLinks'
import InvoiceList from '../../receivables/presentation/InvoiceList.vue'
import { invoiceLineOf } from '../../receivables/presentation/invoiceLine'
import { useBookedWorkbook } from '../../transactions/application/useBookedWorkbook'
import { listedRows } from '../../transactions/domain/listedRows'
import LedgerRowsCard from '../../transactions/presentation/LedgerRowsCard.vue'
import { useWorkbook } from '../../workbook/application/workbookStore'
import { counterpartyKeyOfIban } from '../../workbook/domain/counterpartyIdentity'
import { invoiceOrder } from '../../workbook/domain/workbook'
import { clientStanding } from '../domain/clientStanding'
import { CLIENTS_LINK, clientInvoicesLink, clientSlugNamed, editClientLink, planMonthLink } from './invoicingLinks'
import { words } from './words'

/**
 * One client over every month: what it still owes and how long it takes to pay, its details, what the billing plan still has to
 * bill it by month, its invoices with the payments matched to each, and its payments, each opening its bank row's page. An IBAN
 * the bank rows name opens its counterparty's page. Edit opens its edit page.
 */
const { state } = useWorkbook()
const booked = useBookedWorkbook()
const route = useRoute()

const slug = computed(() => clientSlugNamed(route.query.client))
const standing = computed(() => (booked.value === null || slug.value === null ? null : clientStanding(booked.value, slug.value)))
const client = computed(() => standing.value?.receivables.client ?? null)
/** Whether the clients tab keeps the client, which an invoice may name without. */
const kept = computed(() => state.workbook?.clients.some((candidate) => candidate.slug === slug.value) ?? false)
const pageState = computed(() => detailsStateOf(state, standing.value !== null))
const back = { to: CLIENTS_LINK, label: words.clientPage.allClients }
const missing = { title: words.clientPage.client, line: words.clientPage.missing, description: words.clientPage.missingHelp, icon: 'i-lucide-user-x' }

const tiles = computed(() => {
  const shown = standing.value
  if (shown === null || shown.receivables.invoices.length === 0) return null
  return {
    owed:
      shown.owed === null ? null : { amount: shown.owed.outstanding, caption: shown.owed.openCount === 0 ? words.tiles.allPaid : plural(words.tiles.open(shown.owed.openCount), shown.owed.openCount) },
    days: {
      value: shown.paid.median === null ? '–' : words.tiles.days(shown.paid.median),
      caption: shown.paid.median === null ? words.clientPage.nonePaid : words.clientPage.medianOver(shown.paid.days.length),
    },
  }
})

const facts = computed((): Fact[] => {
  const shown = client.value
  const workbook = booked.value
  if (shown === null || workbook === null || !kept.value) return []
  const counterparties = shown.ibans.map((iban) => ({ iban, key: counterpartyKeyOfIban(iban) }))
  const cardAccounts = cardSettlementAccounts(workbook.settings)
  const everyPaid = counterparties.every(({ key }) => rowsWithCounterparty(workbook.transactions, key, cardAccounts).length > 0)
  const ibans: Fact = everyPaid
    ? {
        label: words.clientColumns.iban,
        value: shown.ibans.map(groupedIban).join(', '),
        wide: true,
        links: counterparties.map(({ iban, key }) => ({ text: groupedIban(iban), to: counterpartyLink(key) })),
      }
    : { label: words.clientColumns.iban, value: shown.ibans.map(groupedIban).join('\n'), wide: true }
  const text = (label: string, value: string, wide = false): Fact[] => (value === '' ? [] : [{ label, value, wide }])
  const { invoicing } = shown
  return [
    ...text(words.clientColumns.client, shown.slug),
    ...text(words.clientColumns.country, invoicing.country),
    ...text(words.clientColumns.tax_id, invoicing.taxId),
    ...text(words.clientColumns.invoice_mail, invoicing.invoiceMail),
    ...text(words.clientColumns.mail_language, invoicing.mailLanguage),
    ...(invoicing.reverseCharge ? text(words.clientColumns.reverse_charge, words.clientPage.yes) : []),
    ...text(words.clientColumns.address, invoicing.address, true),
    ibans,
    ...text(words.clientLines.title, (invoicing.lines ?? []).map((line) => line.text).join('\n'), true),
  ]
})

const invoices = computed(() => {
  const shown = standing.value
  if (shown === null) return []
  // Books with no booking yet count how late an invoice is from today.
  const asOf = shown.asOf ?? today()
  const name = shown.receivables.client.name || shown.receivables.client.slug
  return [...shown.receivables.invoices].sort((upper, lower) => invoiceOrder(lower.invoice, upper.invoice)).map((invoice) => invoiceLineOf(invoice, name, asOf))
})
const invoicesExpanded = ref(false)
const shownInvoices = computed(() => (invoicesExpanded.value ? invoices.value : invoices.value.slice(0, FIRST_SHOWN)))

const payments = computed(() => listedRows(standing.value?.receivables.payments.map((matched) => matched.payment.transaction) ?? [], []))
</script>

<template>
  <DetailsPage
    :back="back"
    :state="pageState"
    :title="client === null ? '' : client.name || client.slug"
    :description="words.clientPage.client"
    :missing="missing"
    class="max-w-measure"
    data-testid="client-page"
  >
    <template #actions>
      <UButton v-if="kept && slug !== null" :to="editClientLink(slug)" :label="words.clientPage.edit" icon="i-lucide-pencil" color="neutral" variant="outline" data-testid="client-page-edit" />
    </template>
    <template v-if="standing !== null && client !== null">
      <DashboardGrid v-if="tiles !== null" layout="tiles">
        <KpiTile v-if="tiles.owed !== null" :label="words.clientPage.owed" :value="formatMoney(tiles.owed.amount)" :caption="tiles.owed.caption" :to="null" data-testid="client-owed">
          <template #value><MoneyText :cents="tiles.owed.amount" :data-amount="tiles.owed.amount" /></template>
        </KpiTile>
        <KpiTile :label="words.tiles.daysToPaid" :value="tiles.days.value" :caption="tiles.days.caption" :to="null" data-testid="client-days-to-paid" />
      </DashboardGrid>
      <AppCard v-if="facts.length > 0" :title="words.clientPage.details" data-testid="client-details">
        <FactGrid :facts="facts" text class="px-4 pb-4 sm:px-5" />
      </AppCard>
      <AppCard v-if="standing.planned" :title="words.clientPage.toInvoice" :subtitle="words.clientPage.toInvoiceSubtitle" data-testid="client-to-invoice">
        <EmptyState v-if="standing.toInvoice.length === 0" line :title="words.tiles.allInvoiced" />
        <ul v-else class="row-list near-figures flex flex-col pb-2">
          <li v-for="expected in standing.toInvoice" :key="expected.month" class="border-t border-default first:border-t-0">
            <ListRow :to="planMonthLink(expected.month)" :title="monthLabel(expected.month)" data-testid="client-to-invoice-month">
              <template #amount><MoneyText :cents="expected.amount" :data-amount="expected.amount" /></template>
            </ListRow>
          </li>
        </ul>
      </AppCard>
      <AppCard :title="words.clientPage.invoices" :subtitle="words.clientPage.invoicesSubtitle" data-testid="client-invoices">
        <template v-if="invoices.length > 0 && slug !== null" #actions>
          <UButton
            :to="clientInvoicesLink(slug)"
            :label="words.clientPage.onInvoices"
            trailing-icon="i-lucide-arrow-right"
            color="neutral"
            variant="link"
            class="px-0"
            data-testid="client-invoices-open"
          />
        </template>
        <EmptyState v-if="invoices.length === 0" line :title="words.clientPage.noInvoices" />
        <template v-else>
          <div class="px-4 pb-2 sm:px-5">
            <InvoiceList :invoices="shownInvoices" :show-client="false" />
          </div>
          <ShowAllButton v-if="invoices.length > FIRST_SHOWN" v-model:expanded="invoicesExpanded" :total="invoices.length" class="px-4 pb-4 sm:px-5" />
        </template>
      </AppCard>
      <LedgerRowsCard
        v-if="payments.length > 0"
        :rows="payments"
        :title="words.clientPage.payments"
        :subtitle="words.clientPage.newestFirst"
        :caption="(row) => dayLabel(row.date)"
        row-test-id="client-payment-open"
        data-testid="client-payments"
      />
    </template>
  </DetailsPage>
</template>
