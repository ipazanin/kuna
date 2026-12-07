import type { Language } from '../../../../../shared/text/language'
import type { PlanGuard } from '../domain/forecast/planGuards'
import { en as forecastEn, hr as forecastHr } from '../domain/forecast/words'
import type { ScenarioComponent } from '../domain/scenarios/ownerPayScenarios'
import type { ScenarioGuard } from '../domain/scenarios/scenarioGuards'
import { en as scenarioEn, hr as scenarioHr } from '../domain/scenarios/words'

type ScenarioWords = typeof scenarioEn

function componentIn(said: ScenarioWords['component'], component: ScenarioComponent): string {
  const days = said.days(component.from, component.to)
  switch (component.component) {
    case 'salary_gross':
      return component.gross === 'floor' ? said.floorSalary(days) : said.salary(component.gross, days)
    case 'director_basis':
      return said.basis(component.basis, days)
    case 'rent_monthly':
      return said.rent(component.amount, days)
    case 'dividend':
      return component.amount === 'max' ? said.largestDividend : said.dividend(component.amount)
    case 'nontaxable':
      return said.item(component.item, days)
  }
}

function scenarioGuardIn(said: ScenarioWords, guard: ScenarioGuard): string {
  const named = (component: ScenarioComponent) => componentIn(said.component, component)
  switch (guard.kind) {
    case 'same-day':
      return said.guards.sameDay(named(guard.first), named(guard.second), guard.component, guard.day)
    case 'two-salaries':
      return said.guards.twoSalaries(named(guard.first), named(guard.second), guard.month)
    case 'dividends':
      return said.guards.dividends(guard.count)
    case 'employee-without-salary':
      return said.guards.employeeWithoutSalary(named(guard.basis), guard.day)
    case 'basis-with-salary':
      return said.guards.basisWithSalary(named(guard.basis), guard.day, named(guard.salary))
    case 'item-not-listed':
      return said.guards.item(guard.item, said.guards.notListed(guard.year), guard.yearly)
    case 'item-no-yearly-cap':
      return said.guards.item(guard.item, said.guards.noYearlyCap, guard.yearly)
    case 'no-salary-month':
      return said.guards.noSalaryMonth(guard.item, guard.month)
  }
}

function planGuardIn(said: typeof forecastEn.guards, scenarioSaid: ScenarioWords, guard: PlanGuard): string {
  switch (guard.kind) {
    case 'one-dividend':
      return said.oneDividend(guard.year, guard.months)
    case 'switches-once':
      return said.switchesOnce(guard.year, guard.days)
    case 'switch-on-new-year':
      return said.switchOnNewYear(guard.scenario, guard.year)
    case 'no-opening':
      return said.noOpening(guard.scenario, guard.day, guard.year)
    case 'not-on-tab':
      return said.notOnTab(guard.year, guard.scenario)
    case 'other-year':
      return said.otherYear(guard.year, guard.scenario, guard.scenarioYear)
    case 'scenario-stopped':
      return said.stopped(guard.year, scenarioGuardIn(scenarioSaid, guard.guard))
  }
}

/** A scenario row as a guard, a dialog and a chat card name it, such as "the salary of €3,000.00 from 1 Jul 2027", in the language given. */
export function componentInWords(component: ScenarioComponent, saidIn: Language): string {
  return componentIn((saidIn === 'hr' ? scenarioHr : scenarioEn).component, component)
}

/** Why a scenario cannot be worked out, in the language given. */
export function scenarioGuardInWords(guard: ScenarioGuard, saidIn: Language): string {
  return scenarioGuardIn(saidIn === 'hr' ? scenarioHr : scenarioEn, guard)
}

/** Why rows of the plan tab cannot be planned with, in the language given. */
export function planGuardInWords(guard: PlanGuard, saidIn: Language): string {
  return saidIn === 'hr' ? planGuardIn(forecastHr.guards, scenarioHr, guard) : planGuardIn(forecastEn.guards, scenarioEn, guard)
}
