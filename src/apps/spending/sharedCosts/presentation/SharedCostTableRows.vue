<script setup lang="ts">
import { computed } from 'vue'

import { sharedCostName } from './sharedCostNames'
import { words } from './words'
import type { SharedCostEntry } from '../domain/sharedCostEntries'
import { entryLink, sharedCostLink } from '../../overview/presentation/spendingLinks'
import AccountMoneyText from '../../accounts/presentation/AccountMoneyText.vue'
import type { EntryLead } from '../../entries/presentation/entryLine'
import { useEntryPlaces } from '../../entries/presentation/entryPlace'
import type { Category } from '../../workbook/domain/category'
import type { Label } from '../../../../shared/categorising/domain/labels'
import { dayLabel } from '../../../../shared/calendar/dayLabel'
import { sumAccountMoney } from '../../../../shared/money/accountMoney'
import { plural } from '../../../../shared/text/translation'
import DrillLink from '../../../../shared/ui/DrillLink.vue'
import MoneyText from '../../../../shared/ui/MoneyText.vue'
import NoteLine from '../../../../shared/ui/NoteLine.vue'
import RecordRow from '../../../../shared/ui/RecordRow.vue'

/**
 * A shared cost in a table of entries, in a body of its own: a row that opens its page, with its name, category, what it counts
 * in euros and its labels, and under it a row for each of its entries on its own day, which opens that entry's page. While
 * entries are being picked neither opens, and a dashed box says the shared cost is no entry to pick.
 */
const props = defineProps<{
  entry: SharedCostEntry
  categories: readonly Category[]
  labels: readonly Label[]
  /** The colour of its category's dot. */
  colour: string
  /** Whether entries are being picked. */
  picking: boolean
  /** False on an account's own page, where every row is on that account. */
  showAccount: boolean
  /** Whether the table has a column for the account. Without one each entry's account shows under its name. */
  accountColumn: boolean
  lead: EntryLead
  /** Whether the table has a column for the receipt camera, which a shared cost leaves empty. */
  receiptColumn: boolean
  /** The table's row this shared cost starts at, counted from its head, which a screen reader reads with the table's length. */
  firstRow: number
  /** Whether its day shows, which only the first row of a day does. A screen reader reads the day on every row. */
  dayShown: boolean
}>()

const placeOf = useEntryPlaces()
const sharedCost = computed(() => props.entry.sharedCost)
const name = computed(() => sharedCostName(sharedCost.value, props.categories))
const categoryName = computed(() => props.categories.find((category) => category.id === sharedCost.value.category)?.name ?? '')
const euros = computed(() => props.entry.counted.parts[0]?.euros ?? null)
const details = computed(() => [plural(words.row.entries(props.entry.members.length), props.entry.members.length), sharedCost.value.note].filter((part) => part !== '').join(' · '))
const labelNames = computed(() => sharedCost.value.labels.flatMap((id) => props.labels.find((label) => label.id === id)?.name ?? []).join(', '))
const members = computed(() =>
  props.entry.members.map(({ row, parts }, place) => ({
    row,
    rowIndex: props.firstRow + 1 + place,
    amount: sumAccountMoney(parts.map((part) => part.amount)),
    place: props.showAccount ? placeOf.value(row).text : '',
    name: [row.transaction.payee, dayLabel(row.transaction.date)].filter((part) => part !== '').join(' · '),
  })),
)
</script>

<template>
  <tbody class="ruled-body" data-testid="spending-shared-cost">
    <RecordRow :to="sharedCostLink(sharedCost)" :picked="picking ? false : null" unpickable :pick-name="name" :aria-rowindex="firstRow" data-testid="spending-shared-cost-open">
      <td class="align-top text-toned">
        <span :class="{ 'sr-only': !dayShown }">{{ dayLabel(sharedCost.day) }}</span>
      </td>
      <th scope="row" class="cell-wraps text-start align-top font-normal">
        <span class="flex items-start gap-2">
          <span v-if="lead === 'category'" class="mt-1.5 size-2.5 shrink-0 rounded-full" :style="{ background: colour }" aria-hidden="true" />
          <span class="flex min-w-0 flex-col gap-0.5">
            <DrillLink kind="record" :to="picking ? null : sharedCostLink(sharedCost)" in-cell class="text-highlighted">{{ name }}</DrillLink>
            <NoteLine as="span" tone="muted" icon="i-lucide-users">{{ details }}</NoteLine>
            <NoteLine v-if="sharedCost.settled" as="span" tone="muted" icon="i-lucide-check-check" data-testid="spending-shared-cost-settled">{{ words.row.settled }}</NoteLine>
            <NoteLine v-if="labelNames !== ''" as="span" tone="muted" icon="i-lucide-tag">{{ labelNames }}</NoteLine>
          </span>
        </span>
      </th>
      <td v-if="lead === 'payee'" class="cell-wraps align-top text-toned wrap-anywhere">
        <span class="flex items-start gap-2">
          <span class="mt-1.5 size-2.5 shrink-0 rounded-full" :style="{ background: colour }" aria-hidden="true" />
          <span class="min-w-0">{{ categoryName }}</span>
        </span>
      </td>
      <td v-if="accountColumn" />
      <td class="text-end align-top">
        <MoneyText v-if="euros !== null" :cents="euros" tone="flow" data-testid="spending-shared-cost-amount" />
        <span v-else class="cell-wraps type-caption">{{ words.row.notRated }}</span>
      </td>
      <td v-if="receiptColumn" />
    </RecordRow>
    <RecordRow
      v-for="member in members"
      :key="member.row.transaction.id"
      :to="entryLink(member.row.transaction)"
      :picked="picking ? false : null"
      unpickable
      :pick-name="member.name"
      :aria-rowindex="member.rowIndex"
      data-testid="spending-shared-cost-member"
    >
      <td class="align-top text-toned">{{ dayLabel(member.row.transaction.date) }}</td>
      <th scope="row" class="cell-wraps text-start align-top font-normal">
        <span class="flex flex-col items-start gap-0.5 ps-4.5">
          <DrillLink kind="record" :to="picking ? null : entryLink(member.row.transaction)" :label="member.name" in-cell class="text-toned">{{
            member.row.transaction.payee === '' ? '–' : member.row.transaction.payee
          }}</DrillLink>
          <span v-if="!accountColumn && member.place !== ''" class="type-caption">{{ member.place }}</span>
        </span>
      </th>
      <td v-if="lead === 'payee'" />
      <td v-if="accountColumn" class="cell-wraps align-top text-toned wrap-anywhere">{{ member.place }}</td>
      <td class="text-end align-top"><AccountMoneyText :cents="member.amount" :currency="member.row.currency" tone="flow" /></td>
      <td v-if="receiptColumn" />
    </RecordRow>
  </tbody>
</template>
