import { BUCKET_COLOUR } from '../../../../workbook/domain/categoryColour'
import { displayName } from '../../../../workbook/domain/displayName'
import type { Asset } from '../assets/assets'
import type { PlanLine } from './plan'
import type { HrDooWorkbook } from '../hrDooPart'
import type { CivilDate } from '../../../../../../shared/calendar/civilDate'
import { firstDayOf, monthKey, monthOf } from '../../../../../../shared/calendar/monthKey'
import type { MonthKey } from '../../../../../../shared/calendar/monthKey'
import { monthLabel } from '../../../../../../shared/calendar/monthLabel'
import { ZERO, negateMoney, sumMoney } from '../../../../../../shared/money/money'
import { moneyAt, percentText } from '../../../../../../shared/money/percent'
import type { TracedFigure } from '../../ruleset/tracedFigure'
import { countsInProfit } from '../accrual/accrualBookings'
import { owedByOwnerOn } from '../dividend/owedByOwner'
import { PACK_ROLES, categoriesWithRole, isOwnerPayCost } from '../packRoles'
import { deducted, summed, tracedFigure } from '../payroll/payrollArithmetic'
import type { RuleSource } from '../payroll/payrollArithmetic'
import { salaryDropped } from '../scenarios/scenarioOutcome'
import type { Employee } from '../employees/employees'
import { scenarioPay } from '../scenarios/scenarioPay'
import { scenarioName } from '../scenarios/startingScenarios'
import { isPlanKeyword } from './forecastCategories'
import type { OwnerPayHandover } from './forecastCategories'
import { forecastLine } from './forecastLines'
import type { CategoryForecast, ForecastCalendar } from './forecastLines'
import type { ForecastNames } from './forecastNames'
import type { OwnerPayForecast, PlannedDividend, UnmodelledPlanLine } from './forecastYear'
import type { PlanGuard, PlannedOwnerPay, ownerPayPlan } from './planGuards'

/**
 * The company's side of the planned owner pay, month by month after the owner pay categories'
 * last actual month: the salary with health on top and the tax-free items within their caps, and
 * the rent. Paid in arrears when the owner pay categories are.
 */
export function ownerPayForecast(
  plan: PlannedOwnerPay,
  director: Employee,
  known: HrDooWorkbook,
  calendar: ForecastCalendar,
  handover: OwnerPayHandover,
  names: ForecastNames,
  rules: RuleSource,
): OwnerPayForecast {
  const pay = scenarioPay(plan.scenario, director, rules)
  const arrears = known.categories.some((category) => isOwnerPayCost(category) && category.roles.includes(PACK_ROLES.arrears))
  const named = scenarioName(plan.scenario)
  const lineOf = (slug: string, label: string, line: CategoryForecast['line'], monthly: (month: MonthKey) => TracedFigure): CategoryForecast => ({
    category: { slug, label, family: 'owner-pay', bucket: 'owner-pay', colour: BUCKET_COLOUR, roles: arrears ? [PACK_ROLES.arrears] : [], vat: 'none', ownerShare: null },
    line,
    forecast: forecastLine(
      calendar,
      {
        label,
        basis: 'plan',
        lastActual: handover.lastActual,
        actual: (month) => tracedFigure(names.onOwnerPayCategories(label, monthLabel(month)), ZERO, 'plan', []),
        planned: (month) => deducted(monthly(month)),
        paidAhead: () => null,
      },
      names,
    ),
  })
  const salary = lineOf('owner-pay-scenario-salary', names.salaryFrom(named), 'personnel-costs', (month) => {
    const paid = pay.payroll.find((entry) => entry.workedMonth === month)
    return paid === undefined
      ? tracedFigure(names.salaryNone(named, monthLabel(month)), ZERO, 'plan', [])
      : summed(names.salaryIn(named, monthLabel(month)), [paid.employerCost, paid.nontaxablePayments], 'plan')
  })
  const rent = lineOf('owner-pay-scenario-rent', names.rentFrom(named), 'material-costs', (month) =>
    summed(
      names.rentIn(named, monthLabel(month)),
      pay.rent.filter((part) => part.month === month).map((part) => part.rent),
      'plan',
    ),
  )
  return { plan, pay, lines: pay.rent.length === 0 ? [salary] : [salary, rent], lastActual: handover.lastActual, salaryDropped: salaryDropped(pay.schedule, known.grants) }
}

