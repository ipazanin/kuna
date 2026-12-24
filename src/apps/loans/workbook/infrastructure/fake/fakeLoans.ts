import { rateOfText } from '../../../bankLoans/domain/yearlyRate'
import { codecOfLoansKind } from '../../application/loansCodecs'
import type { BankLoan } from '../../domain/bankLoan'
import type { ExtraPayment } from '../../domain/extraPayment'
import type { InformalLoan } from '../../domain/informalLoan'
import type { LateInstalment } from '../../domain/lateInstalment'
import type { LoanChange, LoanScenario, ScenarioChange } from '../../../scenarios/domain/loanScenario'
import {
  BANK_LOAN_RECORDS,
  EXTRA_PAYMENT_RECORDS,
  INFORMAL_LOAN_RECORDS,
  LATE_INSTALMENT_RECORDS,
  LOAN_SCENARIO_RECORDS,
  MOVEMENT_RECORDS,
  RATE_PERIOD_RECORDS,
  SCENARIO_CHANGE_RECORDS,
} from '../../domain/loanKinds'
import type { Movement } from '../../domain/movement'
import type { RatePeriod } from '../../domain/ratePeriod'
import { emptyLoansDocument } from '../loansDocument'
import { parseCivilDate } from '../../../../../shared/calendar/civilDate'
import type { CivilDate } from '../../../../../shared/calendar/civilDate'
import { moneyFromAmount } from '../../../../../shared/money/money'
import type { Money } from '../../../../../shared/money/money'
import { percentFromWhole } from '../../../../../shared/money/percent'
import { recordIdOf } from '../../../../../shared/storage/domain/recordId'
import type { RecordId } from '../../../../../shared/storage/domain/recordId'
import type { RecordKind } from '../../../../../shared/storage/domain/recordKind'
import type { WorkbookDocument } from '../../../../../shared/storage/infrastructure/documentFormat'
import { FAKE_CAR_LOAN, FAKE_HOME_LOAN, FAKE_HOME_LOAN_EXTRA_PAYMENT, FAKE_LONG_LOAN, fakeOverruledLate } from '../../../../../shared/storage/infrastructure/fake/fakeLoanKeys'

function day(text: string): CivilDate {
  const parsed = parseCivilDate(text)
  if (parsed === null) throw new Error(`${text} is not a day.`)
  return parsed
}

const euros = (amount: number): Money => moneyFromAmount(amount)

/** A fixed id per record, so every load of the sample holds the same records. */
function fixedId(kind: RecordKind, place: number): RecordId {
  return recordIdOf(kind, `fa4e0000-0000-4000-8000-${String(place).padStart(12, '0')}`)
}

function rate(text: string): RatePeriod['rate'] {
  const parsed = rateOfText(text)
  if (parsed === null) throw new Error(`${text} is not a rate.`)
  return parsed
}

/**
 * A made-up home loan over 25 years: fixed for five years and variable after, a subsidy for its first
 * four years, interest before the first instalment, an extra payment for a lower instalment and one
 * instalment paid late.
 */
const HOME_LOAN: BankLoan = {
  id: recordIdOf(BANK_LOAN_RECORDS, FAKE_HOME_LOAN),
  name: 'Home loan',
  lender: 'Example Bank',
  principal: euros(180_000),
  drawdown: day('2023-03-10'),
  firstInstalment: day('2023-04-20'),
  instalments: 300,
  interimInterest: { amount: euros(210.5), date: day('2023-04-20') },
  subsidy: { monthly: euros(210), firstInstalment: 1, instalments: 48, payer: 'APN' },
  repayment: 'annuity',
  note: 'Made up for the fake build.',
}

const RATE_PERIODS: readonly RatePeriod[] = [
  { id: fixedId(RATE_PERIOD_RECORDS, 2), loan: HOME_LOAN.id, from: day('2023-04-20'), rate: rate('3.1'), rateType: 'fixed', note: 'Fixed for the first five years' },
  { id: fixedId(RATE_PERIOD_RECORDS, 3), loan: HOME_LOAN.id, from: day('2028-04-20'), rate: rate('3.85'), rateType: 'variable', note: '6M EURIBOR + 1.20' },
]

const EXTRA_PAYMENTS: readonly ExtraPayment[] = [
  { id: recordIdOf(EXTRA_PAYMENT_RECORDS, FAKE_HOME_LOAN_EXTRA_PAYMENT), loan: HOME_LOAN.id, date: day('2025-06-15'), amount: euros(8000), effect: 'lower-instalment' },
]

