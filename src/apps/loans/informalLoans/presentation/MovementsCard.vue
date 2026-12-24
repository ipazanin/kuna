<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'

import { movementEntries, owningEntry } from '../application/movementEntries'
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
import { daysShown } from '../../../../shared/ui/tableDays'
import { useVirtualRows } from '../../../../shared/ui/virtualRows'

/**
 * An informal loan's movements, newest first, each opening its page, with what is owed after it and where someone else paid for you. From 42rem, the room a 1024 px
 * window leaves beside the sidebar, it is a table. Every movement shows, and a long list renders only the rows near the window.
 */
const props = defineProps<{
  book: InformalLoanBook
  /** The loan's movements as the list shows them, newest first. */
  lines: readonly MovementLine[]
}>()

const table = roomAtLeast(42)

const entries = computed(() => movementEntries())

/** Where someone else paid for you on the movement, or an empty text when nobody did. */
function paidForYou(line: MovementLine): string {
  const owner = owningEntry(entries.value, line.movement)
  return owner === null ? '' : words.movements.paidForYou(owner.payee)
}

const start = useTemplateRef<HTMLElement>('start')
const movementKeys = computed(() => props.lines.map((line) => line.movement.id))
const { items, before, after, measure, focusIn, focusOut } = useVirtualRows({
  keys: () => movementKeys.value,
  estimate: () => (table.value ? 58 : 64),
  start,
  startEdge: () => (table.value ? 'bottom' : 'top'),
})
const movementDaysShown = computed(() => daysShown(props.lines.map((line) => line.movement.date)))
const shown = computed(() =>
  items.value.flatMap(({ index }) => {
    const line = props.lines[index]
    return line === undefined ? [] : [{ index, line, dayShown: movementDaysShown.value[index] ?? true }]
  }),
)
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
    <FigureTable v-else-if="table" class="px-1 pb-2 sm:px-2" :label="words.movements.title" :row-count="1 + lines.length" fixed @focusin="focusIn" @focusout="focusOut">
      <thead ref="start">
        <tr>
          <th scope="col" class="w-28 text-start">{{ words.movements.date }}</th>
          <th scope="col" class="text-start">{{ words.movements.what }}</th>
          <th scope="col" class="w-28 text-end @4xl:w-36">{{ words.movements.amount }}</th>
          <th scope="col" class="w-44 text-end">{{ words.movements.owedAfter }}</th>
        </tr>
      </thead>
      <tbody v-if="before > 0" aria-hidden="true">
        <tr>
          <td colspan="4" class="p-0" :style="{ height: `${before}px` }" />
        </tr>
      </tbody>
      <tbody v-for="{ index, line, dayShown } in shown" :key="line.movement.id" :ref="measure" :data-index="index" class="ruled-body">
        <RecordRow :to="movementLink(line.movement)" :aria-rowindex="index + 2" data-testid="movement-line">
          <td class="align-top text-toned">
            <span :class="{ 'sr-only': !dayShown }">{{ dayLabel(line.movement.date) }}</span>
          </td>
          <th scope="row" class="cell-wraps text-start align-top font-normal wrap-anywhere">
            <DrillLink kind="record" :to="movementLink(line.movement)" in-cell class="text-highlighted">{{ line.kind }}</DrillLink>
            <span v-if="line.movement.note !== ''" class="block type-caption">{{ line.movement.note }}</span>
            <span v-if="paidForYou(line) !== ''" class="block type-caption" data-testid="movement-line-paid-for-you">{{ paidForYou(line) }}</span>
          </th>
          <td class="text-end align-top"><MoneyText v-bind="line.amount" /></td>
          <td class="cell-wraps text-end align-top wrap-anywhere">
            <MoneyText :cents="absMoney(line.owedAfter)" />
            <span class="block type-caption">{{ whoOwes(line.owedAfter) }}</span>
          </td>
        </RecordRow>
      </tbody>
      <tbody v-if="after > 0" aria-hidden="true">
        <tr>
          <td colspan="4" class="p-0" :style="{ height: `${after}px` }" />
        </tr>
      </tbody>
    </FigureTable>
    <div v-else class="pb-2">
      <ul ref="start" class="row-list flex flex-col" :style="{ paddingTop: `${before}px`, paddingBottom: `${after}px` }" @focusin="focusIn" @focusout="focusOut">
        <li
          v-for="{ index, line } in shown"
          :key="line.movement.id"
          :ref="measure"
          :data-index="index"
          :aria-setsize="lines.length"
          :aria-posinset="index + 1"
          class="border-t border-default first:border-t-0"
        >
          <ListRow
            :to="movementLink(line.movement)"
            :title="line.kind"
            :caption="[dayLabel(line.movement.date), line.movement.note, paidForYou(line)].filter((part) => part !== '').join(', ')"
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
    </div>
  </AppCard>
</template>
