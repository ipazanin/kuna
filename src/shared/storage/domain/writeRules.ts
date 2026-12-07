import type { RecordId } from './recordId'
import type { RecordKind, RecordNoun } from './recordKind'
import type { RecordLabel } from './recordLabel'
import type { Reading, RecordsRead, StoredRecord } from './recordsRead'
import type { BookFault, StoredFields } from './storedFields'

/** What a storage holds of the kinds one write read, as it read them just now. */
export interface FreshRecords {
  /** The records of the kind, none when the storage lacks the kind or it was not read. */
  of<R, P>(kind: RecordKind<R, P>): RecordsRead<R, P>
}

/** One record a write touches: as stored now, null for an add, and as it will be stored, null for a remove. */
export interface RecordEdit<R, P = BookFault> {
  readonly before: StoredRecord<R, P> | null
  readonly after: StoredRecord<R, P> | null
}

/** What one write does to one kind, as that kind's checks see it. */
export interface KindChange<R, P = BookFault> {
  /** Every record the write adds, changes, repairs or removes, in the order the write gives them. */
  readonly edits: readonly RecordEdit<R, P>[]
  /** The records of the kind the write leaves alone. */
  readonly untouched: readonly StoredRecord<R, P>[]
  /** The kind as stored now. */
  readonly before: RecordsRead<R, P>
  /** The kind as it will be stored once the write is made. */
  readonly after: RecordsRead<R, P>
  /** True when the write puts back what an earlier write of the session did. */
  readonly undoing: boolean
}

/**
 * Why a write would harm a record of a kind whose reading reads the written kind, which the write leaves in the file: one that
 * counts would then be left out, or read with problems it does not have today.
 */
export interface DependentRefusal<P> {
  readonly kind: 'dependent-left-out' | 'dependent-problem'
  readonly noun: RecordNoun
  readonly label: RecordLabel
  /** Every problem the record would be left out for, or only the problems it would gain. */
  readonly reasons: readonly P[]
}

/**
 * How one kind's records are written: which other kinds its checks read, what keeps the workbook
 * and what reads it valid, and whether a write of it can be undone. The reader finds problems of
 * type `P`, and the checks refuse with facts of type `F`, which the app's store words. Storage terms
 * such as tabs, columns and cells stay with the storage.
 */
export interface WriteRules<R, P = BookFault, F = unknown> {
  readonly kind: RecordKind<R, P>
  /** Kinds whose fresh records the reader and the checks need, such as categories for a verdict. */
  readonly reads: readonly RecordKind<unknown>[]
  /** The names of the record's fields a change may touch. Unset means all. */
  readonly changeable?: readonly string[]
  /** Whether Undo can put back a write of this kind. */
  readonly undoable: boolean
  /** The kind's own reader against the other kinds as given: which records count, and why the rest do not or are doubted. */
  read(read: RecordsRead<R, P>, records: FreshRecords): Reading<{ readonly id: RecordId }, P>
  /**
   * Why the change would break the workbook or what reads it, each a fact. Empty when it may go
   * ahead. `after` holds the kinds of `fresh` as the whole write would leave them, so a check can see
   * what the write does to records of other kinds.
   */
  refusals(change: KindChange<R, P>, fresh: FreshRecords, after: FreshRecords): readonly F[]
}

/** Each record the change touches as the kind's checks take it, picked from its stored fields: before, null for an add, and after, null for a remove. */
export function pickedEdits<R, Picked>(change: KindChange<R, unknown>, pick: (fields: StoredFields) => Picked): { readonly before: Picked | null; readonly after: Picked | null }[] {
  return change.edits.map((edit) => ({ before: edit.before === null ? null : pick(edit.before.fields), after: edit.after === null ? null : pick(edit.after.fields) }))
}

/** The records the change leaves alone, picked from their stored fields. */
export function pickedUntouched<R, Picked>(change: KindChange<R, unknown>, pick: (fields: StoredFields) => Picked): Picked[] {
  return change.untouched.map((stored) => pick(stored.fields))
}
