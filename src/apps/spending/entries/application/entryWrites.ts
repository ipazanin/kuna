import type { EntrySplit } from '../domain/entrySplit'
import { otherLeg } from '../domain/transfer'
import type { TypedTransfer } from '../domain/transfer'
import { CATEGORY_WRITES } from '../../categories/application/categoryWrites'
import { carriedFields } from '../../workbook/domain/carriedChoices'
import { linkedEntry, linkedWithExtraPayment } from '../../links/domain/linkFiling'
import type { LinkPlace, LinkedEntry } from '../../links/domain/linkFiling'
import type { ExtraPaymentTarget, InstalmentTarget, LinkTarget } from '../../links/domain/linkTarget'
import { addPartPayees } from '../../payees/application/payeeWrites'
import type { PartPayeeRecords } from '../../payees/application/payeeWrites'
import { partPayeeOf } from '../../payees/domain/payeeKey'
import { RECEIPT_WRITES } from '../../receipts/application/receiptRecords'
import { joinInWrite } from '../../sharedCosts/application/sharedCostWrites'
import type { JoiningRecords } from '../../sharedCosts/application/sharedCostWrites'
import { heldItemsOf, writeRows } from './rowRecords'
import type { RowWrite } from './rowRecords'
import type { SpendingRecords } from '../../workbook/domain/readSpendingBook'
import type { EventChoice } from '../../workbook/domain/event'
import type { ItemizedRow } from '../../workbook/domain/rowItems'
import type { RowLink } from '../../workbook/domain/rowLink'
import { filerAfterTyping, isSplit, largestItem, linkOfItems, unlinkedItems, wholeItemOf } from '../../workbook/domain/rowItems'
import { TRANSACTION_RECORDS } from '../../workbook/domain/spendingKinds'
import { NO_BANK_FACTS } from '../../workbook/domain/transaction'
import type { Transaction } from '../../workbook/domain/transaction'
import type { TransactionItem } from '../../workbook/domain/transactionItem'
import { mainCategoryOf } from '../../../../shared/categorising/domain/mainCategory'
import type { CurrencyCode } from '../../../../shared/money/currencyCode'
import type { UnitOfWork } from '../../../../shared/storage/application/repository'
import { newRecordId, recordIdOf } from '../../../../shared/storage/domain/recordId'
import type { RecordId } from '../../../../shared/storage/domain/recordId'
import { recordsOf } from '../../../../shared/storage/domain/recordsRead'

/** The rows and items an entry write reads of the file, and the payees and entries it reads to add the names its parts count under. */
type EntryRecords = Pick<SpendingRecords, 'transactions' | 'lines' | 'items' | 'receipts'>

/** What a write that may give parts a payee of their own or put them in a shared cost reads of the file. */
type FilingRecords = EntryRecords & PartPayeeRecords & JoiningRecords

/** An entry as its edit page types it, with the work that adds what it needs first in the same write: the labels typed for it and the category In a shared cost. */
export interface EntryDraft {
  readonly entry: ItemizedRow
  /** The parts you split the saved entry into, which a write over it keeps as typed, or null while the page types no split. */
  readonly split: EntrySplit | null
  readonly prepare: (unit: UnitOfWork) => void
}

/** What you type for an entry not split:its category, or none while it waits on review, its note, its labels, its event and who it counts under. */
export interface TypedFiling {
  readonly category: RecordId | null
  readonly note: string
  readonly labels: readonly RecordId[]
  /** Left out, the money joins an event by its row's day. */
  readonly event?: EventChoice
  /** Who the money counts under when that is not the entry's payee, such as the friend a meal paid for. Left out or blank, the entry's payee. */
  readonly countsUnder?: string
  /** The shared cost the entry is in, its category then In a shared cost. Left out, none. */
  readonly sharedCost?: RecordId | null
}

/** A new typed entry, its text trimmed, with an id of its own and one item with all of its money. */
export function newEntry(entry: Pick<Transaction, 'account' | 'date' | 'amount' | 'payee'> & TypedFiling, newKey: () => string = newRecordId): ItemizedRow {
  const { category, note, labels, event, countsUnder = '', sharedCost = null, ...typed } = entry
  const row: Transaction = { ...typed, ...NO_BANK_FACTS, payee: entry.payee.trim(), source: 'typed', pair: null, categorisedBy: 'person', id: recordIdOf(TRANSACTION_RECORDS, newKey()) }
  const item = wholeItemOf(row, { category, note: note.trim(), link: null, labels, countsUnder: partPayeeOf(countsUnder, row.payee), ...(event === undefined ? {} : { event }) })
  return { row, items: [{ ...item, sharedCost }] }
}

