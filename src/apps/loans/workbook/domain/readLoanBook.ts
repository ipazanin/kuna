import type { BankLoan } from './bankLoan'
import type { ExtraPayment } from './extraPayment'
import { beforeLoanStarts } from './informalLoan'
import type { InformalLoan } from './informalLoan'
import type { LateInstalment } from './lateInstalment'
import type { LoanBookProblem } from './loanBookProblem'
import type { LoanShare } from './loanShare'
import {
  BANK_LOAN_RECORDS,
  EXTRA_PAYMENT_RECORDS,
  INFORMAL_LOAN_RECORDS,
  LATE_INSTALMENT_RECORDS,
  LOAN_SCENARIO_RECORDS,
  LOAN_SHARE_RECORDS,
  MOVEMENT_RECORDS,
  RATE_PERIOD_RECORDS,
  SCENARIO_CHANGE_RECORDS,
} from './loanKinds'
import type { Movement } from './movement'
import type { RatePeriod } from './ratePeriod'
import { dueDateOf, loanPlan } from '../../bankLoans/domain/loanPlan'
import type { PlanRow } from '../../bankLoans/domain/loanPlan'
import type { LoanScenario, ScenarioChange } from '../../scenarios/domain/loanScenario'
import type { CivilDate } from '../../../../shared/calendar/civilDate'
import type { RecordId } from '../../../../shared/storage/domain/recordId'
import type { RecordKind, RecordNoun } from '../../../../shared/storage/domain/recordKind'
import { problemOf, readEach } from '../../../../shared/storage/domain/recordsRead'
import type { Reading, RecordProblem, RecordsRead } from '../../../../shared/storage/domain/recordsRead'
import { sharedKeys } from '../../../../shared/storage/domain/sharedKeys'
import { partChangeDoubt } from '../../../../shared/money/yourPart'

/** What the Loans file holds of each kind. */
export interface LoansRecords {
  readonly bankLoans: RecordsRead<BankLoan, LoanBookProblem>
  readonly ratePeriods: RecordsRead<RatePeriod, LoanBookProblem>
  readonly extraPayments: RecordsRead<ExtraPayment, LoanBookProblem>
  readonly lateInstalments: RecordsRead<LateInstalment, LoanBookProblem>
  readonly informalLoans: RecordsRead<InformalLoan, LoanBookProblem>
  readonly movements: RecordsRead<Movement, LoanBookProblem>
  readonly loanScenarios: RecordsRead<LoanScenario, LoanBookProblem>
  readonly scenarioChanges: RecordsRead<ScenarioChange, LoanBookProblem>
  readonly loanShares: RecordsRead<LoanShare, LoanBookProblem>
}

/** The kind each part of the records holds. */
export const LOAN_PARTS: { readonly [Part in keyof LoansRecords]: RecordKind<LoansRecords[Part]['records'][number]['record'], LoansRecords[Part]['refused'][number]['reason']> } = {
  bankLoans: BANK_LOAN_RECORDS,
  ratePeriods: RATE_PERIOD_RECORDS,
  extraPayments: EXTRA_PAYMENT_RECORDS,
  lateInstalments: LATE_INSTALMENT_RECORDS,
  informalLoans: INFORMAL_LOAN_RECORDS,
  movements: MOVEMENT_RECORDS,
  loanScenarios: LOAN_SCENARIO_RECORDS,
  scenarioChanges: SCENARIO_CHANGE_RECORDS,
  loanShares: LOAN_SHARE_RECORDS,
}

/** The records of every Loans kind, as `of` gives each kind. */
export function loansRecordsOf(of: <R, P>(kind: RecordKind<R, P>) => RecordsRead<R, P>): LoansRecords {
  return {
    bankLoans: of(LOAN_PARTS.bankLoans),
    ratePeriods: of(LOAN_PARTS.ratePeriods),
    extraPayments: of(LOAN_PARTS.extraPayments),
    lateInstalments: of(LOAN_PARTS.lateInstalments),
    informalLoans: of(LOAN_PARTS.informalLoans),
    movements: of(LOAN_PARTS.movements),
    loanScenarios: of(LOAN_PARTS.loanScenarios),
    scenarioChanges: of(LOAN_PARTS.scenarioChanges),
    loanShares: of(LOAN_PARTS.loanShares),
  }
}

/** Which records of each kind count, and why the rest do not or are doubted. */
export type LoanReadings = { readonly [Part in keyof LoansRecords]: Reading<LoansRecords[Part]['records'][number]['record'], LoanBookProblem> }

