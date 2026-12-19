<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue'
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
import { useEntryPlaces } from './entryPlace'
import type { EntryCells, EntryLead } from './entryLine'
import { entriesFound } from './entrySearch'
import { words } from './words'
import { words as screenWords } from '../../screenWords'
import type { CivilDate } from '../../../../shared/calendar/civilDate'
import { dayLabel } from '../../../../shared/calendar/dayLabel'
import { EURO } from '../../../../shared/money/currencyCode'
import { formatMoney } from '../../../../shared/money/moneyFormat'
import type { AskedElement } from '../../../../shared/ai/presentation/chatDock'
import { assistKeyKept } from '../../../../shared/ai/presentation/aiProvider'
import { roomAtLeast, roomForAccountColumn } from '../../../../shared/layout/pageRoom'
import { searchQuery } from '../../../../shared/text/searchQuery'
import EmptyState from '../../../../shared/ui/EmptyState.vue'
import FigureTable from '../../../../shared/ui/FigureTable.vue'
import { daysShown } from '../../../../shared/ui/tableDays'
import { useVirtualRows } from '../../../../shared/ui/virtualRows'
import RowMenu from '../../../../shared/ui/RowMenu.vue'
import { editAction, openAction, pickAction } from '../../../../shared/ui/rowMenu'
import type { RowActions } from '../../../../shared/ui/rowMenu'
import { words as uiWords } from '../../../../shared/ui/words'
import { editEntryLink, entryLink } from '../../overview/presentation/spendingLinks'

/**
 * Entries and shared costs in the order given that the search finds, a shared cost with its entries under it, each entry and shared cost a row that opens its page, or picks it while rows are being selected, with a camera for its receipt: who was paid or paid you, its category with its colour, its account, the record in another app it is linked to, its labels, and its amount in the account's currency, with euros under a foreign one.
 * From 42rem, the room a 1024 px window leaves beside the sidebar, the list spans its card as a table with a column for the day, the payee, the category and the amount, and from 56rem one for the account. Narrower it runs by day.
 * A long list renders only the rows near the window as the page scrolls. A long press or a right click on an entry offers its page,
 * its edit page and, where the list offers picking, Pick, which starts picking with that entry.
 */
defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    /** Newest first. */
    lines: readonly EntriesLine[]
    categories: readonly Category[]
    /** The file's labels, which each row names in its caption. */
    labels: readonly Label[]
    /** The entries picked while rows are being selected, or null while a tap opens an entry's page. */
    picked?: ReadonlySet<RecordId> | null
    /** Whether an entry's menu offers Pick, which emits `pick` and so starts picking. */
    offersPicking?: boolean
    /** False on an account's own page, where every row is on that account. */
    showAccount?: boolean
    /** The heading of each day in the narrow list, one level under the heading of the card around it. */
    dayHeading?: 'h2' | 'h3'
    /** Whether an entry offers to take a receipt photo. */
    takesReceipt: (entry: Transaction) => boolean
    /** The names of the shared costs a part may be in, by their ids. */
    homes?: ReadonlyMap<RecordId, string>
    /** What each row leads with. A payee's own page names the payee, so its rows lead with their category or note, and its table has no Payee column. */
    lead?: EntryLead
    /** What the search over the list holds, which finds a line by its payees, notes, categories and amounts. */
    search?: string
  }>(),
  { showAccount: true, dayHeading: 'h2', picked: null, offersPicking: false, homes: () => new Map(), lead: 'payee', search: '' },
)

const emit = defineEmits<{ pick: [entry: Transaction]; receipt: [entry: AskedElement] }>()

const table = roomAtLeast(42)
/**
 * A narrower table leaves out the account column, whose room goes to the payee, and names the account under the entry's name,
 * as the filters still pick by it. The column leaves the table rather than hiding, so the spacers span the columns laid out.
 */
