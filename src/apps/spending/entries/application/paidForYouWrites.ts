import { removeEntry, writeDraftOver, writeLinkedEntry, writeLinkedSplit } from './entryWrites'
import type { EntryDraft } from './entryWrites'
import { heldItemsOf } from './rowRecords'
import { words } from './words'
import { addAndLink } from '../../links/application/linkWithRecord'
import type { RecordLinked, UndoneInApp, WrittenInApp } from '../../links/application/linkWithRecord'
import { addLoansMovement, changeLoansMovement, deleteLoansMovement } from '../../links/application/loanTargets'
import type { ShownTarget } from '../../links/application/linkTargets'
import type { LinkPlace } from '../../links/domain/linkFiling'
import { paidForYouMovement, sameRecord } from '../../links/domain/linkTarget'
import type { InformalLoanTarget, MovementTarget } from '../../links/domain/linkTarget'
import { mayBecomePaidForYou } from '../../workbook/domain/paidForYou'
import type { SpendingRecords } from '../../workbook/domain/readSpendingBook'
import type { ItemizedRow } from '../../workbook/domain/rowItems'
import { linkOfItems, unlinkedItems } from '../../workbook/domain/rowItems'
import type { RowLink } from '../../workbook/domain/rowLink'
import type { SpendingBooks } from '../../workbook/domain/spendingBooks'
import type { Transaction } from '../../workbook/domain/transaction'
import type { SessionWrite, WorkbookStore } from '../../../../shared/storage/application/createWorkbookStore'
import type { UnitOfWork } from '../../../../shared/storage/application/repository'
import { sessionWrite } from '../../../../shared/storage/application/sessionWrite'
import { WorkbookWriteRefused } from '../../../../shared/storage/application/workbookWriteRefused'
import { words as storedWords } from '../../../../shared/storage/application/words'
import { recordsOf } from '../../../../shared/storage/domain/recordsRead'

type SpendingStore = Pick<WorkbookStore<SpendingBooks>, 'state' | 'write' | 'undo'>

/** The informal loan with the person who paid for you, as Loans publishes it. */
export type PaidBy = ShownTarget & InformalLoanTarget

/** The titles of the two writes, as each file's own list of writes shows them. */
export interface PaidForYouTitles {
  readonly loans: string
  readonly spending: string
}

/**
 * What writing to Loans and Spending came to: both written, with one Undo for both, nothing written since the first file refused,
 * or the first file written and the second not, with Undo for the first alone.
 */
export type BothWritten =
  | { readonly outcome: 'written'; readonly undo: () => Promise<UndoneInApp> }
  | { readonly outcome: 'not-written'; readonly failure: unknown }
  | { readonly outcome: 'half-written'; readonly first: 'loans' | 'spending'; readonly failure: unknown; readonly undoFirst: () => Promise<void> }

/**
 * Adds the entry someone else paid for you: Loans adds the movement `paidForYouMovement` gives on that person's loan first, with
 * the payee as its note, then Spending adds the entry with every part linked to it, as `addAndLink` does with one Undo for both.
 */
export async function addPaidForYou(store: SpendingStore, typed: EntryDraft, paidBy: PaidBy, place: LinkPlace, titles: PaidForYouTitles): Promise<RecordLinked<MovementTarget>> {
  const { row } = typed.entry
  const movement = { ...paidForYouMovement(row, paidBy.direction), note: row.payee }
  return await addAndLink(
    store,
    row,
    () => addLoansMovement(paidBy, movement, titles.loans),
    place,
    { added: titles.loans, linked: titles.spending },
    (unit, records, _row, target, at) => {
      typed.prepare(unit)
      writeLinkedEntry(unit, records, null, typed.entry, target, at)
    },
  )
}

/**
 * Turns an entry on an account into one someone else paid for you, as typed with no account: allowed only as `mayBecomePaidForYou`
 * says. Loans adds the movement first, then Spending writes the entry with every part linked to it, with one Undo for both.
 */
export async function paidForYouInstead(
  store: SpendingStore,
  before: ItemizedRow,
  typed: EntryDraft,
  paidBy: PaidBy,
  place: LinkPlace,
  titles: PaidForYouTitles,
): Promise<RecordLinked<MovementTarget>> {
  const records = store.state.records
  const receipt = records !== null && recordsOf(records.receipts).some((held) => held.transaction === before.row.id)
  if (!mayBecomePaidForYou(before.row, before.items, receipt)) return { outcome: 'not-added', failure: new WorkbookWriteRefused(words.notPaidForYou) }
  const { row } = typed.entry
  const movement = { ...paidForYouMovement(row, paidBy.direction), note: row.payee }
  return await addAndLink(
    store,
    before.row,
    () => addLoansMovement(paidBy, movement, titles.loans),
    place,
    { added: titles.loans, linked: titles.spending },
    (unit, held, _row, target, at) => {
      typed.prepare(unit)
      if (typed.split === null) writeLinkedEntry(unit, held, before, typed.entry, target, at)
      else writeLinkedSplit(unit, held, typed.split, target, at)
    },
  )
}

/**
 * Saves what you typed over an entry someone else paid for you, whose parts keep their link. When its amount, day or loan moves
 * the movement, Loans changes it first, its kind following the loan's way, then Spending saves the entry, with one Undo for both.
 * Otherwise Spending saves it alone.
 */
