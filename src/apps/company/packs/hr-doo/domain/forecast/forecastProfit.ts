import { negateMoney, subtractMoney, sumMoney } from '../../../../../../shared/money/money'
import type { TracedFigure } from '../../ruleset/tracedFigure'
import { COST_LINES, INCOME_LINES } from '../accrual/categoryLines'
import type { CostLine } from '../accrual/categoryLines'
import { carDepreciationAllowed, depreciationAboveAllowed } from '../assets/assetBooks'
import type { DepreciationSchedule } from '../assets/depreciationSchedule'
import { donationsOfYear, lossesCarriedInto } from '../cit/taxBase'
import type { TaxBaseInput } from '../cit/taxBase'
import { relatedPartyInterest } from '../ownerLoanInterest'
import { PACK_ROLES, categoriesWithRole } from '../packRoles'
import type { PackRole } from '../packRoles'
import { rulesOf, summed, tracedFigure } from '../payroll/payrollArithmetic'
import type { ScheduledLines } from './forecastEngines'
import { addedUpLine } from './forecastLines'
import type { CategoryForecast, ForecastCalendar, ForecastLine, ForecastPlLine, LinePart } from './forecastLines'
import type { ForecastContext } from './forecastYear'

/** What the year's profit and loss lines are built from. */
export interface ProfitSources {
  readonly calendar: ForecastCalendar
  readonly revenue: ForecastLine
  readonly categories: readonly CategoryForecast[]
  readonly scheduled: ScheduledLines
  /** The asset books' schedules, which the car and depreciation lines of the tax base read. */
  readonly schedules: readonly DepreciationSchedule[]
}

/** The year's profit and loss lines, the profit before tax they add up to and the tax base input built from them. */
export interface ForecastProfit {
  readonly lines: readonly ForecastPlLine[]
  readonly costLines: readonly ForecastPlLine[]
  readonly profitBeforeTax: ForecastLine
  readonly taxBaseInput: TaxBaseInput
}

/** Sales, other and financial income and the cost lines of the year, with the profit before tax and what the PD build-up starts from. */
export function forecastProfit(context: ForecastContext, sources: ProfitSources): ForecastProfit {
  const { known, year, registered, names, rules } = context
  const { calendar, revenue, categories, scheduled, schedules } = sources
  const partsOn = (line: ForecastPlLine['line']): LinePart[] =>
    categories.filter((entry) => entry.line === line).map((entry) => ({ line: entry.forecast, sign: INCOME_LINES.some((income) => income === line) ? 1 : -1 }))
  const otherIncomeParts: LinePart[] = [{ line: scheduled.grantRelease, sign: 1 }, ...partsOn('other-operating-income')]
  const otherIncome = addedUpLine(calendar, names.otherIncome, otherIncomeParts, names)
  const financialIncomeParts = partsOn('financial-income')
  const financialIncome = addedUpLine(calendar, names.financialIncome, financialIncomeParts, names)
  const fromEngines: Partial<Record<CostLine, readonly ForecastLine[]>> = {
    depreciation: [scheduled.depreciation],
    'material-costs': [scheduled.smallInventory],
    'impairment-provisions-other': [scheduled.disposals],
  }
  const costLines = COST_LINES.map((line): ForecastPlLine => {
    const parts = [...partsOn(line), ...(fromEngines[line] ?? []).map((part): LinePart => ({ line: part, sign: 1 }))]
    return { line, forecast: addedUpLine(calendar, names.costLines[line], parts, names), parts }
  })
  const lines: ForecastPlLine[] = [
    { line: 'sales', forecast: revenue, parts: [{ line: revenue, sign: 1 }] },
    { line: 'other-operating-income', forecast: otherIncome, parts: otherIncomeParts },
    { line: 'financial-income', forecast: financialIncome, parts: financialIncomeParts },
    ...costLines,
  ]
  const profitBeforeTax = addedUpLine(
    calendar,
    names.profitBeforeTax,
    [{ line: revenue, sign: 1 }, { line: otherIncome, sign: 1 }, { line: financialIncome, sign: 1 }, ...costLines.map((entry): LinePart => ({ line: entry.forecast, sign: -1 }))],
    names,
  )

  const revenueTotal = summed(names.revenue, [revenue.total, otherIncome.total, financialIncome.total], 'ledger')
  const expenses = summed(
    names.expenses,
    costLines.map((entry) => entry.forecast.total),
    'ledger',
  )
  const costOfRole = (role: PackRole, label: string): TracedFigure => {
    const slugs = categoriesWithRole(known.categories, role)
    const figures = categories.filter((entry) => slugs.includes(entry.category.slug)).map((entry) => entry.forecast.total)
    return tracedFigure(label, negateMoney(sumMoney(figures.map((figure) => figure.amount))), 'ledger', rulesOf(figures), figures)
  }
  const costOfUsedRole = (role: PackRole, label: string): TracedFigure | null => (categoriesWithRole(known.categories, role).length === 0 ? null : costOfRole(role, label))
  const donations = costOfUsedRole(PACK_ROLES.donation, names.donations)
  const listedSponsorships = costOfUsedRole(PACK_ROLES.listedSponsorship, names.listedSponsorships)
  const lossesBroughtForward = lossesCarriedInto(year, known.yearEndLines, rules)
  const taxBaseInput: TaxBaseInput = {
    year,
    revenue: tracedFigure(names.pdRevenue, revenueTotal.amount, 'ledger', revenueTotal.rules, [revenueTotal]),
    expenses: tracedFigure(names.pdExpenses, expenses.amount, 'ledger', expenses.rules, [expenses]),
    representation: costOfRole(PACK_ROLES.representation, names.representation),
    personalTransport: costOfRole(PACK_ROLES.personalTransport, names.personalTransport),
    carDepreciationAllowed: carDepreciationAllowed(schedules, year),
    nonDeductible: costOfRole(PACK_ROLES.nonDeductible, names.neverAllowed),
    ...(donations === null ? {} : { donations: donationsOfYear(donations, year, registered, known.yearEndLines, (before) => context.forecastOf(before).taxBase.revenue) }),
    ...(listedSponsorships === null ? {} : { listedSponsorships }),
    depreciationAboveAllowed: depreciationAboveAllowed(schedules, year),
    relatedPartyInterestShortfall: relatedPartyInterest(known, year, subtractMoney(revenueTotal.amount, expenses.amount), lossesBroughtForward, rules),
    lossesBroughtForward,
  }
  return { lines, costLines, profitBeforeTax, taxBaseInput }
}
