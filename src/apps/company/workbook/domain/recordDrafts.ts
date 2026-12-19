import { parseCivilDate } from '../../../../shared/calendar/civilDate'
import { shareFromPercent, writtenPercentOfFraction } from '../../../../shared/money/percent'
import { ibanListOf } from '../../../../shared/text/iban'
import type { FieldValue } from '../../../../shared/storage/domain/recordFields'
import type { RecordId } from '../../../../shared/storage/domain/recordId'
import { sameRecord } from '../../../../shared/storage/domain/recordsRead'
import type { Reading, RecordsRead } from '../../../../shared/storage/domain/recordsRead'
import { refusalOr, storedFieldOfValue } from '../../../../shared/storage/domain/storedFields'
import type { StoredField, StoredFields } from '../../../../shared/storage/domain/storedFields'
import type { StoredRecord } from '../../../../shared/storage/domain/recordsRead'
import { slugProblem } from './slug'
import type { SlugNoun } from './slug'

/**
 * What an editor field holds and how its text becomes a record's field. A word is stored in lower
 * case, a date as `yyyy-mm-dd`, a number as decimal text, a percent typed as 10 as 0.1, a flag as
 * true or blank, a list of IBANs without their grouping spaces and separated by commas, and
 * `amount-or-word` takes a number or a keyword such as whole.
 */
export type DraftFieldKind = 'text' | 'word' | 'date' | 'amount' | 'whole-number' | 'percent' | 'flag' | 'amount-or-word' | 'iban-list'

/** Reads another field of the same record as lower-case text, so a field's kind can follow it. */
export type FieldReader = (column: string) => string

export interface DraftColumn {
  readonly name: string
  readonly kind: DraftFieldKind
  /** Overrides `kind` for a column whose stored type depends on the rest of the record. */
  readonly kindOf?: (fieldOf: FieldReader) => DraftFieldKind
}

/** One record of an editor, as the text in its fields. */
export interface RecordDraft {
  /** Where the record this draft was read from stands among the records the editor opened with, or null for a record added in the editor. */
  readonly saved: number | null
  readonly fields: Readonly<Record<string, string>>
}

/** Makes a record of the kind from its fields, keeping the id it was stored with where the kind has no business key. Refuses by throwing, as a kind's factory does. */
export type DraftFactory<R> = (fields: StoredFields, storedId: RecordId | null) => R

export function kindOfColumn(column: DraftColumn, fieldOf: FieldReader): DraftFieldKind {
  return column.kindOf?.(fieldOf) ?? column.kind
}

/** The drafts of stored records, in the order the records are given. */
export function draftsOfRecords(stored: readonly StoredRecord<unknown, unknown>[], columns: readonly DraftColumn[]): RecordDraft[] {
  return stored.map((record, saved) => {
    const fieldOf: FieldReader = (column) => (record.fields[column]?.text ?? '').toLowerCase()
    return { saved, fields: Object.fromEntries(columns.map((column) => [column.name, draftTextOf(record.fields[column.name], kindOfColumn(column, fieldOf))])) }
  })
}

/** The fields each draft gives, over the fields its stored record holds, so a field the editor does not show keeps what is stored. A blank field is absent. */
export function fieldsOfDrafts(drafts: readonly RecordDraft[], columns: readonly DraftColumn[], stored: readonly StoredRecord<unknown, unknown>[]): StoredFields[] {
  return drafts.map((draft) => {
    const fieldOf: FieldReader = (column) => (draft.fields[column] ?? '').trim().toLowerCase()
    const fields: Record<string, StoredField> = { ...(draft.saved === null ? {} : (stored[draft.saved]?.fields ?? {})) }
    for (const column of columns) {
      const value = valueOfDraftText(draft.fields[column.name] ?? '', kindOfColumn(column, fieldOf))
      if (value === '') {
        delete fields[column.name]
      } else {
        fields[column.name] = storedFieldOfValue(value)
      }
    }
    return fields
  })
}

export function draftTextOf(field: StoredField | undefined, kind: DraftFieldKind): string {
  if (field === undefined) return ''
  switch (kind) {
    case 'date':
      return field.date ?? field.text
    case 'percent':
      return field.number === null ? field.text : String(writtenPercentOfFraction(field.number))
    case 'flag':
      return field.flag === true || field.text.toLowerCase() === 'true' ? 'TRUE' : ''
    default:
      return field.text
  }
}

/**
 * The field a draft's text becomes. Text that does not fit the kind is kept as text, so the kind's
 * factory reports it the way it would report it in the file.
 */
export function valueOfDraftText(text: string, kind: DraftFieldKind): FieldValue {
  const trimmed = text.trim()
  if (trimmed === '') return ''
  const number = Number(trimmed)
  switch (kind) {
    case 'date':
      return parseCivilDate(trimmed) ?? trimmed
    case 'amount':
    case 'whole-number':
      return Number.isFinite(number) ? String(number) : trimmed
    case 'percent':
      return Number.isFinite(number) ? String(shareFromPercent(number)) : trimmed
    case 'flag':
      return trimmed === 'TRUE'
    case 'amount-or-word':
      return Number.isFinite(number) ? String(number) : trimmed.toLowerCase()
    case 'word':
      return trimmed.toLowerCase()
    case 'iban-list':
      return ibanListOf(trimmed).join(', ')
    case 'text':
      return trimmed
  }
}

/** Why a field of a tab editor's row cannot be saved, as each editor checks a row's name and the fields it needs. */
export type DraftFieldProblem = { readonly kind: 'required' } | { readonly kind: 'used-above' } | { readonly kind: 'keeps-name'; readonly name: string } | { readonly kind: 'slug-format' }

