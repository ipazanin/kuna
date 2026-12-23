import { counterpartyIdentity, counterpartyReadingOf } from '../../../../counterparties/domain/counterpartyIdentity'
import type { CounterpartyReading } from '../../../../counterparties/domain/counterpartyIdentity'
import { drillToTransactions, monthPeriod, rowDrill } from '../../../../filters/domain/drillTarget'
import { ledgerWindowOf } from '../../../../workbook/domain/workbook'
import type { Transaction } from '../../../../workbook/domain/workbook'
import { latestOf, weekdaysBetween, yearOf } from '../../../../../../shared/calendar/civilDate'
import type { CivilDate } from '../../../../../../shared/calendar/civilDate'
import { addMonths, firstDayOf, lastDayOf, monthOf, monthsFrom } from '../../../../../../shared/calendar/monthKey'
import type { MonthKey } from '../../../../../../shared/calendar/monthKey'
import { ZERO, negateMoney } from '../../../../../../shared/money/money'
import { normaliseIban } from '../../../../../../shared/text/fold'
import { ruleValue } from '../../ruleset/ruleset'
import type { TracedFigure } from '../../ruleset/tracedFigure'
import { withDrill } from '../accrual/accrualAdjustment'
import { weekdaysEmployed } from '../employees/employees'
import type { Employee } from '../employees/employees'
import type { HrDooWorkbook } from '../hrDooPart'
import { PACK_ROLES, payrollTaxCategories, taxFreePaymentOf } from '../packRoles'
import { capUnitOf, nontaxableUsage } from '../payroll/nontaxableUsage'
import type { NontaxablePaymentMade, NontaxableUsage } from '../payroll/nontaxableUsage'
import { summed, tracedFigure } from '../payroll/payrollArithmetic'
import type { RuleSource } from '../payroll/payrollArithmetic'
import { payrollMonth } from '../payroll/payrollMonth'
import type { PayrollMonth, PayrollWarning } from '../payroll/payrollMonth'
import { CONTRIBUTION_ACCOUNTS } from './contributionAccounts'
import { TRIP_ROW_LINKS, linkedPayment } from '../trips/tripBankRows'
import { tripCapOf } from '../trips/tripPayments'
import type { TripCap } from '../trips/tripPayments'
import type { Trip } from '../trips/trip'
import type { SettlementGap } from '../trips/tripSettlement'
import type { RateBook } from '../../../../../../shared/money/rateBook'
import { words } from '../words'

/** The lines of one employee's pay, named as `PayrollMonth` names them. */
export const EMPLOYEE_LINES = [
  'employerCost',
  'health',
  'gross',
  'pensionPillarOne',
  'pensionPillarTwo',
  'income',
  'personalAllowance',
  'taxableIncome',
  'incomeTax',
  'net',
  'paidToEmployee',
] as const satisfies readonly (keyof PayrollMonth)[]

export type EmployeeLine = (typeof EMPLOYEE_LINES)[number]

/** What the payroll of a payday pays beside the employees' own pay, each line to its own payee, for everyone paid that day together. */
export const CONTRIBUTION_LINES = ['pensionPillarOne', 'pensionPillarTwo', 'health', 'incomeTax'] as const satisfies readonly EmployeeLine[]

export type ContributionLine = (typeof CONTRIBUTION_LINES)[number]

/** One line as the app and the bank state it. */
export interface LineCheck<Line extends string> {
  readonly line: Line
  /** Null when the engine did not run, or cannot work the line out from the books. */
  readonly app: TracedFigure | null
  /** Null for a line the bank does not pay apart, or a payday the ledger has no rows for yet. */
  readonly bank: TracedFigure | null
  /** Whether the sources that state the line say the same to the cent. */
  readonly agrees: boolean
}

export type EngineRun = { readonly kind: 'run'; readonly month: PayrollMonth } | { readonly kind: 'not-run'; readonly reason: string }

/** One employee on one payday. */
export interface EmployeePayday {
  readonly employee: Employee
  readonly engine: EngineRun
  /** The bank column is filled for what was paid to the employee only. */
  readonly lines: readonly LineCheck<EmployeeLine>[]
}

