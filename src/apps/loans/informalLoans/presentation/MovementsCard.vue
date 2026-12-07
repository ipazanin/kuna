<script setup lang="ts">
import { computed, ref } from 'vue'

import { movementLink } from '../../overview/presentation/loanLinks'
import type { InformalLoanBook } from '../../workbook/domain/readLoanBook'
import { whoOwes } from './informalLoanView'
import type { MovementLine } from './informalLoanView'
import { words } from './words'
import { dayLabel } from '../../../../shared/calendar/dayLabel'
import { roomAtLeast } from '../../../../shared/layout/pageRoom'
import { absMoney } from '../../../../shared/money/money'
import { formatMoney } from '../../../../shared/money/moneyFormat'
import { plural } from '../../../../shared/text/translation'
import AppCard from '../../../../shared/ui/AppCard.vue'
import DrillLink from '../../../../shared/ui/DrillLink.vue'
import EmptyState from '../../../../shared/ui/EmptyState.vue'
import FigureTable from '../../../../shared/ui/FigureTable.vue'
import ListRow from '../../../../shared/ui/ListRow.vue'
import MoneyText from '../../../../shared/ui/MoneyText.vue'
import RecordRow from '../../../../shared/ui/RecordRow.vue'
import ShowAllButton, { FIRST_SHOWN } from '../../../../shared/ui/ShowAllButton.vue'

/** An informal loan's movements, newest first, each opening its page, with what is owed after it. From 42rem, the room a 1024 px window leaves beside the sidebar, it is a table. */
const props = defineProps<{
  book: InformalLoanBook
  /** The loan's movements as the list shows them, newest first. */
  lines: readonly MovementLine[]
}>()

const table = roomAtLeast(42)
const showAll = ref(false)
const shown = computed(() => (showAll.value ? props.lines : props.lines.slice(0, FIRST_SHOWN)))
</script>

<template>
  <AppCard
    :title="words.movements.title"
    :subtitle="book.loan.direction === 'owed-to-you' ? words.movements.subtitleOwedToYou : words.movements.subtitle"
    collapse-id="loans.movements"
    :summary="plural(words.tiles.movements(lines.length), lines.length)"
    data-testid="movement-list"
  >
    <EmptyState v-if="lines.length === 0" line :title="words.movements.none(formatMoney(book.loan.openingBalance))" />
    <FigureTable v-else-if="table" class="mt-2 px-1 sm:px-2" :label="words.movements.title">
      <thead>
        <tr>
          <th scope="col" class="text-start">{{ words.movements.date }}</th>
          <th scope="col" class="text-start">{{ words.movements.what }}</th>
          <th scope="col" class="text-end">{{ words.movements.amount }}</th>
          <th scope="col" class="text-end">{{ words.movements.owedAfter }}</th>
        </tr>
      </thead>
      <tbody>
        <RecordRow v-for="line in shown" :key="line.movement.id" :to="movementLink(line.movement)" data-testid="movement-line">
          <td class="align-top text-toned">{{ dayLabel(line.movement.date) }}</td>
          <th scope="row" class="cell-wraps text-start align-top font-normal">
            <DrillLink kind="record" :to="movementLink(line.movement)" class="text-highlighted">{{ line.kind }}</DrillLink>
            <span v-if="line.movement.note !== ''" class="block type-caption">{{ line.movement.note }}</span>
          </th>
          <td class="text-end align-top"><MoneyText v-bind="line.amount" /></td>
          <td class="text-end align-top">
            <MoneyText :cents="absMoney(line.owedAfter)" />
            <span class="block type-caption">{{ whoOwes(line.owedAfter) }}</span>
          </td>
        </RecordRow>
      </tbody>
    </FigureTable>
    <ul v-else class="row-list flex flex-col py-2">
      <li v-for="line in shown" :key="line.movement.id" class="border-t border-default first:border-t-0">
        <ListRow
          :to="movementLink(line.movement)"
          :title="line.kind"
          :caption="[dayLabel(line.movement.date), line.movement.note].filter((part) => part !== '').join(', ')"
          data-testid="movement-line"
        >
          <template #amount><MoneyText v-bind="line.amount" /></template>
          <template #details>
            <span class="type-caption">
              {{ whoOwes(line.owedAfter) }}
              <MoneyText v-if="line.owedAfter !== 0" :cents="absMoney(line.owedAfter)" />
            </span>
          </template>
        </ListRow>
      </li>
    </ul>
    <div v-if="lines.length > FIRST_SHOWN" class="px-4 pb-4 sm:px-5">
      <ShowAllButton v-model:expanded="showAll" :total="lines.length" />
    </div>
  </AppCard>
</template>
