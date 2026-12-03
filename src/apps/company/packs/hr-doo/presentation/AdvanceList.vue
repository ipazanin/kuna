<script lang="ts">
import type { RouteLocationRaw } from 'vue-router'

import type { RecordId } from '../../../../../shared/storage/domain/recordId'

export interface AdvanceRepaymentLine {
  readonly key: string
  readonly date: string
  readonly applied: Money
}

export interface AdvanceLine {
  /** The advance's own id on its tab. */
  readonly id: RecordId
  readonly paidOn: string
  readonly description: string
  readonly category: string
  /** The names of the labels it carries, or blank. */
  readonly labels: string
  readonly amount: Money
  /** The advance's page. */
  readonly to: RouteLocationRaw
  readonly remaining: Money
  readonly open: boolean
  readonly repaidOn: string | null
  readonly repayments: readonly AdvanceRepaymentLine[]
  /** The travel orders of the director's that hold the same cost, which the company would otherwise pay back twice, such as "1/2026 (Zadar)". */
  readonly onTrips: readonly string[]
}
</script>

<script setup lang="ts">
import UBadge from '@nuxt/ui/components/Badge.vue'

import ListRow from '../../../../../shared/ui/ListRow.vue'
import MoneyText from '../../../../../shared/ui/MoneyText.vue'
import NoteLine from '../../../../../shared/ui/NoteLine.vue'
import { words } from './words'
import type { Money } from '../../../../../shared/money/money'
import EmptyState from '../../../../../shared/ui/EmptyState.vue'

/** Each cost the owner paid privately, newest first, with the reimbursements the matching gave it. A row opens the advance's page, which links each reimbursement. */
defineProps<{
  advances: readonly AdvanceLine[]
  /** What the card says when no cost is listed, such as "No cost the owner paid privately was owed in 2025." */
  empty: string
}>()
</script>

<template>
  <EmptyState v-if="advances.length === 0" line :title="empty" data-testid="advance-list-empty" />
  <ul v-else class="near-figures flex flex-col py-2" data-testid="advance-list">
    <li v-for="advance in advances" :key="advance.id" class="border-t border-default first:border-t-0" data-testid="advance-row">
      <ListRow :to="advance.to" :title="advance.description || advance.category" :caption="`${advance.paidOn}, ${advance.category}`" data-testid="advance-open">
        <template #amount><MoneyText :cents="advance.amount" /></template>
        <template #details>
          <span class="flex flex-wrap items-center gap-x-2 gap-y-1 type-caption">
            <UBadge :label="advance.open ? words.advanceList.owedToOwner : words.advanceList.reimbursed" :color="advance.open ? 'warning' : 'success'" variant="subtle" size="sm" />
            <span v-if="advance.open" data-testid="advance-remaining"><MoneyText :cents="advance.remaining" class="text-toned" />{{ words.advanceList.stillOwed }}</span>
            <span v-else-if="advance.repaidOn" data-testid="advance-remaining">{{ words.advanceList.reimbursedOn(advance.repaidOn) }}</span>
          </span>
          <NoteLine v-if="advance.labels !== ''" tone="muted" icon="i-lucide-tag" data-testid="advance-labels-line">{{ advance.labels }}</NoteLine>
          <NoteLine v-for="trip in advance.onTrips" :key="trip" tone="warning" data-testid="advance-on-trip">{{ words.advanceList.onTrip(trip) }}</NoteLine>
          <ol v-if="advance.repayments.length > 0" class="flex flex-wrap gap-x-2 gap-y-1 type-caption" :aria-label="words.advanceList.matched(advance.paidOn)">
            <li v-for="repayment in advance.repayments" :key="repayment.key" class="inline-flex items-center gap-1.5 rounded-control bg-elevated px-2 py-0.5">
              <span>{{ repayment.date }}</span>
              <MoneyText :cents="repayment.applied" class="text-toned" />
            </li>
          </ol>
        </template>
      </ListRow>
    </li>
  </ul>
</template>
