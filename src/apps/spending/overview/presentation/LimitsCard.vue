<script setup lang="ts">
import UButton from '@nuxt/ui/components/Button.vue'

import type { BudgetMonth } from '../../budgets/domain/budgetCarry'
import LimitMeters from '../../budgets/presentation/LimitMeters.vue'
import type { Category } from '../../workbook/domain/category'
import { SPENDING_BUDGETS_ROUTE } from './spendingLinks'
import { words } from './words'
import type { RecordId } from '../../../../shared/storage/domain/recordId'
import AppCard from '../../../../shared/ui/AppCard.vue'

/** Each limited category of the month, what it spent against what it has available, each opening its page, with a way to Limits. */
defineProps<{
  limits: readonly BudgetMonth[]
  /** Why some rows count as nothing, or null when every row counts. */
  note: string | null
  categories: ReadonlyMap<RecordId, Category>
  colourOf: (category: Category) => string
}>()
</script>

<template>
  <AppCard :title="words.limits.title" data-testid="spending-limits">
    <LimitMeters :limits="limits" :categories="categories" :colour-of="colourOf" opens />
    <p v-if="note !== null" class="px-4 type-caption sm:px-5" data-testid="spending-limits-unrated">{{ note }}</p>
    <div class="mt-auto px-4 pt-1 pb-4 sm:px-5">
      <UButton :to="SPENDING_BUDGETS_ROUTE" :label="words.limits.allLimits" trailing-icon="i-lucide-arrow-right" color="neutral" variant="link" class="px-0" data-testid="spending-limits-open" />
    </div>
  </AppCard>
</template>
