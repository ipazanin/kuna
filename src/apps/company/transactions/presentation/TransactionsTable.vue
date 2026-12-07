<script setup lang="ts">
import { computed, h } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
import type { SortingState } from '@tanstack/vue-table'
import type { Range } from '@tanstack/vue-virtual'
import UBadge from '@nuxt/ui/components/Badge.vue'
import UCheckbox from '@nuxt/ui/components/Checkbox.vue'
import UButton from '@nuxt/ui/components/Button.vue'
import UIcon from '@nuxt/ui/components/Icon.vue'
import UTable from '@nuxt/ui/components/Table.vue'
import type { TableColumn } from '@nuxt/ui/components/Table.vue'

import { dayLabel } from '../../../../shared/calendar/dayLabel'
import type { Money } from '../../../../shared/money/money'
import { formatMoney } from '../../../../shared/money/moneyFormat'
import AppCard from '../../../../shared/ui/AppCard.vue'
import CutText from '../../../../shared/ui/CutText.vue'
import DrillLink from '../../../../shared/ui/DrillLink.vue'
import MoneyText from '../../../../shared/ui/MoneyText.vue'
import NoteLine from '../../../../shared/ui/NoteLine.vue'
import { words as uiWords } from '../../../../shared/ui/words'
import { plural } from '../../../../shared/text/translation'
import type { ShareTarget } from '../../owner-share/domain/ownerShare'
import { ownerPartOrigin } from '../../owner-share/domain/ownerParts'
import { useDisplayNames } from '../../workbook/application/useDisplayNames'
import { UNCLASSIFIED } from '../../workbook/domain/bucket'
import type { DefinedBucket } from '../../workbook/domain/bucket'
import type { Transaction } from '../../workbook/domain/workbook'
import { useCategoryColours } from '../../workbook/presentation/categoryColours'
import { listedOwnerPart, partPlace, pickedRecordOf, withPartHeadings } from '../domain/listedRows'
import type { ListedEntry, ListedRow } from '../domain/listedRows'
import type { TransactionGroup } from '../domain/transactionGroups'
import { isLinkedElsewhere, linkedElsewhere } from '../application/spendingSightings'
import SeenInSpending from './SeenInSpending.vue'
import TransactionGroupHeading from './TransactionGroupHeading.vue'
import { listedRowLink, transactionLink } from './transactionsLinks'
import { words } from './words'
import { clickOpensRecord } from '../../../../shared/ui/recordRow'
import { useMenuPress } from '../../../../shared/ui/rowMenu'
import { renderedIndexes, useFocusedItem } from '../../../../shared/ui/virtualRows'

/**
 * The wide form of the transaction table, with the same rows and groups as the phone's cards. A tap anywhere on a row or one of its
 * parts opens the page of its bank row or of the cost the owner paid through the link on its name, and picks it while rows are
 * being picked. A cost the owner paid keeps its Owner share button, since its page does not edit the share.
 */
const props = defineProps<{
  /** Already in display order. */
  rows: readonly ListedRow[]
  /** Null for one ungrouped list. */
  groups: readonly TransactionGroup[] | null
  total: Money
  bucketLabels: Readonly<Record<DefinedBucket, string>>
  isCollapsed: (key: string) => boolean
  /** The record a row's owner share sits on, or null where none is set here. */
  shareTargetOf: (row: ListedRow) => ShareTarget | null
  /** The names of the labels a row's part carries, or blank. */
  labelsOf: (row: ListedRow) => string
  /** The bank rows picked, by their id, or null while rows are not being picked. */
  picked: ReadonlySet<string> | null
}>()

const emit = defineEmits<{
  toggle: [key: string]
  ownerShare: [row: ListedRow]
  pick: [id: string]
  /** A long press or a right click on a row, a part or the heading of a split or shared row, which asks for its actions. */
  menu: [entry: ListedEntry]
}>()

const sorting = defineModel<SortingState>('sorting', { required: true })

const names = useDisplayNames()
const colours = useCategoryColours()
const seenRows = computed(linkedElsewhere)

/** The table's rows: each group's heading, then its rows unless it is collapsed, a split or shared payment's parts under the payment. */
type TableEntry = { readonly kind: 'group'; readonly group: TransactionGroup } | ListedEntry

