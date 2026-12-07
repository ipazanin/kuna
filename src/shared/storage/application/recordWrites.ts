import { listInWords } from '../../text/listInWords'
import { plural } from '../../text/translation'
import type { RecordId } from '../domain/recordId'
import type { RecordKind } from '../domain/recordKind'
import type { RecordLabel } from '../domain/recordLabel'
import { readingLookup, sameRecord, storedOf } from '../domain/recordsRead'
import type { Reading, StoredRecord } from '../domain/recordsRead'
import type { FreshRecords, KindChange, RecordEdit, WriteRules } from '../domain/writeRules'
import type { RecordChange, StorageView } from './recordStorage'
import type { Repository, UnitOfWork } from './repository'
import { words } from './words'
import { refuseOn } from './workbookWriteRefused'

/** One change of a write with the rules of its kind. */
export interface RuledChange {
  readonly rules: WriteRules<unknown, unknown>
  readonly change: RecordChange
}

/** One record a write touched: the change as made, with each record as the storage held it before and holds it after, and the words that name it. */
export interface WrittenRecord extends RuledChange {
  readonly label: string
}

/** What one write did, which Undo turns around. */
export interface WriteReceipt {
  readonly title: string
  readonly records: readonly WrittenRecord[]
}

/** A write checked against a fresh read and ready to apply. */
export interface CheckedWrite {
  readonly title: string
  readonly changes: readonly RuledChange[]
  /** Every kind the write touches and every kind their checks read. */
  readonly kinds: readonly RecordKind<unknown>[]
  /** Each change's record as the storage will hold it, null for a removal, in the order of the changes. */
  readonly written: readonly (StoredRecord<unknown, unknown> | null)[]
  /** Each change's record as the storage held it, null for an add. */
  readonly found: readonly (StoredRecord<unknown, unknown> | null)[]
}

/** The changes a write's work makes through its repositories, in the order it makes them. */
export function changesOf(work: (unit: UnitOfWork) => void): RuledChange[] {
  const changes: RuledChange[] = []
  const finished: unknown = work({
    of<R, P>(rules: WriteRules<R, P>): Repository<R, P> {
      const ruled = rules as WriteRules<unknown, unknown>
      const kind = rules.kind as RecordKind<unknown>
      return {
        add: (record) => changes.push({ rules: ruled, change: { kind, verb: 'add', after: record } }),
        change: (before, after) => changes.push({ rules: ruled, change: { kind, verb: 'change', before, after } }),
        remove: (record) => changes.push({ rules: ruled, change: { kind, verb: 'remove', before: record } }),
        repair: (refused, after) => changes.push({ rules: ruled, change: { kind, verb: 'repair', refused, after } }),
        discard: (refused) => changes.push({ rules: ruled, change: { kind, verb: 'discard', refused } }),
      }
    },
  })
  if (finished instanceof Promise) {
    throw new Error('A write must make its changes before it returns. Changes made after an await would be lost.')
  }
  return changes
}

/** Work that makes these changes again, exactly as a check saw them, so a record changed since is refused rather than overwritten. */
export function workOf(changes: readonly RuledChange[]): (unit: UnitOfWork) => void {
  return (unit) => {
    for (const { rules, change } of changes) {
      const records = unit.of(rules)
      switch (change.verb) {
        case 'add':
          records.add(change.after)
          break
        case 'change':
          records.change(change.before, change.after)
          break
        case 'remove':
          records.remove(change.before)
          break
        case 'repair':
          records.repair(change.refused, change.after)
          break
        case 'discard':
          records.discard(change.refused)
          break
      }
    }
  }
}

/** Whether Undo can put back these changes: every kind they touch keeps Undo, and they repair or discard no refused record, which nothing could store again. */
export function isUndoable(changes: readonly RuledChange[]): boolean {
  return changes.every(({ rules, change }) => rules.undoable && change.verb !== 'repair' && change.verb !== 'discard')
}

