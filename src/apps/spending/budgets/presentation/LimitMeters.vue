<script setup lang="ts">
import { computed } from 'vue'

import type { BudgetMonth } from '../domain/budgetCarry'
import type { Category } from '../../workbook/domain/category'
import { limitMeter } from './limitMeter'
import type { LimitMeter } from './limitMeter'
import { words } from './words'
import { negateMoney } from '../../../../shared/money/money'
import { formatMoney } from '../../../../shared/money/moneyFormat'
import type { RecordId } from '../../../../shared/storage/domain/recordId'
import ProgressMeter from '../../../../shared/ui/ProgressMeter.vue'
import NoteLine from '../../../../shared/ui/NoteLine.vue'
import DrillLink from '../../../../shared/ui/DrillLink.vue'
import RecordRow from '../../../../shared/ui/RecordRow.vue'
import { limitLink } from '../../overview/presentation/spendingLinks'

/**
 * A bar for each limited category of a month, filled to what it spent in a neutral mark, any overspend in the error tone. A bar
 * gone over has a tick where its limit ran out, at the start when nothing was available as the month began, with the debt it
 * carried in drawn as striped grey before this month's spending. Within the limit the end of the track is the limit. The
 * category's colour is the swatch beside its name, so red on a bar only ever means over. Each bar opens its limit's page.
 */
const props = defineProps<{
  limits: readonly BudgetMonth[]
  categories: ReadonlyMap<RecordId, Category>
  colourOf: (category: Category) => string
}>()

interface MeterRow {
  readonly limit: BudgetMonth
  readonly category: Category
  readonly swatch: string
  readonly meter: LimitMeter
}

const rows = computed(() =>
  props.limits.flatMap((limit): MeterRow[] => {
    const category = props.categories.get(limit.category)
    return category === undefined ? [] : [{ limit, category, swatch: `var(${props.colourOf(category)})`, meter: limitMeter(limit, category.name) }]
  }),
)
</script>

<template>
  <ul class="flex flex-col gap-4 px-4 pb-2 sm:px-5">
    <RecordRow v-for="row in rows" :key="row.limit.category" as="li" :to="limitLink(row.category)" class="flex flex-col gap-1.5" data-testid="spending-limit">
      <div class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
        <span class="inline-flex min-w-0 items-center gap-1.5 type-row-title">
          <span class="swatch swatch-bar" :style="{ '--swatch': row.swatch }" aria-hidden="true" />
          <DrillLink kind="record" :to="limitLink(row.category)" in-cell>{{ row.category.name }}</DrillLink>
        </span>
        <span class="figure type-caption">{{ row.meter.caption }}</span>
      </div>
      <ProgressMeter :parts="row.meter.parts" :label="row.meter.label" :height="8" :marker="row.meter.marker" />
      <NoteLine v-if="row.limit.left < 0" tone="error" data-testid="spending-limit-over">{{ words.overBy(formatMoney(negateMoney(row.limit.left))) }}</NoteLine>
      <p v-else class="type-caption">{{ row.meter.after }}</p>
    </RecordRow>
  </ul>
</template>
