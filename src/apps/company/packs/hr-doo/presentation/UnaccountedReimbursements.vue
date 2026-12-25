<script setup lang="ts">
import UButton from '@nuxt/ui/components/Button.vue'

import { dayLabel } from '../../../../../shared/calendar/dayLabel'
import DrillLink from '../../../../../shared/ui/DrillLink.vue'
import MoneyText from '../../../../../shared/ui/MoneyText.vue'
import { transactionLink } from '../../../transactions/presentation/transactionsLinks'
import { itemIdOfRow, listedRowKey } from '../../../workbook/domain/splits'
import type { UnaccountedReimbursement } from '../domain/ownerAdvances'
import { newAdvanceLink } from './ownerLinks'
import { words } from './words'
import { negateMoney } from '../../../../../shared/money/money'
import CutText from '../../../../../shared/ui/CutText.vue'

/** Payments to the owner that no cost on the owner-advances tab accounts for, newest first, each opening the page that adds its cost. */
const props = defineProps<{
  payments: readonly UnaccountedReimbursement[]
}>()
</script>

<template>
  <ul class="flex flex-col" data-testid="unaccounted-reimbursements">
    <li v-for="line in [...props.payments].reverse()" :key="listedRowKey(line.payment)" class="payment-row" data-testid="unaccounted-reimbursement">
      <div class="min-w-0">
        <CutText as="p" class="type-row-title">{{ line.payment.description || line.payment.counterparty || words.unaccounted.reimbursement }}</CutText>
        <CutText as="p" class="type-caption">
          {{ words.unaccounted.paid(dayLabel(line.payment.date))
          }}<template v-if="line.amount !== -line.payment.amount">, <MoneyText :cents="line.amount" /> {{ words.unaccounted.partOf }} <MoneyText :cents="negateMoney(line.payment.amount)" /></template>
        </CutText>
      </div>
      <DrillLink kind="record" :to="transactionLink(line.payment)" :label="words.unaccounted.openRow(dayLabel(line.payment.date))" in-cell class="text-end">
        <MoneyText :cents="line.amount" class="type-card-title" />
      </DrillLink>
      <UButton
        :label="words.unaccounted.addCost"
        icon="i-lucide-plus"
        color="neutral"
        variant="outline"
        size="sm"
        class="justify-self-end"
        :aria-label="words.unaccounted.addCostOf(dayLabel(line.payment.date))"
        :to="newAdvanceLink(itemIdOfRow(line.payment))"
        data-testid="add-unaccounted-cost"
      />
    </li>
  </ul>
</template>

<style scoped>
.payment-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto;
  align-items: center;
  column-gap: 0.75rem;
  padding: 0.5rem 0;
}

.payment-row:first-child {
  padding-top: 0;
}

.payment-row + .payment-row {
  border-top: 1px solid var(--border-default);
}

@media (max-width: 639px) {
  .payment-row {
    grid-template-columns: minmax(0, 1fr) auto;
    row-gap: 0.25rem;
  }

  .payment-row > :last-child {
    grid-column: 1 / -1;
    justify-self: start;
  }
}
</style>
