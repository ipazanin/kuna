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

import DrillLink from '../../../../../shared/ui/DrillLink.vue'
import MoneyText from '../../../../../shared/ui/MoneyText.vue'
import NoteLine from '../../../../../shared/ui/NoteLine.vue'
import { words } from './words'
import type { Money } from '../../../../../shared/money/money'
import CutText from '../../../../../shared/ui/CutText.vue'
import EmptyState from '../../../../../shared/ui/EmptyState.vue'
import RecordRow from '../../../../../shared/ui/RecordRow.vue'

/** Each cost the owner paid privately, newest first, with the reimbursements the matching gave it. A row opens the advance's page, which links each reimbursement. */
defineProps<{
  advances: readonly AdvanceLine[]
  /** What the card says when no cost is listed, such as "No cost the owner paid privately was owed in 2025." */
  empty: string
}>()
</script>

<template>
  <EmptyState v-if="advances.length === 0" line :title="empty" data-testid="advance-list-empty" />
  <ul v-else class="flex flex-col px-4 pt-1 pb-2 sm:px-5" data-testid="advance-list">
    <RecordRow v-for="advance in advances" :key="advance.id" as="li" :to="advance.to" class="advance-row" data-testid="advance-row">
      <div class="advance-head">
        <div class="min-w-0">
          <DrillLink :to="advance.to" class="flex min-w-0 type-row-title" data-testid="advance-open">
            <CutText>{{ advance.description || advance.category }}</CutText>
          </DrillLink>
          <CutText as="p" class="type-caption">{{ advance.paidOn }}, {{ advance.category }}</CutText>
          <NoteLine v-if="advance.labels !== ''" tone="muted" icon="i-lucide-tag" data-testid="advance-labels-line">{{ advance.labels }}</NoteLine>
        </div>
        <MoneyText :cents="advance.amount" class="type-card-title text-end" />
        <UBadge
          :label="advance.open ? words.advanceList.owedToOwner : words.advanceList.reimbursed"
          :color="advance.open ? 'warning' : 'success'"
          variant="subtle"
          size="sm"
          class="justify-self-start"
        />
        <p class="advance-remaining type-caption">
          <template v-if="advance.open"><MoneyText :cents="advance.remaining" class="text-toned" />{{ words.advanceList.stillOwed }}</template>
          <template v-else-if="advance.repaidOn">{{ words.advanceList.reimbursedOn(advance.repaidOn) }}</template>
        </p>
      </div>
      <NoteLine v-for="trip in advance.onTrips" :key="trip" tone="warning" data-testid="advance-on-trip">{{ words.advanceList.onTrip(trip) }}</NoteLine>
      <ol v-if="advance.repayments.length > 0" class="advance-trail" :aria-label="words.advanceList.matched(advance.paidOn)">
        <li v-for="repayment in advance.repayments" :key="repayment.key" class="advance-share">
          <span class="text-muted">{{ repayment.date }}</span>
          <MoneyText :cents="repayment.applied" class="text-toned" />
        </li>
      </ol>
    </RecordRow>
  </ul>
</template>

<style scoped>
.advance-row {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
  padding: 0.625rem 0;
}

.advance-row + .advance-row {
  border-top: 1px solid var(--border-default);
}

.advance-head {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 5.5rem 8.5rem minmax(0, 0.8fr);
  align-items: center;
  column-gap: 0.75rem;
}

.advance-remaining {
  text-align: end;
}

.advance-trail {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem 0.5rem;
}

.advance-share {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  padding: 0.125rem 0.5rem;
  border-radius: var(--radius-control);
  background: var(--surface-elevated);
  font-size: 0.75rem;
}

@media (max-width: 639px) {
  .advance-head {
    grid-template-columns: minmax(0, 1fr) auto;
    row-gap: 0.25rem;
  }

  .advance-remaining {
    text-align: start;
  }
}
</style>