/** The changes that put back what a write did: its added records removed, its changed ones changed back, its removed ones added again with the same identity. */
export function undoOf(receipt: WriteReceipt): RuledChange[] {
  return receipt.records.map(({ rules, change }): RuledChange => {
    switch (change.verb) {
      case 'add':
        return { rules, change: { kind: change.kind, verb: 'remove', before: change.after } }
      case 'change':
        return { rules, change: { kind: change.kind, verb: 'change', before: change.after, after: change.before } }
      case 'remove':
        return { rules, change: { kind: change.kind, verb: 'add', after: change.before } }
      case 'repair':
      case 'discard':
        throw new Error('A repaired or discarded record has no Undo.')
    }
  })
}

function isRead(stored: StoredRecord<unknown, unknown>): stored is Extract<StoredRecord<unknown, unknown>, { readonly record: unknown }> {
  return 'record' in stored
}

/**
 * Whether the file already holds what an add or a change writes, by its identity, as when a save reached Drive and its answer
 * was lost. Asking for that save again then changes nothing, rather than being refused for a record changed since.
 */
function alreadyMade(storage: StorageView, fresh: FreshRecords, change: RecordChange): boolean {
  if (change.verb !== 'add' && change.verb !== 'change') return false
  const id = storage.identify(change.kind, change.after)
  return id !== null && storedOf(fresh.of(change.kind)).some((stored) => stored.id === id && isRead(stored) && sameRecord(stored.record, change.after))
}

/** The fields of a record a change alters, by name. */
function alteredFields(before: unknown, after: unknown): string[] {
  const fields = [...new Set([...Object.keys(before as object), ...Object.keys(after as object)])]
  return fields.filter((field) => !sameRecord((before as Readonly<Record<string, unknown>>)[field], (after as Readonly<Record<string, unknown>>)[field]))
}

/**
 * The stored record a change, a repair or a removal names, or why there is not exactly one: found by
 * its identity, then by holding what the app read.
 */
function findStored(
  storage: StorageView,
  fresh: FreshRecords,
  change: Exclude<RecordChange, { readonly verb: 'add' }>,
  labelInWords: (label: RecordLabel) => string,
): StoredRecord<unknown, unknown> | string {
  const stored = storedOf(fresh.of(change.kind))
  if (change.verb === 'repair' || change.verb === 'discard') {
    const holding = stored.filter((candidate) => !isRead(candidate) && candidate.id === change.refused.id && sameRecord(candidate.fields, change.refused.fields))
    const { noun } = change.kind
    const label = labelInWords(change.refused.label)
    if (holding.length === 1) return holding[0]!
    return holding.length === 0 ? words.refusals.noLongerAsRead(noun, label) : plural(words.refusals.heldBy(holding.length, noun, label), holding.length)
  }
  const id = storage.identify(change.kind, change.before)
  const sameId = stored.filter((candidate) => id !== null && candidate.id === id)
  const holding = sameId.filter((candidate) => isRead(candidate) && sameRecord(candidate.record, change.before))
  const { noun } = change.kind
  const label = labelInWords(sameId[0]?.label ?? storage.labelOf(change.kind, change.before))
  if (id === null) return words.refusals.nothingToFindBy(noun, label)
  if (holding.length === 1) return holding[0]!
  if (holding.length > 1) return plural(words.refusals.heldBy(holding.length, noun, label), holding.length)
  return sameId.length === 0 ? words.refusals.gone(noun, label) : words.refusals.changedSince(noun, label)
}

/**
 * What a write's checks need beside the changes: whether it undoes an earlier write, the words of a problem the kinds' readers find,
 * of a refusal their checks give, and of what names a record.
 */
export interface CheckOptions {
  readonly undoing: boolean
  readonly problemInWords: (problem: unknown) => string
  readonly refusalInWords: (refusal: unknown) => string
  readonly labelInWords: (label: RecordLabel) => string
}

/**
 * What a reading says of one record: whether it counts, and every reason given for it, each once in words, so two problems worded alike count
 * as one. A record without an identity is known by its label.
 */
