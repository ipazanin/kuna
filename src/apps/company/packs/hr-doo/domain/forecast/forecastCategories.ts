import { displayName } from '../../../../workbook/domain/displayName'
import { PLAN_KEYWORDS } from './plan'
import type { PlanLine } from './plan'
import type { Category } from '../../../../workbook/domain/workbook'
import type { HrDooWorkbook } from '../hrDooPart'
import { addMonths, monthKey, monthNumber, monthsFrom } from '../../../../../../shared/calendar/monthKey'
import type { MonthKey } from '../../../../../../shared/calendar/monthKey'
import { monthLabel } from '../../../../../../shared/calendar/monthLabel'
import { ZERO, negateMoney, sumMoney } from '../../../../../../shared/money/money'
import type { Money } from '../../../../../../shared/money/money'
import type { TracedFigure } from '../../ruleset/tracedFigure'
import { accrualBookings, bookingFigure, countsInProfit, isCounted } from '../accrual/accrualBookings'
import type { CountedBooking } from '../accrual/accrualBookings'
import { arrearsCutOff, bookingsAfterCutOff } from '../accrual/closedYear'
import { costLineOf, incomeLineOf } from '../accrual/categoryLines'
import { PACK_ROLES, isOneOffCost, isOwnerPayCost } from '../packRoles'
import { rulesOf, tracedFigure } from '../payroll/payrollArithmetic'
import type { RuleSource } from '../payroll/payrollArithmetic'
import { ARREARS_AVERAGED_MONTHS, AVERAGED_MONTHS, forecastLine } from './forecastLines'
import type { CategoryForecast, ForecastCalendar } from './forecastLines'
import type { ForecastNames } from './forecastNames'

/** The owner pay categories' months the scenarios take over, from the month after this one. */
export interface OwnerPayHandover {
  readonly lastActual: MonthKey | null
}

/**
 * Every category the accrual view counts in profit that the year or its averaging window touches,
 * or the plan names. With a handover, the owner pay categories stop at its last actual month and
 * the scenarios' lines take the later months.
 */
export function categoryForecasts(
  known: HrDooWorkbook,
  year: number,
  calendar: ForecastCalendar,
  plan: readonly PlanLine[],
  handover: OwnerPayHandover | null,
  shares: ReadonlyMap<string, MonthShares>,
  names: ForecastNames,
): CategoryForecast[] {
  const plannedFigure = (item: string, month: MonthKey, label: string, sign: 1 | -1): TracedFigure | null => {
    const row = planRow(plan, item, month)
    if (row === null) {
      return null
    }
    return tracedFigure(names.planned(label, monthLabel(month), row.note), sign === 1 ? row.amount : negateMoney(row.amount), 'plan', [])
  }
  const earliestRelevant = calendar.lastComplete === null ? monthKey(year, 1) : minMonth(monthKey(year, 1), addMonths(calendar.lastComplete, -AVERAGED_MONTHS))
  const relevantMonths = monthsFrom(earliestRelevant, monthKey(year, 12))
  const relevant = (category: Category) =>
    countsInProfit(category) &&
    (relevantMonths.some((month) => shares.has(shareKey(category.slug, month))) || (!isPlanKeyword(category.slug) && plan.some((line) => line.kind === 'amount' && line.item === category.slug)))
  return known.categories.filter(relevant).map((category): CategoryForecast => {
    const label = displayName(category.slug, category.label)
    const actual = (month: MonthKey) => monthFigure(names.inMonth(label, monthLabel(month)), shares.get(shareKey(category.slug, month)) ?? [])
    const arrears = category.roles.includes(PACK_ROLES.arrears)
    const handedOver = handover !== null && isOwnerPayCost(category)
    const fromPlan = (month: MonthKey) => (isPlanKeyword(category.slug) ? null : plannedFigure(category.slug, month, label, category.bucket === 'income' ? 1 : -1))
    const lastActual = handedOver ? handover.lastActual : categoryLastActual(category, calendar, shares)
    const forecast = forecastLine(
      calendar,
      {
        label,
        basis: 'ledger',
        lastActual,
        actual,
        planned: (month) => (handedOver && (lastActual === null || month > lastActual) ? tracedFigure(names.setByScenario(label, monthLabel(month)), ZERO, 'plan', []) : fromPlan(month)),
        paidAhead: (month) => (category.roles.includes(PACK_ROLES.prepaidAnnual) && shares.has(shareKey(category.slug, month)) ? actual(month) : null),
        comparison: fromPlan,
        averagedMonths: arrears ? ARREARS_AVERAGED_MONTHS : AVERAGED_MONTHS,
        oneOff: isOneOffCost(category),
      },
      names,
    )
    return { category, line: category.bucket === 'income' ? incomeLineOf(category, year, known.yearEndLines) : costLineOf(category, year, known.yearEndLines), forecast }
  })
}