/** Something a person has to resolve, since neither source wins over the other. */
export type SalaryProblem =
  | { readonly kind: 'line-differs'; readonly employee: Employee | null; readonly check: LineCheck<EmployeeLine> }
  | { readonly kind: 'engine-not-run'; readonly employee: Employee; readonly reason: string }
  | { readonly kind: 'no-account'; readonly employee: Employee }
  | { readonly kind: 'no-pay-rows'; readonly employee: Employee }
  | { readonly kind: 'pay-to-no-employee'; readonly paid: TracedFigure }
  | { readonly kind: 'over-cap'; readonly employee: Employee; readonly usage: NontaxableUsage }
  /** A row in a tax-free category whose cap counts days, kilometres or events, which a bank row does not state, so its cap is not checked. */
  | { readonly kind: 'needs-units'; readonly employee: Employee; readonly payment: string; readonly unit: string; readonly paid: TracedFigure }
  /** A per-diem row of a settled trip whose per diems wait, such as for the ECB rate of a per diem in dollars, so its cap is not checked yet. */
  | { readonly kind: 'trip-waits'; readonly employee: Employee; readonly payment: string; readonly trip: Trip; readonly gaps: readonly SettlementGap[]; readonly paid: TracedFigure }
  | { readonly kind: 'below-minimum-wage'; readonly employee: Employee; readonly warning: PayrollWarning }

/** The month the bank paid a payroll in, with each employee paid then and the contributions of them all. */
export interface SalaryPayday {
  readonly payday: MonthKey
  readonly employees: readonly EmployeePayday[]
  /** The bank column holds the rows to each line's payee, for everyone paid on the payday together. */
  readonly contributions: readonly LineCheck<ContributionLine>[]
  readonly problems: readonly SalaryProblem[]
}

/** One employee's tax-free payments of a year paid in rows of their own, against their caps. */
export interface EmployeeExtras {
  readonly employee: Employee
  readonly year: number
  readonly usage: readonly NontaxableUsage[]
}

export interface SalaryReconciliation {
  /** Oldest first. */
  readonly paydays: readonly SalaryPayday[]
  readonly extras: readonly EmployeeExtras[]
}

/** A bank row that pays an employee, as booked, and the part of it in a pay category. */
interface PayPart {
  readonly part: Transaction
  readonly whole: Transaction
  readonly employee: Employee | null
}

/**
 * The payroll engine and the bank, per payday month, employee and line. The bank column comes from
 * the ledger alone: what was paid to an employee is every row to one of their accounts with a part
 * in a `salary` or `tax-free:` category, as booked before any split, and each contribution is the
 * payroll tax rows to its payee, any other payee being the income tax. The engine runs each
 * employee on the agreed gross of their row, a director at least at the floor, for the month before
 * the payday, the month salaries are paid in arrears for.
 */