/** A bank loan with the records that name it, and its plan, null while no rate period starts at its first instalment. */
export interface BankLoanBook {
  readonly loan: BankLoan
  readonly ratePeriods: readonly RatePeriod[]
  readonly extraPayments: readonly ExtraPayment[]
  /** Your part of what it owes from a day on, oldest first. */
  readonly shares: readonly LoanShare[]
  readonly lateInstalments: readonly LateInstalment[]
  readonly plan: readonly PlanRow[] | null
}

/** A scenario with the changes that name it, never counted as a loan. */
export interface ScenarioBook {
  readonly scenario: LoanScenario
  readonly changes: readonly ScenarioChange[]
}

export interface InformalLoanBook {
  readonly loan: InformalLoan
  readonly movements: readonly Movement[]
}

/** A record problem with the kind of the record it is about, by its name and by what a sentence calls it. */
export interface LoanProblem extends RecordProblem<LoanBookProblem> {
  readonly kind: string
  readonly noun: RecordNoun
}

export interface LoanBook {
  readonly bankLoans: readonly BankLoanBook[]
  readonly informalLoans: readonly InformalLoanBook[]
  readonly scenarios: readonly ScenarioBook[]
  readonly readings: LoanReadings
  /** Every kind's problems, in the order of the kinds. */
  readonly problems: readonly LoanProblem[]
}

/** The due date of each instalment of the loan as signed, on the first instalment's day of each month. */
function dueDates(loan: BankLoan): Set<CivilDate> {
  return new Set(Array.from({ length: loan.instalments }, (_, offset) => dueDateOf(loan, offset + 1)))
}

/** The pairs of a loan and a day, as `day` picks it, that more than one record of `read` holds. */
function sharingDay<R extends { readonly loan: RecordId }>(read: RecordsRead<R, LoanBookProblem>, day: (record: R) => CivilDate): ReadonlySet<string> {
  return sharedKeys(read.records, (stored) => `${stored.record.loan} ${day(stored.record)}`)
}

/**
 * Reads the Loans file with the rules across records. A record that names a loan names one of the
 * right kind that counts, and its date is not before the loan starts. A loan's rate periods start on
 * its due dates, one of them at its first instalment, and no two on the same day, so they leave no
 * gap and do not overlap. A late instalment names a due date of its loan's plan, once. A bank loan
 * without a rate period at its first instalment counts but is doubted, since its plan cannot be
 * worked out. A scenario of a bank loan names one that counts, a scenario's change names a scenario
 * that counts, and a scenario moves to another bank once at most. A loan's share changes start on its drawdown or after,
 * one a day at most. Whether a change falls on a due
 * date waits until the scenario is worked out, so a write to a loan is never refused over one.
 */
