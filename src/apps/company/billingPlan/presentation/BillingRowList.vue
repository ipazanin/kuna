<script setup lang="ts">
import UBadge from '@nuxt/ui/components/Badge.vue'

import { dayLabel } from '../../../../shared/calendar/dayLabel'
import { usePhoneLayout } from '../../../../shared/layout/viewport'
import CutText from '../../../../shared/ui/CutText.vue'
import DrillLink from '../../../../shared/ui/DrillLink.vue'
import FigureTable from '../../../../shared/ui/FigureTable.vue'
import ListRow from '../../../../shared/ui/ListRow.vue'
import MoneyText from '../../../../shared/ui/MoneyText.vue'
import RecordRow from '../../../../shared/ui/RecordRow.vue'
import { BILLING_STATUS } from './billingView'
import type { BillingRowLine } from './billingView'
import { words } from './words'

/** The year's plan rows, newest date first and in the tab's order within a date, each opening its page: a table on a wide screen, a list on a phone. */
defineProps<{
  rows: readonly BillingRowLine[]
  showClient: boolean
}>()

const phone = usePhoneLayout()
</script>

<template>
  <ul v-if="phone" class="flex flex-col pb-2" data-testid="billing-rows">
    <li v-for="row in rows" :key="row.id" class="border-t border-default first:border-t-0">
      <ListRow :to="row.to" :title="row.item" :caption="showClient ? `${dayLabel(row.date)}, ${row.clientName}` : dayLabel(row.date)" data-testid="billing-row">
        <template #lead><span class="swatch swatch-bar" :style="{ '--swatch': row.colour }" aria-hidden="true" /></template>
        <template #amount><MoneyText :cents="row.amount" /></template>
        <template #details>
          <CutText v-if="row.description" class="type-caption">{{ row.description }}</CutText>
          <UBadge :label="BILLING_STATUS[row.status].label" :color="BILLING_STATUS[row.status].color" variant="subtle" size="sm" class="mt-1 self-start" />
        </template>
      </ListRow>
    </li>
  </ul>

  <FigureTable v-else :label="words.rows.label" class="px-1 pb-2 sm:px-2" data-testid="billing-rows">
    <thead>
      <tr>
        <th scope="col" class="text-start">{{ words.rows.billableFrom }}</th>
        <th scope="col" class="text-start">{{ words.rows.item }}</th>
        <th scope="col" class="text-start">{{ words.rows.description }}</th>
        <th v-if="showClient" scope="col" class="text-start">{{ words.rows.client }}</th>
        <th scope="col" class="text-end">{{ words.rows.amount }}</th>
        <th scope="col" class="hidden text-start @2xl:table-cell">{{ words.rows.invoiced }}</th>
      </tr>
    </thead>
    <tbody>
      <RecordRow v-for="row in rows" :key="row.id" :to="row.to" data-testid="billing-row">
        <td class="figure whitespace-nowrap text-toned">{{ dayLabel(row.date) }}</td>
        <th scope="row" class="cell-wraps text-start font-normal">
          <span class="flex items-start gap-2">
            <span class="swatch swatch-bar mt-1.5" :style="{ '--swatch': row.colour }" aria-hidden="true" />
            <DrillLink kind="record" :to="row.to" in-cell class="text-highlighted" data-testid="billing-row-open">{{ row.item }}</DrillLink>
          </span>
          <UBadge :label="BILLING_STATUS[row.status].label" :color="BILLING_STATUS[row.status].color" variant="subtle" size="sm" class="mt-1 @2xl:hidden" />
        </th>
        <td class="cell-wraps text-toned">{{ row.description }}</td>
        <td v-if="showClient" class="cell-wraps text-toned">{{ row.clientName }}</td>
        <td class="text-end"><MoneyText :cents="row.amount" class="text-highlighted" /></td>
        <td class="hidden @2xl:table-cell">
          <UBadge :label="BILLING_STATUS[row.status].label" :color="BILLING_STATUS[row.status].color" variant="subtle" size="sm" />
        </td>
      </RecordRow>
    </tbody>
  </FigureTable>
</template>