function outcomeOf(reading: Reading<{ readonly id: RecordId }, unknown>, stored: StoredRecord<unknown, unknown>, said: CheckOptions): { readonly kept: boolean; readonly reasons: readonly string[] } {
  const { kept, problems } = readingLookup(reading)
  const named = (problem: { readonly label: RecordLabel }): boolean => stored.id !== null || said.labelInWords(problem.label) === said.labelInWords(stored.label)
  const reasons = (problems.get(stored.id) ?? []).filter(named).map((problem) => said.problemInWords(problem.reason))
  return { kept: stored.id !== null && kept.has(stored.id), reasons: [...new Set(reasons)] }
}

/**
 * What the kind's reader says once the change is made: a record the change writes may not be left
 * out or gain a problem, and a record it leaves alone that counts today may not drop out.
 */
function readerRefusals(rules: WriteRules<unknown, unknown>, change: KindChange<unknown, unknown>, fresh: FreshRecords, after: FreshRecords, said: CheckOptions): string[] {
  const { noun } = rules.kind
  const readBefore = rules.read(change.before, fresh)
  const readAfter = rules.read(change.after, after)
  const refusals: string[] = []
  for (const edit of change.edits) {
    if (edit.after === null) continue
    const label = said.labelInWords(edit.after.label)
    const outcome = outcomeOf(readAfter, edit.after, said)
    if (!outcome.kept) {
      refusals.push((edit.before === null ? words.refusals.newLeftOut : words.refusals.leftOut)(noun, label, outcome.reasons.join(', ')))
      continue
    }
    const known = edit.before === null ? [] : outcomeOf(readBefore, edit.before, said).reasons
    const introduced = outcome.reasons.filter((reason) => !known.includes(reason))
    if (introduced.length > 0) {
      refusals.push((edit.before === null ? words.refusals.newProblem : words.refusals.problem)(noun, label, introduced.join(', ')))
    }
  }
  for (const stored of change.untouched) {
    const outcome = outcomeOf(readAfter, stored, said)
    if (outcomeOf(readBefore, stored, said).kept && !outcome.kept) {
      refusals.push(words.refusals.leftOutThen(noun, said.labelInWords(stored.label), outcome.reasons.join(', ')))
    }
  }
  return refusals
}

/**
 * Checks a write on a fresh read, before anything is written: each changed, repaired or removed
 * record is found by its identity and must still hold what the app read, an added record's identity
 * must be free, a change touches only the fields its kind lets it, then each kind's own checks run
 * and its reader must keep every record it kept. Throws `WorkbookWriteRefused` with every reason.
 * Null when no change alters anything, or the file already holds every add and change.
 */
