import { BANK_LOAN_CODEC } from '../domain/bankLoanReading'
import { EXTRA_PAYMENT_CODEC } from '../domain/extraPaymentReading'
import { INFORMAL_LOAN_CODEC } from '../domain/informalLoanReading'
import { LATE_INSTALMENT_CODEC } from '../domain/lateInstalmentReading'
import { LOAN_SHARE_CODEC } from '../domain/loanShareReading'
import { LOAN_SCENARIO_CODEC } from '../domain/loanScenarioReading'
import { MOVEMENT_CODEC } from '../domain/movementReading'
import { RATE_PERIOD_CODEC } from '../domain/ratePeriodReading'
import { SCENARIO_CHANGE_CODEC } from '../domain/scenarioChangeReading'
import type { RecordCodec } from '../../../../shared/storage/domain/recordCodec'
import type { RecordKind } from '../../../../shared/storage/domain/recordKind'

const LOANS_CODECS = [
  BANK_LOAN_CODEC,
  RATE_PERIOD_CODEC,
  EXTRA_PAYMENT_CODEC,
  LATE_INSTALMENT_CODEC,
  INFORMAL_LOAN_CODEC,
  MOVEMENT_CODEC,
  LOAN_SCENARIO_CODEC,
  SCENARIO_CHANGE_CODEC,
  LOAN_SHARE_CODEC,
] as readonly RecordCodec<unknown>[]

/** The codec of a Loans kind. Throws for a kind the Loans file does not keep. */
export function codecOfLoansKind<R, P>(kind: RecordKind<R, P>): RecordCodec<R, P> {
  const codec = LOANS_CODECS.find((candidate) => candidate.kind.name === kind.name)
  if (codec === undefined) {
    throw new Error(`The Loans file keeps no ${kind.noun.en.many}.`)
  }
  return codec as RecordCodec<R, P>
}
