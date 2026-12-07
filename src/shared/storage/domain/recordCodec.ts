import { keyOfRecordId, recordIdOf } from './recordId'
import type { RecordId } from './recordId'
import type { RecordKind } from './recordKind'
import type { RecordFields } from './recordFields'
import type { RecordLabel } from './recordLabel'
import { storedFieldsOfValues, textOf } from './storedFields'
import type { BookFault, StoredField, StoredFields } from './storedFields'

/**
 * How one kind's records are stored, whatever the storage: the key or id the stored fields hold,
 * the label that names them, the record the kind's factory makes of them, and the fields a record
 * is stored as. The factory refuses fields it cannot read by throwing a problem of `P` with `refuse`.
 * The label is parts, which the app words where it shows them.
 */
export interface RecordCodec<R, P = BookFault> {
  readonly kind: RecordKind<R, P>
  /** The key the record is kept by, or null when the fields lack it. */
  key(fields: StoredFields): string | null
  /** What names the record for a person, such as an invoice's number. */
  label(fields: StoredFields): RecordLabel
  make(fields: StoredFields, id: RecordId | null): R
  fieldsOf(record: R): RecordFields
}

/** The codec of each kind an app stores. Throws for a kind the app does not store. */
export type CodecOfKind = <R, P>(kind: RecordKind<R, P>) => RecordCodec<R, P>

/** The field that holds the id of a record of a kind without a business key. */
export const ID_FIELD = 'id'

/** The identity a record is stored by, or null when it lacks its key or id. */
export function identityOf<R>(codec: RecordCodec<R, unknown>, record: R): RecordId | null {
  const key = codec.key(storedFieldsOfValues(codec.fieldsOf(record)))
  return key === null ? null : recordIdOf(codec.kind, key)
}

/** What names a record, as its stored fields name it. */
export function labelOfRecord<R>(codec: RecordCodec<R, unknown>, record: R): RecordLabel {
  return codec.label(storedFieldsOfValues(codec.fieldsOf(record)))
}

/** An app's codec of each kind. `codecs` may give other codecs later, as when a pack is installed. Throws `missing` for a kind none of them stores. */
export function codecsOfKinds(codecs: () => readonly RecordCodec<unknown, unknown>[], missing: (kind: RecordKind<unknown, unknown>) => string): CodecOfKind {
  return <R, P>(kind: RecordKind<R, P>): RecordCodec<R, P> => {
    const codec = codecs().find((candidate) => candidate.kind.name === kind.name)
    if (codec === undefined) {
      throw new Error(missing(kind))
    }
    return codec as RecordCodec<R, P>
  }
}

/** The codec of a kind whose records carry their id in the id field, beside the fields the record gives. */
export function withIdField<R extends { readonly id: RecordId }, P>(
  kind: RecordKind<R, P>,
  label: (fields: StoredFields) => RecordLabel,
  make: (fields: StoredFields, id: RecordId | null) => R,
  fieldsOf: (record: R) => RecordFields,
): RecordCodec<R, P> {
  return {
    kind,
    key: (fields) => filledKey(textOf(fields[ID_FIELD])),
    label,
    make,
    fieldsOf: (record) => ({ ...fieldsOf(record), [ID_FIELD]: keyOfRecordId(kind, record.id) }),
  }
}

/** A key, or null when the record leaves it blank. */
export function filledKey(text: string): string | null {
  return text === '' ? null : text
}

/** A date field as its day, anything else as its text. */
export function dayText(field: StoredField | undefined): string {
  return field?.date ?? textOf(field)
}

/** A number field as the shortest text of its number, so `1200.50` and a cell holding 1200.5 both read `1200.5`. Anything else as its text. */
export function numberText(field: StoredField | undefined): string {
  return field?.number === null || field === undefined ? textOf(field) : String(field.number)
}