const LATE_INSTALMENTS: readonly LateInstalment[] = [{ id: fixedId(LATE_INSTALMENT_RECORDS, 5), loan: HOME_LOAN.id, due: day('2024-12-20'), paid: day('2025-01-07') }]

/** A late-instalment record of the instalment the fake Spending sets pay before it falls due, nine days late, which their linked row overrules. */
function overruledLate(savedAt: string): LateInstalment {
  return { id: fixedId(LATE_INSTALMENT_RECORDS, 6), loan: HOME_LOAN.id, ...fakeOverruledLate(day(savedAt.slice(0, 10))) }
}

function movementsOf(loan: InformalLoan, firstPlace: number, entries: readonly (readonly [string, Movement['kind'], number, string])[]): Movement[] {
  return entries.map(([date, kind, amount, note], index) => ({ id: fixedId(MOVEMENT_RECORDS, firstPlace + index), loan: loan.id, date: day(date), kind, amount: euros(amount), note }))
}

/** A made-up loan from a friend, with a movement of every kind, borrowing back among them. */
const FROM_MARKO: InformalLoan = {
  id: fixedId(INFORMAL_LOAN_RECORDS, 6),
  name: 'From Marko',
  counterparty: 'Marko',
  direction: 'you-owe',
  openingBalance: euros(12_000),
  start: day('2024-05-01'),
  note: '',
  expected: null,
}

const MOVEMENTS: readonly Movement[] = movementsOf(FROM_MARKO, 7, [
  ['2024-06-30', 'repaid', 500, ''],
  ['2024-07-31', 'repaid', 500, ''],
  ['2024-09-15', 'borrowed', 2000, 'Car repair'],
  ['2024-11-02', 'repaid-in-kind', 350, 'Paid his phone bill'],
  ['2025-02-14', 'borrowed-in-kind', 640, 'He bought a boat battery for me'],
  ['2025-12-24', 'forgiven', 1000, 'A Christmas present'],
  ['2026-09-30', 'repaid', 1500, ''],
])

/** A made-up loan to a friend who means to repay 500.00 a month from June and has fallen behind. */
const TO_PETRA: InformalLoan = {
  id: fixedId(INFORMAL_LOAN_RECORDS, 40),
  name: 'To Petra',
  counterparty: 'Petra',
  direction: 'owed-to-you',
  openingBalance: euros(6000),
  start: day('2026-05-15'),
  note: '',
  expected: { monthly: euros(500), from: day('2026-06-01'), day: 1 },
}

/** Made-up small loans to a friend, borrowed twice and settled in June. */
const SMALL_LOANS: InformalLoan = {
  id: fixedId(INFORMAL_LOAN_RECORDS, 50),
  name: 'Small loans',
  counterparty: 'Luka',
  direction: 'owed-to-you',
  openingBalance: euros(0),
  start: day('2026-02-01'),
  note: '',
  expected: null,
}

const OWED_TO_YOU_MOVEMENTS: readonly Movement[] = [
  ...movementsOf(TO_PETRA, 41, [
    ['2026-07-03', 'repaid', 500, ''],
    ['2026-08-02', 'repaid', 500, ''],
    ['2026-10-05', 'repaid-in-kind', 500, 'Paid for the ferry tickets'],
  ]),
  ...movementsOf(SMALL_LOANS, 51, [
    ['2026-02-01', 'borrowed', 300, 'Boat fuel'],
    ['2026-03-10', 'borrowed', 200, ''],
    ['2026-06-24', 'repaid', 500, ''],
  ]),
]

/**
 * Three made-up scenarios of the home loan, an extra payment inside the subsidy's payback window, a
 * regular one and a move to another bank after the last fixed-rate instalment, and three made-up offers, one fixed
 * with a printed EKS, one fixed for five years and variable after with an extra payment for a lower instalment, and one
 * repaid in equal principal.
 */
const NEXT_SPRING: LoanScenario = { id: fixedId(LOAN_SCENARIO_RECORDS, 20), name: '€5,000 next spring', start: { kind: 'loan', loan: HOME_LOAN.id } }
const EVERY_MONTH: LoanScenario = { id: fixedId(LOAN_SCENARIO_RECORDS, 21), name: '€150 every month', start: { kind: 'loan', loan: HOME_LOAN.id } }
const MOVE: LoanScenario = { id: fixedId(LOAN_SCENARIO_RECORDS, 22), name: 'Move to Jadran Bank', start: { kind: 'loan', loan: HOME_LOAN.id } }

