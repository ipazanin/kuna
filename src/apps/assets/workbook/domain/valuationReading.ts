import type { AssetBookProblem } from './assetBookProblem'
import { ASSET_RECORDS, VALUATION_RECORDS } from './assetKinds'
import type { Valuation } from './valuation'
import { withIdField } from '../../../../shared/storage/domain/recordCodec'
import type { RecordCodec } from '../../../../shared/storage/domain/recordCodec'
import { amountText, filledFields } from '../../../../shared/storage/domain/recordFields'
import { keyOfRecordId, recordIdOf } from '../../../../shared/storage/domain/recordId'
import type { RecordId } from '../../../../shared/storage/domain/recordId'
import { ownId, refuse, requiredDate, requiredMoney, requiredText, textOf } from '../../../../shared/storage/domain/storedFields'
import type { StoredFields } from '../../../../shared/storage/domain/storedFields'
import type { RecordLabel } from '../../../../shared/storage/domain/recordLabel'

/** The field in which a valuation names its asset by the asset's bare UUID, as the asset's own `id` field holds it. */
const ASSET_FIELD = 'asset'

export function valuationOf(fields: StoredFields, id: RecordId | null): Valuation {
  const asset = requiredText(fields, ASSET_FIELD)
  const value = requiredMoney(fields, 'value')
  if (value < 0) refuse<AssetBookProblem>({ kind: 'value-below-zero' })
  return { id: ownId(id), asset: recordIdOf(ASSET_RECORDS, asset), date: requiredDate(fields, 'date'), value, note: textOf(fields.note) }
}

/** A valuation named by its day and its value. */
function valuationLabel(fields: StoredFields): RecordLabel {
  return [
    { kind: 'day', field: fields.date },
    { kind: 'money', field: fields.value },
  ]
}

export const VALUATION_CODEC: RecordCodec<Valuation, AssetBookProblem> = withIdField(VALUATION_RECORDS, valuationLabel, valuationOf, (valuation) =>
  filledFields({
    [ASSET_FIELD]: keyOfRecordId(ASSET_RECORDS, valuation.asset),
    date: valuation.date,
    value: amountText(valuation.value),
    note: valuation.note,
  }),
)
