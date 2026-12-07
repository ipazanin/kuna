import { describe, expect, it } from 'vitest'

import type { OwnerPayScenario, ScenarioComponent } from '../src/apps/company/packs/hr-doo/domain/scenarios/ownerPayScenarios'
import { scenarioGuards } from '../src/apps/company/packs/hr-doo/domain/scenarios/scenarioGuards'
import type { ScenarioGuard } from '../src/apps/company/packs/hr-doo/domain/scenarios/scenarioGuards'
import { scenarioGuardInWords } from '../src/apps/company/packs/hr-doo/application/guardWords'
import { civil, euros } from './fixtures/ledger'
import { recordIdOf } from '../src/shared/storage/domain/recordId'
import { SCENARIO_RECORDS } from '../src/apps/company/packs/hr-doo/domain/hrDooKinds'

type Row = ScenarioComponent extends infer Each ? (Each extends ScenarioComponent ? Omit<Each, 'id' | 'from' | 'to'> & { from?: string; to?: string } : never) : never

function guardsOf(rows: readonly Row[], year = 2027): readonly ScenarioGuard[] {
  const components = rows.map(
    (row, index) =>
      ({ ...row, from: row.from === undefined ? null : civil(row.from), to: row.to === undefined ? null : civil(row.to), id: recordIdOf(SCENARIO_RECORDS, `row-${index + 2}`) }) as ScenarioComponent,
  )
  const scenario: OwnerPayScenario = { slug: 'mix', label: '', year, components }
  return scenarioGuards(scenario)
}

function reasons(rows: readonly Row[], year = 2027): string[] {
  return guardsOf(rows, year).map((guard) => scenarioGuardInWords(guard, 'en'))
}

function row(number: number) {
  return recordIdOf(SCENARIO_RECORDS, `row-${number}`)
}

const FLOOR: Row = { component: 'salary_gross', gross: 'floor' }