const JADRAN: LoanScenario = {
  id: fixedId(LOAN_SCENARIO_RECORDS, 23),
  name: 'Jadran Bank offer',
  start: {
    kind: 'offer',
    terms: {
      lender: 'Jadran Bank',
      principal: euros(140_000),
      drawdown: day('2026-12-01'),
      firstInstalment: day('2027-01-01'),
      instalments: 300,
      interimInterest: null,
      subsidy: null,
      repayment: 'annuity',
      costs: { upfront: euros(800), monthly: euros(0), yearly: euros(35) },
      bankEks: rate('3.09'),
    },
  },
}

const COASTAL: LoanScenario = {
  id: fixedId(LOAN_SCENARIO_RECORDS, 24),
  name: 'Coastal Bank offer',
  start: {
    kind: 'offer',
    terms: {
      lender: 'Coastal Bank',
      principal: euros(140_000),
      drawdown: day('2026-12-10'),
      firstInstalment: day('2027-01-10'),
      instalments: 360,
      interimInterest: { amount: euros(373.33), date: day('2027-01-10') },
      subsidy: null,
      repayment: 'annuity',
      costs: { upfront: euros(0), monthly: euros(2), yearly: euros(0) },
      bankEks: null,
    },
  },
}

const LIGHTHOUSE: LoanScenario = {
  id: fixedId(LOAN_SCENARIO_RECORDS, 32),
  name: 'Lighthouse Bank offer',
  start: {
    kind: 'offer',
    terms: {
      lender: 'Lighthouse Bank',
      principal: euros(100_000),
      drawdown: day('2026-12-15'),
      firstInstalment: day('2027-01-15'),
      instalments: 120,
      interimInterest: null,
      subsidy: null,
      repayment: 'equal-principal',
      costs: { upfront: euros(0), monthly: euros(0), yearly: euros(0) },
      bankEks: null,
    },
  },
}

function changeOf(place: number, scenario: LoanScenario, change: LoanChange): ScenarioChange {
  return { ...change, id: fixedId(SCENARIO_CHANGE_RECORDS, place), scenario: scenario.id }
}

const SCENARIO_CHANGES: readonly ScenarioChange[] = [
  changeOf(25, NEXT_SPRING, { kind: 'extra-payment', date: day('2027-04-20'), amount: euros(5000), effect: 'shorter-term' }),
  changeOf(26, EVERY_MONTH, { kind: 'regular-extra-payment', from: day('2027-01-20'), every: 'month', until: null, amount: euros(150), effect: 'shorter-term' }),
  changeOf(27, MOVE, {
    kind: 'move',
    on: day('2028-03-20'),
    lender: 'Jadran Bank',
    rate: rate('2.9'),
    rateType: 'fixed',
    instalments: 240,
    costs: { upfront: euros(1500), monthly: euros(0), yearly: euros(0) },
  }),
  changeOf(28, JADRAN, { kind: 'rate-change', from: day('2027-01-01'), rate: rate('2.95'), rateType: 'fixed' }),
  changeOf(29, COASTAL, { kind: 'rate-change', from: day('2027-01-10'), rate: rate('3.2'), rateType: 'fixed' }),
  changeOf(30, COASTAL, { kind: 'rate-change', from: day('2032-01-10'), rate: rate('3.6'), rateType: 'variable' }),
  changeOf(34, COASTAL, { kind: 'extra-payment', date: day('2029-06-10'), amount: euros(10_000), effect: 'lower-instalment' }),
  changeOf(33, LIGHTHOUSE, { kind: 'rate-change', from: day('2027-01-15'), rate: rate('4'), rateType: 'fixed' }),
]

function stored<R>(kind: RecordKind<R>, records: readonly R[]): WorkbookDocument['records'] {
  const codec = codecOfLoansKind(kind)
  return { [kind.name]: records.map((record) => codec.fieldsOf(record)) }
}

/** A made-up car loan over five years at a fixed rate, which ends long before the home loan. */
const CAR_LOAN: BankLoan = {
  id: recordIdOf(BANK_LOAN_RECORDS, FAKE_CAR_LOAN),
  name: 'Car loan',
  lender: 'Example Bank',
  principal: euros(24_000),
  drawdown: day('2024-09-02'),
  firstInstalment: day('2024-10-05'),
  instalments: 60,
  interimInterest: null,
  subsidy: null,
  repayment: 'annuity',
  note: 'Made up for the fake build.',
}

