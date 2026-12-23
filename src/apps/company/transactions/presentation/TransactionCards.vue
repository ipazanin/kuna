<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
import { formatMoney } from '../../../../shared/money/moneyFormat'
import UBadge from '@nuxt/ui/components/Badge.vue'
import UIcon from '@nuxt/ui/components/Icon.vue'

import { dayLabel, shortDayLabel } from '../../../../shared/calendar/dayLabel'
import type { Money } from '../../../../shared/money/money'
import AppCard from '../../../../shared/ui/AppCard.vue'
import MoneyText from '../../../../shared/ui/MoneyText.vue'
import { useDisplayNames } from '../../workbook/application/useDisplayNames'
import { counterpartyName } from '../../counterparties/domain/counterpartyIdentity'
import { useCategoryColours } from '../../workbook/presentation/categoryColours'
import { UNCLASSIFIED } from '../../workbook/domain/bucket'
import type { DefinedBucket } from '../../workbook/domain/bucket'
import { ownerPartOrigin } from '../../owner-share/domain/ownerParts'
import { listedOwnerPart, partPlace, pickedRecordOf, withPartHeadings } from '../domain/listedRows'
import type { ListedEntry, ListedRow } from '../domain/listedRows'
import type { TransactionGroup } from '../domain/transactionGroups'
import { isLinkedElsewhere, linkedElsewhere } from '../application/spendingSightings'
import SeenInSpending from './SeenInSpending.vue'
import TransactionGroupHeading from './TransactionGroupHeading.vue'
import { listedRowLink, transactionLink } from './transactionsLinks'
import { words } from './words'
import { words as shareWords } from '../../owner-share/presentation/words'
import { plural } from '../../../../shared/text/translation'
import CutText from '../../../../shared/ui/CutText.vue'
import NoteLine from '../../../../shared/ui/NoteLine.vue'
import DrillLink from '../../../../shared/ui/DrillLink.vue'
import ListRow from '../../../../shared/ui/ListRow.vue'
import RecordRow from '../../../../shared/ui/RecordRow.vue'
import { useVirtualRows } from '../../../../shared/ui/virtualRows'

/**
 * The phone's form of the transaction table: one card per row, under the same group headings. A row's card, a part's and a split
 * or shared row's heading open the page of its bank row or of the cost the owner paid, and pick it while rows are being picked. A
 * cost the owner paid shows its description, and its Owner share is in the row's menu.
 */
const props = defineProps<{
  /** Already in display order. */
  rows: readonly ListedRow[]
  /** Null for one ungrouped list. */
  groups: readonly TransactionGroup[] | null
  total: Money
  bucketLabels: Readonly<Record<DefinedBucket, string>>
  isCollapsed: (key: string) => boolean
  /** Off when only one account is in view, where naming it on every row says nothing. */
  showAccount: boolean
  /** The names of the labels a row's part carries, or blank. */
  labelsOf: (row: ListedRow) => string
  /** The bank rows picked, by their id, or null while rows are not being picked. */
  picked: ReadonlySet<string> | null
  /** The accounts a card purchase settles against, so its card names the merchant and not the bank. */
  cardSettlementIbans: ReadonlySet<string>
}>()

const emit = defineEmits<{
  toggle: [key: string]
  pick: [id: string]
  /** A long press or a right click on a card, a row's, a part's or the heading of a split or shared row, which asks for its actions. */
  menu: [entry: ListedEntry]
}>()

const names = useDisplayNames()
const colours = useCategoryColours()
const seenRows = computed(linkedElsewhere)

/** A card of the list: a group's heading, or a row, a part or the split or shared payment that heads its parts. */
type Card = { readonly kind: 'group'; readonly group: TransactionGroup } | ListedEntry

/** Each group's heading with its cards under it unless it is collapsed, or every card when ungrouped. */
const cards = computed((): Card[] =>
  props.groups === null ? withPartHeadings(props.rows) : props.groups.flatMap((group): Card[] => [{ kind: 'group', group }, ...(props.isCollapsed(group.key) ? [] : withPartHeadings(group.rows))]),
)

function cardKey(card: Card): string {
  return card.kind === 'group' ? `group:${card.group.key}` : card.kind === 'row' ? card.row.key : card.key
}

/** The page scrolls the list, where a long one renders only the cards near the window. */
const start = useTemplateRef<HTMLElement>('start')
const cardKeys = computed(() => cards.value.map(cardKey))
/** For each card, the index of the group heading above it, which stays rendered while the window is in its group. */
const groupHeadings = computed(() => {
  const headings: (number | null)[] = []
  cards.value.forEach((card, index) => headings.push(card.kind === 'group' ? index : (headings.at(-1) ?? null)))
  return headings
})
const { items, before, after, measure, focusIn, focusOut } = useVirtualRows({
  keys: () => cardKeys.value,
  estimate: (index) => (cards.value[index]?.kind === 'group' ? 56 : 72),
  start,
  headingOf: (index) => groupHeadings.value[index] ?? null,
})
const shownCards = computed(() =>
  items.value.flatMap(({ index, gap }) => {
    const entry = cards.value[index]
    return entry === undefined ? [] : [{ index, gap, entry }]
  }),
)

