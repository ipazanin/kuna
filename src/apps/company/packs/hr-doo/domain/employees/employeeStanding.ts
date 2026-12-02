import type { MonthKey } from '../../../../../../shared/calendar/monthKey'
import { normaliseIban } from '../../../../../../shared/text/fold'
import type { OwnerAdvance, Transaction } from '../../../../workbook/domain/workbook'
import { ledgerWindowOf } from '../../../../workbook/domain/workbook'
import type { HrDooWorkbook } from '../hrDooPart'
import { peoplePay } from '../salaries/salaryFigures'
import type { PersonPay } from '../salaries/salaryFigures'
import type { SalaryReconciliation } from '../salaries/salaryReconciliation'
import type { TripFile } from '../trips/tripReading'
import type { Employee } from './employees'

/** What one employee was paid on one payday. */
export interface EmployeePay {
  readonly payday: MonthKey
  /** The month still running, whose payroll may not be paid yet. */
  readonly unpaid: boolean
  readonly pay: PersonPay
}

/** One employee over every month: their pay by payday, their travel orders, the bank rows to their accounts and, for the director, the costs they paid privately. */
export interface EmployeeStanding {
  readonly employee: Employee
  /** Newest first. */
  readonly pay: readonly EmployeePay[]
  /** The travel orders they went on, newest issued first. */
  readonly trips: readonly TripFile[]
  /** The bank rows, or their parts, paid to one of their accounts, newest first. */
  readonly payments: readonly Transaction[]
  /** The costs the owner paid privately, which only the director's row stands for, newest first. */
  readonly advances: readonly OwnerAdvance[]
}

/** The standing of the employee the short name names, read from the books as booked, or null when the employees tab keeps no such employee. */
export function employeeStanding(workbook: HrDooWorkbook, reconciliation: SalaryReconciliation, slug: string): EmployeeStanding | null {
  const employee = workbook.employees.find((candidate) => candidate.slug === slug)
  if (employee === undefined) return null
  const partMonth = ledgerWindowOf(workbook.transactions)?.partMonth ?? null
  const pay = reconciliation.paydays.flatMap((payday): EmployeePay[] => {
    const own = peoplePay(payday).people.find((person) => person.employee.slug === slug)
    return own === undefined ? [] : [{ payday: payday.payday, unpaid: payday.payday === partMonth, pay: own.pay }]
  })
  const ibans = new Set(employee.ibans)
  const newestFirst = (one: { readonly date: string }, other: { readonly date: string }) => other.date.localeCompare(one.date)
  return {
    employee,
    pay: pay.reverse(),
    trips: workbook.trips.filter((file) => file.trip.traveller === slug).sort((one, other) => other.trip.issued.localeCompare(one.trip.issued)),
    payments: workbook.transactions.filter((row) => ibans.has(normaliseIban((row.split?.whole ?? row).counterpartyIban))).sort(newestFirst),
    advances: workbook.director?.slug === slug ? workbook.ownerAdvances.filter((advance) => advance.ownerPart === undefined).sort(newestFirst) : [],
  }
}
