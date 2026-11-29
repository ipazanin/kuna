import { civilDateFromSerial, parseCivilDate } from '../../calendar/civilDate'
import type { CivilDate } from '../../calendar/civilDate'
import type { DateRange } from '../../calendar/dateRange'
import { moneyFromAmount } from '../../money/money'
import type { Money } from '../../money/money'
import { percentFromWritten } from '../../money/percent'
import type { Percent } from '../../money/percent'
import { isPartOfWhole } from '../../money/yourPart'
import { keyOfRecordId, recordIdOf } from './recordId'
import type { RecordId } from './recordId'
import type { RecordKind } from './recordKind'
import type { FieldValue, RecordFields } from './recordFields'

/**
 * One filled field of a stored record: its text, and what it holds where the storage keeps it as a
 * date, an amount, a number or a flag. A field the storage leaves blank is absent.
 */
export interface StoredField {
  readonly text: string
  readonly date: CivilDate | null
  readonly money: Money | null
  readonly number: number | null
  readonly flag: boolean | null
}

/** A stored record's filled fields, by their names in the workbook format. */
export type StoredFields = Readonly<Record<string, StoredField>>

/** The serial numbers of 0001-01-01 and of the day after 9999-12-31. */
const SERIAL_DAYS = { first: -693_593, after: 2_958_466 } as const

/**
 * A value as a storage keeps it, text, a number or true and false, as the domain reads the field:
 * a number is also the amount it holds and, as a serial number of a day from the year 1 to 9999, the
 * day it counts.
 */
export function storedFieldOf(value: string | number | boolean): StoredField {
  const number = typeof value === 'number' && Number.isFinite(value) ? value : null
  return {
    text: String(value).trim(),
    date: number !== null && number >= SERIAL_DAYS.first && number < SERIAL_DAYS.after ? civilDateFromSerial(number) : null,
    money: number === null ? null : moneyFromAmount(number),
    number,
    flag: typeof value === 'boolean' ? value : null,
  }
}

/** Decimal text such as `-95.49` or `2025`, without grouping or an exponent. */
const DECIMAL = /^-?\d+(\.\d+)?$/

/** A field's text as the number it writes, or null for text that is not decimal. */
export function decimalOf(text: string): number | null {
  return DECIMAL.test(text) ? Number(text) : null
}

/**
 * A record's field as the domain reads it: text such as `2025-05-12` is also the day it names, and
 * decimal text is also the number and the amount it holds.
 */
export function storedFieldOfValue(value: FieldValue): StoredField {
  if (typeof value === 'boolean') {
    return storedFieldOf(value)
  }
  const text = value.trim()
  const number = decimalOf(text)
  return { text, date: parseCivilDate(text), money: number === null ? null : moneyFromAmount(number), number, flag: null }
}

/** A record's fields as the domain reads them. */
export function storedFieldsOfValues(fields: RecordFields): StoredFields {
  return Object.fromEntries(Object.entries(fields).map(([name, value]) => [name, storedFieldOfValue(value)]))
}

/** A problem the shared field readers find with one stored record's fields. A field is named as the file stores it. */
export type StoredFieldFault =
  | { readonly kind: 'field-not-a-date-cell'; readonly field: string; readonly text: string }
  | { readonly kind: 'field-no-date'; readonly field: string }
  | { readonly kind: 'fields-go-together'; readonly first: string; readonly second: string }
  | { readonly kind: 'field-before'; readonly later: string; readonly laterDay: CivilDate; readonly earlier: string; readonly earlierDay: CivilDate }
  | { readonly kind: 'field-not-a-number'; readonly field: string; readonly text: string }
  /** `noun` names what the field holds where the reader names it, the field's name otherwise. */
  | { readonly kind: 'field-blank'; readonly field: string; readonly noun?: string }
  | { readonly kind: 'field-not-above-zero'; readonly field: string }
  | { readonly kind: 'field-not-a-part'; readonly field: string; readonly text: string }
  | { readonly kind: 'field-not-a-year'; readonly field: string; readonly text: string }
  | { readonly kind: 'field-not-a-choice'; readonly word: string; readonly field: string; readonly noun?: string; readonly choices: readonly string[] }
  | { readonly kind: 'field-not-readable'; readonly field: string }
  | { readonly kind: 'no-id' }