const thisYear = String(new Date().getFullYear())

/** "12 Sep" this year, "12 Sep 2025" before it. */
function shortDate(row: Pick<ListedRow, 'date'>): string {
  return row.date.startsWith(thisYear) ? shortDayLabel(row.date) : dayLabel(row.date)
}

function isPicked(row: ListedRow): boolean {
  return props.picked?.has(pickedRecordOf(row)) ?? false
}

/** The badge beside a row's category. A part of a shared advance leaves its badge to the heading above it. */
function badgeOf(row: ListedRow): { label: string; color: 'warning' | 'info' | 'neutral' } | null {
  if (row.kind === 'owner-advance') return partPlace(row) === null ? { label: words.ownerAdvance, color: 'neutral' } : null
  if (row.bucket === UNCLASSIFIED) return { label: words.unclassified, color: 'warning' }
  if (row.flaggedBy === 'ai') return { label: words.noRule, color: 'info' }
  return null
}

/** How a card opens: a checkbox as a whole while rows are being picked, and otherwise its words as the link to its page. */
function cardLook(row: ListedRow): { picked: boolean } | { page: RouteLocationRaw | undefined } {
  if (props.picked !== null) return { picked: isPicked(row) }
  return { page: listedRowLink(row) ?? undefined }
}

function titleOf(row: Pick<ListedRow, 'counterparty' | 'counterpartyIban'>): string {
  return counterpartyName(row, props.cardSettlementIbans) || words.noCounterparty
}

function accountOf(row: ListedRow): string {
  return row.kind === 'bank' ? names.value.account(row.account) : words.noBankAccount
}

/** What a part says before its amount: its place among the parts, with a split part's note. */
function partLabel(row: ListedRow): string | null {
  const place = partPlace(row)
  const note = row.kind === 'bank' ? (row.split?.note ?? '') : ''
  return place === null ? null : `${words.part(place.number, place.count)}${note === '' ? '' : `, ${note}`}`
}

/** The owner's part of a shared row names the share, any VAT it carries and the category it comes from. */
function ownerPartNote(row: ListedRow): string | null {
  return ownerPartOrigin(listedOwnerPart(row), names.value.category, (amount) => formatMoney(amount))
}
</script>