const tableEntries = computed<TableEntry[]>(() =>
  props.groups === null
    ? withPartHeadings(props.rows)
    : props.groups.flatMap((group): TableEntry[] => [{ kind: 'group', group }, ...(props.isCollapsed(group.key) ? [] : withPartHeadings(group.rows))]),
)

function sortableHeader(label: string, alignEnd = false) {
  return ({ column }: { column: { getIsSorted: () => false | 'asc' | 'desc'; toggleSorting: (descending?: boolean) => void } }) => {
    const sorted = column.getIsSorted()
    return h(UButton, {
      label,
      color: 'neutral',
      variant: 'ghost',
      size: 'xs',
      class: ['-mx-2 font-medium text-muted', alignEnd ? 'ms-auto' : ''],
      trailingIcon: sorted === 'asc' ? 'i-lucide-arrow-up' : sorted === 'desc' ? 'i-lucide-arrow-down' : 'i-lucide-arrow-up-down',
      'aria-label': uiWords.sortBy(label),
      onClick: () => column.toggleSorting(sorted === 'asc'),
    })
  }
}

type EntryCell = { readonly row: { readonly original: TableEntry } }

const isHeading = (cell: EntryCell): boolean => cell.row.original.kind === 'group'

const isPart = (entry: TableEntry): boolean => entry.kind === 'row' && partPlace(entry.row) !== null

/** The heading's badge: how many parts a split row has, or the share of a shared one. */
function headingBadge(entry: Extract<TableEntry, { kind: 'split' | 'shared' }>) {
  return h(UBadge, { label: entry.kind === 'split' ? plural(words.splitInParts(entry.count), entry.count) : words.sharedWithOwner(entry.share), color: 'neutral', variant: 'subtle', size: 'sm' })
}

/** A group's heading fills its whole row, so every other cell of that row is left out. */
function besideHeading(rowClass = ''): { class: { td: (cell: EntryCell) => string } } {
  return { class: { td: (cell) => (isHeading(cell) ? 'hidden' : rowClass) } }
}

/** Why a row waits for review, beside its category. */
function reviewBadge(listed: ListedRow) {
  if (listed.kind === 'owner-advance') return null
  if (listed.bucket === UNCLASSIFIED) return h(UBadge, { label: words.unclassified, color: 'warning', variant: 'subtle', size: 'sm' })
  if (listed.flaggedBy === 'ai') return h(UBadge, { label: words.noRule, color: 'info', variant: 'subtle', size: 'sm' })
  return null
}

/** The owner's part of a shared row names the share, any VAT it carries and the category it comes from. */
function ownerPartNote(listed: ListedRow) {
  const origin = ownerPartOrigin(listedOwnerPart(listed), names.value.category, (amount) => formatMoney(amount))
  return origin === null ? null : h('span', { class: 'type-caption' }, origin)
}

function categoryOf(listed: ListedRow) {
  return h('span', { class: 'inline-flex flex-wrap items-center gap-x-2 gap-y-1 text-toned' }, [
    h('span', { class: 'inline-flex items-center gap-1.5' }, [
      h('span', { class: 'size-2 shrink-0 rounded-[2px]', style: { background: colours.value(listed.category, listed.bucket) }, 'aria-hidden': 'true' }),
      listed.category === '' ? h('span', { class: 'text-muted' }, words.noCategory) : names.value.category(listed.category),
    ]),
    ownerPartNote(listed),
    reviewBadge(listed),
  ])
}

/** The labels a row's part carries, as a muted tag line under its name. */
function labelLine(listed: ListedRow) {
  const named = props.labelsOf(listed)
  return named === '' ? null : h(NoteLine, { tone: 'muted', icon: 'i-lucide-tag', 'data-testid': 'company-row-labels' }, () => named)
}

/** A bank row or a cost the owner paid linked in Spending says so on a line of its own. A part leaves it to the heading above it. */
function seenLine(row: ListedRow | Transaction) {
  return isLinkedElsewhere(seenRows.value, row) ? h(SeenInSpending) : null
}