/** A problem the shared readers find with a stored record: one of its fields, an id another record holds too, or a setting the app does not know. */
export type BookFault = StoredFieldFault | { readonly kind: 'shared-id' } | { readonly kind: 'setting-unknown'; readonly key: string }

const BOOK_FAULT_KINDS: ReadonlySet<string> = new Set(
  Object.keys({
    'field-not-a-date-cell': true,
    'field-no-date': true,
    'fields-go-together': true,
    'field-before': true,
    'field-not-a-number': true,
    'field-blank': true,
    'field-not-above-zero': true,
    'field-not-a-part': true,
    'field-not-a-year': true,
    'field-not-a-choice': true,
    'field-not-readable': true,
    'no-id': true,
    'shared-id': true,
    'setting-unknown': true,
  } satisfies Record<BookFault['kind'], true>),
)

/** Whether an app's problem is one the shared readers found, which the shared words say. */
export function isBookFault<P extends { readonly kind: string }>(problem: P | BookFault): problem is BookFault {
  return BOOK_FAULT_KINDS.has(problem.kind)
}

/** Why a kind's factory refuses a stored record. `refuse` throws it, and `refusalOr` catches it. */
class RecordRefused extends Error {
  readonly reason: unknown

  constructor(reason: unknown) {
    // Every reason is a fact that only application words say, so this message shows only when a factory is called outside refusalOr.
    super('A stored record was refused outside refusalOr.')
    this.reason = reason
  }
}

/** Refuses the stored record being made, for this problem. Name `P` to check the problem against a kind's problems. */
export function refuse<P = BookFault>(reason: P): never {
  throw new RecordRefused(reason)
}

/**
 * The record a factory makes, or the problem it refuses the fields for. `P` is what the factory refuses with, which only the caller
 * knows. `P` has no default, so a call that does not name it gets an unknown refusal that no wording or sentence accepts.
 */
export function refusalOr<Made, P>(make: () => Made): { readonly made: Made } | { readonly refused: P } {
  try {
    return { made: make() }
  } catch (failure) {
    if (failure instanceof RecordRefused) {
      return { refused: failure.reason as P }
    }
    throw failure
  }
}

export function textOf(field: StoredField | undefined): string {
  return field?.text ?? ''
}

/** A field's text, refused when the field is blank. */
export function requiredText(fields: StoredFields, name: string): string {
  const text = textOf(fields[name])
  return text === '' ? refuse({ kind: 'field-blank', field: name }) : text
}

export function slugOf(field: StoredField | undefined): string {
  return textOf(field).toLowerCase()
}

/** A comma-separated list in lower case, such as `revenue, watched`. */
export function slugListOf(field: StoredField | undefined): string[] {
  return textOf(field)
    .split(',')
    .map((entry) => entry.trim().toLowerCase())
    .filter((entry) => entry !== '')
}

/** The records of a kind a field names by their keys, separated by `|` as `idsText` writes them, or by commas as older books do, such as `k1 | k2` or `k1, k2`. */
export function idsOf(field: StoredField | undefined, kind: RecordKind): RecordId[] {
  return idsInText(textOf(field), kind)
}

/** The records of a kind a cell's text names by their keys, as `idsOf` reads a field. */
export function idsInText(text: string, kind: RecordKind): RecordId[] {
  return text
    .split(/[|,]/)
    .map((key) => key.trim())
    .filter((key) => key !== '')
    .map((key) => recordIdOf(kind, key))
}

/** The keys of records of a kind as a field stores them, which `idsOf` reads back. */
export function idsText(ids: readonly RecordId[], kind: RecordKind): string {
  return ids.map((id) => keyOfRecordId(kind, id)).join(' | ')
}

/** A whole number, from a number or from text such as `7`. */
export function wholeNumberOf(field: StoredField | undefined): number | null {
  const number = field?.number ?? (field !== undefined && field.text !== '' ? Number(field.text) : Number.NaN)
  return Number.isInteger(number) ? number : null
}

/** TRUE or FALSE, from a flag or from text. Null for anything else. */
export function booleanOf(field: StoredField): boolean | null {
  if (field.flag !== null) return field.flag
  const text = field.text.toLowerCase()
  if (['true', 'yes', 'on', '1'].includes(text)) return true
  if (['false', 'no', 'off', '0'].includes(text)) return false
  return null
}

