<script setup lang="ts">
import { computed, ref } from 'vue'
import type { RouteLocationRaw } from 'vue-router'

import type { HoldingFigures } from '../domain/holding'
import type { LatestRecord } from '../domain/latestRecords'
import { tradeTotal } from '../domain/lots'
import { transactionLink } from '../../transactions/presentation/transactionPages'
import { words as recordWords } from '../../workbook/domain/words'
import { QUANTITY_PLACES, unitsText } from './holdingText'
import { words } from './words'
import { dayLabel } from '../../../../shared/calendar/dayLabel'
import { DECIMAL_ZERO } from '../../../../shared/money/decimal'
import { formatCurrencyAmount, formatQuantity, formatUnitPrice } from '../../../../shared/money/moneyFormat'
import { plural } from '../../../../shared/text/translation'
import AppCard from '../../../../shared/ui/AppCard.vue'
import DrillLink from '../../../../shared/ui/DrillLink.vue'
import RecordRow from '../../../../shared/ui/RecordRow.vue'
import { daysShown } from '../../../../shared/ui/tableDays'
import FigureTable from '../../../../shared/ui/FigureTable.vue'
import MoneyText from '../../../../shared/ui/MoneyText.vue'
import ShowAllButton, { FIRST_SHOWN } from '../../../../shared/ui/ShowAllButton.vue'
import type { Money } from '../../../../shared/money/money'

/** A holding's trades, the transfers that moved its units, its splits and its spin-offs, newest first, with what each moved, each opening its page. */
const props = defineProps<{
  holding: HoldingFigures
  /** The holding's records newest first. Its income has a card of its own. */
  records: readonly LatestRecord[]
}>()

type HoldingRecord = Extract<LatestRecord, { readonly kind: 'trade' | 'transfer' | 'split' | 'spin-off' }>

interface Line {
  readonly key: string
  readonly to: RouteLocationRaw
  readonly date: string
  /** False below another record of the same day, whose row keeps the day for a screen reader alone. */
  readonly dayShown: boolean
  readonly kind: string
  /** Each on a line of its own, so a narrow card wraps between them rather than inside one. */
  readonly details: readonly string[]
  /** Signed as it moved the account's cash, null for a record that moved none. */
  readonly euros: Money | null
  /** The amount in the quote currency and the rate it was converted at, for a trade in another currency. */
  readonly foreign: readonly string[]
}

function isHoldingRecord(entry: LatestRecord): entry is HoldingRecord {
  return entry.kind === 'trade' || entry.kind === 'transfer' || entry.kind === 'split' || entry.kind === 'spin-off'
}

function lineOf(entry: HoldingRecord, dayShown: boolean): Line {
  const { instrument } = props.holding
  const base = { key: entry.record.id, to: transactionLink(entry), date: dayLabel(entry.record.date), dayShown, euros: null, foreign: [] }
  switch (entry.kind) {
    case 'trade': {
      const trade = entry.record
      const units = unitsText(trade.quantity)
      const fee = trade.fees === null || trade.fees === DECIMAL_ZERO ? [] : [words.transactions.fee(formatCurrencyAmount(trade.fees, instrument.currency))]
      return {
        ...base,
        kind: recordWords.sides[trade.side],
        details: [[words.unitsAtPrice(units, formatUnitPrice(trade.price, instrument.currency)), ...fee].join(', '), entry.account.name],
        euros: entry.euros,
        foreign: trade.rate === null ? [] : [formatCurrencyAmount(tradeTotal(trade, instrument.quoted), instrument.currency), words.transactions.atRate(formatQuantity(trade.rate, QUANTITY_PLACES))],
      }
    }
    case 'transfer':
      return {
        ...base,
        kind: words.transactions.transfer,
        details: [entry.record.moved.kind === 'units' ? unitsText(entry.record.moved.quantity) : '', words.transactions.moved(entry.from.name, entry.to.name)].filter((part) => part !== ''),
      }
    case 'split':
      return { ...base, kind: words.transactions.split, details: [words.transactions.ratio(entry.record.newUnits, entry.record.oldUnits)] }
    case 'spin-off': {
      const quantity = unitsText(entry.record.quantity)
      const received = entry.record.received === instrument.id
      return { ...base, kind: words.transactions.spinOff, details: [quantity, received ? words.transactions.received(entry.instrument.name) : words.transactions.gave(entry.received.name)] }
    }
  }
}

const lines = computed(() => {
  const records = props.records.filter(isHoldingRecord)
  const dayShown = daysShown(records.map((entry) => entry.record.date))
  return records.map((entry, index) => lineOf(entry, dayShown[index] ?? true))
})
const showAll = ref(false)
const shown = computed(() => (showAll.value ? lines.value : lines.value.slice(0, FIRST_SHOWN)))
</script>

<template>
  <AppCard :title="words.transactions.title" :subtitle="plural(words.transactions.count(lines.length), lines.length)" data-testid="holding-records">
    <FigureTable class="mb-2 px-1 sm:px-2" :label="words.transactions.title">
      <thead>
        <tr>
          <th scope="col" class="text-start">{{ words.transactions.date }}</th>
          <th scope="col" class="text-start">{{ words.transactions.what }}</th>
          <th scope="col" class="text-end">{{ words.transactions.amount }}</th>
        </tr>
      </thead>
      <tbody>
        <RecordRow v-for="line in shown" :key="line.key" :to="line.to" data-testid="holding-record">
          <td class="align-top text-toned">
            <span :class="{ 'sr-only': !line.dayShown }">{{ line.date }}</span>
          </td>
          <th scope="row" class="cell-wraps text-start align-top font-normal">
            <DrillLink kind="record" :to="line.to" :label="`${line.kind}, ${line.date}`" in-cell class="text-highlighted" data-testid="holding-record-open">{{ line.kind }}</DrillLink>
            <span v-for="detail in line.details" :key="detail" class="block type-caption">{{ detail }}</span>
          </th>
          <td class="cell-wraps text-end align-top">
            <MoneyText v-if="line.euros !== null" :cents="line.euros" tone="flow" />
            <span v-for="part in line.foreign" :key="part" class="block type-caption">{{ part }}</span>
          </td>
        </RecordRow>
      </tbody>
    </FigureTable>
    <div v-if="lines.length > FIRST_SHOWN" class="px-4 pb-4 sm:px-5">
      <ShowAllButton v-model:expanded="showAll" :total="lines.length" />
    </div>
  </AppCard>
</template>
