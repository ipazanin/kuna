<script setup lang="ts">
import { computed } from 'vue'
import { labelsOf } from '../../../../shared/categorising/domain/labels'
import type { Label } from '../../../../shared/categorising/domain/labels'

import { categoryColours } from '../../categories/presentation/categoryColours'
import { filedAsBought } from '../../links/domain/linkTarget'
import { useLinkLines } from '../../links/presentation/linkLine'
import type { LinkLine } from '../../links/presentation/linkLine'
import type { EuroRow } from '../../rates/domain/euroRows'
import type { Category } from '../../workbook/domain/category'
import type { RecordId } from '../../../../shared/storage/domain/recordId'
import { holdsReceipt, linkOfItems } from '../../workbook/domain/rowItems'
import type { Transaction } from '../../workbook/domain/transaction'
import EntryRow from './EntryRow.vue'
import EntryTableRow from './EntryTableRow.vue'
import SharedCostRow from '../../sharedCosts/presentation/SharedCostRow.vue'
import SharedCostTableRows from '../../sharedCosts/presentation/SharedCostTableRows.vue'
import type { EntriesLine, SharedCostEntry } from '../../sharedCosts/domain/sharedCostEntries'
import { entryCells, entryLine } from './entryLine'
import type { EntryCells, EntryLead } from './entryLine'
import { words } from './words'
import { words as screenWords } from '../../screenWords'
import type { CivilDate } from '../../../../shared/calendar/civilDate'
import { dayLabel } from '../../../../shared/calendar/dayLabel'
import { EURO } from '../../../../shared/money/currencyCode'
import { formatMoney } from '../../../../shared/money/moneyFormat'
import type { AskedElement } from '../../../../shared/ai/presentation/chatDock'
import { assistKeyKept } from '../../../../shared/ai/presentation/aiProvider'
import { roomAtLeast } from '../../../../shared/layout/pageRoom'
import FigureTable from '../../../../shared/ui/FigureTable.vue'
import { words as uiWords } from '../../../../shared/ui/words'

/**
 * Entries and shared costs in the order given, a shared cost with its entries under it, each entry and shared cost a row that opens its page, or picks it while rows are being selected, with a camera for its receipt: who was paid or paid you, its category with its colour, its account, the record in another app it is linked to, its labels, and its amount in the account's currency, with euros under a foreign one.
 * From 42rem, the room a 1024 px window leaves beside the sidebar, the list spans its card as a table with a column for the day, the payee, the category, the account and the amount. Narrower it runs by day.
 */
const props = withDefaults(
  defineProps<{
    /** Newest first. */
    lines: readonly EntriesLine[]
    categories: readonly Category[]
    /** The file's labels, which each row names in its caption. */
    labels: readonly Label[]
    /** The entries picked while rows are being selected, or null while a tap opens an entry's page. */
    picked?: ReadonlySet<RecordId> | null
    /** False on an account's own page, where every row is on that account. */
    showAccount?: boolean
    heading?: 'h2' | 'h3'
    /** Whether an entry offers to take a receipt photo. */
    takesReceipt: (entry: Transaction) => boolean
    /** The names of the shared costs a part may be in, by their ids. */
    homes?: ReadonlyMap<RecordId, string>
    /** What each row leads with. A payee's own page names the payee, so its rows lead with their category or note, and its table has no Payee column. */
    lead?: EntryLead
  }>(),
  { showAccount: true, heading: 'h2', picked: null, homes: () => new Map(), lead: 'payee' },
)

const emit = defineEmits<{ pick: [entry: Transaction]; receipt: [entry: AskedElement] }>()

const table = roomAtLeast(42)
const colours = computed(() => categoryColours(props.categories))
const receiptBoxes = computed(() => props.lines.some((line) => line.kind === 'entry' && holdsReceipt(line.row.items)))
/** The table keeps a column for the camera while a row can show one, and leaves it out while rows are being picked, as a list row hides its camera. */
const receiptColumn = computed(() => props.picked === null && (assistKeyKept.value || receiptBoxes.value))
const linkLineOf = useLinkLines()
const byId = computed(() => new Map(props.categories.map((category) => [category.id, category])))
const labelNames = computed(() => new Map(props.labels.map((label) => [label.id, label.name])))

interface Line {
  readonly kind: 'entry'
  readonly row: EuroRow
  readonly title: string
  readonly colour: string
  readonly details: string
  readonly cells: EntryCells
  readonly euros: string
  readonly link: LinkLine | null
  /** The names of the labels the entry's parts carry, or blank. */
  readonly labels: string
}

/** A shared cost with the colour of its category's dot. */
interface SharedLine {
  readonly kind: 'shared-cost'
  readonly entry: SharedCostEntry
  readonly colour: string
}

function dotColour(category: Category | null): string {
  return `var(${category === null ? '--chart-deemphasis' : colours.value(category)})`
}

