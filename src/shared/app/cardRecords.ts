import { StepRefused } from './proposedWrites'
import { words } from './words'
import { workOf } from '../storage/application/recordWrites'
import type { CheckedWrite } from '../storage/application/recordWrites'
import type { Repository, UnitOfWork } from '../storage/application/repository'
import { identityOf, labelOfRecord } from '../storage/domain/recordCodec'
import type { CodecOfKind, RecordCodec } from '../storage/domain/recordCodec'
import type { RecordKind } from '../storage/domain/recordKind'
import type { ReadRecord, RecordsRead, RefusedRecord } from '../storage/domain/recordsRead'
import { sameRecord } from '../storage/domain/recordsRead'
import { storedFieldsOfValues } from '../storage/domain/storedFields'
import type { WriteRules } from '../storage/domain/writeRules'

/** One record a card writes: as read, and as the card's steps leave it. Null before an add, and after a removal. */
interface StagedRecord {
  readonly rules: WriteRules<unknown, unknown>
  readonly read: unknown
  current: unknown
}

/** A repair or a discard of a record the reader refused, which no later step can touch. */
interface StagedRepair {
  readonly rules: WriteRules<unknown, unknown>
  readonly refused: RefusedRecord<unknown>
  readonly after: unknown
}

/** How a card reaches one app's records by kind: whether it holds a kind, what it holds of it, the records with a kind put in place, and its codec. */
export interface CardRecordsAccess<Records> {
  holds(records: Records, kind: RecordKind<unknown>): boolean
  of<R, P>(records: Records, kind: RecordKind<R, P>): RecordsRead<R, P>
  with<R, P>(records: Records, kind: RecordKind<R, P>, read: RecordsRead<R, P>): Records
  readonly codecOf: CodecOfKind
}

/** How a card reaches the records of an app that keeps each kind in a part of its own, by the table of the kind each part holds. */
export function partsAccess<Records extends object>(parts: { readonly [Part in keyof Records]: RecordKind<unknown, unknown> }, codecOf: CodecOfKind): CardRecordsAccess<Records> {
  const partOf = (kind: RecordKind<unknown>): keyof Records | undefined => (Object.keys(parts) as (keyof Records)[]).find((part) => parts[part].name === kind.name)
  const partHolding = (kind: RecordKind<unknown>): keyof Records => {
    const part = partOf(kind)
    if (part === undefined) throw new Error(`The file keeps no ${kind.noun.en.many}.`)
    return part
  }
  return {
    holds: (_records, kind) => partOf(kind) !== undefined,
    of: <R, P>(records: Records, kind: RecordKind<R, P>) => records[partHolding(kind)] as RecordsRead<R, P>,
    with: <R, P>(records: Records, kind: RecordKind<R, P>, read: RecordsRead<R, P>) => ({ ...records, [partHolding(kind)]: read }),
    codecOf,
  }
}

/** The record as a storage holds it: its identity, its label and its fields, which the editors' drafts read. */
function readRecordOf<R>(codec: RecordCodec<R, unknown>, record: R, stored: Pick<ReadRecord<R>, 'id' | 'label'> | null): ReadRecord<R> {
  return { record, id: stored?.id ?? identityOf(codec, record), label: stored?.label ?? labelOfRecord(codec, record), fields: storedFieldsOfValues(codec.fieldsOf(record)) }
}

/** What a card's steps see and write: the records as its earlier steps left them, and a unit that adds up every step's changes. */
export interface CardRecords<Records> {
  /** A unit the screens' write functions write through. A record two steps change is changed once, from the record as read to the last step's. */
  readonly unit: UnitOfWork
  /** The records as read, with what the card's steps wrote so far. */
  records(): Records
  /** Writes what the steps add up to into the write itself, one change for each record. */
  writeInto(unit: UnitOfWork): void
}

/**
 * The records a card's steps work on, starting from the app's books on screen. Each step calls a screen's own write functions on
 * the records as the earlier steps left them, and the card writes one change per record, as a write refuses a record changed twice.
 */