/** A row's counterparty is the row's one link, to its page, which a tap anywhere on the row follows. A cost the owner paid says so beside it. */
function counterpartyName(row: Transaction | ListedRow, to: RouteLocationRaw | null, testid = 'transaction-row-link') {
  const text = row.counterparty || words.noCounterparty
  const name = to === null ? h('span', { class: 'text-highlighted' }, text) : h(DrillLink, { kind: 'record', to, class: 'text-highlighted', 'data-row-link': '', 'data-testid': testid }, () => text)
  return 'advance' in row ? h('span', { class: 'inline-flex items-center gap-2' }, [name, h(UBadge, { label: words.ownerAdvance, color: 'neutral', variant: 'subtle', size: 'sm' })]) : name
}

/** Below a container width the category column drops out and the category moves under the row's name. */
function categoryBelowName(listed: ListedRow) {
  return h('div', { class: 'mt-1 @2xl:hidden' }, [categoryOf(listed)])
}

/**
 * Every column but the category's takes a set width, and the category's takes the rest. Widths read from the rows on screen
 * would change a row's height as other rows render, and the frame would measure and render again without end.
 */
const COUNTERPARTY_WIDTH = 'w-48 @3xl:w-56 @4xl:w-64 @6xl:w-96'

/** While rows are being picked, a tick before each row, a part's ticking the row it belongs to. A heading fills its row, which leaves this cell out. */
const PICK_COLUMN: TableColumn<TableEntry> = {
  id: 'pick',
  header: () => h('span', { class: 'sr-only' }, words.labelling.select),
  meta: { class: { th: 'w-0 pe-0', ...besideHeading('w-0 pe-0').class } },
  cell: ({ row }) => {
    const entry = row.original
    if (entry.kind !== 'row') return ''
    const listed = entry.row
    const place = partPlace(listed)
    const id = pickedRecordOf(listed)
    return h(UCheckbox, {
      modelValue: props.picked?.has(id) ?? false,
      'aria-label': words.labelling.pick(place === null ? words.rowName(listed.counterparty) : words.partName(place.number, listed.counterparty)),
      'data-testid': 'pick-row',
      'onUpdate:modelValue': () => emit('pick', id),
    })
  },
}