const shown = computed(() =>
  props.lines.map((listed): Line | SharedLine => {
    if (listed.kind === 'shared-cost') return { kind: 'shared-cost', entry: listed.entry, colour: dotColour(byId.value.get(listed.entry.sharedCost.category) ?? null) }
    const { row } = listed
    const { transaction, account } = row
    const entryLink = linkOfItems(row.items)
    const { title, details, category } = entryLine(row, byId.value, props.showAccount, props.homes, props.lead)
    return {
      kind: 'entry',
      row,
      title,
      colour: dotColour(category),
      details,
      cells: entryCells(row, byId.value, props.homes),
      euros: account.currency === EURO || row.euros === null ? '' : formatMoney(row.euros, 'always'),
      link: entryLink === null ? null : linkLineOf.value(entryLink, { amount: transaction.amount, currency: account.currency, bought: filedAsBought(row.items, props.categories) }),
      labels: labelsOf(row.items)
        .flatMap((id) => labelNames.value.get(id) ?? [])
        .join(', '),
    }
  }),
)

function dayOf(line: Line | SharedLine): CivilDate {
  return line.kind === 'entry' ? line.row.transaction.date : line.entry.sharedCost.day
}

function keyOf(line: Line | SharedLine): RecordId {
  return line.kind === 'entry' ? line.row.transaction.id : line.entry.sharedCost.id
}

/** The list's days, each with its lines in the order given. */
const days = computed(() => {
  const groups: { day: CivilDate; lines: (Line | SharedLine)[] }[] = []
  for (const line of shown.value) {
    const last = groups.at(-1)
    if (last?.day === dayOf(line)) last.lines.push(line)
    else groups.push({ day: dayOf(line), lines: [line] })
  }
  return groups
})

/** The table's bodies: each run of entries in one, and each shared cost in one of its own with its entries' rows. */
const bodies = computed(() => {
  const groups: ({ kind: 'entries'; key: RecordId; lines: Line[] } | SharedLine)[] = []
  for (const line of shown.value) {
    const last = groups.at(-1)
    if (line.kind === 'shared-cost') groups.push(line)
    else if (last?.kind === 'entries') last.lines.push(line)
    else groups.push({ kind: 'entries', key: line.row.transaction.id, lines: [line] })
  }
  return groups
})
</script>

<template>
  <FigureTable v-if="table" class="px-1 pb-2 sm:px-2" :label="screenWords.entries">
    <thead>
      <tr>
        <th v-if="picked !== null" scope="col">
          <span class="sr-only">{{ uiWords.selection.column }}</span>
        </th>
        <th scope="col" class="text-start">{{ words.columns.day }}</th>
        <th v-if="lead === 'payee'" scope="col" class="text-start">{{ words.columns.payee }}</th>
        <th scope="col" class="text-start">{{ words.columns.category }}</th>
        <th v-if="showAccount" scope="col" class="text-start">{{ words.columns.account }}</th>
        <th scope="col" class="text-end">{{ words.columns.amount }}</th>
        <th v-if="receiptColumn" scope="col">
          <span class="sr-only">{{ words.columns.receipt }}</span>
        </th>
      </tr>
    </thead>
    <template v-for="body in bodies" :key="body.kind === 'entries' ? body.key : body.entry.sharedCost.id">
      <SharedCostTableRows
        v-if="body.kind === 'shared-cost'"
        :entry="body.entry"
        :categories="categories"
        :labels="labels"
        :colour="body.colour"
        :picking="picked !== null"
        :show-account="showAccount"
        :lead="lead"
        :receipt-column="receiptColumn"
      />
      <tbody v-else class="ruled-body">
        <EntryTableRow
          v-for="line in body.lines"
          :key="line.row.transaction.id"
          :row="line.row"
          :categories="categories"
          :title="line.title"
          :cells="line.cells"
          :colour="line.colour"
          :euros="line.euros"
          :link="line.link"
          :labels="line.labels"
          :picked="picked === null ? null : picked.has(line.row.transaction.id)"
          :takes-receipt="takesReceipt(line.row.transaction)"
          :receipt-column="receiptColumn"
          :receipt-boxes="receiptBoxes"
          :homes="homes"
          :show-account="showAccount"
          :lead="lead"
          @pick="emit('pick', $event)"
          @receipt="emit('receipt', $event)"
        />
      </tbody>
    </template>
  </FigureTable>
  <div v-else class="near-figures pb-2">
    <section v-for="group in days" :key="group.day">
      <component :is="heading" class="group-row px-4 py-2.5 type-body sm:px-5" data-testid="spending-day">{{ dayLabel(group.day) }}</component>
      <ul class="row-list divide-y divide-default">
        <template v-for="line in group.lines" :key="keyOf(line)">
          <SharedCostRow
            v-if="line.kind === 'shared-cost'"
            :entry="line.entry"
            :categories="categories"
            :labels="labels"
            :colour="line.colour"
            :picking="picked !== null"
            :show-account="showAccount"
            :receipt-boxes="receiptBoxes"
          />
          <EntryRow
            v-else
            :row="line.row"
            :categories="categories"
            :title="line.title"
            :colour="line.colour"
            :details="line.details"
            :euros="line.euros"
            :link="line.link"
            :labels="line.labels"
            :picked="picked === null ? null : picked.has(line.row.transaction.id)"
            :takes-receipt="takesReceipt(line.row.transaction)"
            :receipt-boxes="receiptBoxes"
            :homes="homes"
            @pick="emit('pick', $event)"
            @receipt="emit('receipt', $event)"
          />
        </template>
      </ul>
    </section>
  </div>
</template>
