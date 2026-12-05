import type { LoanBookProblem } from './loanBookProblem'
import { BANK_LOAN_RECORDS, RATE_PERIOD_RECORDS } from './loanKinds'
import { LOAN_FIELD, namedLoanId } from './loanReference'
import { RATE_TYPES } from './ratePeriod'
import type { RatePeriod } from './ratePeriod'
import { fractionOf, rateOfText, rateText } from '../../bankLoans/domain/yearlyRate'
import type { YearlyRate } from '../../bankLoans/domain/yearlyRate'
import { withIdField } from '../../../../shared/storage/domain/recordCodec'
import type { RecordCodec } from '../../../../shared/storage/domain/recordCodec'
import { filledFields } from '../../../../shared/storage/domain/recordFields'
import { keyOfRecordId } from '../../../../shared/storage/domain/recordId'
import type { RecordId } from '../../../../shared/storage/domain/recordId'
import { ownId, refuse, requiredChoice, requiredDate, textOf } from '../../../../shared/storage/domain/storedFields'
import type { StoredFields } from '../../../../shared/storage/domain/storedFields'
import type { RecordLabel } from '../../../../shared/storage/domain/recordLabel'

/** A yearly percent kept as text, such as `3.18`, or null for a blank field. */
export function optionalRate(fields: StoredFields, name: string): YearlyRate | null {
  const text = textOf(fields[name])
  if (text === '') return null
  return rateOfText(text) ?? refuse<LoanBookProblem>({ kind: 'not-a-rate', field: name, text })
}

export function requiredRate(fields: StoredFields, name: string): YearlyRate {
  return optionalRate(fields, name) ?? refuse({ kind: 'field-blank', field: name })
}

export function ratePeriodOf(fields: StoredFields, id: RecordId | null): RatePeriod {
  const loan = namedLoanId(fields, BANK_LOAN_RECORDS)
  const from = requiredDate(fields, 'from')
  const rate = requiredRate(fields, 'rate')
  return { id: ownId(id), loan, from, rate, rateType: requiredChoice(fields, 'rate_type', RATE_TYPES, 'rate type'), note: textOf(fields.note) }
}

/** A rate period named by its rate and the day it holds from. */
function ratePeriodLabel(fields: StoredFields): RecordLabel {
  const text = textOf(fields.rate)
  const rate = rateOfText(text)
  return [{ kind: 'rate', text, rate: rate === null ? null : { percent: rateText(rate), share: fractionOf(rate) }, from: fields.from }]
}

export const RATE_PERIOD_CODEC: RecordCodec<RatePeriod, LoanBookProblem> = withIdField(RATE_PERIOD_RECORDS, ratePeriodLabel, ratePeriodOf, (period) =>
  filledFields({
    [LOAN_FIELD]: keyOfRecordId(BANK_LOAN_RECORDS, period.loan),
    from: period.from,
    rate: rateText(period.rate),
    rate_type: period.rateType,
    note: period.note,
  }),
)