describe('scenarioGuards', () => {
  it('passes the starting scenarios as the app writes them', () => {
    expect(
      guardsOf([
        { ...FLOOR, to: '2027-06-04' },
        { component: 'director_basis', basis: 'board-only', from: '2027-06-05' },
        { component: 'dividend', amount: 'max' },
      ]),
    ).toEqual([])
    expect(guardsOf([FLOOR, { component: 'nontaxable', item: 'occasional-gift', amount: euros(700) }, { component: 'rent_monthly', amount: euros(250) }])).toEqual([])
  })

  it('refuses two rows of one component on the same day', () => {
    const salaries: readonly Row[] = [FLOOR, { component: 'salary_gross', gross: euros(2000), from: '2027-07-01' }]
    expect(guardsOf(salaries)).toMatchObject([{ ids: [row(2), row(3)], kind: 'same-day', component: 'salary_gross', day: '2027-07-01', first: { gross: 'floor' }, second: { gross: euros(2000) } }])
    expect(reasons(salaries)).toEqual(['The floor salary and the salary of €2,000.00 from 1 Jul 2027 both set the salary on 1 Jul 2027.'])
    const rents: readonly Row[] = [
      { component: 'rent_monthly', amount: euros(250), to: '2027-03-31' },
      { component: 'rent_monthly', amount: euros(300), from: '2027-03-31' },
    ]
    expect(guardsOf(rents)).toMatchObject([{ kind: 'same-day', component: 'rent_monthly', day: '2027-03-31' }])
    expect(reasons(rents)).toEqual(['The rent of €250.00 to 31 Mar 2027 and the rent of €300.00 from 31 Mar 2027 both set the rent on 31 Mar 2027.'])
  })

  it('refuses two salaries in one month', () => {
    const rows: readonly Row[] = [
      { ...FLOOR, to: '2027-06-15' },
      { component: 'salary_gross', gross: euros(2000), from: '2027-06-16' },
    ]
    expect(guardsOf(rows)).toMatchObject([{ ids: [row(2), row(3)], kind: 'two-salaries', month: '2027-06' }])
    expect(reasons(rows)).toEqual(['The floor salary to 15 Jun 2027 and the salary of €2,000.00 from 16 Jun 2027 both pay a salary in Jun 2027. A salary can change only from the first of a month.'])
  })

  it('refuses a second dividend', () => {
    const rows: readonly Row[] = [FLOOR, { component: 'dividend', amount: 'max' }, { component: 'dividend', amount: euros(1000) }]
    expect(guardsOf(rows)).toEqual([{ ids: [row(3), row(4)], kind: 'dividends', count: 2 }])
    expect(reasons(rows)).toEqual(["The scenario sets 2 dividends. A scenario pays one, out of the year's profit."])
  })

  it('refuses an insurance basis the salary contradicts', () => {
    const boardOnly: readonly Row[] = [FLOOR, { component: 'director_basis', basis: 'board-only', from: '2027-11-01' }]
    expect(guardsOf(boardOnly)).toMatchObject([{ ids: [row(3), row(2)], kind: 'basis-with-salary', day: '2027-11-01', basis: { basis: 'board-only' }, salary: { gross: 'floor' } }])
    expect(reasons(boardOnly)).toEqual(['The board-only director basis from 1 Nov 2027 holds on 1 Nov 2027, a day the floor salary pays. A director paid a salary is insured as an employee.'])
    const employee: readonly Row[] = [
      { ...FLOOR, to: '2027-06-30' },
      { component: 'director_basis', basis: 'employee' },
    ]
    expect(guardsOf(employee)).toMatchObject([{ ids: [row(3)], kind: 'employee-without-salary', day: '2027-07-01', basis: { basis: 'employee' } }])
    expect(reasons(employee)).toEqual(['The employee director basis makes the director an employee on 1 Jul 2027, a day no salary row covers. Add the salary, or end the row earlier.'])
  })

  it('refuses a tax-free item the ruleset does not cap by the year', () => {
    const yearlyItems = ['results-bonus', 'occasional-gift', 'child-gift', 'holiday-services', 'meal-allowance-flat', 'meals-on-invoices', 'supplementary-health-insurance']
    const yearly = `Use one with a yearly cap: ${yearlyItems.join(', ')}.`
    const gifts: readonly Row[] = [FLOOR, { component: 'nontaxable', item: 'gifts', amount: euros(700) }]
    expect(guardsOf(gifts)).toEqual([{ ids: [row(3)], kind: 'item-not-listed', item: 'gifts', year: 2027, yearly: yearlyItems }])
    expect(reasons(gifts)).toEqual([`The item gifts is not a tax-free payment the ruleset lists for 2027. ${yearly}`])
    const separate: readonly Row[] = [FLOOR, { component: 'nontaxable', item: 'work-at-separate-place', amount: euros(500) }]
    expect(guardsOf(separate)).toEqual([{ ids: [row(3)], kind: 'item-no-yearly-cap', item: 'work-at-separate-place', yearly: yearlyItems }])
    expect(reasons(separate)).toEqual([`The item work-at-separate-place has no yearly cap to check a year's amount against. ${yearly}`])
    expect(reasons([FLOOR, { component: 'nontaxable', item: 'living-apart-from-family', amount: euros(300) }])).toEqual([
      `The item living-apart-from-family has no yearly cap to check a year's amount against. ${yearly}`,
    ])
  })

  it('refuses a tax-free item paid in a month with no salary', () => {
    const rows: readonly Row[] = [
      { ...FLOOR, to: '2027-06-30' },
      { component: 'nontaxable', item: 'occasional-gift', amount: euros(700), from: '2027-12-01' },
    ]
    expect(guardsOf(rows)).toEqual([{ ids: [row(3)], kind: 'no-salary-month', item: 'occasional-gift', month: '2027-12' }])
    expect(reasons(rows)).toEqual(['The item occasional-gift is paid in Dec 2027, a month with no salary. A tax-free payment goes only to an employee.'])
  })

  it('words a guard in Croatian', () => {
    expect(guardsOf([FLOOR, { component: 'dividend', amount: 'max' }, { component: 'dividend', amount: euros(1000) }]).map((guard) => scenarioGuardInWords(guard, 'hr'))).toEqual([
      'Scenarij postavlja dividende: 2. Scenarij isplaćuje jednu, iz dobiti godine.',
    ])
  })
})