export async function changePaidForYou(
  store: SpendingStore,
  before: ItemizedRow,
  typed: EntryDraft,
  movement: ShownTarget & MovementTarget,
  paidBy: PaidBy,
  titles: PaidForYouTitles,
): Promise<BothWritten> {
  const after = paidForYouMovement(typed.entry.row, paidBy.direction)
  const save = (unit: UnitOfWork, records: SpendingRecords): void => writeDraftOver(unit, records, before, typed, null)
  const moves = !sameRecord(movement.loan, paidBy.link) || movement.day !== after.day || movement.amount !== after.amount || movement.movement !== after.kind
  if (!moves) return await spendingFirst(store, save, NOTHING_IN_LOANS, titles.spending)
  return await loansFirst(store, () => changeLoansMovement(movement, paidBy, after, titles.loans), save, titles.spending)
}

/**
 * Puts an entry someone else paid for you on an account, as typed: Spending first takes the link off its parts, which keep their
 * categories, then Loans deletes the movement, so no link names a movement that is gone. One Undo puts both back.
 */
export async function paidFromAccount(store: SpendingStore, before: ItemizedRow, typed: EntryDraft, titles: PaidForYouTitles): Promise<BothWritten> {
  const link = linkOfItems(before.items)
  const unlinked = link === null ? before : { row: before.row, items: unlinkedItems(before.items, link) }
  const split = link === null || typed.split === null ? typed.split : { ...typed.split, parts: unlinkedItems(typed.split.parts, link) }
  const save = (unit: UnitOfWork, records: SpendingRecords): void => writeDraftOver(unit, records, unlinked, { ...typed, split }, null)
  return await spendingFirst(store, save, deletingIn(link, titles), titles.spending)
}

/** Deletes an entry someone else paid for you: Spending first, then Loans deletes its movement. One Undo puts both back. */
export async function deletePaidForYou(store: SpendingStore, entry: Transaction, titles: PaidForYouTitles): Promise<BothWritten> {
  const records = store.state.records
  const link = records === null ? null : linkOfItems(heldItemsOf(records)(entry))
  return await spendingFirst(store, (unit, held) => removeEntry(unit, held, entry), deletingIn(link, titles), titles.spending)
}

const NOTHING_IN_LOANS = async (): Promise<WrittenInApp> => ({ undo: async () => undefined })

/** Loans' delete of the movement the entry's parts link to, or nothing when they link to none. */
function deletingIn(link: RowLink | null, titles: PaidForYouTitles): () => Promise<WrittenInApp> {
  return link === null ? NOTHING_IN_LOANS : () => deleteLoansMovement(link, titles.loans)
}

async function writeSpending(store: SpendingStore, title: string, work: (unit: UnitOfWork, records: SpendingRecords) => void): Promise<SessionWrite | null> {
  const records = store.state.records
  if (records === null) throw new WorkbookWriteRefused(storedWords.noBooks)
  return await sessionWrite(store, title, (unit) => work(unit, records), 'paid-for-you')
}

async function undoneIn(written: WrittenInApp): Promise<UndoneInApp> {
  try {
    await written.undo()
    return { kept: false }
  } catch (failure) {
    return { kept: true, failure }
  }
}

/** Loans writes, then Spending. Undo takes back Spending's write first, then Loans'. */
async function loansFirst(store: SpendingStore, inLoans: () => Promise<WrittenInApp>, inSpending: (unit: UnitOfWork, records: SpendingRecords) => void, title: string): Promise<BothWritten> {
  let loans: WrittenInApp
  try {
    loans = await inLoans()
  } catch (failure) {
    return { outcome: 'not-written', failure }
  }
  let spending: SessionWrite | null
  try {
    spending = await writeSpending(store, title, inSpending)
  } catch (failure) {
    return { outcome: 'half-written', first: 'loans', failure, undoFirst: () => loans.undo() }
  }
  return {
    outcome: 'written',
    undo: async () => {
      if (spending !== null) await store.undo(spending)
      return await undoneIn(loans)
    },
  }
}

/**
 * Spending writes, then Loans. Undo takes back Loans' write first, then Spending's, and leaves Spending's when Loans refuses, so a
 * link never comes back naming a movement Loans did not put back.
 */
async function spendingFirst(store: SpendingStore, inSpending: (unit: UnitOfWork, records: SpendingRecords) => void, inLoans: () => Promise<WrittenInApp>, title: string): Promise<BothWritten> {
  let spending: SessionWrite | null
  try {
    spending = await writeSpending(store, title, inSpending)
  } catch (failure) {
    return { outcome: 'not-written', failure }
  }
  const undoSpending = async (): Promise<void> => {
    if (spending !== null) await store.undo(spending)
  }
  let loans: WrittenInApp
  try {
    loans = await inLoans()
  } catch (failure) {
    return { outcome: 'half-written', first: 'spending', failure, undoFirst: undoSpending }
  }
  return {
    outcome: 'written',
    undo: async () => {
      const undone = await undoneIn(loans)
      if (!undone.kept) await undoSpending()
      return undone
    },
  }
}