export function cardRecords<Records>(read: Records, access: CardRecordsAccess<Records>): CardRecords<Records> {
  const staged: StagedRecord[] = []
  const repairs: StagedRepair[] = []
  /** The record an earlier step wrote that a step now changes, found by what it holds, as a write function may pass a copy of it. */
  const stagedOf = (kind: string, record: unknown): StagedRecord | undefined =>
    staged.find((entry) => entry.rules.kind.name === kind && entry.current !== null && (entry.current === record || sameRecord(entry.current, record)))

  const unit: UnitOfWork = {
    of<R, P>(rules: WriteRules<R, P>): Repository<R, P> {
      const ruled = rules as WriteRules<unknown, unknown>
      if (!access.holds(read, rules.kind)) throw new StepRefused(words.stepRefusals.kindNotOnCard(rules.kind.noun))
      return {
        add: (record) => {
          staged.push({ rules: ruled, read: null, current: record })
        },
        change: (before, after) => {
          const entry = stagedOf(rules.kind.name, before)
          if (entry === undefined) staged.push({ rules: ruled, read: before, current: after })
          else entry.current = after
        },
        remove: (record) => {
          const entry = stagedOf(rules.kind.name, record)
          if (entry === undefined) staged.push({ rules: ruled, read: record, current: null })
          else entry.current = null
        },
        repair: (refused, after) => {
          repairs.push({ rules: ruled, refused, after })
        },
        discard: (refused) => {
          repairs.push({ rules: ruled, refused, after: null })
        },
      }
    },
  }

  function kindNow<R, P>(kind: RecordKind<R, P>): RecordsRead<R, P> {
    const records = access.of(read, kind)
    const codec = access.codecOf(kind)
    const ofKind = staged.filter((entry) => entry.rules.kind.name === kind.name)
    const kept = records.records.flatMap((stored): ReadRecord<R>[] => {
      const entry = ofKind.find((candidate) => candidate.read !== null && (candidate.read === stored.record || sameRecord(candidate.read, stored.record)))
      if (entry === undefined) return [stored]
      return entry.current === null ? [] : [readRecordOf(codec, entry.current as R, stored)]
    })
    const added = ofKind.flatMap((entry): ReadRecord<R>[] => (entry.read === null && entry.current !== null ? [readRecordOf(codec, entry.current as R, null)] : []))
    return { records: [...kept, ...added], refused: records.refused.filter((refused) => !repairs.some((repair) => repair.refused === refused)) }
  }

  return {
    unit,
    records() {
      const touched = new Map([...staged, ...repairs].map(({ rules }) => [rules.kind.name, rules.kind]))
      return [...touched.values()].reduce((now, kind) => access.with(now, kind, kindNow(kind)), read)
    },
    writeInto(written) {
      for (const { rules, refused, after } of repairs) {
        if (after === null) written.of(rules).discard(refused)
        else written.of(rules).repair(refused, after)
      }
      for (const { rules, read: before, current } of staged) {
        const records = written.of(rules)
        if (before === null && current !== null) records.add(current)
        else if (before !== null && current === null) records.remove(before)
        else if (before !== null && current !== null && !sameRecord(before, current)) records.change(before, current)
      }
    },
  }
}

/** The records as a checked write leaves them, which a card names the records it touches from. */
export function recordsAfter<Records>(read: Records, access: CardRecordsAccess<Records>, checked: CheckedWrite): Records {
  const staged = cardRecords(read, access)
  workOf(checked.changes)(staged.unit)
  return staged.records()
}

/** The records a card names: those `after` holds, then each of `before` it no longer holds by its key, so a record the card removes still reads by its name. */
export function withRemoved<R>(after: readonly R[], before: readonly R[], keyOf: (record: R) => unknown): readonly R[] {
  const kept = new Set(after.map(keyOf))
  return [...after, ...before.filter((record) => !kept.has(keyOf(record)))]
}
