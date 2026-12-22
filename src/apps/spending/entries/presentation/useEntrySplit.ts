import { computed, ref, watch } from 'vue'
import type { Ref } from 'vue'

import type { LabelsAndEvents, OpenedPart } from './useLabelsAndEvents'
import { usePartFiling } from './usePartFiling'
import { words } from './words'
import type { EntryDraft } from '../application/entryWrites'
import { entrySplit, halfAndHalf, newPartChoices } from '../domain/entrySplit'
import type { ItemDraft, PartChoices } from '../domain/entrySplit'
import { useSpendingBooks } from '../../workbook/application/spendingStore'
import { BY_DAYS } from '../../workbook/domain/event'
import { isSplit } from '../../workbook/domain/rowItems'
import type { Transaction } from '../../workbook/domain/transaction'
import type { TransactionItem } from '../../workbook/domain/transactionItem'
import { mainCategoryOf } from '../../../../shared/categorising/domain/mainCategory'
import { absAccountMoney, negateAccountMoney, typedAccountAmount, ZERO_ACCOUNT_MONEY } from '../../../../shared/money/accountMoney'
import type { AccountMoney } from '../../../../shared/money/accountMoney'
import { amountForTyping } from '../../../../shared/money/typedAmount'
import { newRecordId } from '../../../../shared/storage/domain/recordId'
import type { RecordId } from '../../../../shared/storage/domain/recordId'
import { givenParts, splitField, sumOfFields } from '../../../../shared/ui/splitFields'
import type { SplitField } from '../../../../shared/ui/splitFields'

/** What the first part of an entry not split yet starts with: the entry's item, if it has one, and what its fields hold now. */
export interface WholeStart extends PartChoices {
  readonly item: RecordId | null
  /** The picked category or shared cost, blank for none. */
  readonly category: string
  readonly note: string
  readonly payee: string
}

/** The entry being split, as its edit page holds it. */
export interface EntryBeingSplit {
  /** The entry's items as the file holds them, none for a new entry. */
  readonly held: () => readonly TransactionItem[]
  /** Whether the entry's amount follows what its parts add up to, as on a split of an entry typed by hand. */
  readonly follows: () => boolean
  /** The entry's row as typed, which the parts are placed in, or null while a field it needs does not read. */
  readonly row: () => Transaction | null
  /** The entry's amount as typed, above zero, or null while it does not read. */
  readonly amount: () => AccountMoney | null
}

/** The parts an entry's edit page types while it splits the entry, which the page may hold elsewhere, such as in its form. */
export interface SplitState {
  /** True while the page splits the entry into these parts. */
  readonly splitting: Ref<boolean>
  /** Each part holds the id of the entry's part it opened, which it keeps. */
  readonly parts: Ref<SplitField<RecordId>[]>
  /** Who each part counts under by the field's id, blank for the entry's payee. */
  readonly payees: Ref<Record<number, string>>
}

/** The parts of an entry split already as its split starts: each of its items, the last taking the rest unless the amount follows the parts, with who each counts under and the labels and event each opens with. */
export function splitOfItems(items: readonly TransactionItem[], follows: boolean): { readonly parts: SplitField<RecordId>[]; readonly payees: Record<number, string>; readonly opened: OpenedPart[] } {
  const parts = items.map((part, place) => {
    const rest = !follows && place === items.length - 1
    return splitField(rest ? '' : amountForTyping(absAccountMoney(part.amount)), part.sharedCost ?? part.category ?? '', part.note, rest, part.id)
  })
  const heldBy = (field: SplitField<RecordId>) => items.find((part) => part.id === field.held)
  return {
    parts,
    payees: Object.fromEntries(parts.map((field) => [field.id, heldBy(field)?.payee ?? ''])),
    opened: parts.flatMap((field) => {
      const part = heldBy(field)
      return part === undefined ? [] : [{ part: field.id, labels: part.labels, event: part.event }]
    }),
  }
}

/**
 * The parts typed on an entry's edit page while it is split, each with an amount, a category, who it counts under, an optional
 * note, labels and an event, and one part that takes the rest unless the entry's amount follows its parts. Save writes the
 * entry in these parts in its one write. The parts live in `state` when the page holds them, and in refs of their own otherwise.
 */
