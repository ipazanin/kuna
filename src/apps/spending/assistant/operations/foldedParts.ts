import { TRANSACTION_WRITES } from '../../entries/application/rowRecords'
import { ITEM_RECORDS, TRANSACTION_RECORDS } from '../../workbook/domain/spendingKinds'
import type { SpendingBook } from '../../workbook/domain/readSpendingBook'
import type { Transaction } from '../../workbook/domain/transaction'
import type { TransactionItem } from '../../workbook/domain/transactionItem'
import type { ProposedRecord } from '../../../../shared/app/proposalGroups'
import type { CheckedWrite, RuledChange } from '../../../../shared/storage/application/recordWrites'
import type { RecordChange } from '../../../../shared/storage/application/recordStorage'
import type { RecordId } from '../../../../shared/storage/domain/recordId'
import type { StoredRecord } from '../../../../shared/storage/domain/recordsRead'

/** What an entry with one part files its money as, read off that part, with the payee the part counts under as `countsUnder`. */
export type PartFiling = Pick<TransactionItem, 'category' | 'note' | 'labels' | 'event' | 'link' | 'sharedCost'> & { readonly countsUnder: string }

/** The part's filing in the order the entry's page shows it. Its amount stays off, since the entry holds it. */
function filingOf(part: TransactionItem): PartFiling {
  return { category: part.category, countsUnder: part.payee, sharedCost: part.sharedCost, labels: part.labels, event: part.event, note: part.note, link: part.link }
}

/** The entry with its part's filing right after its payee, so the card reads them in the entry page's order. */
function withFiling(entry: unknown, part: TransactionItem | null): unknown {
  if (part === null) return entry
  const filing = filingOf(part)
  return Object.fromEntries(
    Object.entries(entry as ProposedRecord).flatMap(([field, held]): [string, unknown][] =>
      field === 'payee' ? [[field, held], ...Object.entries(filing)] : Object.hasOwn(filing, field) ? [] : [[field, held]],
    ),
  )
}

/** Whether an entry as the card reads it holds the filing of the one part folded into it. */
export function holdsPartFiling(entry: ProposedRecord): entry is ProposedRecord & PartFiling {
  return Array.isArray(entry['labels']) && 'event' in entry && 'countsUnder' in entry
}

function heldBefore(change: RecordChange): TransactionItem | null {
  return change.verb === 'change' || change.verb === 'remove' ? (change.before as TransactionItem) : null
}

function heldAfter(change: RecordChange): TransactionItem | null {
  return change.verb === 'add' || change.verb === 'change' ? (change.after as TransactionItem) : null
}

function partsByEntry(items: Iterable<TransactionItem>): ReadonlyMap<RecordId, number> {
  const counts = new Map<RecordId, number>()
  for (const item of items) if (item.transaction !== null) counts.set(item.transaction, (counts.get(item.transaction) ?? 0) + 1)
  return counts
}

/**
 * The write as a card reads it, with the change of an entry's one part folded into the entry's change, so a new entry reads
 * once with its category and its amount once. An entry with one part before the write and one after, or none on a side where
 * the entry is not, has its part's filing on the entry's line. When the write leaves the entry's row as it was, the part's change
 * reads as a change of the entry, unless the card keeps another part's line. A split, an unsplit and a receipt's split keep their parts' lines.
 */
export function foldedParts<W extends Pick<CheckedWrite, 'changes' | 'written' | 'found'>>(checked: W, before: Pick<SpendingBook, 'transactions' | 'items'>): W {
  const items = new Map(before.items.map((item) => [item.id, item]))
  for (const { change } of checked.changes) {
    if (change.kind.name !== ITEM_RECORDS.name) continue
    const was = heldBefore(change)
    const will = heldAfter(change)
    if (was !== null) items.delete(was.id)
    if (will !== null) items.set(will.id, will)
  }
  const partsBefore = partsByEntry(before.items)
  const partsAfter = partsByEntry(items.values())
  const entryOf = (change: RecordChange): RecordId | null => {
    if (change.kind.name !== ITEM_RECORDS.name) return null
    const was = heldBefore(change)
    const will = heldAfter(change)
    if ((was === null && will === null) || (was !== null && will !== null && was.transaction !== will.transaction)) return null
    const entry = (will ?? was)!.transaction
    return entry !== null && (partsBefore.get(entry) ?? 0) <= 1 && (partsAfter.get(entry) ?? 0) <= 1 ? entry : null
  }
  const entryChangeAt = new Map(
    checked.changes.flatMap(({ change }, at): [RecordId, number][] =>
      change.kind.name === TRANSACTION_RECORDS.name && (change.verb === 'add' || change.verb === 'change' || change.verb === 'remove')
        ? [[((change.verb === 'add' ? change.after : change.before) as { readonly id: RecordId }).id, at]]
        : [],
    ),
  )
  // An entry with one part on each side has one part change at most, as an add, a change or a removal like the entry's own.
  const partOn = new Map<number, RecordChange>()
  const folded = new Set<number>()
  checked.changes.forEach(({ change }, at) => {
    const entry = entryOf(change)
    const entryAt = entry === null ? undefined : entryChangeAt.get(entry)
    if (entryAt === undefined) return
    const { verb } = checked.changes[entryAt]!.change
    if ((heldBefore(change) === null) !== (verb === 'add') || (heldAfter(change) === null) !== (verb === 'remove')) return
    partOn.set(entryAt, change)
    folded.add(at)
  })
  const rows = new Map(before.transactions.map((row) => [row.id, row]))
  const unchangedRowOf = (change: RecordChange): Transaction | undefined => {
    const entry = entryOf(change)
    return entry === null || entryChangeAt.has(entry) || change.verb !== 'change' ? undefined : rows.get(entry)
  }
  // A part change reads as a change of its entry only while the card shows no other part's change, so one action reads as one group.
  const partsLeft = checked.changes.filter(({ change }, at) => change.kind.name === ITEM_RECORDS.name && !folded.has(at) && unchangedRowOf(change) === undefined)
  const shown: { readonly ruled: RuledChange; readonly written: StoredRecord<unknown, unknown> | null; readonly found: StoredRecord<unknown, unknown> | null }[] = []
  checked.changes.forEach((ruled, at) => {
    if (folded.has(at)) return
    const written = checked.written[at] ?? null
    const found = checked.found[at] ?? null
    const { change } = ruled
    const part = partOn.get(at)
    if (part !== undefined) {
      const was = heldBefore(part)
      const will = heldAfter(part)
      const merged: RecordChange =
        change.verb === 'add'
          ? { ...change, after: withFiling(change.after, will) }
          : change.verb === 'change'
            ? { ...change, before: withFiling(change.before, was), after: withFiling(change.after, will) }
            : change.verb === 'remove'
              ? { ...change, before: withFiling(change.before, was) }
              : change
      shown.push({ ruled: { ...ruled, change: merged }, written, found })
      return
    }
    const row = partsLeft.length === 0 ? unchangedRowOf(change) : undefined
    if (row === undefined) {
      shown.push({ ruled, written, found })
      return
    }
    const madeUp: RecordChange = { kind: TRANSACTION_RECORDS, verb: 'change', before: withFiling(row, heldBefore(change)), after: withFiling(row, heldAfter(change)) }
    shown.push({ ruled: { rules: TRANSACTION_WRITES as RuledChange['rules'], change: madeUp }, written, found })
  })
  return { ...checked, changes: shown.map(({ ruled }) => ruled), written: shown.map(({ written }) => written), found: shown.map(({ found }) => found) }
}
