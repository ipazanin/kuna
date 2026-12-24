<script setup lang="ts">
import { computed } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'

import { latestBooked } from '../../transactions/domain/latestBooked'
import { COMPANY_TRANSACTIONS_ROUTE, transactionLink } from '../../transactions/presentation/transactionsLinks'
import { words as transactionWords } from '../../transactions/presentation/words'
import type { DisplayNames } from '../../workbook/domain/displayName'
import { needsReview } from '../../workbook/domain/needsReview'
import type { Transaction } from '../../workbook/domain/workbook'
import { words } from './words'
import { today } from '../../../../shared/calendar/civilDate'
import { recentDayLabel } from '../../../../shared/calendar/dayLabel'
import { roomAtLeast } from '../../../../shared/layout/pageRoom'
import AppCard from '../../../../shared/ui/AppCard.vue'
import DrillLink from '../../../../shared/ui/DrillLink.vue'
import FigureTable from '../../../../shared/ui/FigureTable.vue'
import MoneyText from '../../../../shared/ui/MoneyText.vue'
import ListRow from '../../../../shared/ui/ListRow.vue'
import RecordRow from '../../../../shared/ui/RecordRow.vue'
import { daysShown } from '../../../../shared/ui/tableDays'

/**
 * The five rows the bank booked last on the accounts in view, each opening its page, with a link to all of them on Transactions. The card
 * spans its row, so from 42rem, the room a 1024 px window leaves beside the sidebar, it is a table with the columns of Transactions.
 */
const props = withDefaults(
  defineProps<{
    /** Every row of the accounts in view, as the bank booked it. */
    booked: readonly Transaction[]
    names: DisplayNames
    subtitle?: string
    /** The link to all the rows, and its words. Transactions with its filters otherwise. */
    all?: { readonly to: RouteLocationRaw | null; readonly label: string }
    /** False on the rows of one account, which needs no account column. */
    showAccount?: boolean
  }>(),
  { subtitle: words.latest.subtitle, all: () => ({ to: COMPANY_TRANSACTIONS_ROUTE, label: words.latest.allRows }), showAccount: true },
)

const SHOWN = 5

const day = today()

const table = roomAtLeast(42)

const lines = computed(() => {
  const latest = latestBooked(props.booked, SHOWN)
  const dayShown = daysShown(latest.map((row) => row.date))
  return latest.map((row, index) => {
    const shown = { day: recentDayLabel(row.date, day), account: props.names.account(row.account), category: needsReview(row) ? transactionWords.tabs.review : props.names.category(row.category) }
    return {
      row,
      ...shown,
      dayShown: dayShown[index] ?? true,
      title: row.counterparty || transactionWords.noCounterparty,
      caption: (props.showAccount ? [shown.day, shown.account, shown.category] : [shown.day, shown.category]).join(' · '),
      to: transactionLink(row),
    }
  })
})
</script>

<template>
  <AppCard v-if="lines.length > 0" :title="words.latest.title" :subtitle="subtitle" data-testid="company-latest">
    <FigureTable v-if="table" class="px-1 sm:px-2" :label="words.latest.title">
      <thead>
        <tr>
          <th scope="col" class="text-start">{{ transactionWords.columns.date }}</th>
          <th scope="col" class="text-start">{{ transactionWords.columns.counterparty }}</th>
          <th scope="col" class="text-start">{{ transactionWords.columns.category }}</th>
          <th v-if="showAccount" scope="col" class="text-start">{{ transactionWords.columns.account }}</th>
          <th scope="col" class="text-end">{{ transactionWords.columns.amount }}</th>
        </tr>
      </thead>
      <tbody>
        <RecordRow v-for="line in lines" :key="line.row.id" :to="line.to">
          <td class="align-top text-toned">
            <span :class="{ 'sr-only': !line.dayShown }">{{ line.day }}</span>
          </td>
          <th scope="row" class="cell-wraps text-start align-top font-normal">
            <DrillLink kind="record" :to="line.to" in-cell class="text-highlighted" data-testid="company-latest-row">{{ line.title }}</DrillLink>
          </th>
          <td class="cell-wraps align-top text-toned">{{ line.category }}</td>
          <td v-if="showAccount" class="cell-wraps align-top text-toned">{{ line.account }}</td>
          <td class="text-end align-top"><MoneyText :cents="line.row.amount" tone="flow" /></td>
        </RecordRow>
      </tbody>
    </FigureTable>
    <ul v-else class="row-list flex flex-col pb-2">
      <li v-for="line in lines" :key="line.row.id" class="border-t border-default first:border-t-0">
        <ListRow :to="line.to" :title="line.title" :caption="line.caption" data-testid="company-latest-row">
          <template #amount><MoneyText :cents="line.row.amount" tone="flow" /></template>
        </ListRow>
      </li>
    </ul>
    <div v-if="all.to !== null" class="px-4 pb-4 sm:px-5">
      <UButton :to="all.to" :label="all.label" trailing-icon="i-lucide-arrow-right" color="neutral" variant="link" class="px-0" data-testid="company-latest-all" />
    </div>
  </AppCard>
</template>