const CAR_RATE_PERIODS: readonly RatePeriod[] = [{ id: fixedId(RATE_PERIOD_RECORDS, 31), loan: CAR_LOAN.id, from: day('2024-10-05'), rate: rate('5.49'), rateType: 'fixed', note: '' }]

/**
 * A made-up flat loan of 100,000.00 at a fixed 4% over ten years, repaid in equal principal, with a subsidy of
 * 150.00 on its first 24 instalments.
 */
const FLAT_LOAN: BankLoan = {
  id: fixedId(BANK_LOAN_RECORDS, 70),
  name: 'Flat loan',
  lender: 'Example Bank',
  principal: euros(100_000),
  drawdown: day('2025-02-05'),
  firstInstalment: day('2025-03-05'),
  instalments: 120,
  interimInterest: null,
  subsidy: { monthly: euros(150), firstInstalment: 1, instalments: 24, payer: 'APN' },
  repayment: 'equal-principal',
  note: 'Made up for the fake build.',
}

const FLAT_RATE_PERIODS: readonly RatePeriod[] = [{ id: fixedId(RATE_PERIOD_RECORDS, 71), loan: FLAT_LOAN.id, from: day('2025-03-05'), rate: rate('4'), rateType: 'fixed', note: '' }]

/** A made-up renovation loan of 15,000.00 at a fixed 6.2% over seven years. */
const RENOVATION_LOAN: BankLoan = {
  id: fixedId(BANK_LOAN_RECORDS, 80),
  name: 'Renovation loan',
  lender: 'Example Bank',
  principal: euros(15_000),
  drawdown: day('2025-09-01'),
  firstInstalment: day('2025-10-01'),
  instalments: 84,
  interimInterest: null,
  subsidy: null,
  repayment: 'annuity',
  note: 'Made up for the fake build.',
}

const RENOVATION_RATE_PERIODS: readonly RatePeriod[] = [{ id: fixedId(RATE_PERIOD_RECORDS, 81), loan: RENOVATION_LOAN.id, from: day('2025-10-01'), rate: rate('6.2'), rateType: 'fixed', note: '' }]

/** A made-up loan from a friend you mean to repay 250.00 a month from August, two instalments repaid and the third missed. */
const FROM_DORA: InformalLoan = {
  id: fixedId(INFORMAL_LOAN_RECORDS, 60),
  name: 'From Dora',
  counterparty: 'Dora',
  direction: 'you-owe',
  openingBalance: euros(4000),
  start: day('2026-07-10'),
  note: '',
  expected: { monthly: euros(250), from: day('2026-08-01'), day: 15 },
}

const DORA_MOVEMENTS: readonly Movement[] = movementsOf(FROM_DORA, 61, [
  ['2026-08-14', 'repaid', 250, ''],
  ['2026-09-20', 'repaid', 250, ''],
])

/** A made-up loan from a relative, repaid 250.00 a month for ten years with a dinner paid for her each December, 6,000.00 still owed. */
const FROM_ANA: InformalLoan = {
  id: recordIdOf(INFORMAL_LOAN_RECORDS, FAKE_LONG_LOAN),
  name: 'From Ana',
  counterparty: 'Ana',
  direction: 'you-owe',
  openingBalance: euros(36_000),
  start: day('2016-10-01'),
  note: '',
  expected: null,
}

const ANA_MOVEMENTS: readonly Movement[] = movementsOf(
  FROM_ANA,
  101,
  Array.from({ length: 120 }, (_, index): readonly [string, Movement['kind'], number, string] => {
    const monthsSince2016 = 10 + index
    const date = `${2016 + Math.floor(monthsSince2016 / 12)}-${String((monthsSince2016 % 12) + 1).padStart(2, '0')}-05`
    return monthsSince2016 % 12 === 11 ? [date, 'repaid-in-kind', 250, 'Paid for the family dinner'] : [date, 'repaid', 250, '']
  }),
)

/**
 * The fake build's made-up Loans files:`sample` with a bank loan and three informal loans, one you owe, one owed
 * to you whose borrower is behind on the expected plan and one owed to you and settled, `one-loan` with the bank
 * loan alone, `house-and-car` with the home loan, a car loan and an informal loan you owe and are behind on, each
 * with the same scenarios and offers, `equal-principal` with one equal principal bank loan and nothing else, and `lending`
 * with no bank loan and the informal loans to Petra, to Luka and from Dora, so you are owed more than you owe.
 * `co-owned` is `one-loan` with the home loan taken out with someone else, half of it yours from its drawdown.
 * `four-loans` holds the home, car, flat and renovation loans and nothing else, so the Overview stacks a fourth band.
 * `long-loan` holds the loan from Ana alone, whose 120 movements are more than a list renders whole.
 */
