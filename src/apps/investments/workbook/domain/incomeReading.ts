import { INCOME_KINDS } from './income'
import type { DividendFacts, Income } from './income'
import { decimalField, importKeysOf, importKeysText, namedAccount, namedInstrument, optionalDecimal, rateFor, requiredCurrency, requiredDecimal } from './investmentFields'
import type { InvestmentBookProblem } from './investmentBookProblem'
import { INCOME_RECORDS, INSTRUMENT_RECORDS, INVESTMENT_ACCOUNT_RECORDS } from './investmentKinds'
import type { RecordLabel } from '../../../../shared/storage/domain/recordLabel'
import { DECIMAL_ZERO } from '../../../../shared/money/decimal'
import { withIdField } from '../../../../shared/storage/domain/recordCodec'
import type { RecordCodec } from '../../../../shared/storage/domain/recordCodec'
import { filledFields } from '../../../../shared/storage/domain/recordFields'
import { keyOfRecordId } from '../../../../shared/storage/domain/recordId'
import type { RecordId } from '../../../../shared/storage/domain/recordId'
import { optionalDate, ownId, refuse, requiredChoice, requiredDate, textOf } from '../../../../shared/storage/domain/storedFields'
import type { StoredFields } from '../../../../shared/storage/domain/storedFields'

/** A dividend's facts from a broker's report, or nothing when the record holds none. */
function dividendFactsOf(fields: StoredFields): { readonly dividend?: DividendFacts } {
  const sourceCountry = textOf(fields.source_country)
  const dividendType = textOf(fields.dividend_type)
  const facts: DividendFacts = {
    exDate: optionalDate(fields, 'ex_date'),
    payDate: optionalDate(fields, 'pay_date'),
    sourceCountry: sourceCountry === '' ? null : sourceCountry,
    dividendType: dividendType === '' ? null : dividendType,
  }
  return Object.values(facts).every((fact) => fact === null) ? {} : { dividend: facts }
}

/**
 * A gross below zero is a reversal the broker booked against an earlier payment, which its note has to say, and its
 * withheld is zero or below, the tax given back with it. Withheld never goes past gross.
 */
export function incomeOf(fields: StoredFields, id: RecordId | null): Income {
  const kind = requiredChoice(fields, 'kind', INCOME_KINDS, 'kind of income')
  if ((kind === 'dividend' || kind === 'coupon') && fields.instrument === undefined) refuse<InvestmentBookProblem>({ kind: 'instrument-needed', income: kind })
  const currency = requiredCurrency(fields, 'currency')
  const gross = requiredDecimal(fields, 'gross')
  if (gross === DECIMAL_ZERO) refuse({ kind: 'field-not-above-zero', field: 'gross' })
  const reverses = gross < DECIMAL_ZERO
  if (reverses && textOf(fields.note).trim() === '') refuse<InvestmentBookProblem>({ kind: 'reversal-without-note' })
  const withheld = optionalDecimal(fields, 'withheld') ?? DECIMAL_ZERO
  if (!reverses && withheld < DECIMAL_ZERO) refuse<InvestmentBookProblem>({ kind: 'below-zero', field: 'withheld' })
  if (reverses && withheld > DECIMAL_ZERO) refuse<InvestmentBookProblem>({ kind: 'withheld-against-gross' })
  if (reverses ? withheld < gross : withheld > gross) refuse<InvestmentBookProblem>({ kind: 'withheld-over-gross' })
  return {
    id: ownId(id),
    account: namedAccount(fields, 'account'),
    kind,
    instrument: fields.instrument === undefined ? null : namedInstrument(fields, 'instrument'),
    date: requiredDate(fields, 'date'),
    currency,
    gross,
    withheld,
    rate: rateFor(fields, currency),
    importKeys: importKeysOf(fields),
    note: textOf(fields.note),
    ...dividendFactsOf(fields),
  }
}

/** An income named by its day, its kind and its gross amount in its currency. */
function incomeLabel(fields: StoredFields): RecordLabel {
  return [
    { kind: 'day', field: fields.date },
    { kind: 'choice', among: 'income-kind', text: textOf(fields.kind) },
    { kind: 'decimal', field: fields.gross, currency: fields.currency },
  ]
}

export const INCOME_CODEC: RecordCodec<Income, InvestmentBookProblem> = withIdField(INCOME_RECORDS, incomeLabel, incomeOf, (income) =>
  filledFields({
    account: keyOfRecordId(INVESTMENT_ACCOUNT_RECORDS, income.account),
    kind: income.kind,
    instrument: income.instrument === null ? null : keyOfRecordId(INSTRUMENT_RECORDS, income.instrument),
    date: income.date,
    currency: income.currency,
    gross: decimalField(income.gross),
    withheld: income.withheld === DECIMAL_ZERO ? null : decimalField(income.withheld),
    rate: decimalField(income.rate),
    import_key: importKeysText(income.importKeys),
    note: income.note,
    ex_date: income.dividend?.exDate,
    pay_date: income.dividend?.payDate,
    source_country: income.dividend?.sourceCountry,
    dividend_type: income.dividend?.dividendType,
  }),
)