const accountRoom = roomForAccountColumn()
const accountColumn = computed(() => props.showAccount && accountRoom.value)
const colours = computed(() => categoryColours(props.categories))
const receiptBoxes = computed(() => props.lines.some((line) => line.kind === 'entry' && holdsReceipt(line.row.items)))
/** The table keeps a column for the camera while a row can show one, and leaves it out while rows are being picked, as a list row hides its camera. */
const receiptColumn = computed(() => props.picked === null && (assistKeyKept.value || receiptBoxes.value))
const linkLineOf = useLinkLines()
const placeOf = useEntryPlaces()
const byId = computed(() => new Map(props.categories.map((category) => [category.id, category])))
const labelNames = computed(() => new Map(props.labels.map((label) => [label.id, label.name])))

interface Line {
  readonly kind: 'entry'
  readonly row: EuroRow
  /** Where its money sat: its account, or who paid it for you. */
  readonly place: string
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

const found = computed(() => entriesFound(props.lines, searchQuery(props.search), byId.value))

const shown = computed(() =>
  found.value.map((listed): Line | SharedLine => {
    if (listed.kind === 'shared-cost') return { kind: 'shared-cost', entry: listed.entry, colour: dotColour(byId.value.get(listed.entry.sharedCost.category) ?? null) }
    const { row } = listed
    const { transaction, currency } = row
    const entryLink = linkOfItems(row.items)
    const place = placeOf.value(row).text
    const { title, details, category } = entryLine(row, byId.value, props.showAccount ? place : '', props.homes, props.lead)
    return {
      kind: 'entry',
      row,
      place,
      title,
      colour: dotColour(category),
      details,
      cells: entryCells(row, byId.value, props.homes),
      euros: currency === EURO || row.euros === null ? '' : formatMoney(row.euros, 'always'),
      link: entryLink === null ? null : linkLineOf.value(entryLink, { amount: transaction.amount, currency, bought: filedAsBought(row.items, props.categories) }),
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

/** Whether each line's day shows in the table. A shared cost's entries show their own days, so the row after one follows its last. */
const dayShown = computed(() =>
  daysShown(shown.value.map((line) => (line.kind === 'shared-cost' ? { day: dayOf(line), lastLine: line.entry.members.at(-1)?.row.transaction.date ?? dayOf(line) } : dayOf(line)))),
)

/** Each line's place in the list from 1, which a screen reader reads with the list's length, since only the rows near the window render. */
const places = computed(() => new Map(shown.value.map((line, index) => [keyOf(line), index + 1])))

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

/** The table's first row of each line, counted from 2 under its head, a shared cost taking a row for itself and one for each of its entries, and the rows in all. */
const tableRows = computed(() => {
  let next = 2
  const firsts = shown.value.map((line) => {
    const first = next
    next += line.kind === 'shared-cost' ? 1 + line.entry.members.length : 1
    return first
  })
  return { firsts, count: next - 1 }
})

const columnCount = computed(() => 3 + Number(props.picked !== null) + Number(props.lead === 'payee') + Number(accountColumn.value) + Number(receiptColumn.value))

/** The table renders each line as a body of its own, an entry or a shared cost with its entries, and the list renders each day with its heading. */
const start = useTemplateRef<HTMLElement>('start')
const itemKeys = computed((): readonly string[] => (table.value ? shown.value.map(keyOf) : days.value.map((group) => group.day)))
const { items, before, after, measure, focusIn, focusOut } = useVirtualRows({
  keys: () => itemKeys.value,
  estimate: (index) => {
    if (!table.value) return 44 + 64 * (days.value[index]?.lines.length ?? 1)
    const line = shown.value[index]
    return line?.kind === 'shared-cost' ? 46 * (1 + line.entry.members.length) : 58
  },
  start,
  startEdge: () => (table.value ? 'bottom' : 'top'),
})
const tableItems = computed(() =>
  table.value
    ? items.value.flatMap(({ index }) => {
        const line = shown.value[index]
        return line === undefined ? [] : [{ index, line, firstRow: tableRows.value.firsts[index] ?? 0 }]
      })
    : [],
)
const dayItems = computed(() =>
  table.value
    ? []
    : items.value.flatMap(({ index }) => {
        const group = days.value[index]
        return group === undefined ? [] : [{ index, group }]
      }),
)

/** The actions of the entry a long press or a right click asks for, or null while none is asked. */
const menu = ref<RowActions | null>(null)

function showMenu(line: Line): void {
  const entry = line.row.transaction
  menu.value = {
    title: line.title,
    actions: [openAction(entryLink(entry)), editAction(editEntryLink(entry)), ...(props.offersPicking ? [pickAction(() => emit('pick', entry))] : [])],
  }
}
</script>

<template>
  <EmptyState v-if="shown.length === 0 && lines.length > 0" v-bind="$attrs" line :title="words.search.none" data-testid="spending-search-none" />
  <FigureTable v-else-if="table" v-bind="$attrs" class="px-1 pb-2 sm:px-2" :label="screenWords.entries" :row-count="tableRows.count" fixed @focusin="focusIn" @focusout="focusOut">
    <thead ref="start">
      <tr>
        <th v-if="picked !== null" scope="col" class="w-11">
          <span class="sr-only">{{ uiWords.selection.column }}</span>
        </th>
        <th scope="col" class="w-28 text-start">{{ words.columns.day }}</th>
        <th v-if="lead === 'payee'" scope="col" class="text-start">{{ words.columns.payee }}</th>
        <th scope="col" class="text-start" :class="{ 'w-40 @4xl:w-48 @6xl:w-64': lead === 'payee' }">{{ words.columns.category }}</th>
        <th v-if="accountColumn" scope="col" class="w-40 text-start @6xl:w-48" data-testid="spending-account-column">{{ words.columns.account }}</th>
        <th scope="col" class="w-28 text-end @4xl:w-36">{{ words.columns.amount }}</th>
        <th v-if="receiptColumn" scope="col" class="w-13">
          <span class="sr-only">{{ words.columns.receipt }}</span>
        </th>
      </tr>
    </thead>
    <tbody v-if="before > 0" aria-hidden="true">
      <tr>
        <td :colspan="columnCount" class="p-0" :style="{ height: `${before}px` }" />
      </tr>
    </tbody>
    <template v-for="{ index, line, firstRow } in tableItems" :key="keyOf(line)">
      <SharedCostTableRows
        v-if="line.kind === 'shared-cost'"
        :ref="measure"
        :data-index="index"
        :entry="line.entry"
        :categories="categories"
        :labels="labels"
        :colour="line.colour"
        :picking="picked !== null"
        :show-account="showAccount"
        :account-column="accountColumn"
        :lead="lead"
        :receipt-column="receiptColumn"
        :first-row="firstRow"
        :day-shown="dayShown[index] ?? true"
      />
      <tbody v-else :ref="measure" :data-index="index" class="ruled-body">
        <EntryTableRow
          :aria-rowindex="firstRow"
          :row="line.row"
          :day-shown="dayShown[index] ?? true"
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
          :place="showAccount ? line.place : null"
          :place-column="accountColumn"
          :lead="lead"
          @pick="emit('pick', $event)"
          @receipt="emit('receipt', $event)"
          @menu="showMenu(line)"
        />
      </tbody>
    </template>
    <tbody v-if="after > 0" aria-hidden="true">
      <tr>
        <td :colspan="columnCount" class="p-0" :style="{ height: `${after}px` }" />
      </tr>
    </tbody>
  </FigureTable>
  <div v-else v-bind="$attrs" class="near-figures pb-2">
    <div ref="start" :style="{ paddingTop: `${before}px`, paddingBottom: `${after}px` }" @focusin="focusIn" @focusout="focusOut">
      <section v-for="{ index, group } in dayItems" :key="group.day" :ref="measure" :data-index="index" class="flow-root">
        <component :is="dayHeading" class="group-row px-4 py-2.5 type-body sm:px-5" data-testid="spending-day">{{ dayLabel(group.day) }}</component>
        <ul class="row-list divide-y divide-default">
          <template v-for="line in group.lines" :key="keyOf(line)">
            <SharedCostRow
              v-if="line.kind === 'shared-cost'"
              :aria-setsize="shown.length"
              :aria-posinset="places.get(keyOf(line))"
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
              :aria-setsize="shown.length"
              :aria-posinset="places.get(keyOf(line))"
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
              @menu="showMenu(line)"
            />
          </template>
        </ul>
      </section>
    </div>
  </div>
  <RowMenu v-model="menu" />
</template>