export const FAKE_LOANS_SETS = ['sample', 'one-loan', 'house-and-car', 'equal-principal', 'lending', 'co-owned', 'four-loans', 'long-loan'] as const

export type FakeLoansSet = (typeof FAKE_LOANS_SETS)[number]

/** The Loans file of the set, which the fake build keeps on the fake Drive. Every figure in it is made up, and its scenarios and offers are never counted as loans. */
export function fakeLoansDocument(savedAt: string, set: FakeLoansSet = 'sample'): WorkbookDocument {
  if (set === 'equal-principal') {
    return { ...emptyLoansDocument(savedAt), records: { ...stored(BANK_LOAN_RECORDS, [FLAT_LOAN]), ...stored(RATE_PERIOD_RECORDS, FLAT_RATE_PERIODS) } }
  }
  if (set === 'four-loans') {
    return {
      ...emptyLoansDocument(savedAt),
      records: {
        ...stored(BANK_LOAN_RECORDS, [HOME_LOAN, CAR_LOAN, FLAT_LOAN, RENOVATION_LOAN]),
        ...stored(RATE_PERIOD_RECORDS, [...RATE_PERIODS, ...CAR_RATE_PERIODS, ...FLAT_RATE_PERIODS, ...RENOVATION_RATE_PERIODS]),
        ...stored(EXTRA_PAYMENT_RECORDS, EXTRA_PAYMENTS),
        ...stored(LATE_INSTALMENT_RECORDS, LATE_INSTALMENTS),
      },
    }
  }
  if (set === 'co-owned') {
    const alone = fakeLoansDocument(savedAt, 'one-loan')
    return { ...alone, records: { ...alone.records, ...stored(BANK_LOAN_RECORDS, [{ ...HOME_LOAN, share: percentFromWhole(50) }]) } }
  }
  if (set === 'lending') {
    return {
      ...emptyLoansDocument(savedAt),
      records: { ...stored(INFORMAL_LOAN_RECORDS, [TO_PETRA, SMALL_LOANS, FROM_DORA]), ...stored(MOVEMENT_RECORDS, [...OWED_TO_YOU_MOVEMENTS, ...DORA_MOVEMENTS]) },
    }
  }
  if (set === 'long-loan') {
    return { ...emptyLoansDocument(savedAt), records: { ...stored(INFORMAL_LOAN_RECORDS, [FROM_ANA]), ...stored(MOVEMENT_RECORDS, ANA_MOVEMENTS) } }
  }
  const withCar = set === 'house-and-car'
  const informalLoans = set === 'sample' ? [FROM_MARKO, TO_PETRA, SMALL_LOANS] : withCar ? [FROM_DORA] : []
  const movements = set === 'sample' ? [...MOVEMENTS, ...OWED_TO_YOU_MOVEMENTS] : withCar ? DORA_MOVEMENTS : []
  return {
    ...emptyLoansDocument(savedAt),
    records: {
      ...stored(BANK_LOAN_RECORDS, withCar ? [HOME_LOAN, CAR_LOAN] : [HOME_LOAN]),
      ...stored(RATE_PERIOD_RECORDS, withCar ? [...RATE_PERIODS, ...CAR_RATE_PERIODS] : RATE_PERIODS),
      ...stored(EXTRA_PAYMENT_RECORDS, EXTRA_PAYMENTS),
      ...stored(LATE_INSTALMENT_RECORDS, [...LATE_INSTALMENTS, overruledLate(savedAt)]),
      ...stored(INFORMAL_LOAN_RECORDS, informalLoans),
      ...stored(MOVEMENT_RECORDS, movements),
      ...stored(LOAN_SCENARIO_RECORDS, [NEXT_SPRING, EVERY_MONTH, MOVE, JADRAN, COASTAL, LIGHTHOUSE]),
      ...stored(SCENARIO_CHANGE_RECORDS, SCENARIO_CHANGES),
    },
  }
}

/** `house-and-car` with the car loan named as the home loan is, so Net worth's debt ring holds two slices of one name, each of which opens its own loan. */
export function fakeTwinNamedLoansDocument(savedAt: string): WorkbookDocument {
  const houseAndCar = fakeLoansDocument(savedAt, 'house-and-car')
  return { ...houseAndCar, records: { ...houseAndCar.records, ...stored(BANK_LOAN_RECORDS, [HOME_LOAN, { ...CAR_LOAN, name: HOME_LOAN.name }]) } }
}
