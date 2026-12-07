import { computed, toValue } from 'vue'
import type { ComputedRef, MaybeRefOrGetter } from 'vue'

import type { Money } from '../../../../shared/money/money'
import { typedAmount } from '../../../../shared/money/typedAmount'
import { amountText } from '../../../../shared/storage/domain/recordFields'
import type { RecordId } from '../../../../shared/storage/domain/recordId'
import type { ReadRecord, RecordsRead } from '../../../../shared/storage/domain/recordsRead'
import { refusalOr } from '../../../../shared/storage/domain/storedFields'
import type { StoredFields } from '../../../../shared/storage/domain/storedFields'
import type { FreshRecords, WriteRules } from '../../../../shared/storage/domain/writeRules'
import { useTried } from '../../../../shared/ui/useTried'
import { codecOfKind } from '../application/recordCodecs'
import { words as bookWords } from '../application/words'
import { useWorkbook } from '../application/workbookStore'
import type { CompanyBookProblem } from '../domain/companyBookProblem'
import type { CompanyWriteRefusal } from '../domain/companyWriteRefusal'
import { recordsOfKindIn } from '../domain/readWorkbook'
import { fieldsOfDrafts } from '../domain/recordDrafts'
import type { DraftColumn, DraftFactory } from '../domain/recordDrafts'

/** What the form holds as the rows would take it: each field's draft text, and each amount as typed. */
export interface FactFormDraft {
  readonly fields: Readonly<Record<string, string>>
  readonly amounts: Readonly<Record<string, string>>
}

/** A record of a fact tab that a page edits field by field, checked as the tab's rows check it. */
export interface FactTabEdit<R> {
  readonly rules: WriteRules<R, CompanyBookProblem, CompanyWriteRefusal>
  readonly columns: MaybeRefOrGetter<readonly DraftColumn[]>
  readonly make: DraftFactory<R>
  /** The record as stored, null while the page adds one. */
  readonly stored: ComputedRef<ReadRecord<R> | null>
  /** The form as drafts, null while it is not filled. */
  draft(): FactFormDraft | null
  /** The field a problem is about, as the tab's column names it. */
  fieldOf(problem: CompanyBookProblem): string
  /** The field that also says the problems about a field the page does not show and the write's refusals, the record's name. */
  readonly nameField: string
  /** What a field says of text that is no amount. */
  readonly amountError: string
  /** A problem in words, the books' own words unless the page has its own. */
  reasonOf?(problem: CompanyBookProblem): string
}

export interface FactTabEditForm<R> {
  /** A field's problems in words once Save was pressed, or false. */
  errorOf(field: string): string | false
  /** Marks Save pressed and gives the record to write, or null while a field has a problem. */
  trySave(): R | null
  /** Why the record cannot be deleted, such as records that still name it, or null while it can. */
  readonly deleteRefused: ComputedRef<string | null>
}

/** An amount as typed: blank, the amount, or null for text that is no amount. */
function typedOf(text: string): Money | '' | null {
  const trimmed = text.trim()
  return trimmed === '' ? '' : typedAmount(trimmed)
}

/**
 * The checks of a page that edits one record of a fact tab: the stored fields with what the form holds, what the factory refuses,
 * what the kind's reading would newly say of the record, and what its write would refuse, each said under its field.
 */
