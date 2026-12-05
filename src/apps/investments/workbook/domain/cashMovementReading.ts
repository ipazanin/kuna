import { CASH_MOVEMENT_KINDS } from './cashMovement'
import type { CashMovement } from './cashMovement'
import { decimalField, importKeysOf, importKeysText, namedAccount, positiveDecimal, rateFor, requiredCurrency } from './investmentFields'
import type { InvestmentBookProblem } from './investmentBookProblem'
import { CASH_MOVEMENT_RECORDS, INVESTMENT_ACCOUNT_RECORDS } from './investmentKinds'
import type { RecordLabel } from '../../../../shared/storage/domain/recordLabel'
import { withIdField } from '../../../../shared/storage/domain/recordCodec'
import type { RecordCodec } from '../../../../shared/storage/domain/recordCodec'
import { filledFields } from '../../../../shared/storage/domain/recordFields'
import { keyOfRecordId } from '../../../../shared/storage/domain/recordId'
import type { RecordId } from '../../../../shared/storage/domain/recordId'
import { ownId, requiredChoice, requiredDate, textOf } from '../../../../shared/storage/domain/storedFields'
import type { StoredFields } from '../../../../shared/storage/domain/storedFields'

export function cashMovementOf(fields: StoredFields, id: RecordId | null): CashMovement {
  const currency = requiredCurrency(fields, 'currency')
  return {
    id: ownId(id),
    account: namedAccount(fields, 'account'),
    kind: requiredChoice(fields, 'kind', CASH_MOVEMENT_KINDS, 'kind of cash movement'),
    date: requiredDate(fields, 'date'),
    currency,
    amount: positiveDecimal(fields, 'amount'),
    rate: rateFor(fields, currency),
    importKeys: importKeysOf(fields),
    note: textOf(fields.note),
  }
}

/** A cash movement named by its day, its kind and its amount in its currency. */
function cashMovementLabel(fields: StoredFields): RecordLabel {
  return [
    { kind: 'day', field: fields.date },
    { kind: 'choice', among: 'cash-movement-kind', text: textOf(fields.kind) },
    { kind: 'decimal', field: fields.amount, currency: fields.currency },
  ]
}

export const CASH_MOVEMENT_CODEC: RecordCodec<CashMovement, InvestmentBookProblem> = withIdField(CASH_MOVEMENT_RECORDS, cashMovementLabel, cashMovementOf, (movement) =>
  filledFields({
    account: keyOfRecordId(INVESTMENT_ACCOUNT_RECORDS, movement.account),
    kind: movement.kind,
    date: movement.date,
    currency: movement.currency,
    amount: decimalField(movement.amount),
    rate: decimalField(movement.rate),
    import_key: importKeysText(movement.importKeys),
    note: movement.note,
  }),
)