export function salaryReconciliation(workbook: HrDooWorkbook, rates: RateBook, rules: RuleSource = ruleValue): SalaryReconciliation {
  const window = ledgerWindowOf(workbook.transactions)
  if (window === null) {
    return { paydays: [], extras: [] }
  }
  const { employees, categories } = workbook
  const payCategories = categories.filter((category) => category.roles.includes(PACK_ROLES.salary) || taxFreePaymentOf(category) !== null).map((category) => category.slug)
  const taxCategories = payrollTaxCategories(categories)
  const counterpartyReading = counterpartyReadingOf(workbook)
  const byIban = new Map(employees.flatMap((employee) => employee.ibans.map((iban) => [iban, employee] as const)))
  const payParts: PayPart[] = workbook.transactions
    .filter((row) => payCategories.includes(row.category))
    .map((part) => {
      const whole = part.split?.whole ?? part
      return { part, whole, employee: byIban.get(normaliseIban(whole.counterpartyIban)) ?? null }
    })
  const taxRows = workbook.transactions.filter((row) => taxCategories.includes(row.category))
  const taxFree = new Map(
    categories.flatMap((category) => {
      const payment = taxFreePaymentOf(category)
      return payment === null ? [] : [[category.slug, payment] as const]
    }),
  )
  const settledTrips = new Map(
    workbook.trips.flatMap((file) =>
      file.trip.settledOn === null ? [] : TRIP_ROW_LINKS.flatMap((link) => linkedPayment(file.trip, link, workbook)?.row.rowId ?? []).map((rowId) => [rowId, file] as const),
    ),
  )
  const counted = new Set<string>()
  const taxFreeParts = payParts.flatMap((pay): TaxFreePart[] => {
    const payment = taxFree.get(pay.part.category)
    if (pay.employee === null || payment === undefined || pay.part.amount >= 0) return []
    const unit = capUnitOf(payment, pay.part.date, rules)
    const file = pay.whole.rowId === null ? undefined : settledTrips.get(pay.whole.rowId)
    if (file === undefined || file.trip.settledOn === null) return [{ ...pay, employee: pay.employee, payment, unit, paidOn: pay.part.date, cap: { kind: 'unlinked' } }]
    const key = `${file.trip.id} ${payment}`
    const cap = tripCapOf(file, payment, rules, rates)
    const first = !counted.has(key)
    counted.add(key)
    return [{ ...pay, employee: pay.employee, payment, unit, paidOn: file.trip.settledOn, cap: { ...(first ? cap : laterRowCap(cap)), trip: file.trip } }]
  })
  const extras = employees.flatMap((employee) => extrasOf(employee, taxFreeParts, rules))
  const unchecked = taxFreeParts.flatMap((pay) => {
    const problem = uncheckedProblem(pay)
    return problem === null ? [] : [{ payday: monthOf(pay.part.date), problem }]
  })
  const overCaps = extras.flatMap((extra) => extra.usage.filter((usage) => usage.excess.amount > 0).map((usage) => ({ payday: lastPaidMonth(usage), employee: extra.employee, usage })))
  const inLedger = (month: MonthKey) => window.firstMonth <= month && month <= window.partMonth
  const expected = (employee: Employee, payday: MonthKey) => window.firstCompleteMonth <= payday && payday <= window.lastCompleteMonth && weekdaysEmployed(employee, addMonths(payday, -1)) !== null

  const paydayMonths = [
    ...new Set([
      ...payParts.map((pay) => monthOf(pay.part.date)),
      ...taxRows.map((row) => monthOf(row.date)),
      ...employees.flatMap((employee) => monthsFrom(window.firstCompleteMonth, window.lastCompleteMonth).filter((payday) => expected(employee, payday))),
    ]),
  ]
    .filter(inLedger)
    .sort()

  const paydays = paydayMonths.map((payday): SalaryPayday => {
    const partsOfDay = payParts.filter((pay) => monthOf(pay.part.date) === payday)
    const people = employees.filter((employee) => expected(employee, payday) || partsOfDay.some((pay) => pay.employee === employee))
    const unpaid = payday === window.partMonth
    const problems: SalaryProblem[] = []
    const employeePaydays = people.map((employee): EmployeePayday => {
      const engine = engineRun(employee, payday, rules)
      const bank = paidTo(
        employee,
        partsOfDay.filter((pay) => pay.employee === employee),
        payCategories,
        payday,
        counterpartyReading,
      )
      if (engine.kind === 'not-run') problems.push({ kind: 'engine-not-run', employee, reason: engine.reason })
      else problems.push(...engine.month.warnings.map((warning): SalaryProblem => ({ kind: 'below-minimum-wage', employee, warning })))
      if (employee.ibans.length === 0) problems.push({ kind: 'no-account', employee })
      else if (bank === null && !unpaid) problems.push({ kind: 'no-pay-rows', employee })
      const lines = EMPLOYEE_LINES.map((line) => lineCheck(line, appLine(engine, line), line === 'paidToEmployee' ? bank : null))
      problems.push(...lines.filter((check) => !check.agrees).map((check): SalaryProblem => ({ kind: 'line-differs', employee, check })))
      return { employee, engine, lines }
    })
    const taxRowsOfDay = taxRows.filter((row) => monthOf(row.date) === payday)
    const employeeChecks = (line: ContributionLine) => employeePaydays.flatMap((entry) => entry.lines.filter((check) => check.line === line))
    const contributions = CONTRIBUTION_LINES.map((line) => {
      const app = everyStated(employeeChecks(line).map((check) => check.app))
      const bank = unpaid && taxRowsOfDay.length === 0 ? null : paidToPayee(line, taxRowsOfDay, taxCategories, payday, counterpartyReading)
      return lineCheck(line, app === null ? null : summedFigure(app), bank)
    })
    problems.push(...contributions.filter((check) => !check.agrees).map((check): SalaryProblem => ({ kind: 'line-differs', employee: null, check })))
    const strays = partsOfDay.filter((pay) => pay.employee === null)
    if (strays.length > 0) problems.push({ kind: 'pay-to-no-employee', paid: paidFigure(words.salaries.paidToNoEmployee, strays, payCategories, payday, counterpartyReading) })
    problems.push(...overCaps.filter((over) => over.payday === payday).map(({ employee, usage }): SalaryProblem => ({ kind: 'over-cap', employee, usage })))
    problems.push(...unchecked.filter((entry) => entry.payday === payday).map((entry) => entry.problem))
    return { payday, employees: employeePaydays, contributions, problems }
  })
  return { paydays, extras }
}

