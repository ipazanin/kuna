<script lang="ts">
export interface DepreciationChargeLine {
  readonly key: string
  readonly asset: string
  /** How the charge came about, such as "9 months at 50%". */
  readonly basis: string
  readonly amount: Money
  /** What the profit tax allows, shown only when it is less than the charge. */
  readonly deductible: Money | null
}

export interface DepreciationYearLine {
  readonly year: number
  readonly total: Money
  readonly when: 'past' | 'current' | 'ahead'
  readonly charges: readonly DepreciationChargeLine[]
}
</script>

<script setup lang="ts">
import { ref } from 'vue'
import UIcon from '@nuxt/ui/components/Icon.vue'

import MoneyText from '../../../../../../shared/ui/MoneyText.vue'
import { words } from './words'
import type { Money } from '../../../../../../shared/money/money'
import CutText from '../../../../../../shared/ui/CutText.vue'

/** One figure per year, which opens on the charge of each asset behind it. */
const props = defineProps<{
  years: readonly DepreciationYearLine[]
}>()

const open = ref(new Set(props.years.filter((line) => line.when === 'current').map((line) => line.year)))

function toggle(year: number): void {
  const next = new Set(open.value)
  if (!next.delete(year)) {
    next.add(year)
  }
  open.value = next
}

const WHEN = { past: '', current: words.years.thisYear, ahead: words.years.toCome } as const
</script>

<template>
  <ul class="flex flex-col" data-testid="depreciation-years">
    <li v-for="line in years" :key="line.year" class="year-row">
      <button
        type="button"
        class="year-toggle focus-inset"
        :aria-expanded="open.has(line.year)"
        :aria-controls="`depreciation-${line.year}`"
        data-testid="depreciation-year-toggle"
        @click="toggle(line.year)"
      >
        <UIcon name="i-lucide-chevron-right" class="year-chevron size-4 shrink-0 text-muted" :class="{ 'is-open': open.has(line.year) }" aria-hidden="true" />
        <span class="figure type-card-title">{{ line.year }}</span>
        <span v-if="WHEN[line.when]" class="type-caption">{{ WHEN[line.when] }}</span>
        <MoneyText :cents="line.total" class="ms-auto type-card-title" />
      </button>
      <ul v-if="open.has(line.year)" :id="`depreciation-${line.year}`" class="charge-list">
        <li v-for="charge in line.charges" :key="charge.key" class="charge-row">
          <div class="min-w-0">
            <CutText as="p" class="type-body">{{ charge.asset }}</CutText>
            <p class="type-caption">
              {{ charge.basis }}<template v-if="charge.deductible !== null">{{ words.years.deductible }}<MoneyText :cents="charge.deductible" /></template>
            </p>
          </div>
          <MoneyText :cents="charge.amount" class="type-body" />
        </li>
      </ul>
    </li>
  </ul>
</template>

<style scoped>
/* The first year reaches up by the room above its one line in the 44 px row, so its words start where the list does. */
.year-row:first-child {
  margin-top: -0.75rem;
}

.year-row + .year-row {
  border-top: 1px solid var(--border-default);
}

.year-toggle {
  display: flex;
  width: 100%;
  min-height: 2.75rem;
  align-items: center;
  gap: 0.5rem;
  border-radius: var(--radius-control);
  text-align: start;
}

.year-toggle:hover .year-chevron {
  color: var(--ink);
}

.year-chevron {
  transition: transform 120ms ease;
}

.year-chevron.is-open {
  transform: rotate(90deg);
}

.charge-list {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
  padding: 0 0 0.75rem 1.5rem;
}

.charge-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.75rem;
}
</style>
