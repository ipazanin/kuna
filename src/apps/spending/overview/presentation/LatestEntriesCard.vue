<script setup lang="ts">
import { computed } from 'vue'
import UButton from '@nuxt/ui/components/Button.vue'

import AccountMoneyText from '../../accounts/presentation/AccountMoneyText.vue'
import { rowTone } from '../../categories/presentation/amountTone'
import { entryCells, entryLine } from '../../entries/presentation/entryLine'
import { useEntryPlaces } from '../../entries/presentation/entryPlace'
import { entriesNewestFirst } from '../../rates/domain/euroRows'
import type { SpendingBook } from '../../workbook/domain/readSpendingBook'
import { entryLink, transactionsLink } from './spendingLinks'
import { words } from './words'
import type { CivilDate } from '../../../../shared/calendar/civilDate'
import { recentDayLabel } from '../../../../shared/calendar/dayLabel'
import { monthOf } from '../../../../shared/calendar/monthKey'
import { EURO } from '../../../../shared/money/currencyCode'
import { formatMoney } from '../../../../shared/money/moneyFormat'
import type { RateBook } from '../../../../shared/money/rateBook'
import { roomAtLeast, roomForAccountColumn } from '../../../../shared/layout/pageRoom'
import AppCard from '../../../../shared/ui/AppCard.vue'
import DrillLink from '../../../../shared/ui/DrillLink.vue'
import FigureTable from '../../../../shared/ui/FigureTable.vue'
import ListRow from '../../../../shared/ui/ListRow.vue'
import RecordRow from '../../../../shared/ui/RecordRow.vue'
import { daysShown } from '../../../../shared/ui/tableDays'
import { words as entryWords } from '../../entries/presentation/words'

/**
 * The five newest entries by day, each opening its page, with a link to this month's entries. The card spans its row,
 * so from 42rem, the room a 1024 px window leaves beside the sidebar, it is a table whose columns carry each amount to its row's name.
 * Until the table has room for an Account column, each row names its account, or who paid for you, under its payee.
 */
const props = defineProps<{
  book: SpendingBook
  rates: RateBook
  day: CivilDate
}>()

const SHOWN = 5

const byId = computed(() => new Map(props.book.categories.map((category) => [category.id, category])))
const table = roomAtLeast(42)
const accountColumn = roomForAccountColumn()
const placeOf = useEntryPlaces()

const lines = computed(() => {
  const newest = entriesNewestFirst(props.book, props.rates).slice(0, SHOWN)
  const dayShown = daysShown(newest.map((row) => row.transaction.date))
  return newest.map((row, index) => {
    const place = placeOf.value(row).text
    const { title, details } = entryLine(row, byId.value, place)
    const day = recentDayLabel(row.transaction.date, props.day)
    const cells = entryCells(row, byId.value)
    return {
      row,
      place,
      title,
      day,
      dayShown: dayShown[index] ?? true,
      caption: [day, details].join(' · '),
      cells,
      payeeCaption: [accountColumn.value ? '' : place, cells.note].filter((part) => part !== '').join(' · '),
      euros: row.currency === EURO || row.euros === null ? '' : formatMoney(row.euros, 'always'),
    }
  })
})
</script>

<template>
  <AppCard v-if="lines.length > 0" :title="words.latest.title" :subtitle="words.latest.subtitle" data-testid="spending-latest">
    <FigureTable v-if="table" class="px-1 sm:px-2" :label="words.latest.title">
      <thead>
        <tr>
          <th scope="col" class="text-start">{{ entryWords.columns.day }}</th>
          <th scope="col" class="text-start">{{ entryWords.columns.payee }}</th>
          <th scope="col" class="text-start">{{ entryWords.columns.category }}</th>
          <th v-if="accountColumn" scope="col" class="text-start" data-testid="spending-latest-account-column">{{ entryWords.columns.account }}</th>
          <th scope="col" class="text-end">{{ entryWords.columns.amount }}</th>
        </tr>
      </thead>
      <tbody>
        <RecordRow v-for="line in lines" :key="line.row.transaction.id" :to="entryLink(line.row.transaction)">
          <td class="align-top text-toned">
            <span :class="{ 'sr-only': !line.dayShown }">{{ line.day }}</span>
          </td>
          <th scope="row" class="cell-wraps text-start align-top font-normal">
            <DrillLink v-if="line.cells.payee !== ''" kind="record" :to="entryLink(line.row.transaction)" in-cell class="text-highlighted" data-testid="spending-latest-row">{{
              line.cells.payee
            }}</DrillLink>
            <DrillLink v-else kind="record" :to="entryLink(line.row.transaction)" :label="line.title" in-cell class="text-muted" data-testid="spending-latest-row">–</DrillLink>
            <span v-if="line.payeeCaption !== ''" class="block type-caption">{{ line.payeeCaption }}</span>
          </th>
          <td class="cell-wraps align-top text-toned">{{ line.cells.category }}</td>
          <td v-if="accountColumn" class="cell-wraps align-top text-toned">{{ line.place }}</td>
          <td class="text-end align-top">
            <AccountMoneyText :cents="line.row.transaction.amount" :currency="line.row.currency" :tone="rowTone(line.row.items, book.categories)" />
            <span v-if="line.euros !== ''" class="block figure type-caption">{{ line.euros }}</span>
          </td>
        </RecordRow>
      </tbody>
    </FigureTable>
    <ul v-else class="near-figures flex flex-col pb-2">
      <li v-for="line in lines" :key="line.row.transaction.id" class="border-t border-default first:border-t-0">
        <ListRow :to="entryLink(line.row.transaction)" :title="line.title" :caption="line.caption" data-testid="spending-latest-row">
          <template #amount>
            <AccountMoneyText :cents="line.row.transaction.amount" :currency="line.row.currency" :tone="rowTone(line.row.items, book.categories)" />
            <span v-if="line.euros !== ''" class="figure type-caption">{{ line.euros }}</span>
          </template>
        </ListRow>
      </li>
    </ul>
    <div class="px-4 pb-4 sm:px-5">
      <UButton
        :to="transactionsLink(monthOf(day))"
        :label="words.latest.allEntries"
        trailing-icon="i-lucide-arrow-right"
        color="neutral"
        variant="link"
        class="px-0"
        data-testid="spending-latest-all"
      />
    </div>
  </AppCard>
</template>