export function useFactTabEditForm<R extends { readonly id: RecordId }>(edit: FactTabEdit<R>): FactTabEditForm<R> {
  const { state } = useWorkbook()
  const { rules, stored } = edit
  const reasonOf = (problem: CompanyBookProblem) => edit.reasonOf?.(problem) ?? bookWords.bookProblem(problem)

  /** The kinds the reading and the write checks read, as the books on screen hold them. */
  const fresh = computed((): FreshRecords | null => {
    const records = state.records
    return records === null || records === undefined ? null : { of: (kind) => recordsOfKindIn(records, kind) }
  })
  const current = computed((): RecordsRead<R, CompanyBookProblem> | null => fresh.value?.of(rules.kind) ?? null)

  const afterFields = computed((): StoredFields => {
    const shown = edit.draft()
    const before = stored.value
    if (shown === null) return before?.fields ?? {}
    const amounts = Object.fromEntries(
      Object.entries(shown.amounts).map(([field, text]) => {
        const typed = typedOf(text)
        return [field, typed === null ? text : typed === '' ? '' : amountText(typed)]
      }),
    )
    return fieldsOfDrafts([{ saved: before === null ? null : 0, fields: { ...shown.fields, ...amounts } }], toValue(edit.columns), before === null ? [] : [before])[0] ?? {}
  })

  const made = computed(() => refusalOr<R, CompanyBookProblem>(() => edit.make(afterFields.value, stored.value?.record.id ?? null)))

  /** The record as the write would store it. */
  function writtenOf(after: R): ReadRecord<R> {
    return { record: after, id: after.id, label: codecOfKind(rules.kind).label(afterFields.value), fields: afterFields.value }
  }

  /** Why the write would be refused beyond the fields themselves, such as a name other records still use, in words. Null for a delete. */
  function writeRefusals(after: R | null): readonly string[] {
    const records = fresh.value
    const read = current.value
    if (records === null || read === null) return []
    const before = stored.value
    const others = read.records.filter((candidate) => candidate !== before)
    const written = after === null ? null : writtenOf(after)
    const change = {
      edits: [{ before, after: written }],
      untouched: [...others, ...read.refused],
      before: read,
      after: { records: written === null ? others : [...others, written], refused: read.refused },
      undoing: false,
    }
    return rules.refusals(change, records, records).map(bookWords.writeRefusal)
  }

  /** What the kind's reading would say of the record once written, leaving out what it says of the stored one today. */
  const readingProblems = computed((): CompanyBookProblem[] => {
    const records = fresh.value
    const read = current.value
    if (records === null || read === null || !('made' in made.value)) return []
    const before = stored.value
    const record = made.value.made
    const others = read.records.filter((candidate) => candidate !== before)
    const after = rules
      .read({ records: [...others, writtenOf(record)], refused: [] }, records)
      .problems.filter((problem) => problem.id === record.id)
      .map((problem) => problem.reason)
    const known =
      before === null
        ? []
        : rules
            .read(read, records)
            .problems.filter((problem) => problem.id === before.record.id)
            .map((problem) => bookWords.bookProblem(problem.reason))
    return after.filter((reason) => !known.includes(bookWords.bookProblem(reason)))
  })

  const fieldNames = computed((): ReadonlySet<string> => new Set(toValue(edit.columns).map((column) => column.name)))

  const errors = computed(() => {
    const found: Record<string, string[]> = {}
    const add = (field: string, reason: string) => {
      const shown = fieldNames.value.has(field) ? field : edit.nameField
      found[shown] = [...(found[shown] ?? []), reason]
    }
    for (const [field, text] of Object.entries(edit.draft()?.amounts ?? {})) if (typedOf(text) === null) add(field, edit.amountError)
    if ('refused' in made.value) add(edit.fieldOf(made.value.refused), reasonOf(made.value.refused))
    for (const problem of readingProblems.value) add(edit.fieldOf(problem), reasonOf(problem))
    if ('made' in made.value) for (const refusal of writeRefusals(made.value.made)) add(edit.nameField, refusal)
    return Object.fromEntries(Object.entries(found).map(([field, reasons]) => [field, [...new Set(reasons)].join(' ')]))
  })
  const { tried, markTried } = useTried()

  return {
    errorOf: (field) => (tried.value && errors.value[field]) || false,
    trySave: () => {
      markTried()
      return Object.keys(errors.value).length === 0 && 'made' in made.value ? made.value.made : null
    },
    deleteRefused: computed(() => {
      if (stored.value === null) return null
      const found = writeRefusals(null)
      return found.length === 0 ? null : found.join(' ')
    }),
  }
}
