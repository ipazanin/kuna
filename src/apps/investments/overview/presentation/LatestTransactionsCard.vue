<script setup lang="ts">
import { computed } from 'vue'
import UButton from '@nuxt/ui/components/Button.vue'

import type { PortfolioSources } from '../../holdings/domain/holding'
import { latestRecords } from '../../holdings/domain/latestRecords'
import { TRANSACTIONS_ROUTE } from '../../transactions/domain/transactionLinks'
import { transactionLine } from '../../transactions/presentation/transactionLine'
import { transactionLink } from '../../transactions/presentation/transactionPages'
import { words as transactionWords } from '../../transactions/presentation/words'
import { words } from './words'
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
 * The five newest records of every kind, each opening its page, with a link to all of them. The card spans its row, so from 42rem,
 * the room a 1024 px window leaves beside the sidebar, it is a table with the columns of Transactions.
 */
const props = defineProps<{
  sources: PortfolioSources
}>()

const SHOWN = 5

const table = roomAtLeast(42)

const lines = computed(() => {
  const latest = latestRecords(props.sources.book, props.sources.rates, SHOWN)
  const dayShown = daysShown(latest.map((entry) => entry.record.date))
  return latest.map((entry, index) => {
    const line = transactionLine(entry)
    const day = recentDayLabel(entry.record.date, props.sources.today)
    return {
      entry,
      ...line,
      day,
      dayShown: dayShown[index] ?? true,
      caption: [day, line.subject, line.account === line.subject ? '' : line.account].filter((part) => part !== '').join(' · '),
    }
  })
})
</script>

<template>
  <AppCard v-if="lines.length > 0" :title="words.latest.title" :subtitle="words.latest.subtitle" data-testid="investments-latest">
    <FigureTable v-if="table" class="px-1 sm:px-2" :label="words.latest.title">
      <thead>
        <tr>
          <th scope="col" class="text-start">{{ transactionWords.columns.date }}</th>
          <th scope="col" class="text-start">{{ transactionWords.columns.what }}</th>
          <th scope="col" class="text-start">{{ transactionWords.columns.account }}</th>
          <th scope="col" class="text-end">{{ transactionWords.columns.amount }}</th>
        </tr>
      </thead>
      <tbody>
        <RecordRow v-for="line in lines" :key="line.entry.record.id" :to="transactionLink(line.entry)">
          <td class="align-top text-toned">
            <span :class="{ 'sr-only': !line.dayShown }">{{ line.day }}</span>
          </td>
          <th scope="row" class="cell-wraps text-start align-top font-normal">
            <DrillLink kind="record" :to="transactionLink(line.entry)" in-cell class="text-highlighted" data-testid="investments-latest-row">{{ line.kind }}</DrillLink>
            <span class="block type-caption">{{ line.subject }}</span>
          </th>
          <td class="cell-wraps align-top text-toned">{{ line.account }}</td>
          <td class="text-end align-top">
            <MoneyText v-if="line.euros !== null" :cents="line.euros" v-bind="line.flows ? { tone: 'flow' } : { sign: 'magnitude' }" />
            <span v-else class="figure text-muted">{{ line.moved }}</span>
            <span v-if="line.euros !== null && line.moved !== ''" class="block figure type-caption">{{ line.moved }}</span>
          </td>
        </RecordRow>
      </tbody>
    </FigureTable>
    <ul v-else class="near-figures flex flex-col pb-2">
      <li v-for="line in lines" :key="line.entry.record.id" class="border-t border-default first:border-t-0">
        <ListRow :to="transactionLink(line.entry)" :title="line.kind" :caption="line.caption" data-testid="investments-latest-row">
          <template #amount>
            <MoneyText v-if="line.euros !== null" :cents="line.euros" v-bind="line.flows ? { tone: 'flow' } : { sign: 'magnitude' }" />
            <span v-else class="figure text-muted">{{ line.moved }}</span>
            <span v-if="line.euros !== null && line.moved !== ''" class="figure type-caption">{{ line.moved }}</span>
          </template>
        </ListRow>
      </li>
    </ul>
    <div class="px-4 pb-4 sm:px-5">
      <UButton
        :to="TRANSACTIONS_ROUTE"
        :label="transactionWords.allTransactions"
        trailing-icon="i-lucide-arrow-right"
        color="neutral"
        variant="link"
        class="px-0"
        data-testid="investments-all-transactions"
      />
    </div>
  </AppCard>
</template>