export function useEntrySplit({ held, follows, row, amount }: EntryBeingSplit, kit: LabelsAndEvents, state?: SplitState) {
  const store = useSpendingBooks()
  const { splitting, parts, payees } = state ?? { splitting: ref(false), parts: ref<SplitField<RecordId>[]>([]), payees: ref<Record<number, string>>({}) }
  /** The parts whose payee picker is open. */
  const payeesOpen = ref<Record<number, boolean>>({})
  /** Whether the entry is split already, so the parts change the split rather than make one. */
  const changing = computed(() => isSplit(held()))
  const partFiling = usePartFiling(() => held().map((part) => part.sharedCost))
  /** The entry's amount as the parts' whole, or null where it follows what they add up to. */
  const whole = computed(() => (follows() ? null : (amount() ?? ZERO_ACCOUNT_MONEY)))
  /** What the typed parts add up to, which the entry's amount follows where it follows its parts. */
  const sum = computed(() => sumOfFields(parts.value, typedAccountAmount))

  /** A part added in the editor, or the rest of an entry not split yet, starts with what `newPartChoices` gives it. */
  watch(parts, (fields) => kit.addParts(fields.map((field) => ({ part: field.id, ...newPartChoices(held()) }))))

  /** Starts the parts at the entry's own, or at its whole item and a rest for an entry not split yet. */
  function begin(start: WholeStart): void {
    const items = held()
    if (changing.value) {
      const split = splitOfItems(items, follows())
      parts.value = split.parts
      payees.value = split.payees
      kit.addParts(split.opened)
    } else {
      const first = splitField<RecordId>('', start.category, start.note, false, start.item)
      parts.value = [first, splitField<RecordId>('', '', '', true)]
      payees.value = { [first.id]: start.payee }
      kit.addParts([{ part: first.id, labels: start.labels, event: start.event }])
    }
    payeesOpen.value = {}
    splitting.value = true
  }

  /** Stops splitting and forgets the parts typed with their labels and events, so the entry reads as it did before. */
  function end(): void {
    kit.dropParts(parts.value.map((field) => field.id))
    parts.value = []
    payees.value = {}
    payeesOpen.value = {}
    splitting.value = false
  }

  /** Two parts in place of any there were, the first taking the odd cent, both under the entry's category, and part 2's payee open to pick. */
  function halve(of: AccountMoney): void {
    const items = held()
    const [first] = parts.value
    const category = changing.value ? (mainCategoryOf(items) ?? '') : (first?.category ?? '')
    const [half, other] = halfAndHalf(of)
    const halves = [
      splitField<RecordId>(amountForTyping(half), category, changing.value ? '' : (first?.note ?? ''), false, changing.value ? (items[0]?.id ?? null) : (first?.held ?? null)),
      splitField<RecordId>(follows() ? amountForTyping(other) : '', category, '', !follows()),
    ]
    parts.value = halves
    payees.value = {}
    payeesOpen.value = { [halves[1]!.id]: true }
  }

  /** The id a new part keeps while it is typed, so a link that names some parts still names them once the entry is written. */
  const partKeys = new Map<number, string>()
  function keyOf(part: SplitField<RecordId>): string {
    const key = partKeys.get(part.id) ?? newRecordId()
    partKeys.set(part.id, key)
    return key
  }

  function categoryError(part: SplitField<RecordId>): string | null {
    return partFiling.fieldsOf(part.category) === null ? words.split.refusals['unknown-category'] : null
  }

  /** The entry as typed in these parts, with the filing that adds a shared cost's category, why it cannot be split, or null while a part or the entry does not read. */
  const outcome = computed(() => {
    const book = store.state.workbook
    const typed = row()
    const given = givenParts(parts.value, typedAccountAmount)
    if (!splitting.value || book === null || typed === null || given === null || parts.value.some((part) => categoryError(part) !== null)) return null
    const signed = (money: AccountMoney): AccountMoney => (typed.amount < 0 ? negateAccountMoney(money) : money)
    const drafts = parts.value.map((part, place): ItemDraft => {
      const typedPart = given[place]!
      return {
        id: part.held,
        amount: typedPart === 'rest' ? 'rest' : signed(typedPart),
        ...partFiling.fieldsOf(part.category)!,
        note: part.note,
        payee: payees.value[part.id] ?? '',
        choices: { labels: kit.partLabels.value[part.id] ?? [], event: kit.partEvents.value[part.id] ?? BY_DAYS },
      }
    })
    const filing = partFiling.filing.value
    const fresh = parts.value.filter((part) => part.held === null).map(keyOf)
    const split = entrySplit({ ...book, categories: filing.categories }, typed, drafts, () => fresh.shift() ?? newRecordId())
    return 'refused' in split ? split : { ...split, filing }
  })
  const refusal = computed(() => (outcome.value !== null && 'refused' in outcome.value ? words.split.refusals[outcome.value.refused] : null))

  /** The entry in these parts, with the labels typed and the category In a shared cost they need, or null while they cannot be written. */
  const draft = computed((): EntryDraft | null => {
    const split = outcome.value
    if (split === null || 'refused' in split) return null
    const carried = new Set(split.parts.flatMap((part) => part.labels))
    return {
      entry: { row: split.row, items: split.parts },
      split,
      prepare: (unit) => {
        kit.addCarried(unit, carried)
        split.filing.addFor(unit, split.parts)
      },
    }
  })

  return { splitting, parts, payees, payeesOpen, partFiling, whole, sum, begin, end, halve, categoryError, outcome, refusal, draft }
}

export type EntrySplitTyping = ReturnType<typeof useEntrySplit>
