<script setup lang="ts">
import { computed } from 'vue'

import type { TradeEffect } from '../domain/transactionEffect'
import { words } from './words'
import { QUANTITY_PLACES } from '../../holdings/presentation/holdingText'
import { words as taxWords } from '../../tax/presentation/words'
import type { Instrument } from '../../workbook/domain/instrument'
import type { Trade } from '../../workbook/domain/trade'
import { dayLabel } from '../../../../shared/calendar/dayLabel'
import { formatCurrencyAmount, formatMoney, formatQuantity } from '../../../../shared/money/moneyFormat'
import AppCard from '../../../../shared/ui/AppCard.vue'
import FactGrid from '../../../../shared/ui/FactGrid.vue'
import type { Fact } from '../../../../shared/ui/FactGrid.vue'
import FigureTable from '../../../../shared/ui/FigureTable.vue'
import MoneyText from '../../../../shared/ui/MoneyText.vue'
import NoteLine from '../../../../shared/ui/NoteLine.vue'

/** What a buy or a sale did to its holding's lots: the lot a buy opened, or each lot a sale closed with its gain, and whether it was past two years once the tax shows. */
const props = defineProps<{
  trade: Trade
  instrument: Instrument
  effect: TradeEffect
  taxShown: boolean
}>()

const units = (quantity: Trade['quantity']): string => words.lines.units(formatQuantity(quantity, QUANTITY_PLACES))

const opened = computed((): Fact[] => {
  const { figures } = props.effect
  return [
    { label: words.lots.units, value: units(props.trade.quantity) },
    { label: words.lots.cost, value: formatMoney(figures.euros), ...(props.trade.rate === null ? {} : { caption: formatCurrencyAmount(figures.total, props.instrument.currency) }) },
    ...(props.taxShown ? [{ label: words.lots.taxFreeFrom, value: dayLabel(props.effect.taxFreeFrom) }] : []),
  ]
})
</script>

<template>
  <AppCard
    :title="trade.side === 'buy' ? words.lots.openedTitle : words.lots.closedTitle"
    :subtitle="trade.side === 'buy' ? words.lots.openedSubtitle : words.lots.closedSubtitle"
    data-testid="transaction-lots"
  >
    <FactGrid v-if="trade.side === 'buy'" :facts="opened" class="px-4 pt-3 pb-4 sm:px-5" />
    <NoteLine v-else-if="effect.figures.beyondHeld" size="body" tone="warning" class="px-4 pt-3 pb-4 sm:px-5" data-testid="transaction-beyond-held">{{
      words.summary.beyondHeld(dayLabel(trade.date))
    }}</NoteLine>
    <FigureTable v-else-if="effect.sale !== null" class="mt-2 mb-2 px-1 sm:px-2" :label="words.lots.closedTitle">
      <thead>
        <tr>
          <th scope="col" class="text-start">{{ words.lots.bought }}</th>
          <th scope="col" class="text-end">{{ words.lots.units }}</th>
          <th scope="col" class="hidden text-end @sm:table-cell">{{ words.lots.cost }}</th>
          <th scope="col" class="text-end">{{ words.lots.gain }}</th>
          <th v-if="taxShown" scope="col" class="text-end">{{ taxWords.sales.status }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="line in effect.sale.lines" :key="`${line.realised.opened}-${line.realised.quantity}`" data-testid="transaction-lot">
          <th scope="row" class="text-start font-normal text-toned">{{ dayLabel(line.realised.opened) }}</th>
          <td class="figure text-end">{{ formatQuantity(line.realised.quantity, QUANTITY_PLACES) }}</td>
          <td class="figure hidden text-end @sm:table-cell">{{ formatMoney(line.realised.cost) }}</td>
          <td class="text-end"><MoneyText :cents="line.realised.gain" tone="outcome" /></td>
          <td v-if="taxShown" class="cell-wraps text-end type-caption">{{ taxWords.sales.statuses[line.status] }}</td>
        </tr>
      </tbody>
    </FigureTable>
  </AppCard>
</template>