export function optionalDate(fields: StoredFields, name: string): CivilDate | null {
  const field = fields[name]
  if (field === undefined) return null
  return field.date ?? refuse({ kind: 'field-not-a-date-cell', field: name, text: field.text })
}

export function requiredDate(fields: StoredFields, name: string): CivilDate {
  return optionalDate(fields, name) ?? refuse({ kind: 'field-no-date', field: name })
}

/** Two optional dates that together make a period. Both blank is no period. */
export function optionalPeriod(fields: StoredFields, fromName: string, toName: string): DateRange | null {
  const from = optionalDate(fields, fromName)
  const to = optionalDate(fields, toName)
  if (from === null && to === null) return null
  if (from === null || to === null) refuse({ kind: 'fields-go-together', first: fromName, second: toName })
  if (to < from) refuse({ kind: 'field-before', later: toName, laterDay: to, earlier: fromName, earlierDay: from })
  return { from, to }
}

export function optionalMoney(fields: StoredFields, name: string): Money | null {
  const field = fields[name]
  if (field === undefined) return null
  return field.money ?? refuse({ kind: 'field-not-a-number', field: name, text: field.text })
}

export function requiredMoney(fields: StoredFields, name: string): Money {
  return optionalMoney(fields, name) ?? refuse({ kind: 'field-blank', field: name })
}

export function positiveMoney(fields: StoredFields, name: string): Money {
  const money = requiredMoney(fields, name)
  return money > 0 ? money : refuse({ kind: 'field-not-above-zero', field: name })
}

/** Your part of something you hold with others, written as a percent with no sign, so 50 is a half and 0.8 is 0.8%. Null for a blank field. */
export function optionalPart(fields: StoredFields, name: string): Percent | null {
  const field = fields[name]
  if (field === undefined) return null
  const part = field.number === null ? null : percentFromWritten(field.number)
  return part !== null && isPartOfWhole(part) ? part : refuse({ kind: 'field-not-a-part', field: name, text: field.text })
}

export function requiredPart(fields: StoredFields, name: string): Percent {
  return optionalPart(fields, name) ?? refuse({ kind: 'field-blank', field: name })
}

/** A year such as 2026, from a number or text. */
export function requiredYear(fields: StoredFields, name: string): number {
  const year = wholeNumberOf(fields[name])
  if (year === null || year < 1900 || year > 2100) {
    refuse(fields[name] === undefined ? { kind: 'field-blank', field: name } : { kind: 'field-not-a-year', field: name, text: textOf(fields[name]) })
  }
  return year
}

/** One of a fixed set of lower-case words. `noun` names what the word is in English, the field's name by default. */
export function requiredChoice<Choice extends string>(fields: StoredFields, name: string, choices: readonly Choice[], noun = ''): Choice {
  const word = slugOf(fields[name])
  if (word === '') refuse({ kind: 'field-blank', field: name, noun })
  return (choices as readonly string[]).includes(word) ? (word as Choice) : refuse({ kind: 'field-not-a-choice', word, field: name, noun, choices })
}

/** A field `read` makes sense of, refused when it is blank or `read` gives null, as for a recipe's sections written as JSON. */
export function requiredRead<Value>(fields: StoredFields, name: string, read: (text: string) => Value | null): Value {
  const text = textOf(fields[name])
  if (text.trim() === '') refuse({ kind: 'field-blank', field: name })
  return read(text) ?? refuse({ kind: 'field-not-readable', field: name })
}

/** The choices a cell lists, such as `a, b`, each once in the order given. A blank cell lists none, and a word that is not a choice is refused. */
export function choiceList<Choice extends string>(fields: StoredFields, name: string, choices: readonly Choice[], noun = ''): readonly Choice[] {
  const entries = textOf(fields[name])
    .split(/[\s,;]+/)
    .filter((entry) => entry !== '')
    .map((entry) => entry.toLowerCase())
  const listed = entries.map((word) => choices.find((choice) => choice === word) ?? refuse({ kind: 'field-not-a-choice', word, field: name, noun, choices }))
  return [...new Set(listed)]
}

/** The id of a record of a kind without a business key, refused when the record has none. */
export function ownId(id: RecordId | null): RecordId {
  return id ?? refuse({ kind: 'no-id' })
}

/** The id a record's business key makes, which every record the factory accepts has. */
export function keyedId(id: RecordId | null): RecordId {
  if (id === null) {
    throw new Error('A record was read without its key.')
  }
  return id
}
