import { REPAYMENTS, subsidyRunsPastLoan } from './bankLoan'
import type { BankLoan, InterimInterest, LoanSubsidy, LoanTerms } from './bankLoan'
import type { LoanBookProblem } from './loanBookProblem'
import { BANK_LOAN_RECORDS } from './loanKinds'
import { withIdField } from '../../../../shared/storage/domain/recordCodec'
import type { RecordCodec } from '../../../../shared/storage/domain/recordCodec'
import { amountText, filledFields, partText } from '../../../../shared/storage/domain/recordFields'
import type { FieldValue } from '../../../../shared/storage/domain/recordFields'
import type { RecordId } from '../../../../shared/storage/domain/recordId'
import {
  optionalDate,
  optionalMoney,
  optionalPart,
  ownId,
  positiveMoney,
  refuse,
  requiredChoice,
  requiredDate,
  requiredText,
  textOf,
  wholeNumberOf,
} from '../../../../shared/storage/domain/storedFields'
import type { StoredFields } from '../../../../shared/storage/domain/storedFields'

/** Fifty years of monthly instalments, more than any housing loan runs. */
export const MOST_INSTALMENTS = 600

/** A whole number above zero, refused when the field is blank. */
function requiredCount(fields: StoredFields, name: string): number {
  const text = requiredText(fields, name)
  const count = wholeNumberOf(fields[name])
  return count !== null && count >= 1 ? count : refuse<LoanBookProblem>({ kind: 'not-a-count', field: name, text })
}

function countOf(fields: StoredFields, name: string): number | null {
  return fields[name] === undefined ? null : requiredCount(fields, name)
}

function interimInterestOf(fields: StoredFields, drawdown: BankLoan['drawdown'], firstInstalment: BankLoan['firstInstalment']): InterimInterest | null {
  const amount = optionalMoney(fields, 'interim_interest')
  const date = optionalDate(fields, 'interim_interest_date')
  if (amount === null && date === null) return null
  if (amount === null || date === null) refuse({ kind: 'fields-go-together', first: 'interim_interest', second: 'interim_interest_date' })
  const positive = positiveMoney(fields, 'interim_interest')
  if (date < drawdown || date > firstInstalment) refuse<LoanBookProblem>({ kind: 'interim-outside', date, drawdown, firstInstalment })
  return { amount: positive, date }
}

function subsidyOf(fields: StoredFields, instalments: number): LoanSubsidy | null {
  const monthly = optionalMoney(fields, 'subsidy_monthly')
  const firstInstalment = countOf(fields, 'subsidy_first_instalment')
  const count = countOf(fields, 'subsidy_instalments')
  const payer = textOf(fields.subsidy_payer)
  if (monthly === null && firstInstalment === null && count === null) {
    if (payer !== '') refuse<LoanBookProblem>({ kind: 'payer-without-subsidy' })
    return null
  }
  if (monthly === null || firstInstalment === null || count === null) refuse<LoanBookProblem>({ kind: 'subsidy-incomplete' })
  const positive = positiveMoney(fields, 'subsidy_monthly')
  if (subsidyRunsPastLoan({ firstInstalment, instalments: count }, instalments)) refuse<LoanBookProblem>({ kind: 'subsidy-past-end', last: instalments })
  return { monthly: positive, firstInstalment, instalments: count, payer }
}

/** The names of the fields the terms are kept in, on a bank loan and on an offer. */
export const LOAN_TERM_FIELDS = [
  'lender',
  'principal',
  'drawdown',
  'first_instalment',
  'instalments',
  'interim_interest',
  'interim_interest_date',
  'subsidy_monthly',
  'subsidy_first_instalment',
  'subsidy_instalments',
  'subsidy_payer',
  'repayment',
] as const

/** A number of monthly instalments, from one to fifty years of them. */
export function instalmentsOf(fields: StoredFields, name: string): number {
  const instalments = requiredCount(fields, name)
  return instalments > MOST_INSTALMENTS ? refuse<LoanBookProblem>({ kind: 'too-many-instalments', most: MOST_INSTALMENTS }) : instalments
}

export function loanTermsOf(fields: StoredFields): LoanTerms {
  const principal = positiveMoney(fields, 'principal')
  const drawdown = requiredDate(fields, 'drawdown')
  const firstInstalment = requiredDate(fields, 'first_instalment')
  if (firstInstalment <= drawdown) refuse<LoanBookProblem>({ kind: 'first-not-after-drawdown', firstInstalment, drawdown })
  const instalments = instalmentsOf(fields, 'instalments')
  return {
    lender: textOf(fields.lender),
    principal,
    drawdown,
    firstInstalment,
    instalments,
    interimInterest: interimInterestOf(fields, drawdown, firstInstalment),
    subsidy: subsidyOf(fields, instalments),
    repayment: textOf(fields.repayment) === '' ? 'annuity' : requiredChoice(fields, 'repayment', REPAYMENTS, 'repayment type'),
  }
}

export function loanTermsFields(terms: LoanTerms): Readonly<Record<(typeof LOAN_TERM_FIELDS)[number], FieldValue | null | undefined>> {
  return {
    lender: terms.lender,
    principal: amountText(terms.principal),
    drawdown: terms.drawdown,
    first_instalment: terms.firstInstalment,
    instalments: String(terms.instalments),
    interim_interest: terms.interimInterest === null ? null : amountText(terms.interimInterest.amount),
    interim_interest_date: terms.interimInterest?.date,
    subsidy_monthly: terms.subsidy === null ? null : amountText(terms.subsidy.monthly),
    subsidy_first_instalment: terms.subsidy === null ? null : String(terms.subsidy.firstInstalment),
    subsidy_instalments: terms.subsidy === null ? null : String(terms.subsidy.instalments),
    subsidy_payer: terms.subsidy?.payer,
    repayment: terms.repayment === 'annuity' ? null : terms.repayment,
  }
}

export function bankLoanOf(fields: StoredFields, id: RecordId | null): BankLoan {
  const name = requiredText(fields, 'name')
  const share = optionalPart(fields, 'share')
  return { id: ownId(id), name, ...loanTermsOf(fields), ...(share === null ? {} : { share }), note: textOf(fields.note) }
}

export const BANK_LOAN_CODEC: RecordCodec<BankLoan, LoanBookProblem> = withIdField(
  BANK_LOAN_RECORDS,
  (fields) => [textOf(fields.name)],
  bankLoanOf,
  (loan) => filledFields({ name: loan.name, ...loanTermsFields(loan), share: loan.share === undefined ? null : partText(loan.share), note: loan.note }),
)