<template>
  <AppCard as="div" class="@container overflow-clip">
    <p class="flex items-baseline justify-between gap-3 border-b border-default px-4 py-3 type-body" data-testid="transaction-total">
      <span class="text-muted">{{ plural(words.rowsWithTotal(rows.length), rows.length) }}</span>
      <MoneyText :cents="total" class="font-semibold text-highlighted" />
    </p>

    <ul ref="start" class="row-list" :style="{ paddingTop: `${before}px`, paddingBottom: `${after}px` }" @focusin="focusIn" @focusout="focusOut">
      <template v-for="{ index, gap, entry } in shownCards" :key="cardKey(entry)">
        <li v-if="gap > 0" aria-hidden="true" :style="{ height: `${gap}px` }" />
        <li v-if="entry.kind === 'group'" :ref="measure" :data-index="index" class="group-heading" data-testid="transaction-group">
          <h2>
            <TransactionGroupHeading :group="entry.group" :expanded="!isCollapsed(entry.group.key)" :bucket-labels="bucketLabels" @toggle="emit('toggle', entry.group.key)" />
          </h2>
        </li>
        <RecordRow
          v-else-if="entry.kind === 'shared'"
          :ref="measure"
          :data-index="index"
          as="li"
          :to="picked === null ? listedRowLink(entry.whole) : null"
          :menu="picked === null"
          class="card split-heading"
          data-testid="shared-heading"
          @menu="emit('menu', entry)"
        >
          <span class="flex min-w-0 flex-1 flex-col gap-0.5 py-1.5">
            <span class="flex items-baseline justify-between gap-3">
              <DrillLink
                v-if="picked === null && listedRowLink(entry.whole) !== null"
                kind="record"
                :to="listedRowLink(entry.whole)"
                in-cell
                class="min-w-0 font-medium text-highlighted"
                data-testid="shared-heading-link"
                ><CutText>{{ titleOf(entry.whole) }}</CutText></DrillLink
              >
              <CutText v-else class="min-w-0 font-medium text-highlighted">{{ titleOf(entry.whole) }}</CutText>
              <MoneyText :cents="entry.whole.amount" class="shrink-0 text-muted" />
            </span>
            <span class="flex flex-wrap items-center gap-2 type-caption">
              <UBadge v-if="entry.whole.kind === 'owner-advance'" :label="words.ownerAdvance" color="neutral" variant="subtle" size="sm" />
              <UBadge :label="words.sharedWithOwner(shareWords.shareInWords(entry.share))" color="neutral" variant="subtle" size="sm" />
              <span class="figure"
                >{{ shortDate(entry.whole) }}<template v-if="showAccount">, {{ accountOf(entry.whole) }}</template></span
              >
            </span>
            <SeenInSpending v-if="isLinkedElsewhere(seenRows, entry.whole)" as="span" />
          </span>
          <UIcon v-if="listedRowLink(entry.whole) !== null" name="i-lucide-chevron-right" class="size-4 shrink-0 text-muted" :class="{ invisible: picked !== null }" aria-hidden="true" />
        </RecordRow>
        <RecordRow
          v-else-if="entry.kind === 'split'"
          :ref="measure"
          :data-index="index"
          as="li"
          :to="picked === null ? transactionLink(entry.whole) : null"
          :menu="picked === null"
          class="card split-heading"
          data-testid="split-heading"
          @menu="emit('menu', entry)"
        >
          <span class="flex min-w-0 flex-1 flex-col gap-0.5 py-1.5">
            <span class="flex items-baseline justify-between gap-3">
              <DrillLink v-if="picked === null" kind="record" :to="transactionLink(entry.whole)" in-cell class="min-w-0 font-medium text-highlighted" data-testid="split-heading-link"
                ><CutText>{{ titleOf(entry.whole) }}</CutText></DrillLink
              >
              <CutText v-else class="min-w-0 font-medium text-highlighted">{{ titleOf(entry.whole) }}</CutText>
              <MoneyText :cents="entry.whole.amount" class="shrink-0 text-muted" />
            </span>
            <span class="flex items-center gap-2 type-caption">
              <UBadge :label="plural(words.splitInParts(entry.count), entry.count)" color="neutral" variant="subtle" size="sm" />
              <span class="figure"
                >{{ shortDate(entry.whole) }}<template v-if="showAccount">, {{ names.account(entry.whole.account) }}</template></span
              >
            </span>
            <SeenInSpending v-if="isLinkedElsewhere(seenRows, entry.whole)" as="span" />
          </span>
          <UIcon name="i-lucide-chevron-right" class="size-4 shrink-0 text-muted" :class="{ invisible: picked !== null }" aria-hidden="true" />
        </RecordRow>
        <ListRow
          v-else
          :ref="measure"
          :data-index="index"
          :title="partLabel(entry.row) ?? titleOf(entry.row)"
          :nested="partLabel(entry.row) !== null"
          v-bind="cardLook(entry.row)"
          :menu="picked === null"
          class="card"
          data-testid="transaction-card"
          @pick="emit('pick', pickedRecordOf(entry.row))"
          @menu="emit('menu', entry)"
        >
          <template #lead><span class="size-2 rounded-[2px]" :style="{ background: colours(entry.row.category, entry.row.bucket) }" /></template>
          <template #amount><MoneyText :cents="entry.row.amount" tone="flow" /></template>
          <template #caption>
            <span class="flex flex-wrap items-center gap-x-1.5 gap-y-1">
              <span class="text-toned">{{
                ownerPartNote(entry.row) ? `${names.category(entry.row.category)}, ${ownerPartNote(entry.row)}` : entry.row.category === '' ? words.noCategory : names.category(entry.row.category)
              }}</span>
              <UBadge v-if="badgeOf(entry.row)" v-bind="badgeOf(entry.row)" variant="subtle" size="sm" class="shrink-0" />
              <span class="figure"
                >{{ shortDate(entry.row) }}<template v-if="showAccount">, {{ accountOf(entry.row) }}</template></span
              >
            </span>
          </template>
          <template
            v-if="(entry.row.kind === 'owner-advance' && entry.row.description) || labelsOf(entry.row) !== '' || (partLabel(entry.row) === null && isLinkedElsewhere(seenRows, entry.row))"
            #details
          >
            <span v-if="entry.row.kind === 'owner-advance' && entry.row.description" class="type-caption">{{ entry.row.description }}</span>
            <NoteLine v-if="labelsOf(entry.row) !== ''" as="span" tone="muted" icon="i-lucide-tag" data-testid="company-row-labels">{{ labelsOf(entry.row) }}</NoteLine>
            <SeenInSpending v-if="partLabel(entry.row) === null && isLinkedElsewhere(seenRows, entry.row)" as="span" />
          </template>
        </ListRow>
      </template>
    </ul>
  </AppCard>
</template>

<style scoped>
/* The page scrolls under the bars that stay at the top, the top bar and the tab row, so a heading sticks just below them. */
.group-heading {
  container-type: inline-size;
  position: sticky;
  top: var(--sticky-band);
  z-index: 1;
  border-bottom: 1px solid var(--border-default);
  background: var(--surface-elevated);
}

.card + .card {
  border-top: 1px solid var(--border-default);
}

.split-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.5rem 1rem;
}
</style>