/**
 * What you typed over a row on the file. It keeps its id, its source and what the bank said, so a later statement still skips
 * it. A row not split keeps its one item's id and link and takes the typed amount, category, note, labels, event and payee it
 * counts under. Who filed it follows `filerAfterTyping`. A split row keeps its items, each with the labels, event, payee and
 * amount of the typed part of its id, and a receipt's line takes that part's category and note too, while its amount stays the
 * receipt's. A part left counting under the entry's new payee keeps no payee of its own. A part takes the typed shared cost, and one
 * typed with none stays in its own while it keeps its category, so filing it elsewhere takes it out. Every part keeps its rule
 * labels, since typing puts none on.
 */
export function retypedEntry(before: ItemizedRow, typed: ItemizedRow): ItemizedRow {
  const { description, counterpartyIban, importKey, statement, movedAt, pocket, cashWithdrawal, pending, id, source } = before.row
  const [held] = before.items
  const [filing] = typed.items
  const whole = held !== undefined && filing !== undefined && !isSplit(before.items)
  const typedParts = new Map(typed.items.map((part) => [part.id, part]))
  const ownPayee = (payee: string): string => partPayeeOf(payee, typed.row.payee)
  const parts = before.items.map((part) => {
    const typedPart = typedParts.get(part.id)
    if (typedPart === undefined) return { ...part, payee: ownPayee(part.payee) }
    const refiled = part.receipt === null ? { amount: typedPart.amount } : { category: typedPart.category ?? part.category, sharedCost: typedPart.sharedCost, note: typedPart.note }
    return { ...part, labels: typedPart.labels, event: typedPart.event, ...refiled, payee: ownPayee(typedPart.payee) }
  })
  const categorisedBy = filerAfterTyping(before.row, before.items, whole ? [filing] : parts)
  const row: Transaction = { ...typed.row, description, counterpartyIban, importKey, statement, movedAt, pocket, cashWithdrawal, pending, id, source, categorisedBy }
  if (!whole) return { row, items: parts }
  return {
    row,
    items: [{ ...held, amount: row.amount, category: filing.category, sharedCost: filing.sharedCost, note: filing.note, labels: filing.labels, event: filing.event, payee: ownPayee(filing.payee) }],
  }
}

/**
 * A transfer's leg typed over a row, which keeps the row's labels and event choice, since a transfer is labelled by selecting it
 * on Entries. No payee carries over, as a leg counts under none of its own, and `retypedEntry` keeps each part's rule labels.
 */
function legOver(before: ItemizedRow, typed: ItemizedRow): ItemizedRow {
  const { labels, event } = carriedFields(before.items)
  return retypedEntry(before, { ...typed, items: typed.items.map((item) => ({ ...item, labels, event })) })
}

/**
 * A plain row turned into a transfer: it stays the leg its money already is, so money in stays money in, and keeps its labels,
 * and the other leg joins it.
 */
export function transferOver(before: ItemizedRow, [outLeg, inLeg]: readonly [ItemizedRow, ItemizedRow]): { readonly kept: ItemizedRow; readonly added: ItemizedRow } {
  const [stays, joins] = before.row.amount < 0 ? [outLeg, inLeg] : [inLeg, outLeg]
  const kept = legOver(before, stays)
  return { kept: { ...kept, row: { ...kept.row, pair: joins.row.id } }, added: { ...joins, row: { ...joins.row, pair: before.row.id } } }
}

function changed(before: ItemizedRow, after: ItemizedRow): RowWrite {
  return { before: before.row, after: after.row, items: after.items }
}

function added(after: ItemizedRow): RowWrite {
  return { before: null, after: after.row, items: after.items }
}

/**
 * The entry typed over a row on the file, or added when there is none. A transfer's other leg goes, since the row is a plain entry
 * now. A name its parts count under that no payee holds yet joins the payees as a person in the same write, and a part typed into
 * a shared cost joins it as `joinInWrite` says.
 */
export function writeEntry(unit: UnitOfWork, records: FilingRecords, before: ItemizedRow | null, entry: ItemizedRow, otherLeg: Transaction | null): void {
  writeTyped(unit, records, before, before === null ? entry : retypedEntry(before, entry), otherLeg)
}

/**
 * The entry as its edit page typed it over a row on the file, with what the draft needs added first. Parts you split it into are
 * written as `writeEntrySplit` says, and anything else as `writeEntry` says.
 */
