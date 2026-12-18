import { categoryTree } from '../../categories/domain/categoryTree'
import type { Category } from '../../workbook/domain/category'
import type { RouteLocationRaw } from 'vue-router'
import { words } from './words'
import { ZERO, sumMoney } from '../../../../shared/money/money'
import type { Money } from '../../../../shared/money/money'
import { formatMoney } from '../../../../shared/money/moneyFormat'
import type { RecordId } from '../../../../shared/storage/domain/recordId'
import type { DonutPart } from '../../../../shared/ui/DonutCard.vue'

/** The most parts a ring shows before the smallest fold into one grey part. */
const MOST_PARTS = 6

/** What some spending counts by group and by category, such as a month's or an event's. */
export interface RingSpent {
  readonly byGroup: ReadonlyMap<RecordId, Money>
  readonly byCategory: ReadonlyMap<RecordId, Money>
}

/** Where a ring's parts lead and how the ring reads to a screen reader. */
export interface RingWays {
  /** The ring opened on a group's children. */
  readonly drill: (group: Category) => RouteLocationRaw
  /** The rows or the page of a category, or of a group with no children. */
  readonly open: (category: Category) => RouteLocationRaw
  /** What `open` leads to, for a screen reader, such as "its entries". */
  readonly opens: string
  /** The ring in words, from its total and its parts already written out. */
  readonly describe: (total: string, parts: string) => string
}

export interface SpendingRing {
  /** The group the ring is opened on, or null for every group. */
  readonly group: Category | null
  readonly parts: readonly DonutPart[]
  /**
   * Whether the ring is worth drawing: two parts or more to compare, or any part of an opened group, whose ring holds the
   * way back. One group alone would draw a ring of one colour that says nothing the total does not.
   */
  readonly compares: boolean
  /** What the parts come to, for the middle of the ring. */
  readonly total: Money
  readonly description: string
  /** What a part's link opens, for a screen reader. */
  readonly opens: string
}

interface Slice {
  readonly category: Category
  readonly amount: Money
  readonly to: DonutPart['to']
  readonly opens: string
}

/**
 * Spending as ring parts: each spending group, which opens its children on the ring, or, opened on a group, the rows filed
 * on the group itself and each child, which open as `ways` says. Only parts above zero count, and past six the smallest fold
 * into one grey part that opens nothing.
 */
export function spendingRing(spent: RingSpent, categories: readonly Category[], colourOf: (category: Category) => string, opened: Category | null, ways: RingWays): SpendingRing {
  const tree = categoryTree(categories, ['spending'])
  const branch = opened === null ? undefined : tree.find((entry) => entry.group.id === opened.id)
  const slices: Slice[] =
    branch === undefined
      ? tree.map((entry) => ({
          category: entry.group,
          amount: spent.byGroup.get(entry.group.id) ?? ZERO,
          to: entry.children.length === 0 ? ways.open(entry.group) : ways.drill(entry.group),
          opens: entry.children.length === 0 ? ways.opens : words.donut.opensChildren,
        }))
      : [branch.group, ...branch.children].map((category) => ({ category, amount: spent.byCategory.get(category.id) ?? ZERO, to: ways.open(category), opens: ways.opens }))
  const counted = slices.filter((slice) => slice.amount > 0).sort((larger, smaller) => smaller.amount - larger.amount)
  const kept = counted.length > MOST_PARTS ? counted.slice(0, MOST_PARTS - 1) : counted
  const folded = counted.slice(kept.length)
  const parts: DonutPart[] = [
    ...kept.map((slice) => ({ key: slice.category.id, label: slice.category.name, value: slice.amount, colour: colourOf(slice.category), to: slice.to, opens: slice.opens })),
    ...(folded.length === 0
      ? []
      : [
          {
            key: 'other',
            label: branch === undefined ? words.donut.otherGroups : words.donut.otherCategories,
            value: sumMoney(folded.map((slice) => slice.amount)),
            colour: '--chart-deemphasis',
            to: null,
          },
        ]),
  ]
  const total = sumMoney(counted.map((slice) => slice.amount))
  return {
    group: branch?.group ?? null,
    parts,
    compares: parts.length > 1 || (branch !== undefined && parts.length > 0),
    total,
    description: ways.describe(formatMoney(total), parts.map((part) => words.donut.part(part.label, formatMoney(part.value))).join(', ')),
    opens: ways.opens,
  }
}
