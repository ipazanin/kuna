<script lang="ts">
import type { RouteLocationRaw } from 'vue-router'

export interface LoanRepaymentLine {
  readonly key: string
  readonly date: string
  readonly applied: Money
}

export interface LoanLine {
  readonly key: string
  readonly lentOn: string
  /** The payment it is a part of, when the loan is the owner's part of a split company payment. */
  readonly part: string | null
  readonly amount: Money
  readonly remaining: Money
  readonly open: boolean
  readonly repaidOn: string | null
  /** The loan's page. */
  readonly to: RouteLocationRaw
  readonly repayments: readonly LoanRepaymentLine[]
}
</script>

<script setup lang="ts">
import UBadge from '@nuxt/ui/components/Badge.vue'

import ListRow from '../../../../../shared/ui/ListRow.vue'
import MoneyText from '../../../../../shared/ui/MoneyText.vue'
import { words } from './words'
import type { Money } from '../../../../../shared/money/money'
import EmptyState from '../../../../../shared/ui/EmptyState.vue'

/** Each loan to the owner, newest first, with the repayments the matching gave it. A row opens the loan's page, which links each repayment. */
defineProps<{
  loans: readonly LoanLine[]
  /** What the card says when no loan is listed, such as "No loan to the owner had a balance in 2025." */
  empty: string
}>()
</script>

<template>
  <EmptyState v-if="loans.length === 0" line :title="empty" data-testid="loan-list-empty" />
  <ul v-else class="near-figures flex flex-col py-2" data-testid="loan-list">
    <li v-for="loan in loans" :key="loan.key" class="border-t border-default first:border-t-0" data-testid="loan-row">
      <ListRow :to="loan.to" :title="loan.lentOn" :caption="loan.part ?? ''" data-testid="loan-open">
        <template #amount><MoneyText :cents="loan.amount" /></template>
        <template #details>
          <span class="flex flex-wrap items-center gap-x-2 gap-y-1 type-caption">
            <UBadge :label="loan.open ? words.loanList.stillOpen : words.loanList.repaid" :color="loan.open ? 'warning' : 'success'" variant="subtle" size="sm" />
            <span data-testid="loan-remaining">
              <template v-if="loan.open"><MoneyText :cents="loan.remaining" class="text-toned" />{{ words.loanList.stillOwed }}</template>
              <template v-else-if="loan.repaidOn">{{ words.loanList.closedOn(loan.repaidOn) }}</template>
              <template v-else>{{ words.loanList.nothingLent }}</template>
            </span>
          </span>
          <ol v-if="loan.repayments.length > 0" class="flex flex-wrap gap-x-2 gap-y-1 type-caption" :aria-label="words.loanList.matched(loan.lentOn)" data-testid="loan-trail">
            <li v-for="repayment in loan.repayments" :key="repayment.key" class="inline-flex items-center gap-1.5 rounded-control bg-elevated px-2 py-0.5">
              <span>{{ repayment.date }}</span>
              <MoneyText :cents="repayment.applied" class="text-toned" />
            </li>
          </ol>
        </template>
      </ListRow>
    </li>
  </ul>
</template>
