import { decimalField, importKeysOf, importKeysText, namedAccount, namedInstrument, optionalUnsigned, positiveDecimal, requiredDecimal } from './investmentFields'
import type { InvestmentBookProblem } from './investmentBookProblem'
import { INSTRUMENT_RECORDS, INVESTMENT_ACCOUNT_RECORDS, TRADE_RECORDS } from './investmentKinds'
import { TRADE_SIDES } from './trade'
import type { Trade } from './trade'
import type { RecordLabel } from '../../../../shared/storage/domain/recordLabel'
import type { CivilDate } from '../../../../shared/calendar/civilDate'
import { DECIMAL_ZERO } from '../../../../shared/money/decimal'
import type { Decimal } from '../../../../shared/money/decimal'
import { withIdField } from '../../../../shared/storage/domain/recordCodec'
import type { RecordCodec } from '../../../../shared/storage/domain/recordCodec'
import { filledFields } from '../../../../shared/storage/domain/recordFields'
import { keyOfRecordId } from '../../../../shared/storage/domain/recordId'
import type { RecordId } from '../../../../shared/storage/domain/recordId'
import { optionalDate, ownId, refuse, requiredChoice, requiredDate, textOf } from '../../../../shared/storage/domain/storedFields'
import type { StoredFields } from '../../../../shared/storage/domain/storedFields'

function brokerWorthOf(fields: StoredFields): { readonly brokerWorth?: Decimal } {
  return fields.broker_worth === undefined ? {} : { brokerWorth: positiveDecimal(fields, 'broker_worth') }
}

function settlesOf(fields: StoredFields): { readonly settles?: CivilDate } {
  const settles = optionalDate(fields, 'settles')
  return settles === null ? {} : { settles }
}

/**
 * A buy or a sale. Its rate is read here, and whether it is filled exactly when the instrument quotes in a currency
 * other than the euro waits for the instrument, which reading the book checks.
 */
export function tradeOf(fields: StoredFields, id: RecordId | null): Trade {
  const price = requiredDecimal(fields, 'price')
  if (price < DECIMAL_ZERO) refuse<InvestmentBookProblem>({ kind: 'below-zero', field: 'price' })
  return {
    id: ownId(id),
    account: namedAccount(fields, 'account'),
    instrument: namedInstrument(fields, 'instrument'),
    side: requiredChoice(fields, 'side', TRADE_SIDES, 'side'),
    date: requiredDate(fields, 'date'),
    quantity: positiveDecimal(fields, 'quantity'),
    price,
    ...brokerWorthOf(fields),
    fees: optionalUnsigned(fields, 'fees'),
    rate: fields.rate === undefined ? null : positiveDecimal(fields, 'rate'),
    accrued: optionalUnsigned(fields, 'accrued'),
    importKeys: importKeysOf(fields),
    note: textOf(fields.note),
    ...settlesOf(fields),
  }
}

/** A trade named by its day, its side and its quantity. */
function tradeLabel(fields: StoredFields): RecordLabel {
  return [
    { kind: 'day', field: fields.date },
    { kind: 'choice', among: 'trade-side', text: textOf(fields.side) },
    { kind: 'decimal', field: fields.quantity },
  ]
}

export const TRADE_CODEC: RecordCodec<Trade, InvestmentBookProblem> = withIdField(TRADE_RECORDS, tradeLabel, tradeOf, (trade) =>
  filledFields({
    account: keyOfRecordId(INVESTMENT_ACCOUNT_RECORDS, trade.account),
    instrument: keyOfRecordId(INSTRUMENT_RECORDS, trade.instrument),
    side: trade.side,
    date: trade.date,
    quantity: decimalField(trade.quantity),
    price: decimalField(trade.price),
    broker_worth: decimalField(trade.brokerWorth ?? null),
    fees: decimalField(trade.fees),
    rate: decimalField(trade.rate),
    accrued: decimalField(trade.accrued),
    import_key: importKeysText(trade.importKeys),
    note: trade.note,
    settles: trade.settles,
  }),
)
