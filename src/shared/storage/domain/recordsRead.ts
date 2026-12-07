import type { RecordId } from './recordId'
import type { RecordLabel } from './recordLabel'
import type { BookFault, StoredFields } from './storedFields'
import { sharedKeys } from './sharedKeys'

/** Where the workbook document is kept: a file on Google Drive, or this browser. */
export type WorkbookSource = 'drive' | 'browser'

/** A stored record the kind's factory could make, with what names it and its fields as stored, so an editor shows what the storage holds. */
export interface ReadRecord<R> {
  readonly record: R
  /** Null for a kind whose records may lack their key, such as a settings row without a key. */
  readonly id: RecordId | null
  readonly label: RecordLabel
  readonly fields: StoredFields
}

/** A stored record the domain refuses, kept so an editor can show it and fix it. */
export interface RefusedRecord<P = BookFault> {
  /** Null when the record lacks its key or id. */
  readonly id: RecordId | null
  readonly label: RecordLabel
  readonly fields: StoredFields
  readonly reason: P
}

/** What a storage holds of one kind, in the order it gives them: the records the kind's factory makes, and the ones it refuses. */
export interface RecordsRead<R, P = BookFault> {
  readonly records: readonly ReadRecord<R>[]
  readonly refused: readonly RefusedRecord<P>[]
}

/** A stored record, made by its kind's factory or refused by it. */
export type StoredRecord<R, P = BookFault> = ReadRecord<R> | RefusedRecord<P>

/** Every stored record of a read, refused ones after the rest. */
export function storedOf<R, P>(read: RecordsRead<R, P>): StoredRecord<R, P>[] {
  return [...read.records, ...read.refused]
}

/** Why a stored record was left out or is doubted, with what names it for a person. */
export interface RecordProblem<P = BookFault> {
  /** Null when the record lacks its key or id. */
  readonly id: RecordId | null
  /** Such as an invoice's number or an asset's name. Empty when no record names it. */
  readonly label: RecordLabel
  readonly reason: P
}

/** The records of one kind the workbook counts, and why the rest were left out or are doubted. */
export interface Reading<R, P = BookFault> {
  readonly facts: readonly R[]
  readonly problems: readonly RecordProblem<P>[]
}

/** The reading of each part of an app's records, with that part's record type and the app's problem type `P`. */
export type ReadingsOf<Records, P> = { readonly [Part in keyof Records]: Records[Part] extends RecordsRead<infer R, unknown> ? Reading<R, P> : never }

/** What a storage without any record of a kind holds of it. */
export const NO_RECORDS: RecordsRead<never, never> = { records: [], refused: [] }

/** A reading's kept ids, and its problems by the id of the record they are about. */
interface ReadingLookup<P> {
  readonly kept: ReadonlySet<RecordId>
  readonly problems: ReadonlyMap<RecordId | null, readonly RecordProblem<P>[]>
}

const READING_LOOKUPS = new WeakMap<Reading<{ readonly id: RecordId }, unknown>, ReadingLookup<unknown>>()

/** A reading's kept ids and its problems by id, worked out once, since a check asks after every record of a kind on each write. */
export function readingLookup<P>(reading: Reading<{ readonly id: RecordId }, P>): ReadingLookup<P> {
  // The lookup held for a reading was worked out from that reading, so its problems are of the reading's type.
  const held = READING_LOOKUPS.get(reading) as ReadingLookup<P> | undefined
  if (held !== undefined) return held
  const problems = new Map<RecordId | null, RecordProblem<P>[]>()
  for (const problem of reading.problems) problems.set(problem.id, [...(problems.get(problem.id) ?? []), problem])
  const lookup = { kept: new Set(reading.facts.map((fact) => fact.id)), problems }
  READING_LOOKUPS.set(reading, lookup)
  return lookup
}

/** A problem on a stored record, named as the storage names it. */
export function problemOf<P>(stored: Pick<RefusedRecord<unknown>, 'id' | 'label'>, reason: P): RecordProblem<P> {
  return { id: stored.id, label: stored.label, reason }
}

/** The records the kind's factory made, in the order the storage gives them. */
export function recordsOf<R>(read: RecordsRead<R, unknown>): R[] {
  return read.records.map((stored) => stored.record)
}

/** The record with this id as the app read it, with its stored fields, or null when no record or several hold the id, or the one holding it was refused. */
export function recordWithId<R>(read: RecordsRead<R, unknown>, id: RecordId): ReadRecord<R> | null {
  const holding = storedOf(read).filter((stored) => stored.id === id)
  const [only] = holding
  return holding.length === 1 && only !== undefined && 'record' in only ? only : null
}

/** Why each refused record was refused. */
export function refusedProblems<P>(read: RecordsRead<unknown, P>): RecordProblem<P>[] {
  return read.refused.map((refused) => problemOf(refused, refused.reason))
}

/** Every stored record of a read, refused ones too, as their fields. */
export function storedFieldsOf(read: RecordsRead<unknown, unknown>): StoredFields[] {
  return storedOf(read).map((stored) => stored.fields)
}

/**
 * Whether another stored record of a kind without a business key holds this record's id too, as a
 * copied row does. The ids of refused records count, since a copy is refused alongside its original.
 */
export function idSharing(read: RecordsRead<unknown, unknown>): (stored: ReadRecord<unknown>) => boolean {
  const shared = sharedKeys(
    storedOf(read).flatMap((stored) => (stored.id === null ? [] : [stored.id])),
    (id) => id,
  )
  return (stored) => stored.id !== null && shared.has(stored.id)
}

export const SHARED_ID_REASON: BookFault = { kind: 'shared-id' }

/** The records the reasons leave in, the rest as problems, after the problems of records the factory refused and of ids two records share. */
export function readEach<R, P>(read: RecordsRead<R, P>, reasonsOf: (stored: ReadRecord<R>) => readonly P[]): Reading<R, P | BookFault> {
  const sharesId = idSharing(read)
  const facts: R[] = []
  const problems: RecordProblem<P | BookFault>[] = refusedProblems(read)
  for (const stored of read.records) {
    const reasons: readonly (P | BookFault)[] = sharesId(stored) ? [SHARED_ID_REASON] : reasonsOf(stored)
    if (reasons.length === 0) facts.push(stored.record)
    problems.push(...reasons.map((reason) => problemOf(stored, reason)))
  }
  return { facts, problems }
}

/** Records that count but are doubted: each keeps counting, with a problem that says why. */
export function doubted<R, P>(reading: Reading<R, P>, read: RecordsRead<R, unknown>, reasonOf: (record: R) => P | null): Reading<R, P> {
  const problems = read.records.flatMap((stored) => {
    const reason = reading.facts.includes(stored.record) ? reasonOf(stored.record) : null
    return reason === null ? [] : [problemOf(stored, reason)]
  })
  return { facts: reading.facts, problems: [...reading.problems, ...problems] }
}

/** Whether two records hold the same values, field for field and item for item, a missing field as an undefined one. */
export function sameRecord(left: unknown, right: unknown): boolean {
  if (left === right) {
    return true
  }
  if (typeof left !== 'object' || typeof right !== 'object' || left === null || right === null || Array.isArray(left) !== Array.isArray(right)) {
    return false
  }
  const fields = new Set([...Object.keys(left), ...Object.keys(right)])
  return [...fields].every((field) => sameRecord((left as Readonly<Record<string, unknown>>)[field], (right as Readonly<Record<string, unknown>>)[field]))
}