const COLUMNS: TableColumn<TableEntry>[] = [
  {
    id: 'date',
    accessorFn: (entry) => (entry.kind === 'row' ? entry.row.date : entry.kind === 'group' ? '' : entry.whole.date),
    header: sortableHeader(words.columns.date),
    meta: {
      colspan: { td: (cell: EntryCell) => (isHeading(cell) ? String(columns.value.length) : '1') },
      class: { th: 'w-30', td: (cell: EntryCell) => (isHeading(cell) ? 'p-0' : '') },
    },
    cell: ({ row }) => {
      const entry = row.original
      if (entry.kind === 'group') {
        return h(TransactionGroupHeading, {
          group: entry.group,
          expanded: !props.isCollapsed(entry.group.key),
          bucketLabels: props.bucketLabels,
          onToggle: () => emit('toggle', entry.group.key),
        })
      }
      if (entry.kind !== 'row') {
        return h('span', { class: 'figure whitespace-nowrap text-muted' }, dayLabel(entry.whole.date))
      }
      return isPart(entry) ? '' : h('span', { class: 'figure whitespace-nowrap text-muted' }, dayLabel(entry.row.date))
    },
  },
  {
    id: 'counterparty',
    accessorFn: (entry) => (entry.kind === 'row' ? entry.row.counterparty : entry.kind === 'group' ? '' : entry.whole.counterparty),
    header: words.columns.counterparty,
    meta: { class: { th: COUNTERPARTY_WIDTH, ...besideHeading('whitespace-normal').class } },
    footer: () => h('span', { class: 'font-normal type-caption' }, plural(words.rows(props.rows.length), props.rows.length)),
    cell: ({ row }) => {
      const entry = row.original
      if (entry.kind === 'group') return ''
      if (entry.kind !== 'row') {
        const { whole } = entry
        return h('div', { class: COUNTERPARTY_WIDTH }, [
          h('span', { class: 'inline-flex flex-wrap items-center gap-2 text-highlighted' }, [
            counterpartyName(whole, entry.kind === 'split' ? transactionLink(entry.whole) : listedRowLink(entry.whole), `${entry.kind}-heading-link`),
            headingBadge(entry),
          ]),
          whole.description === '' ? null : h(CutText, { as: 'p', class: 'type-caption' }, () => whole.description),
          seenLine(whole),
        ])
      }
      const listed = entry.row
      const place = partPlace(listed)
      if (place !== null) {
        const note = listed.kind === 'bank' ? (listed.split?.note ?? '') : ''
        const to = listedRowLink(listed)
        return h('div', { class: [COUNTERPARTY_WIDTH, 'ps-4'] }, [
          h('span', { class: 'inline-flex items-center gap-1.5 text-toned' }, [
            h(UIcon, { name: 'i-lucide-corner-down-right', class: 'size-3.5 shrink-0 text-muted', 'aria-hidden': 'true' }),
            to === null
              ? words.part(place.number, place.count)
              : h(DrillLink, { kind: 'record', to, 'data-row-link': '', 'data-testid': 'transaction-row-link' }, () => words.part(place.number, place.count)),
          ]),
          note === '' ? null : h(CutText, { as: 'p', class: 'type-caption' }, () => note),
          labelLine(listed),
          categoryBelowName(listed),
        ])
      }
      return h('div', { class: COUNTERPARTY_WIDTH }, [
        counterpartyName(listed, listedRowLink(listed)),
        listed.description === '' ? null : h(CutText, { as: 'p', class: 'type-caption' }, () => listed.description),
        labelLine(listed),
        seenLine(listed),
        categoryBelowName(listed),
      ])
    },
  },
  {
    id: 'category',
    accessorFn: (entry) => (entry.kind === 'row' ? entry.row.category : ''),
    header: words.columns.category,
    meta: { class: { th: 'hidden @2xl:table-cell', ...besideHeading('hidden whitespace-normal @2xl:table-cell').class } },
    cell: ({ row }) => {
      const entry = row.original
      if (entry.kind === 'group') return ''
      if (entry.kind !== 'row') return h('span', { class: 'type-caption' }, words.countsAsParts)
      return categoryOf(entry.row)
    },
  },
  {
    id: 'account',
    accessorFn: (entry) =>
      entry.kind === 'row' && entry.row.kind === 'bank'
        ? entry.row.account
        : entry.kind === 'split'
          ? entry.whole.account
          : entry.kind === 'shared' && entry.whole.kind === 'bank'
            ? entry.whole.account
            : '',
    header: words.columns.account,
    // The account is the first column a narrow card gives up, since the filters name it too.
    meta: { class: { th: 'hidden w-32 @4xl:table-cell', ...besideHeading('hidden whitespace-normal @4xl:table-cell').class } },
    cell: ({ row }) => {
      const entry = row.original
      if (entry.kind === 'group' || isPart(entry)) return ''
      if (entry.kind === 'split') return h('span', { class: 'text-muted' }, names.value.account(entry.whole.account))
      const listed = entry.kind === 'shared' ? entry.whole : entry.row
      return h('span', { class: 'text-muted' }, listed.kind === 'bank' ? names.value.account(listed.account) : words.noBankAccount)
    },
  },
  {
    id: 'amount',
    accessorFn: (entry) => (entry.kind === 'row' ? entry.row.amount : entry.kind === 'group' ? entry.group.total : entry.whole.amount),
    header: sortableHeader(words.columns.amount, true),
    meta: { class: { th: 'w-36 text-end', ...besideHeading('text-end').class } },
    cell: ({ row }) => {
      const entry = row.original
      if (entry.kind === 'group') return ''
      if (entry.kind !== 'row') return h(MoneyText, { cents: entry.whole.amount, class: 'text-muted' })
      return h(MoneyText, { cents: entry.row.amount, tone: 'flow' })
    },
    // The count sits under the counterparty, and the total's label goes above it when the card is tight, so the amount column stays as narrow as its figures.
    footer: () =>
      h('span', { class: 'inline-flex flex-wrap items-baseline justify-end gap-x-2' }, [
        h('span', { class: 'font-normal type-caption' }, words.total),
        h(MoneyText, { cents: props.total, class: 'font-semibold text-highlighted' }),
      ]),
  },
  {
    id: 'actions',
    header: () => h('span', { class: 'sr-only' }, words.columns.actions),
    meta: { class: { th: 'w-8 px-0', ...besideHeading('w-8 px-0').class } },
    cell: ({ row }) => {
      const entry = row.original
      const listed = entry.kind === 'row' ? entry.row : entry.kind === 'shared' ? entry.whole : null
      if (listed === null || listed.kind !== 'owner-advance' || props.shareTargetOf(listed) === null) return ''
      const place = entry.kind === 'row' ? partPlace(listed) : null
      return h(UButton, {
        icon: entry.kind === 'shared' ? 'i-lucide-pencil' : 'i-lucide-hand-coins',
        color: 'neutral',
        variant: 'ghost',
        size: 'xs',
        'aria-label':
          entry.kind === 'shared'
            ? words.editOwnerShare(listed.counterparty)
            : words.ownerShareOf(place === null ? words.rowName(listed.counterparty) : words.partName(place.number, listed.counterparty)),
        'data-testid': entry.kind === 'shared' ? 'edit-owner-share' : 'owner-share-row',
        onClick: () => emit('ownerShare', listed),
      })
    },
  },
]

