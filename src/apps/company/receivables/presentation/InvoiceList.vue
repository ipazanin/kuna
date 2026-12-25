<script lang="ts">
import type { RouteLocationRaw } from 'vue-router'

import type { RecordId } from '../../../../shared/storage/domain/recordId'
import type { InvoiceStatus } from '../domain/invoiceMatching'

export interface InvoicePaymentLine {
  readonly key: string
  readonly date: string
  readonly amount: Money
  /** The page of the bank row that paid it. */
  readonly to: RouteLocationRaw
}

export interface InvoiceLine {
  readonly id: RecordId
  /** The invoice's page. */
  readonly to: RouteLocationRaw
  readonly number: string
  readonly client: string
  readonly item: string
  readonly issued: string
  /** "due 3 Nov", "no due date", or for a late one "41 days past due". */
  readonly timing: string
  readonly late: boolean
  readonly amount: Money
  readonly remaining: Money
  readonly status: InvoiceStatus
  readonly received: string | null
  readonly payments: readonly InvoicePaymentLine[]
  readonly overpayments: readonly InvoicePaymentLine[]
}
</script>

<script setup lang="ts">
import UBadge from '@nuxt/ui/components/Badge.vue'

import DrillLink from '../../../../shared/ui/DrillLink.vue'
import MoneyText from '../../../../shared/ui/MoneyText.vue'
import { words } from './words'
import type { Money } from '../../../../shared/money/money'
import CutText from '../../../../shared/ui/CutText.vue'
import RecordRow from '../../../../shared/ui/RecordRow.vue'

/** Each invoice, newest first, with the payments the matching gave it. A row opens the invoice's page, which links each payment. */
defineProps<{
  invoices: readonly InvoiceLine[]
  /** Shows each invoice's client, when more than one is in view. */
  showClient: boolean
}>()

const STATUS = {
  paid: { label: words.list.status.paid, color: 'success' },
  partial: { label: words.list.status.partial, color: 'warning' },
  outstanding: { label: words.list.status.outstanding, color: 'error' },
} as const
</script>

<template>
  <ul class="flex flex-col @container" data-testid="invoice-list">
    <RecordRow v-for="invoice in invoices" :key="invoice.id" as="li" :to="invoice.to" class="invoice-row" data-testid="invoice-row">
      <div class="invoice-head">
        <div class="invoice-id min-w-0">
          <p class="flex min-w-0 items-baseline gap-2">
            <DrillLink kind="record" :to="invoice.to" :label="words.list.open(invoice.number)" in-cell class="figure type-card-title whitespace-nowrap" data-testid="invoice-open">{{
              invoice.number
            }}</DrillLink>
            <CutText v-if="showClient" class="type-caption">{{ invoice.client }}</CutText>
          </p>
          <CutText v-if="invoice.item" as="p" class="type-caption">{{ invoice.item }}</CutText>
        </div>
        <p class="invoice-timing figure type-caption">
          {{ invoice.issued }}<span :class="invoice.late ? 'text-warning' : 'text-muted'">, {{ invoice.timing }}</span>
        </p>
        <MoneyText :cents="invoice.amount" class="invoice-amount text-end type-card-title" />
        <UBadge :label="STATUS[invoice.status].label" :color="STATUS[invoice.status].color" variant="subtle" size="sm" class="invoice-status justify-self-start" />
        <p class="invoice-outcome type-caption">
          <template v-if="invoice.status === 'paid' && invoice.received">{{ words.list.paidOn(invoice.received) }}</template>
          <template v-else-if="invoice.status === 'paid'">{{ words.list.nothingToPay }}</template>
          <template v-else><MoneyText :cents="invoice.remaining" class="text-toned" /> {{ words.list.stillOwed }}</template>
        </p>
      </div>
      <ol v-if="invoice.payments.length > 0 || invoice.overpayments.length > 0" class="invoice-trail" :aria-label="words.list.payments(invoice.number)">
        <li v-for="payment in invoice.payments" :key="payment.key" class="payment-share">
          <span class="text-muted">{{ payment.date }}</span>
          <MoneyText :cents="payment.amount" tone="flow" />
        </li>
        <li v-for="overpayment in invoice.overpayments" :key="`over-${overpayment.key}`" class="payment-share overpaid">
          <span class="text-muted">{{ words.list.overpaidOn(overpayment.date) }}</span>
          <MoneyText :cents="overpayment.amount" tone="flow" />
        </li>
      </ol>
    </RecordRow>
  </ul>
</template>

<style scoped>
.invoice-row {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
  padding: 0.625rem 0;
}

/* The first row reaches up over its padding, so its words start where the list does and a hovered row keeps its padding like the others. */
.invoice-row:first-child {
  margin-top: -0.625rem;
}

.invoice-row + .invoice-row {
  border-top: 1px solid var(--border-default);
}

.invoice-head {
  display: grid;
  grid-template-columns: minmax(0, 1.4fr) minmax(0, 1.2fr) 5.5rem 5.5rem minmax(0, 1fr);
  grid-template-areas: 'id timing amount status outcome';
  align-items: center;
  column-gap: 0.75rem;
}

.invoice-id {
  grid-area: id;
}

.invoice-timing {
  grid-area: timing;
}

.invoice-amount {
  grid-area: amount;
}

.invoice-status {
  grid-area: status;
}

.invoice-outcome {
  grid-area: outcome;
  text-align: end;
}

.invoice-trail {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem 0.5rem;
}

.payment-share {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  padding: 0.125rem 0.5rem;
  border-radius: var(--radius-control);
  background: var(--surface-elevated);
  font-size: 0.75rem;
}

.payment-share.overpaid {
  background: transparent;
  box-shadow: inset 0 0 0 1px var(--border-strong);
}

@container (width < 45rem) {
  .invoice-head {
    grid-template-columns: minmax(0, 1fr) auto;
    grid-template-areas:
      'id amount'
      'timing status'
      'outcome outcome';
    row-gap: 0.25rem;
  }

  .invoice-status {
    justify-self: end;
  }

  .invoice-outcome {
    text-align: start;
  }
}
</style>