/** The engine on the row's agreed gross for the month before the payday. */
function engineRun(employee: Employee, payday: MonthKey, rules: RuleSource): EngineRun {
  const worked = addMonths(payday, -1)
  const days = weekdaysEmployed(employee, worked)
  if (!employee.director && employee.agreedGross === null) return { kind: 'not-run', reason: words.salaries.noAgreedGross }
  if (employee.residenceCity === '') return { kind: 'not-run', reason: words.salaries.noCity }
  if (days === null) return { kind: 'not-run', reason: words.salaries.notEmployed(worked) }
  const month = payrollMonth(
    {
      workedMonth: worked,
      paidOn: lastDayOf(payday),
      agreedMonthlyGross: employee.agreedGross ?? ZERO,
      daysWorked: days,
      workingDaysInMonth: weekdaysBetween(firstDayOf(worked), lastDayOf(worked)),
      nontaxablePayments: [],
      basis: 'assumption',
    },
    employee,
    rules,
  )
  return { kind: 'run', month }
}

/** The engine's line, null when it did not run, and for what was paid to the employee, since the books do not tell the engine what was paid beside the salary. */
function appLine(engine: EngineRun, line: EmployeeLine): TracedFigure | null {
  return engine.kind === 'not-run' || line === 'paidToEmployee' ? null : engine.month[line]
}

/** What the bank paid to the employee, or null when no row reached them. */
function paidTo(employee: Employee, parts: readonly PayPart[], payCategories: readonly string[], payday: MonthKey, counterpartyReading: CounterpartyReading): TracedFigure | null {
  return parts.length === 0 ? null : paidFigure(words.salaries.paidTo(employee.name === '' ? employee.slug : employee.name), parts, payCategories, payday, counterpartyReading)
}

/** The rows as booked, each once however many of its parts are pay. */
function paidFigure(label: string, parts: readonly PayPart[], payCategories: readonly string[], payday: MonthKey, counterpartyReading: CounterpartyReading): TracedFigure {
  const wholes = [...new Map(parts.map((pay) => [pay.whole.id, pay.whole] as const)).values()]
  const steps = wholes.map((row) => withDrill({ ...tracedFigure(words.salaries.paidOn, negateMoney(row.amount), 'ledger', []), on: row.date }, rowDrill(row)))
  const counterparties = [...new Set(wholes.map((row) => counterpartyIdentity(row, counterpartyReading).key))]
  return withDrill(summed(label, steps, 'ledger'), drillToTransactions({ period: monthPeriod(payday), categories: [...payCategories], counterparties }))
}

const PAYEE_LINES: readonly (readonly [ContributionLine, string])[] = [
  ['pensionPillarOne', CONTRIBUTION_ACCOUNTS.pensionPillarOne],
  ['pensionPillarTwo', CONTRIBUTION_ACCOUNTS.pensionPillarTwo],
  ['health', CONTRIBUTION_ACCOUNTS.health],
]

const CONTRIBUTION_LABELS: Readonly<Record<ContributionLine, string>> = {
  pensionPillarOne: words.salaries.payees.pensionPillarOne,
  pensionPillarTwo: words.salaries.payees.pensionPillarTwo,
  health: words.salaries.payees.health,
  incomeTax: words.salaries.payees.incomeTax,
}

function contributionLineOf(row: Transaction): ContributionLine {
  const iban = normaliseIban(row.counterpartyIban)
  return PAYEE_LINES.find(([, account]) => account === iban)?.[0] ?? 'incomeTax'
}