/** The actions column shows only while a cost the owner paid offers its owner share, which its page does not edit. */
const columns = computed(() => {
  const shown = props.rows.some((listed) => listed.kind === 'owner-advance' && props.shareTargetOf(listed) !== null) ? COLUMNS : COLUMNS.filter((column) => column.id !== 'actions')
  return props.picked === null ? shown : [PICK_COLUMN, ...shown]
})

/** Whether a table entry opens a page: every row, part and heading of a split or shared row but a group's heading. */
function opensPage(entry: TableEntry): boolean {
  if (entry.kind === 'group') return false
  return entry.kind === 'split' || listedRowLink(entry.kind === 'row' ? entry.row : entry.whole) !== null
}

function rowClass(row: EntryCell['row']): string {
  if (row.original.kind === 'group') return 'bg-elevated'
  if (props.picked !== null) return row.original.kind === 'row' ? 'cursor-pointer transition-colors hover:bg-elevated' : ''
  return opensPage(row.original) ? 'cursor-pointer transition-colors hover:bg-elevated' : ''
}

/** Outside picking, a tap anywhere on a row opens its page through the row's link, which the keyboard and Open in new tab use too. */
function openRow(event: MouseEvent): void {
  if (props.picked !== null || !(event.target instanceof Element)) return
  const row = event.target.closest('tbody tr')
  const link = row?.querySelector<HTMLElement>('[data-row-link]')
  if (row && link && clickOpensRecord(event, row)) link.click()
}

/**
 * The table scrolls in its own frame, where a long list renders only the rows near its window by the same rule as every list of
 * entries, keeping the row that holds the keyboard's focus.
 */
const { focused, focusIn, focusOut } = useFocusedItem()
const virtualRows = { estimateSize: 65, overscan: 6, rangeExtractor: (range: Range) => renderedIndexes(range, focused.value) }

/**
 * Outside picking, a long press or a right click on a row, a part or a split or shared row's heading asks for its actions. Nuxt UI
 * draws the rows, so the card listens for them and finds the row by the index each one carries. A group's heading has no menu.
 */
const menuPress = useMenuPress((event) => {
  if (props.picked !== null || !(event.target instanceof Element)) return false
  const entry = tableEntries.value[Number(event.target.closest('tbody tr[data-index]')?.getAttribute('data-index') ?? -1)]
  if (entry === undefined || entry.kind === 'group') return false
  emit('menu', entry)
  return true
})

/** While rows are being picked, a click anywhere on a row picks it, as its tick does. */
function pickRow(_event: Event, row: EntryCell['row']): void {
  if (row.original.kind === 'row') emit('pick', pickedRecordOf(row.original.row))
}
</script>

<template>
  <AppCard as="div" v-bind="menuPress" class="@container overflow-hidden" :class="{ 'row-press': picked === null }" @click="openRow" @focusin="focusIn" @focusout="focusOut">
    <UTable
      v-model:sorting="sorting"
      :data="tableEntries"
      :columns="columns"
      :sorting-options="{ manualSorting: true }"
      :meta="{ class: { tr: rowClass } }"
      v-bind="picked === null ? {} : { onSelect: pickRow }"
      :get-row-id="(entry: TableEntry) => (entry.kind === 'group' ? `group:${entry.group.key}` : entry.kind === 'row' ? entry.row.key : entry.key)"
      :virtualize="virtualRows"
      sticky
      class="max-h-[70dvh]"
    />
  </AppCard>
</template>