/**
 * What is wrong with the name a tab editor's row gives, or null. A name is required, is used once among the rows `named` holds,
 * keeps the name ledger rows use when `renamesUsedName` says it was changed away, and for a new name keeps to the slug format.
 */
export function nameFieldProblem(name: string, savedName: string, named: ReadonlySet<string>, renamesUsedName: boolean, noun: SlugNoun): DraftFieldProblem | null {
  const typed = name.trim().toLowerCase()
  if (typed === '') {
    return { kind: 'required' }
  }
  if (named.has(typed)) {
    return { kind: 'used-above' }
  }
  if (renamesUsedName) {
    return { kind: 'keeps-name', name: savedName }
  }
  if (typed !== savedName.trim().toLowerCase() && slugProblem(typed, noun) !== null) {
    return { kind: 'slug-format' }
  }
  return null
}

/**
 * Whether renaming this row would leave records without what they name. Of rows that share a used name only the first in the
 * editor keeps it, so a duplicate can still be renamed away.
 */
export function keepsUsedName<Draft extends { readonly savedName: string }>(draft: Draft, drafts: readonly Draft[], usedNames: ReadonlySet<string>): boolean {
  const saved = draft.savedName.trim().toLowerCase()
  return saved !== '' && usedNames.has(saved) && drafts.find((candidate) => candidate.savedName.trim().toLowerCase() === saved) === draft
}

/** Each row's field problems as `worded` says them, keyed by the draft's position as the problems are. */
export function draftErrorsInWords<Field extends string, Problem>(
  errors: ReadonlyMap<number, Partial<Record<Field, Problem>>>,
  worded: (problem: Problem) => string,
): ReadonlyMap<number, Partial<Record<Field, string>>> {
  return new Map(
    [...errors].map(([index, found]) => {
      const said: Partial<Record<Field, string>> = {}
      for (const field of Object.keys(found) as Field[]) {
        const problem = found[field]
        if (problem !== undefined) said[field] = worded(problem)
      }
      return [index, said] as const
    }),
  )
}

/**
 * The drafts once the books are read again, such as after a sync. A stored record the reload left as it was keeps its draft as
 * typed, or stays out if it was deleted in the editor. Any other record takes its draft from `reloaded`, and a draft added in
 * the editor stays after the stored ones. Records are matched by their id, since a reload may move them.
 */
export function draftsOverReload<Draft extends { readonly saved: number | null }>(
  drafts: readonly Draft[],
  before: readonly StoredRecord<unknown, unknown>[],
  after: readonly StoredRecord<unknown, unknown>[],
  reloaded: readonly Draft[],
): Draft[] {
  const matched = new Set<number>()
  const kept = new Map<number, Draft | null>()
  before.forEach((record, saved) => {
    const position = after.findIndex((candidate, index) => record.id !== null && candidate.id === record.id && !matched.has(index))
    if (position === -1) return
    matched.add(position)
    if (!sameRecord(record.fields, after[position]!.fields)) return
    const draft = drafts.find((candidate) => candidate.saved === saved)
    kept.set(position, draft === undefined ? null : { ...draft, saved: position })
  })
  const stored = reloaded.flatMap((fresh, position) => {
    const typed = kept.get(position)
    if (typed === undefined) return [fresh]
    return typed === null ? [] : [typed]
  })
  return [...stored, ...drafts.filter((draft) => draft.saved === null)]
}

/** One draft as its kind's factory takes it: the record it makes, or the problem it refuses the fields for. */
export type MadeDraft<R, P> = { readonly saved: number | null; readonly record: R } | { readonly saved: number | null; readonly refused: P }

/** Each draft's fields made into a record, keeping the id of the record it was read from. `P` is what the factory refuses with. */
export function madeOfDrafts<R, P>(
  drafts: readonly Pick<RecordDraft, 'saved'>[],
  fields: readonly StoredFields[],
  stored: readonly StoredRecord<unknown, unknown>[],
  make: DraftFactory<R>,
): MadeDraft<R, P>[] {
  return drafts.map((draft, index) => {
    const made = refusalOr<R, P>(() => make(fields[index]!, draft.saved === null ? null : (stored[draft.saved]?.id ?? null)))
    return 'made' in made ? { saved: draft.saved, record: made.made } : { saved: draft.saved, refused: made.refused }
  })
}

/**
 * What the kind's reader says of each draft once saved: whether it counts, and every reason given
 * for it as `worded` says it. A draft its factory refuses is left out with that reason. A draft is known to the reader
 * by its record's id.
 */
export function draftOutcomes<R extends { readonly id: RecordId }, P>(
  made: readonly MadeDraft<R, P>[],
  fields: readonly StoredFields[],
  read: (records: RecordsRead<R, P>) => Reading<{ readonly id: RecordId }, P>,
  worded: (problem: P) => string,
): { readonly kept: boolean; readonly reasons: readonly string[] }[] {
  const records = made.flatMap((draft, index) => ('record' in draft ? [{ record: draft.record, id: draft.record.id, label: [], fields: fields[index]! }] : []))
  const reading = read({ records, refused: [] })
  return made.map((draft) => {
    if ('refused' in draft) return { kept: false, reasons: [worded(draft.refused)] }
    const reasons = reading.problems.filter((problem) => problem.id === draft.record.id).map((problem) => worded(problem.reason))
    return { kept: reading.facts.some((fact) => fact.id === draft.record.id), reasons: [...new Set(reasons)] }
  })
}