function paidToPayee(line: ContributionLine, rows: readonly Transaction[], taxCategories: readonly string[], payday: MonthKey, counterpartyReading: CounterpartyReading): TracedFigure {
  const own = rows.filter((row) => contributionLineOf(row) === line)
  const steps = own.map((row) => withDrill({ ...tracedFigure(words.salaries.paidOn, negateMoney(row.amount), 'ledger', []), on: row.date }, rowDrill(row)))
  const counterparties = [...new Set(own.map((row) => counterpartyIdentity(row, counterpartyReading).key))]
  return withDrill(summed(CONTRIBUTION_LABELS[line], steps, 'ledger'), drillToTransactions({ period: monthPeriod(payday), categories: [...taxCategories], counterparties }))
}

/** Every value, or null when any is missing. With no one paid there is none, which sums to nothing. */
function everyStated<Value>(values: readonly (Value | null)[]): Value[] | null {
  const stated = values.flatMap((value) => (value === null ? [] : [value]))
  return stated.length < values.length ? null : stated
}

/** One employee's figure, or the sum of everyone's with each a step. */
function summedFigure(figures: readonly TracedFigure[]): TracedFigure {
  const [only] = figures
  return figures.length === 1 && only !== undefined ? only : summed(only?.label ?? words.salaries.sum, figures, only?.basis ?? 'ledger')
}

function lineCheck<Line extends string>(line: Line, app: TracedFigure | null, bank: TracedFigure | null): LineCheck<Line> {
  return { line, app, bank, agrees: app === null || bank === null || app.amount === bank.amount }
}

/** What caps a tax-free part: nothing it states when no settled trip links it, or what the trip that links it gives. */
type PartCap = { readonly kind: 'unlinked' } | (TripCap & { readonly trip: Trip })

/**
 * A part paid to an employee in a `tax-free:` category, with what caps it. A part of a row a settled trip links counts on the day
 * the trip was settled, and takes the trip's per diems or kilometres once per trip and payment.
 */
interface TaxFreePart extends PayPart {
  readonly employee: Employee
  readonly payment: string
  readonly unit: string | null
  readonly paidOn: CivilDate
  readonly cap: PartCap
}

/** A trip caps a payment once, so a later row of the same trip and payment adds to what was paid and nothing to the cap. */
function laterRowCap(cap: TripCap): TripCap {
  return cap.kind === 'per-diems' ? { kind: 'per-diems', lines: [] } : cap.kind === 'units' ? { kind: 'units', units: 0 } : cap
}

/** Whether the part counts against its cap: a part a trip caps, or one whose cap needs no count. */
function counts(pay: TaxFreePart): boolean {
  return pay.cap.kind === 'unlinked' ? pay.unit === null : pay.cap.kind !== 'waits'
}

/** The employee's payments in `tax-free:` categories, by year, against the caps, leaving out a part whose cap cannot be counted yet. */
function extrasOf(employee: Employee, parts: readonly TaxFreePart[], rules: RuleSource): EmployeeExtras[] {
  const made: NontaxablePaymentMade[] = parts
    .filter((pay) => pay.employee === employee && counts(pay))
    .map((pay) => ({
      payment: pay.payment,
      paidOn: pay.paidOn,
      amount: negateMoney(pay.part.amount),
      ...(pay.cap.kind === 'units' ? { units: pay.cap.units } : pay.cap.kind === 'per-diems' ? { perDiems: pay.cap.lines } : {}),
    }))
  const years = [...new Set(made.map((payment) => yearOf(payment.paidOn)))].sort()
  return years.map((year) => ({ employee, year, usage: nontaxableUsage(made, year, 'ledger', rules) }))
}

/** Why a part's cap is not checked: a count no bank row states, or a trip whose per diems wait. Null for a part that counts. */
function uncheckedProblem(pay: TaxFreePart): SalaryProblem | null {
  if (counts(pay)) return null
  const paid = withDrill({ ...tracedFigure(words.salaries.paidOn, negateMoney(pay.part.amount), 'ledger', []), on: pay.part.date }, rowDrill(pay.whole))
  if (pay.cap.kind === 'waits') return { kind: 'trip-waits', employee: pay.employee, payment: pay.payment, trip: pay.cap.trip, gaps: pay.cap.gaps, paid }
  return { kind: 'needs-units', employee: pay.employee, payment: pay.payment, unit: pay.unit ?? '', paid }
}

/** The month of the last payment that a cap's period counts. */
function lastPaidMonth(usage: NontaxableUsage): MonthKey | null {
  const last = latestOf(usage.paid.steps.flatMap((step) => step.on ?? []))
  return last === null ? null : monthOf(last)
}
