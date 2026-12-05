import { importKeysOf, importKeysText, namedInstrument } from './investmentFields'
import type { InvestmentBookProblem } from './investmentBookProblem'
import { INSTRUMENT_RECORDS, SPLIT_RECORDS } from './investmentKinds'
import type { Split } from './split'
import type { RecordLabel } from '../../../../shared/storage/domain/recordLabel'
import { withIdField } from '../../../../shared/storage/domain/recordCodec'
import type { RecordCodec } from '../../../../shared/storage/domain/recordCodec'
import { filledFields } from '../../../../shared/storage/domain/recordFields'
import { keyOfRecordId } from '../../../../shared/storage/domain/recordId'
import type { RecordId } from '../../../../shared/storage/domain/recordId'
import { ownId, refuse, requiredDate, requiredText, textOf } from '../../../../shared/storage/domain/storedFields'
import type { StoredFields } from '../../../../shared/storage/domain/storedFields'

const WHOLE = /^[1-9]\d*$/

/** A whole number above zero, read from its text so a ratio stays exact. */
function unitsOf(fields: StoredFields, name: string): number {
  const text = requiredText(fields, name)
  return WHOLE.test(text) && Number.isSafeInteger(Number(text)) ? Number(text) : refuse<InvestmentBookProblem>({ kind: 'not-a-whole-number', field: name, text })
}

export function splitOf(fields: StoredFields, id: RecordId | null): Split {
  const newUnits = unitsOf(fields, 'new')
  const oldUnits = unitsOf(fields, 'old')
  if (newUnits === oldUnits) refuse<InvestmentBookProblem>({ kind: 'no-split' })
  return {
    id: ownId(id),
    instrument: namedInstrument(fields, 'instrument'),
    date: requiredDate(fields, 'date'),
    newUnits,
    oldUnits,
    importKeys: importKeysOf(fields),
    note: textOf(fields.note),
  }
}

/** A split named by its day and its new shares for its old ones. */
function splitLabel(fields: StoredFields): RecordLabel {
  return [
    { kind: 'day', field: fields.date },
    { kind: 'ratio', newer: textOf(fields.new), older: textOf(fields.old) },
  ]
}

export const SPLIT_CODEC: RecordCodec<Split, InvestmentBookProblem> = withIdField(SPLIT_RECORDS, splitLabel, splitOf, (split) =>
  filledFields({
    instrument: keyOfRecordId(INSTRUMENT_RECORDS, split.instrument),
    date: split.date,
    new: String(split.newUnits),
    old: String(split.oldUnits),
    import_key: importKeysText(split.importKeys),
    note: split.note,
  }),
)