export function writeDraftOver(unit: UnitOfWork, records: FilingRecords, before: ItemizedRow, draft: EntryDraft, otherLeg: Transaction | null): void {
  draft.prepare(unit)
  if (draft.split === null) writeEntry(unit, records, before, draft.entry, otherLeg)
  else writeEntrySplit(unit, records, draft.split)
}

/** The entry as typed over the row, or added, written as `writeEntry` says. */
function writeTyped(unit: UnitOfWork, records: FilingRecords, before: ItemizedRow | null, written: ItemizedRow, otherLeg: Transaction | null): void {
  const rows = before === null ? [added(written)] : [changed(before, written), ...(otherLeg === null ? [] : [{ before: otherLeg, after: null }])]
  joinInWrite(unit, records, rows)
  addPartPayees(unit, records, written.items)
  writeRows(unit, records, rows)
}

/**
 * Both legs of a transfer in one write: added, a plain row turned into the leg its money already is, or written over the
 * transfer it was, each leg keeping its labels. A fee row the transfer brings is added in the same write, so one Undo takes it back too.
 */
export function writeTransfer(unit: UnitOfWork, records: EntryRecords, before: ItemizedRow | null, legs: readonly [ItemizedRow, ItemizedRow] | null, typed: TypedTransfer): void {
  const [outLeg, inLeg] = typed.legs
  const fee = typed.fee === null ? [] : [added(typed.fee)]
  if (before === null) {
    writeRows(unit, records, [added(outLeg), added(inLeg), ...fee])
  } else if (legs === null) {
    const { kept, added: joined } = transferOver(before, typed.legs)
    writeRows(unit, records, [changed(before, kept), added(joined), ...fee])
  } else {
    const [oldOut, oldIn] = legs
    const out = legOver(oldOut, outLeg)
    const into = legOver(oldIn, inLeg)
    writeRows(unit, records, [changed(oldOut, { ...out, row: { ...out.row, pair: oldIn.row.id } }), changed(oldIn, { ...into, row: { ...into.row, pair: oldOut.row.id } }), ...fee])
  }
}

/**
 * The entry linked to the record in Loans it is, in one write, with the categories it needs added in the same write. An
 * instalment splits it as `linkFiling` says, and any other link leaves each item as it is with the link on it.
 */
export function linkEntry(unit: UnitOfWork, records: EntryRecords, row: Transaction, target: LinkTarget, place: LinkPlace, newKey: () => string = newRecordId): LinkedEntry {
  const receipt = recordsOf(records.receipts).some((held) => held.transaction === row.id)
  return writeLinked(unit, records, row, linkedEntry({ row, items: heldItemsOf(records)(row) }, target, { ...place, receipt }, newKey))
}

/**
 * The entry typed over a row with no receipt, or added when there is none, already linked to its record in another app as
 * `linkEntry` links a saved one, with the categories the link needs, in one write.
 */
export function writeLinkedEntry(
  unit: UnitOfWork,
  records: FilingRecords,
  before: ItemizedRow | null,
  entry: ItemizedRow,
  target: LinkTarget,
  place: LinkPlace,
  newKey: () => string = newRecordId,
): LinkedEntry {
  const linked = linkedEntry(before === null ? entry : retypedEntry(before, entry), target, { ...place, receipt: false }, newKey)
  linked.added.forEach((category) => unit.of(CATEGORY_WRITES).add(category))
  writeTyped(unit, records, before, linked.entry, null)
  return linked
}

/** The parts you split the saved entry into, linked to its record in another app as `writeLinkedEntry` links them, in one write. */
export function writeLinkedSplit(unit: UnitOfWork, records: FilingRecords, split: EntrySplit, target: LinkTarget, place: LinkPlace, newKey: () => string = newRecordId): LinkedEntry {
  const linked = linkedEntry({ row: split.row, items: split.parts }, target, { ...place, receipt: false }, newKey)
  linked.added.forEach((category) => unit.of(CATEGORY_WRITES).add(category))
  writeEntrySplit(unit, records, { ...split, row: linked.entry.row, parts: linked.entry.items })
  return linked
}

/** Links the entry to its instalment and to the extra payment it also pays, split as `linkedWithExtraPayment` says, in one write. */
export function linkWithExtraPayment(
  unit: UnitOfWork,
  records: EntryRecords,
  row: Transaction,
  instalment: InstalmentTarget,
  extra: ExtraPaymentTarget,
  place: LinkPlace,
  newKey: () => string = newRecordId,
): LinkedEntry {
  return writeLinked(unit, records, row, linkedWithExtraPayment({ row, items: heldItemsOf(records)(row) }, instalment, extra, place, newKey))
}