/** Purchases on the plan tab in months the ledger has not reached, as asset rows bought and put in use on their day. */
export function plannedAssetsOf(lines: readonly PlanLine[], calendar: ForecastCalendar, names: ForecastNames): Asset[] {
  return lines.flatMap((line): Asset[] =>
    line.kind !== 'purchase' || (calendar.lastComplete !== null && monthOf(line.date) <= calendar.lastComplete)
      ? []
      : [
          {
            name: names.plannedPurchase(line.note),
            bought: line.date,
            inUse: line.date,
            costNet: line.amount,
            group: line.group,
            doubledRate: false,
            disposed: null,
            fundedBy: '',
            ledgerReference: '',
            rowId: null,
            note: line.note,
            id: line.id,
          },
        ],
  )
}

/**
 * The plan's dividend in a month the ledger has not settled: the tax withheld at payout, and the
 * net set off against what the owner owes on the day of the forecast before any of it is paid out.
 * In the running month it is only what the plan has beyond the profit the ledger has paid out so far.
 */
export function plannedDividendOf(plan: readonly PlanLine[], calendar: ForecastCalendar, known: HrDooWorkbook, asOf: CivilDate, names: ForecastNames, rules: RuleSource): PlannedDividend | null {
  const line = plan.find((candidate) => candidate.kind === 'amount' && candidate.item === 'dividend' && candidate.month !== null)
  if (line === undefined || line.kind !== 'amount' || line.month === null) {
    return null
  }
  const month = monthKey(line.year, line.month)
  if (calendar.lastComplete !== null && month <= calendar.lastComplete) {
    return null
  }
  const planned = tracedFigure(names.dividendPlanned(monthLabel(month), line.note), line.amount, 'plan', [])
  const slugs = categoriesWithRole(known.categories, PACK_ROLES.profitDistribution)
  const paidSoFar = negateMoney(sumMoney(known.transactions.filter((row) => slugs.includes(row.category) && monthOf(row.date) === month).map((row) => row.amount)))
  const gross = paidSoFar === 0 ? planned : summed(names.dividendToPay(monthLabel(month)), [planned, deducted(tracedFigure(names.paidSoFar(monthLabel(month)), paidSoFar, 'ledger', []))], 'plan')
  if (gross.amount <= 0) {
    return null
  }
  const taxRule = rules('hr.pit.dividend', firstDayOf(month))
  const tax = tracedFigure(names.dividendTax(percentText(taxRule.value.rate.basisPoints)), moneyAt(gross.amount, taxRule.value.rate.basisPoints), 'plan', [taxRule.citation], [gross])
  const net = summed(names.dividendNet, [gross, deducted(tax)], 'plan')
  const owed = owedByOwnerOn(known, asOf, names)
  const setOff = tracedFigure(names.setOff, net.amount < owed.amount ? net.amount : owed.amount, 'plan', [], [net, owed])
  return { line, month, gross, tax, setOff, cashOut: summed(names.cashOut, [tax, net, deducted(setOff)], 'plan') }
}

export function unmodelled(
  plan: readonly PlanLine[],
  guards: readonly PlanGuard[],
  ownerPayChoice: ReturnType<typeof ownerPayPlan>,
  ownerPay: OwnerPayForecast | null,
  known: HrDooWorkbook,
  calendar: ForecastCalendar,
): UnmodelledPlanLine[] {
  const settled = (month: MonthKey) => calendar.lastComplete !== null && month <= calendar.lastComplete
  return plan.flatMap((line): UnmodelledPlanLine[] => {
    if (line.kind === 'owner-pay-scenario') {
      if (ownerPayChoice.kind === 'refused') {
        return [{ line, guards: ownerPayChoice.guards }]
      }
      return ownerPay === null ? [{ line, reason: { kind: 'needs-director' } }] : []
    }
    const guard = guards.find((candidate) => candidate.ids.includes(line.id))
    if (guard !== undefined) {
      return [{ line, guards: [guard] }]
    }
    if (line.kind === 'purchase') {
      if (settled(monthOf(line.date))) {
        return [{ line, reason: { kind: 'purchase-settled' } }]
      }
      return []
    }
    if (line.item === 'dividend') {
      return line.month !== null && settled(monthKey(line.year, line.month)) ? [{ line, reason: { kind: 'dividend-settled' } }] : []
    }
    const category = known.categories.find((candidate) => candidate.slug === line.item)
    if (!isPlanKeyword(line.item) && category !== undefined) {
      if (category.roles.includes(PACK_ROLES.revenue)) {
        return [{ line, reason: { kind: 'revenue-elsewhere' } }]
      }
      if (!countsInProfit(category)) {
        return [{ line, reason: { kind: 'taken-out-of-profit', category: displayName(category.slug, category.label) } }]
      }
      if (ownerPay !== null && isOwnerPayCost(category)) {
        return [{ line, reason: { kind: 'set-by-scenario' } }]
      }
    }
    return []
  })
}
