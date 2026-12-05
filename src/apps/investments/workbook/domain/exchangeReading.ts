import type { Exchange, ExchangeFees } from './exchange'
import { decimalField, importKeysOf, importKeysText, namedAccount, optionalUnsigned, positiveDecimal, requiredCurrency } from './investmentFields'
import type { InvestmentBookProblem } from './investmentBookProblem'
import { EXCHANGE_RECORDS, INVESTMENT_ACCOUNT_RECORDS } from './investmentKinds'
import type { RecordLabel } from '../../../../shared/storage/domain/recordLabel'
import { withIdField } from '../../../../shared/storage/domain/recordCodec'
import type { RecordCodec } from '../../../../shared/storage/domain/recordCodec'
import { filledFields } from '../../../../shared/storage/domain/recordFields'
import { keyOfRecordId } from '../../../../shared/storage/domain/recordId'
import type { RecordId } from '../../../../shared/storage/domain/recordId'
import { ownId, refuse, requiredDate, textOf } from '../../../../shared/storage/domain/storedFields'
import type { StoredFields } from '../../../../shared/storage/domain/storedFields'

function feesOf(fields: StoredFields): ExchangeFees | null {
  const amount = optionalUnsigned(fields, 'fees')
  if (amount === null && fields.fee_currency === undefined) return null
  if (amount === null || fields.fee_currency === undefined) refuse({ kind: 'fields-go-together', first: 'fees', second: 'fee_currency' })
  return { amount, currency: requiredCurrency(fields, 'fee_currency') }
}

export function exchangeOf(fields: StoredFields, id: RecordId | null): Exchange {
  const soldCurrency = requiredCurrency(fields, 'sold_currency')
  const boughtCurrency = requiredCurrency(fields, 'bought_currency')
  if (soldCurrency === boughtCurrency) refuse<InvestmentBookProblem>({ kind: 'same-currencies' })
  return {
    id: ownId(id),
    account: namedAccount(fields, 'account'),
    date: requiredDate(fields, 'date'),
    sold: positiveDecimal(fields, 'sold'),
    soldCurrency,
    bought: positiveDecimal(fields, 'bought'),
    boughtCurrency,
    fees: feesOf(fields),
    importKeys: importKeysOf(fields),
    note: textOf(fields.note),
  }
}

/** An exchange named by its day, what it sold and what it bought, each in its currency. */
function exchangeLabel(fields: StoredFields): RecordLabel {
  return [
    { kind: 'day', field: fields.date },
    { kind: 'decimal', field: fields.sold, currency: fields.sold_currency },
    { kind: 'named', name: 'into', part: { kind: 'decimal', field: fields.bought, currency: fields.bought_currency } },
  ]
}

export const EXCHANGE_CODEC: RecordCodec<Exchange, InvestmentBookProblem> = withIdField(EXCHANGE_RECORDS, exchangeLabel, exchangeOf, (exchange) =>
  filledFields({
    account: keyOfRecordId(INVESTMENT_ACCOUNT_RECORDS, exchange.account),
    date: exchange.date,
    sold: decimalField(exchange.sold),
    sold_currency: exchange.soldCurrency,
    bought: decimalField(exchange.bought),
    bought_currency: exchange.boughtCurrency,
    fees: decimalField(exchange.fees?.amount ?? null),
    fee_currency: exchange.fees?.currency,
    import_key: importKeysText(exchange.importKeys),
    note: exchange.note,
  }),
)