/** Writes the entry as a link left it, with the categories the link added. */
function writeLinked(unit: UnitOfWork, records: EntryRecords, row: Transaction, linked: LinkedEntry): LinkedEntry {
  linked.added.forEach((category) => unit.of(CATEGORY_WRITES).add(category))
  writeRows(unit, records, [{ before: row, after: linked.entry.row, items: linked.entry.items }])
  return linked
}

/** Each entry linked to its record in Loans as `linkEntry` links it, in one write, so one Undo takes them all back. A category the first needs is added once. */
export function linkEntries(
  unit: UnitOfWork,
  records: EntryRecords,
  links: readonly { readonly row: Transaction; readonly target: LinkTarget; readonly currency: CurrencyCode }[],
  place: Omit<LinkPlace, 'currency'>,
  newKey: () => string = newRecordId,
): void {
  let categories = place.categories
  for (const { row, target, currency } of links) categories = [...categories, ...linkEntry(unit, records, row, target, { ...place, currency, categories }, newKey).added]
}

/** Takes the link off the entry's parts that carry it, and parts linked elsewhere keep theirs. Its parts stay as they are, so principal an instalment split off stays principal. */
export function unlinkEntry(unit: UnitOfWork, records: EntryRecords, row: Transaction, link: RowLink): void {
  writeRows(unit, records, [{ before: row, after: row, items: unlinkedItems(heldItemsOf(records)(row), link) }])
}

/** Whether deleting these rows lets the next overlapping statement bring one back, since nothing remembers a deleted row's key. */
export function deleteComesBack(rows: readonly Transaction[]): boolean {
  return rows.some((row) => row.importKey !== '')
}

/** The entry's other leg in the file, or null for an entry that is no transfer's leg. */
export function otherLegOf(records: Pick<SpendingRecords, 'transactions'>, entry: Transaction): Transaction | null {
  return otherLeg(recordsOf(records.transactions), entry)
}

/** Deletes the entry with its other leg, their items and their receipts in one write, so one Undo puts them all back. A photo kept on Drive stays there. */
export function removeEntry(unit: UnitOfWork, records: EntryRecords, entry: Transaction): void {
  const other = otherLegOf(records, entry)
  const rows = other === null ? [entry] : [entry, other]
  writeRows(
    unit,
    records,
    rows.map((row) => ({ before: row, after: null })),
  )
  removeReceiptsOf(unit, records, rows)
}

/**
 * The entry with the parts you split it into, in one write. A part with the id of one the entry holds changes in place, the
 * others are added, and a held part no new part names goes. A part whose labels and event choice you set keeps them as set. A
 * name a part counts under that no payee holds yet joins the payees as a person in the same write, and a part filed into a shared
 * cost joins it as `joinInWrite` says.
 */
export function writeEntrySplit(unit: UnitOfWork, records: FilingRecords, { row, before, parts, chosen }: EntrySplit): void {
  const rows = [{ before: before.row, after: row, items: parts, chosen }]
  joinInWrite(unit, records, rows)
  addPartPayees(unit, records, parts)
  writeRows(unit, records, rows)
}

/**
 * The one item a split row stands for again: all of its money under the category most of it was in, with the note of its
 * largest part, its link and what `carriedFields` carries of its parts.
 */
export function unsplitItem(row: Pick<Transaction, 'id' | 'amount'>, held: readonly TransactionItem[]): TransactionItem {
  const carried = carriedFields(held)
  return { ...wholeItemOf(row, { category: mainCategoryOf(held), note: largestItem(held)?.note ?? '', link: linkOfItems(held), labels: carried.labels }), ...carried }
}

/**
 * Takes the row's parts out, with the receipt that split it when one did, which leaves one item under its main category. A photo
 * kept on Drive stays there.
 */
export function removeSplitOf(unit: UnitOfWork, records: EntryRecords, row: Transaction): void {
  writeRows(unit, records, [{ before: row, after: row, items: [unsplitItem(row, heldItemsOf(records)(row))] }])
  removeReceiptsOf(unit, records, [row])
}

function removeReceiptsOf(unit: UnitOfWork, records: Pick<SpendingRecords, 'receipts'>, rows: readonly Pick<Transaction, 'id'>[]): void {
  const ids = new Set(rows.map((row) => row.id))
  recordsOf(records.receipts)
    .filter((receipt) => receipt.transaction !== null && ids.has(receipt.transaction))
    .forEach((receipt) => unit.of(RECEIPT_WRITES).remove(receipt))
}
