import type { OwnerPayScenario, ScenarioComponent } from './ownerPayScenarios'
import type { RecordId } from '../../../../../../shared/storage/domain/recordId'
import { addDays } from '../../../../../../shared/calendar/civilDate'
import type { CivilDate } from '../../../../../../shared/calendar/civilDate'
import { monthOf } from '../../../../../../shared/calendar/monthKey'
import type { MonthKey } from '../../../../../../shared/calendar/monthKey'
import { ruleValue } from '../../ruleset/ruleset'
import type { RuleSource } from '../payroll/payrollArithmetic'
import { componentsOf, scenarioSchedule, spanOf } from './scenarioSchedule'
import type { ScenarioSchedule } from './scenarioSchedule'
import { overlapOf } from '../../../../../../shared/calendar/dateRange'
import type { DateRange } from '../../../../../../shared/calendar/dateRange'

/** The components that hold one value on any day, so two rows of one of them may not share a day. */
const ONE_A_DAY = ['salary_gross', 'director_basis', 'rent_monthly'] as const

export type OneADayComponent = (typeof ONE_A_DAY)[number]

/** Why a scenario cannot be worked out as its rows stand, and which rows. */
export type ScenarioGuard = { readonly ids: readonly RecordId[] } & (
  | { readonly kind: 'same-day'; readonly first: ScenarioComponent; readonly second: ScenarioComponent; readonly component: OneADayComponent; readonly day: CivilDate }
  | { readonly kind: 'two-salaries'; readonly first: ScenarioComponent; readonly second: ScenarioComponent; readonly month: MonthKey }
  | { readonly kind: 'dividends'; readonly count: number }
  | { readonly kind: 'employee-without-salary'; readonly basis: ScenarioComponent; readonly day: CivilDate }
  | { readonly kind: 'basis-with-salary'; readonly basis: ScenarioComponent; readonly day: CivilDate; readonly salary: ScenarioComponent }
  /** A tax-free item the ruleset does not list for the year or caps by another period, with the items it caps by the year. */
  | { readonly kind: 'item-not-listed'; readonly item: string; readonly year: number; readonly yearly: readonly string[] }
  | { readonly kind: 'item-no-yearly-cap'; readonly item: string; readonly yearly: readonly string[] }
  | { readonly kind: 'no-salary-month'; readonly item: string; readonly month: MonthKey }
)

/** The cap period a scenario's yearly amount of a tax-free item can be checked against. */
const YEARLY = 'year'

/**
 * What stops a scenario from being worked out: two rows giving one component on the same day, two
 * salaries in one month, more than one dividend, an insurance basis that contradicts the salary,
 * and a tax-free item the ruleset does not cap by the year or that falls in a month with no salary.
 */
export function scenarioGuards(scenario: OwnerPayScenario, rules: RuleSource = ruleValue): readonly ScenarioGuard[] {
  const { year } = scenario
  const schedule = scenarioSchedule(scenario)
  const guards: ScenarioGuard[] = []

  for (const kind of ONE_A_DAY) {
    const rows: readonly ScenarioComponent[] = componentsOf(scenario, kind)
    rows.forEach((first, index) => {
      for (const second of rows.slice(index + 1)) {
        const shared = overlapOf(spanOf(first, year), spanOf(second, year))
        if (shared !== null) {
          guards.push({ ids: [first.id, second.id], kind: 'same-day', first, second, component: kind, day: shared.from })
        }
      }
    })
  }

  const salaries = componentsOf(scenario, 'salary_gross')
  salaries.forEach((first, index) => {
    for (const second of salaries.slice(index + 1)) {
      const month = sharedMonth(spanOf(first, year), spanOf(second, year))
      if (month !== null && overlapOf(spanOf(first, year), spanOf(second, year)) === null) {
        guards.push({ ids: [first.id, second.id], kind: 'two-salaries', first, second, month })
      }
    }
  })

  const dividends = componentsOf(scenario, 'dividend')
  if (dividends.length > 1) {
    guards.push({ ids: dividends.map((dividend) => dividend.id), kind: 'dividends', count: dividends.length })
  }

  for (const basis of componentsOf(scenario, 'director_basis')) {
    const span = spanOf(basis, year)
    if (basis.basis === 'employee') {
      const day = firstDay(span, (candidate) => schedule.salaryOn(candidate) === null)
      if (day !== null) {
        guards.push({ ids: [basis.id], kind: 'employee-without-salary', basis, day })
      }
      continue
    }
    const day = firstDay(span, (candidate) => schedule.salaryOn(candidate) !== null)
    const salary = day === null ? null : schedule.salaryOn(day)
    if (day !== null && salary !== null) {
      guards.push({ ids: [basis.id, salary.id], kind: 'basis-with-salary', basis, day, salary })
    }
  }

  guards.push(...nontaxableGuards(schedule, rules))
  return guards
}

function nontaxableGuards(schedule: ScenarioSchedule, rules: RuleSource): ScenarioGuard[] {
  return schedule.nontaxable.flatMap(({ item, month, paidOn }): ScenarioGuard[] => {
    const caps = rules('hr.pit.nontaxable-caps', paidOn).value.caps.rows
    const yearly = [...new Set(caps.filter((row) => row.period.text === YEARLY).map((row) => row.payment.text))]
    const capRow = caps.find((row) => row.payment.text === item.item)
    if (capRow === undefined) {
      return [{ ids: [item.id], kind: 'item-not-listed', item: item.item, year: schedule.year, yearly }]
    }
    if (capRow.period.text !== YEARLY) {
      return [{ ids: [item.id], kind: 'item-no-yearly-cap', item: item.item, yearly }]
    }
    if (!schedule.salaryMonths.some((salary) => salary.month === month)) {
      return [{ ids: [item.id], kind: 'no-salary-month', item: item.item, month }]
    }
    return []
  })
}

/** The first month two spans both touch, or null. */
function sharedMonth(first: DateRange, second: DateRange): MonthKey | null {
  const from = monthOf(first.from) > monthOf(second.from) ? monthOf(first.from) : monthOf(second.from)
  const to = monthOf(first.to) < monthOf(second.to) ? monthOf(first.to) : monthOf(second.to)
  return from <= to ? from : null
}

function firstDay(span: DateRange, holds: (day: CivilDate) => boolean): CivilDate | null {
  for (let day = span.from; day <= span.to; day = addDays(day, 1)) {
    if (holds(day)) {
      return day
    }
  }
  return null
}