export type MonthShares = readonly { readonly entry: CountedBooking; readonly amount: Money }[]

export function categoryShares(known: HrDooWorkbook, year: number, rules: RuleSource): ReadonlyMap<string, MonthShares> {
  const byPolicy = accrualBookings(known, rules)
  const bookings = bookingsAfterCutOff(byPolicy, arrearsCutOff(byPolicy, year, known.yearEndLines, known.categories))
  return sharesByCategoryMonth(bookings.filter(isCounted))
}

/** A category's last month the ledger settles: the last complete month, or the one before for a cost paid in arrears whose payment is not in yet. */
function categoryLastActual(category: Category, calendar: ForecastCalendar, shares: ReadonlyMap<string, MonthShares>): MonthKey | null {
  if (calendar.lastComplete === null) {
    return null
  }
  const arrearsNotYetPaid = category.roles.includes(PACK_ROLES.arrears) && !shares.has(shareKey(category.slug, calendar.lastComplete))
  return arrearsNotYetPaid ? addMonths(calendar.lastComplete, -1) : calendar.lastComplete
}

/** The earliest last actual month of the owner pay categories, so no month counts both the ledger's pay and a scenario's. */
export function ownerPayLastActual(known: HrDooWorkbook, calendar: ForecastCalendar, shares: ReadonlyMap<string, MonthShares>): MonthKey | null {
  const months = known.categories
    .filter((category) => isOwnerPayCost(category) && countsInProfit(category))
    .map((category) => categoryLastActual(category, calendar, shares))
    .filter((month): month is MonthKey => month !== null)
    .sort()
  return months[0] ?? calendar.lastComplete
}

function shareKey(slug: string, month: MonthKey): string {
  return `${slug} ${month}`
}

/** Counted bookings by category and the month they count in, keyed by `shareKey`. */
function sharesByCategoryMonth(counted: readonly CountedBooking[]): ReadonlyMap<string, MonthShares> {
  const byKey = new Map<string, { readonly entry: CountedBooking; readonly amount: Money }[]>()
  for (const entry of counted) {
    for (const share of entry.shares) {
      const key = shareKey(entry.category.slug, share.month)
      byKey.set(key, [...(byKey.get(key) ?? []), { entry, amount: share.amount }])
    }
  }
  return byKey
}

function monthFigure(label: string, shares: MonthShares): TracedFigure {
  const steps = shares.map(({ entry, amount }) => bookingFigure(entry, amount))
  return tracedFigure(label, sumMoney(steps.map((step) => step.amount)), 'ledger', rulesOf(shares.map(({ entry }) => entry.vat.cost)), steps)
}

type AmountPlanLine = Extract<PlanLine, { readonly kind: 'amount' }>

/** The plan row for an item in a month: the month's own row, else the row for every month of the year. */
function planRow(plan: readonly PlanLine[], item: string, month: MonthKey): AmountPlanLine | null {
  const rows = plan.filter((line): line is AmountPlanLine => line.kind === 'amount' && line.item === item)
  return rows.find((line) => line.month === monthNumber(month)) ?? rows.find((line) => line.month === null) ?? null
}

export function isPlanKeyword(item: string): boolean {
  return (PLAN_KEYWORDS as readonly string[]).includes(item)
}

export function minMonth(first: MonthKey, second: MonthKey): MonthKey {
  return first < second ? first : second
}