export async function checkWrite(storage: StorageView, title: string, ruled: readonly RuledChange[], options: CheckOptions): Promise<CheckedWrite | null> {
  const altering = ruled.filter(({ change }) => change.verb !== 'change' || !sameRecord(change.before, change.after))
  if (altering.length === 0) {
    return null
  }
  const alteringRules = [...new Map(altering.map(({ rules }) => [rules.kind.name, rules])).values()]
  const kinds = [...new Map([...alteringRules.map((rules) => rules.kind), ...alteringRules.flatMap((rules) => rules.reads)].map((kind) => [kind.name, kind])).values()]
  const fresh = await storage.read(kinds)
  const changes = altering.filter(({ change }) => !alreadyMade(storage, fresh, change))
  if (changes.length === 0) {
    return null
  }
  const ruleSets = [...new Map(changes.map(({ rules }) => [rules.kind.name, rules])).values()]

  const refusals: string[] = []
  const claimed = new Set<RecordId | StoredRecord<unknown, unknown>>()
  const { labelInWords } = options
  const claim = (claimant: RecordId | StoredRecord<unknown, unknown>, kind: RecordKind<unknown>, label: RecordLabel | null): void => {
    if (claimed.has(claimant)) refusals.push(words.refusals.twice(kind.noun, label === null ? null : labelInWords(label)))
    claimed.add(claimant)
  }
  const found = changes.map(({ rules, change }): StoredRecord<unknown, unknown> | null => {
    if (change.verb === 'add') {
      const id = storage.identify(change.kind, change.after)
      const held = storedOf(fresh.of(change.kind)).find((stored) => id !== null && stored.id === id)
      if (id === null) {
        refusals.push(words.refusals.newWithoutKey(change.kind.noun))
        return null
      }
      if (held !== undefined) {
        refusals.push(words.refusals.alreadyThere(change.kind.noun, labelInWords(held.label)))
      }
      claim(id, change.kind, held?.label ?? null)
      return null
    }
    const stored = findStored(storage, fresh, change, labelInWords)
    if (typeof stored === 'string') {
      refusals.push(stored)
      return null
    }
    claim(stored, change.kind, stored.label)
    if ((change.verb === 'repair' || change.verb === 'discard') && rules.changeable !== undefined) {
      refusals.push(words.refusals.fixedInFile(change.kind.noun, labelInWords(stored.label), listInWords(rules.changeable)))
    }
    if (change.verb === 'change' && rules.changeable !== undefined) {
      const changeable = rules.changeable
      const others = alteredFields(change.before, change.after).filter((field) => !changeable.includes(field))
      if (others.length > 0) {
        refusals.push(words.refusals.otherFields(change.kind.noun, labelInWords(stored.label), listInWords(changeable), others.join(', ')))
      }
    }
    return stored
  })
  refuseOn(refusals)

  const preview = storage.preview(changes.map(({ change }) => change))
  const { written } = preview

  const kindRefusals: string[] = []
  const readRefusals: string[] = []
  for (const rules of ruleSets) {
    const indices = changes.flatMap(({ rules: other }, index) => (other.kind.name === rules.kind.name ? [index] : []))
    const before = fresh.of(rules.kind)
    const touched = new Set(indices.map((index) => found[index]).filter((stored) => stored !== null))
    const change: KindChange<unknown, unknown> = {
      edits: indices.map((index): RecordEdit<unknown, unknown> => ({ before: found[index] ?? null, after: written[index] ?? null })),
      untouched: storedOf(before).filter((stored) => !touched.has(stored)),
      before,
      after: preview.records.of(rules.kind),
      undoing: options.undoing,
    }
    for (const sentence of rules.refusals(change, fresh, preview.records).map(options.refusalInWords)) {
      if (!kindRefusals.includes(sentence)) kindRefusals.push(sentence)
    }
    readRefusals.push(...readerRefusals(rules, change, fresh, preview.records, options))
  }
  // A kind's own checks name the cause, so the reader's account of the same record is held back until they pass.
  refuseOn(kindRefusals)
  refuseOn(readRefusals)
  return { title, changes, kinds, written, found }
}

/**
 * After the write: every record it wrote reads back by its identity as the check expected, and
 * every record it removed is gone. Returns the receipt, with each record as it now reads.
 */
export function receiptOf(checked: CheckedWrite, after: FreshRecords, labelInWords: (label: RecordLabel) => string): WriteReceipt {
  const named = (stored: StoredRecord<unknown, unknown> | null): string | null => (stored === null ? null : labelInWords(stored.label))
  const records = checked.changes.map(({ rules, change }, index): WrittenRecord => {
    const before = checked.found[index] ?? null
    if (change.verb === 'remove' || change.verb === 'discard') {
      const left = (stored: StoredRecord<unknown, unknown>): boolean => (before === null || before.id === null || stored.id === before.id) && sameRecord(stored.fields, before?.fields)
      if (before === null || storedOf(after.of(change.kind)).some(left)) {
        throw new Error(words.refusals.stillHeld(change.kind.noun, named(before)))
      }
      return { rules, change: change.verb === 'remove' && isRead(before) ? { ...change, before: before.record } : change, label: labelInWords(before.label) }
    }
    const expected = checked.written[index] ?? null
    const read = storedOf(after.of(change.kind)).find((stored) => expected !== null && stored.id === expected.id && sameRecord(stored.fields, expected.fields))
    if (read === undefined || !isRead(read)) {
      throw new Error(words.refusals.notReadBack(change.kind.noun, named(expected)))
    }
    if (change.verb === 'change' && before !== null && isRead(before)) {
      return { rules, change: { ...change, before: before.record, after: read.record }, label: labelInWords(read.label) }
    }
    return { rules, change: { ...change, after: read.record }, label: labelInWords(read.label) }
  })
  return { title: checked.title, records }
}