export function readLoanBook(records: LoansRecords): LoanBook {
  const bankLoanReading = readEach(records.bankLoans, () => [])
  const bankLoans = new Map(bankLoanReading.facts.map((loan) => [loan.id, loan]))

  const periodsSharingDay = sharingDay(records.ratePeriods, (period) => period.from)
  const earliestFrom = new Map<RecordId, CivilDate>()
  for (const { record } of records.ratePeriods.records) {
    const held = earliestFrom.get(record.loan)
    if (held === undefined || record.from < held) earliestFrom.set(record.loan, record.from)
  }
  const ratePeriods = readEach(records.ratePeriods, ({ record: period }): LoanBookProblem[] => {
    const loan = bankLoans.get(period.loan)
    if (loan === undefined) return [{ kind: 'no-bank-loan' }]
    if (!dueDates(loan).has(period.from)) return [{ kind: 'not-a-due-date', field: 'from', date: period.from, loan: loan.name }]
    if (periodsSharingDay.has(`${period.loan} ${period.from}`)) return [{ kind: 'rate-shares-day', loan: loan.name, from: period.from }]
    if (period.from === earliestFrom.get(period.loan) && period.from !== loan.firstInstalment) {
      return [{ kind: 'leaves-without-rate', from: period.from, loan: loan.name, firstInstalment: loan.firstInstalment }]
    }
    return []
  })

  const extraPayments = readEach(records.extraPayments, ({ record: payment }): LoanBookProblem[] => {
    const loan = bankLoans.get(payment.loan)
    if (loan === undefined) return [{ kind: 'no-bank-loan' }]
    return payment.date < loan.drawdown ? [{ kind: 'before-drawdown', date: payment.date, loan: loan.name, drawdown: loan.drawdown }] : []
  })

  const plans = new Map(
    bankLoanReading.facts.map((loan) => {
      const periods = ratePeriods.facts.filter((period) => period.loan === loan.id)
      const planned = periods.some((period) => period.from === loan.firstInstalment)
      return [
        loan.id,
        planned
          ? loanPlan(
              loan,
              periods,
              extraPayments.facts.filter((payment) => payment.loan === loan.id),
            )
          : null,
      ] as const
    }),
  )
  const unplanned = records.bankLoans.records
    .filter((stored) => plans.get(stored.record.id) === null)
    .map((stored) => problemOf<LoanBookProblem>(stored, { kind: 'no-plan', firstInstalment: stored.record.firstInstalment }))

  const latesSharingDue = sharingDay(records.lateInstalments, (late) => late.due)
  const lateInstalments = readEach(records.lateInstalments, ({ record: late }): LoanBookProblem[] => {
    const loan = bankLoans.get(late.loan)
    if (loan === undefined) return [{ kind: 'no-bank-loan' }]
    const plan = plans.get(loan.id) ?? null
    const due = plan === null ? dueDates(loan) : new Set(plan.filter((row) => row.kind === 'instalment').map((row) => row.date))
    if (!due.has(late.due)) return [{ kind: 'not-a-due-date', field: 'due', date: late.due, loan: loan.name }]
    return latesSharingDue.has(`${late.loan} ${late.due}`) ? [{ kind: 'late-shares-due', loan: loan.name, due: late.due }] : []
  })

  const informalLoanReading = readEach(records.informalLoans, () => [])
  const informalLoans = new Map(informalLoanReading.facts.map((loan) => [loan.id, loan]))
  const movements = readEach(records.movements, ({ record: movement }): LoanBookProblem[] => {
    const loan = informalLoans.get(movement.loan)
    if (loan === undefined) return [{ kind: 'no-informal-loan' }]
    return beforeLoanStarts(loan, movement.date) ? [{ kind: 'before-start', date: movement.date, loan: loan.name, start: loan.start }] : []
  })

  const loanScenarios = readEach(records.loanScenarios, ({ record: scenario }): LoanBookProblem[] =>
    scenario.start.kind === 'loan' && !bankLoans.has(scenario.start.loan) ? [{ kind: 'no-bank-loan' }] : [],
  )
  const scenarios = new Map(loanScenarios.facts.map((scenario) => [scenario.id, scenario]))
  const movingTwice = sharedKeys(
    records.scenarioChanges.records.filter((stored) => stored.record.kind === 'move'),
    (stored) => stored.record.scenario,
  )
  const scenarioChanges = readEach(records.scenarioChanges, ({ record: change }): LoanBookProblem[] => {
    const scenario = scenarios.get(change.scenario)
    if (scenario === undefined) return [{ kind: 'no-scenario' }]
    return change.kind === 'move' && movingTwice.has(change.scenario) ? [{ kind: 'second-move', scenario: scenario.name }] : []
  })

  const sharesChangingDay = sharingDay(records.loanShares, (change) => change.from)
  const loanShares = readEach(records.loanShares, ({ record: change }): LoanBookProblem[] => {
    const loan = bankLoans.get(change.loan)
    if (loan === undefined) return [{ kind: 'no-bank-loan' }]
    const doubt = partChangeDoubt(change.from, loan.drawdown, sharesChangingDay.has(`${change.loan} ${change.from}`))
    if (doubt === 'before-start') return [{ kind: 'share-before-drawdown', from: change.from, loan: loan.name, drawdown: loan.drawdown }]
    return doubt === 'same-day' ? [{ kind: 'share-changes-same-day', loan: loan.name, from: change.from }] : []
  })

  const readings: LoanReadings = {
    bankLoans: { facts: bankLoanReading.facts, problems: [...bankLoanReading.problems, ...unplanned] },
    ratePeriods,
    extraPayments,
    lateInstalments,
    informalLoans: informalLoanReading,
    movements,
    loanScenarios,
    scenarioChanges,
    loanShares,
  }
  return {
    bankLoans: bankLoanReading.facts.map((loan) => ({
      loan,
      ratePeriods: ratePeriods.facts.filter((period) => period.loan === loan.id).sort((earlier, later) => earlier.from.localeCompare(later.from)),
      extraPayments: extraPayments.facts.filter((payment) => payment.loan === loan.id),
      shares: loanShares.facts.filter((change) => change.loan === loan.id).sort((earlier, later) => earlier.from.localeCompare(later.from)),
      lateInstalments: lateInstalments.facts.filter((late) => late.loan === loan.id),
      plan: plans.get(loan.id) ?? null,
    })),
    informalLoans: informalLoanReading.facts.map((loan) => ({ loan, movements: movements.facts.filter((movement) => movement.loan === loan.id) })),
    scenarios: loanScenarios.facts.map((scenario) => ({ scenario, changes: scenarioChanges.facts.filter((change) => change.scenario === scenario.id) })),
    readings,
    problems: (Object.keys(LOAN_PARTS) as (keyof LoansRecords)[]).flatMap((part) =>
      readings[part].problems.map((problem) => ({ kind: LOAN_PARTS[part].name, noun: LOAN_PARTS[part].noun, ...problem })),
    ),
  }
}
