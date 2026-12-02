<script setup lang="ts">
import { computed } from 'vue'

import type { BudgetMonth } from '../domain/budgetCarry'
import type { Category } from '../../workbook/domain/category'
import { words } from './words'
import { negateMoney } from '../../../../shared/money/money'
import type { Money } from '../../../../shared/money/money'
import { monthLabel } from '../../../../shared/calendar/monthLabel'
import { formatMoney } from '../../../../shared/money/moneyFormat'
import type { RecordId } from '../../../../shared/storage/domain/recordId'
import ProgressMeter from '../../../../shared/ui/ProgressMeter.vue'
import type { MeterPart } from '../../../../shared/ui/ProgressMeter.vue'
import NoteLine from '../../../../shared/ui/NoteLine.vue'
import DrillLink from '../../../../shared/ui/DrillLink.vue'
import RecordRow from '../../../../shared/ui/RecordRow.vue'
import { categoryLink } from '../../overview/presentation/spendingLinks'

/**
 * A bar for each limited category of a month, filled to what it spent in a neutral mark, any overspend in the error tone. A bar
 * gone over has a tick where its limit ran out, at the start when nothing was available as the month began. Within the limit
 * the end of the track is the limit. The category's colour is the swatch beside its name, so red on a bar only ever means over. A
 * bar may open its category's page.
 */
const props = withDefaults(
  defineProps<{
    limits: readonly BudgetMonth[]
    categories: ReadonlyMap<RecordId, Category>
    colourOf: (category: Category) => string
    /** Whether each bar opens its category's page, which it does everywhere but on that page. */
    opens?: boolean
  }>(),
  { opens: false },
)

/** What was spent, in one neutral mark on every bar, so a category's own colour never reads as over. */
const SPENT = 'var(--chart-ink-muted)'

/** What was spent within what is available, any overspend in the error tone, and what is left as a track. A month that starts below zero shows the debt it carried in grey before this month's spending. */
function meterParts(limit: BudgetMonth): MeterPart[] {
  if (limit.available < 0) {
    return [
      { value: -limit.available, colour: 'var(--chart-deemphasis)' },
      { value: Math.max(limit.spent, 0), colour: 'var(--tone-negative)' },
    ]
  }
  return [
    { value: Math.max(Math.min(limit.spent, limit.available), 0), colour: SPENT },
    { value: Math.max(-limit.left, 0), colour: 'var(--tone-negative)' },
    { value: Math.max(limit.left, 0), colour: 'var(--chart-ghost)' },
  ]
}

/** A yearly cost before its payment: what is set aside against the amount due, the rest still to set aside as a track. */
function setAsideParts(limit: BudgetMonth, due: Money): MeterPart[] {
  return [
    { value: Math.max(limit.available, 0), colour: SPENT },
    { value: Math.max(due - Math.max(limit.available, 0), 0), colour: 'var(--chart-ghost)' },
  ]
}

/** One bar's row: its words, its parts and where its limit ran out, null while it holds. */
interface MeterRow {
  readonly limit: BudgetMonth
  readonly category: Category
  readonly caption: string
  readonly label: string
  readonly swatch: string
  readonly parts: readonly MeterPart[]
  readonly marker: number | null
  readonly after: string
}

const rows = computed(() =>
  props.limits.flatMap((limit): MeterRow[] => {
    const category = props.categories.get(limit.category)
    if (category === undefined) return []
    const spent = formatMoney(limit.spent)
    const available = formatMoney(limit.available)
    const swatch = `var(${props.colourOf(category)})`
    if (limit.yearly !== undefined && limit.spent <= 0) {
      const due = formatMoney(limit.yearly.amount)
      return [
        {
          limit,
          category,
          caption: words.meters.setAsideOf(available, due),
          label: words.meters.meterSetAside(category.name, available, due),
          swatch,
          parts: setAsideParts(limit, limit.yearly.amount),
          marker: null,
          after: words.meters.dueIn(monthLabel(limit.yearly.due)),
        },
      ]
    }
    const debt = limit.available < 0 ? formatMoney(negateMoney(limit.available)) : null
    const caption = limit.yearly !== undefined ? words.meters.paidFromSetAside(spent, available) : debt === null ? words.meters.spentOf(spent, available) : words.meters.spentAfterDebt(spent, debt)
    return [
      {
        limit,
        category,
        caption,
        label: debt === null ? words.meters.meter(category.name, spent, available) : words.meters.meterAfterDebt(category.name, spent, debt),
        swatch,
        parts: meterParts(limit),
        marker: limit.left < 0 ? Math.max(limit.available, 0) : null,
        after: words.meters.left(formatMoney(limit.left)),
      },
    ]
  }),
)
</script>

<template>
  <ul class="flex flex-col gap-4 px-4 pt-3 pb-2 sm:px-5">
    <RecordRow v-for="row in rows" :key="row.limit.category" as="li" :to="opens ? categoryLink(row.category) : null" class="flex flex-col gap-1.5" data-testid="spending-limit">
      <div class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
        <span class="inline-flex min-w-0 items-center gap-1.5 type-row-title">
          <span class="swatch swatch-bar" :style="{ '--swatch': row.swatch }" aria-hidden="true" />
          <DrillLink :to="opens ? categoryLink(row.category) : null">{{ row.category.name }}</DrillLink>
        </span>
        <span class="figure type-caption">{{ row.caption }}</span>
      </div>
      <ProgressMeter :parts="row.parts" :label="row.label" :height="8" :marker="row.marker" />
      <NoteLine v-if="row.limit.left < 0" tone="error" data-testid="spending-limit-over">{{ words.overBy(formatMoney(negateMoney(row.limit.left))) }}</NoteLine>
      <p v-else class="type-caption">{{ row.after }}</p>
    </RecordRow>
  </ul>
</template>
