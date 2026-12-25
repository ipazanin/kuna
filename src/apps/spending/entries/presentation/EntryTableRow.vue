<script setup lang="ts">
import { computed } from 'vue'

import { entryAsked } from './entryAsked'
import type { EntryCells, EntryLead } from './entryLine'
import { words } from './words'
import ReceiptCameraButton from '../../receipts/presentation/ReceiptCameraButton.vue'
import RowLines from '../../receipts/presentation/RowLines.vue'
import { rowTone } from '../../categories/presentation/amountTone'
import { LINK_TONE } from '../../links/presentation/linkLine'
import type { LinkLine } from '../../links/presentation/linkLine'
import type { EuroRow } from '../../rates/domain/euroRows'
import type { Category } from '../../workbook/domain/category'
import { hasParts, holdsReceipt } from '../../workbook/domain/rowItems'
import type { Transaction } from '../../workbook/domain/transaction'
import AccountMoneyText from '../../accounts/presentation/AccountMoneyText.vue'
import { entryLink } from '../../overview/presentation/spendingLinks'
import type { AskedElement } from '../../../../shared/ai/presentation/chatDock'
import { useChatElement } from '../../../../shared/ai/presentation/chatDock'
import { dayLabel } from '../../../../shared/calendar/dayLabel'
import type { RecordId } from '../../../../shared/storage/domain/recordId'
import DrillLink from '../../../../shared/ui/DrillLink.vue'
import NoteLine from '../../../../shared/ui/NoteLine.vue'
import RecordRow from '../../../../shared/ui/RecordRow.vue'

/** One entry as a row of a table of entries: a row that opens its page, or picks it while rows are being selected, with its marks and parts under its name and the camera for its receipt at its end. */
const props = defineProps<{
  row: EuroRow
  /** Whether its day shows, which only the first row of a day does. A screen reader reads the day on every row. */
  dayShown: boolean
  categories: readonly Category[]
  /** What the row reads as, which names its link and its box. */
  title: string
  cells: EntryCells
  colour: string
  euros: string
  /** The record in another app the entry is linked to, or null. */
  link: LinkLine | null
  /** The names of its labels, or blank. */
  labels: string
  /** Whether it is picked while rows are being selected, or null while a tap opens its page. */
  picked: boolean | null
  takesReceipt: boolean
  /** Whether the table has a column for the receipt camera. */
  receiptColumn: boolean
  receiptBoxes: boolean
  homes: ReadonlyMap<RecordId, string>
  /** Its account or who paid it for you, or null on an account's own page. */
  place: string | null
  /** Whether the table has a column for its place. Without one the place shows under its name. */
  placeColumn: boolean
  lead: EntryLead
}>()

const emit = defineEmits<{ pick: [entry: Transaction]; receipt: [entry: AskedElement]; menu: [] }>()

const asked = computed(() => entryAsked(props.row.transaction, props.row.account))
const { marked } = useChatElement(asked, 'row')
const page = computed(() => entryLink(props.row.transaction))
/** The heading cell names the payee, or on a payee's own page the category, which then has no column of its own. */
const named = computed(() => (props.lead === 'payee' ? props.cells.payee : props.cells.category))
const caption = computed(() => [props.placeColumn ? '' : (props.place ?? ''), props.cells.note].filter((part) => part !== '').join(' · '))
</script>

<template>
  <RecordRow
    :to="page"
    :picked="picked"
    :pick-name="title"
    :menu="picked === null"
    v-bind="marked"
    data-testid="spending-row"
    :data-amount="row.transaction.amount"
    @pick="emit('pick', row.transaction)"
    @menu="emit('menu')"
  >
    <td class="align-top text-toned">
      <span :class="{ 'sr-only': !dayShown }">{{ dayLabel(row.transaction.date) }}</span>
    </td>
    <th scope="row" class="cell-wraps text-start align-top font-normal wrap-anywhere">
      <span class="flex items-start gap-2">
        <span v-if="lead === 'category'" class="mt-1.5 size-2.5 shrink-0 rounded-full" :style="{ background: colour }" aria-hidden="true" />
        <span class="flex min-w-0 flex-1 flex-col items-start gap-0.5">
          <DrillLink kind="record" :to="picked === null ? page : null" v-bind="named === '' ? { label: title } : {}" in-cell class="text-highlighted">{{ named === '' ? '–' : named }}</DrillLink>
          <span v-if="caption !== ''" class="type-caption">{{ caption }}</span>
          <NoteLine v-if="row.transaction.pending" as="span" tone="muted" icon="i-lucide-clock" data-testid="spending-row-pending">{{ words.notBookedYet }}</NoteLine>
          <NoteLine v-if="link !== null" as="span" :tone="LINK_TONE[link.look]" :icon="link.icon" data-testid="spending-row-link">{{ link.text }}</NoteLine>
          <NoteLine v-if="labels !== ''" as="span" tone="muted" icon="i-lucide-tag" data-testid="spending-row-labels">{{ labels }}</NoteLine>
          <RowLines v-if="hasParts(row.items)" :lines="row.items" :categories="categories" :currency="row.currency" :homes="homes" class="self-stretch pt-1" />
        </span>
      </span>
    </th>
    <td v-if="lead === 'payee'" class="cell-wraps align-top text-toned wrap-anywhere">
      <span class="flex items-start gap-2">
        <span class="mt-1.5 size-2.5 shrink-0 rounded-full" :style="{ background: colour }" aria-hidden="true" />
        <span class="min-w-0">{{ cells.category }}</span>
      </span>
    </td>
    <td v-if="placeColumn" class="cell-wraps align-top text-toned wrap-anywhere" data-testid="spending-row-place">{{ place }}</td>
    <td class="text-end align-top">
      <AccountMoneyText :cents="row.transaction.amount" :currency="row.currency" :tone="rowTone(row.items, categories)" />
      <span v-if="euros !== ''" class="block figure type-caption">{{ euros }}</span>
    </td>
    <td v-if="receiptColumn" class="align-top">
      <ReceiptCameraButton :label="asked.label" :available="takesReceipt" :held="holdsReceipt(row.items)" :boxed="receiptBoxes" testid="spending-row-receipt" @take="emit('receipt', asked)" />
    </td>
  </RecordRow>
</template>
