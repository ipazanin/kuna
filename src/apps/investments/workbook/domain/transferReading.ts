import { decimalField, importKeysOf, importKeysText, namedAccount, namedInstrument, positiveDecimal, requiredCurrency } from './investmentFields'
import type { InvestmentBookProblem } from './investmentBookProblem'
import { INSTRUMENT_RECORDS, INVESTMENT_ACCOUNT_RECORDS, TRANSFER_RECORDS } from './investmentKinds'
import type { Transfer } from './transfer'
import { words } from './words'
import { withIdField } from '../../../../shared/storage/domain/recordCodec'
import type { RecordCodec } from '../../../../shared/storage/domain/recordCodec'
import { filledFields } from '../../../../shared/storage/domain/recordFields'
import { keyOfRecordId } from '../../../../shared/storage/domain/recordId'
import type { RecordId } from '../../../../shared/storage/domain/recordId'
import { ownId, refuse, requiredDate, textOf } from '../../../../shared/storage/domain/storedFields'
import type { StoredFields } from '../../../../shared/storage/domain/storedFields'

function movedOf(fields: StoredFields): Transfer['moved'] {
  const units = fields.instrument !== undefined || fields.quantity !== undefined
  const cash = fields.currency !== undefined || fields.amount !== undefined
  if (units === cash) refuse<InvestmentBookProblem>({ kind: 'units-or-cash' })
  return units
    ? { kind: 'units', instrument: namedInstrument(fields, 'instrument'), quantity: positiveDecimal(fields, 'quantity') }
    : { kind: 'cash', currency: requiredCurrency(fields, 'currency'), amount: positiveDecimal(fields, 'amount') }
}

export function transferOf(fields: StoredFields, id: RecordId | null): Transfer {
  const from = namedAccount(fields, 'from')
  const to = namedAccount(fields, 'to')
  if (from === to) refuse<InvestmentBookProblem>({ kind: 'same-accounts' })
  return { id: ownId(id), from, to, date: requiredDate(fields, 'date'), moved: movedOf(fields), importKeys: importKeysOf(fields), note: textOf(fields.note) }
}

export const TRANSFER_CODEC: RecordCodec<Transfer, InvestmentBookProblem> = withIdField(TRANSFER_RECORDS, words.labels.transfer, transferOf, (transfer) =>
  filledFields({
    from: keyOfRecordId(INVESTMENT_ACCOUNT_RECORDS, transfer.from),
    to: keyOfRecordId(INVESTMENT_ACCOUNT_RECORDS, transfer.to),
    date: transfer.date,
    instrument: transfer.moved.kind === 'units' ? keyOfRecordId(INSTRUMENT_RECORDS, transfer.moved.instrument) : null,
    quantity: transfer.moved.kind === 'units' ? decimalField(transfer.moved.quantity) : null,
    currency: transfer.moved.kind === 'cash' ? transfer.moved.currency : null,
    amount: transfer.moved.kind === 'cash' ? decimalField(transfer.moved.amount) : null,
    import_key: importKeysText(transfer.importKeys),
    note: transfer.note,
  }),
)
