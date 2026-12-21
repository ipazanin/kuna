import { expectedInvoices } from '../../../../billingPlan/domain/expectedInvoices'
import { drillToTransactions } from '../../../../filters/domain/drillTarget'
import type { Asset } from '../assets/assets'
import type { PlanLine } from './plan'
import { ledgerWindowOf } from '../../../../workbook/domain/workbook'
import type { Category } from '../../../../workbook/domain/workbook'
import type { HrDooWorkbook } from '../hrDooPart'
import { yearOf } from '../../../../../../shared/calendar/civilDate'
import type { CivilDate } from '../../../../../../shared/calendar/civilDate'
import { monthKey, monthOf, monthsFrom, yearOfMonth } from '../../../../../../shared/calendar/monthKey'
import type { MonthKey } from '../../../../../../shared/calendar/monthKey'
import { monthLabel, monthRangeLabel } from '../../../../../../shared/calendar/monthLabel'
import { ZERO, divideMoney, negateMoney, subtractMoney, sumMoney } from '../../../../../../shared/money/money'
import { ruleValue } from '../../ruleset/ruleset'
import type { TracedFigure } from '../../ruleset/tracedFigure'
import { withDrill } from '../accrual/accrualAdjustment'
import { vatPosition } from '../accrual/accrualBalanceSheet'
import { accrualBookings } from '../accrual/accrualBookings'
import { arrearsCutOff, bookingsAfterCutOff } from '../accrual/closedYear'
import { COST_LINES, INCOME_LINES } from '../accrual/categoryLines'
import type { CostLine } from '../accrual/categoryLines'
import { revenueByDelivery } from '../accrual/revenueByDelivery'
import type { DeliveredRevenue, UninvoicedMonth } from '../accrual/revenueByDelivery'
import { assetBooks, carDepreciationAllowed, depreciationAboveAllowed } from '../assets/assetBooks'
import { assetCostsOf } from '../assets/assetRegister'
import { taxPeriodOf } from '../cit/citLiability'
import type { CitLiability, TaxPeriod } from '../cit/citLiability'
import type { CitObligation, CitSchedule } from '../cit/citSchedule'
import type { MatchedCitObligation } from '../cit/matchCitPayments'
import { donationsOfYear, lossesCarriedInto, taxBase } from '../cit/taxBase'
import type { TaxBase, TaxBaseInput } from '../cit/taxBase'
import { relatedPartyInterest } from '../ownerLoanInterest'
import { PACK_ROLES, categoriesWithRole } from '../packRoles'
import type { PackRole } from '../packRoles'
import { deducted, rulesOf, summed, tracedFigure } from '../payroll/payrollArithmetic'
import type { RuleSource } from '../payroll/payrollArithmetic'
import type { ScenarioWarning } from '../scenarios/scenarioOutcome'
import { payrollDirector } from '../employees/employees'
import type { ScenarioPay } from '../scenarios/scenarioPay'
import { categoryForecasts, categoryShares, minMonth, ownerPayLastActual } from './forecastCategories'
import type { OwnerPayHandover } from './forecastCategories'
import { cashProjection, paymentLagOf } from './forecastCash'
import type { CashMonth, CashProjection, DividendCash, PaymentLag } from './forecastCash'
import { citOf, scheduledLines } from './forecastEngines'
import { addedUpLine, forecastLine, monthOfLine } from './forecastLines'
import type { CategoryForecast, ForecastCalendar, ForecastLine, ForecastPlLine, LinePart } from './forecastLines'
import { ownerPayForecast, plannedAssetsOf, plannedDividendOf, unmodelled } from './forecastPlanned'
import { billedPlan, deliveredBy, expectedRevenue } from './forecastRevenue'
import { ownerPayPlan, planGuards } from './planGuards'
import type { PlanGuard, PlannedOwnerPay } from './planGuards'
import type { ForecastNames } from './forecastNames'

/** The corporate tax of the forecast year: what its schedule expects, what the bank rows paid, and what it leaves to the next year. */
export interface CitForecast {
  /** The year's own schedule: the balance due of the year before and the year's advances, matched to the bank rows. */
  readonly obligations: readonly MatchedCitObligation[]
  /** Every obligation from the first tax period to the year's own schedule, matched to the bank rows, by due date. */
  readonly history: readonly MatchedCitObligation[]
  readonly advancesPaid: TracedFigure
  readonly advancesToCome: TracedFigure
  /** The year after's schedule, on the year's return from the year-end tab when it holds one, else on the forecast liability. */
  readonly nextYear: CitSchedule
  /** The balance the year's return leaves to pay, on its filing deadline. Null when nothing is left. */
  readonly balanceDue: CitObligation | null
  /** The first advance at the year's own monthly amount. Null when the liability sets none. */
  readonly newAdvance: CitObligation | null
  /** Payments on corporate tax categories no obligation took, and refunds, which read negative. */
  readonly unmatched: readonly TracedFigure[]
}

/** A plan row the forecast does not count, with why: the plan guards that stop it, or a reason of the forecast's own. */
export type UnmodelledPlanLine = { readonly line: PlanLine } & ({ readonly guards: readonly PlanGuard[] } | { readonly reason: UnmodelledReason })

/** Why the forecast leaves out a plan row that no guard stops. `category` is the name of a category taken out of profit and loss. */
export type UnmodelledReason =
  | { readonly kind: 'needs-director' }
  | { readonly kind: 'purchase-settled' }
  | { readonly kind: 'dividend-settled' }
  | { readonly kind: 'revenue-elsewhere' }
  | { readonly kind: 'taken-out-of-profit'; readonly category: string }
  | { readonly kind: 'set-by-scenario' }

/** The owner pay a plan's scenarios set for the months the ledger has not settled, in place of the owner pay categories. */
export interface OwnerPayForecast {
  readonly plan: PlannedOwnerPay
  readonly pay: ScenarioPay
  /** The salary with its health contribution and the tax-free items, then the rent when the scenarios pay any. */
  readonly lines: readonly CategoryForecast[]
  /** The owner pay categories' last month the ledger settles. Later months follow the scenarios. */
  readonly lastActual: MonthKey | null
  /** Each grant whose employment condition the planned pay breaks, with the first day without a salary. */
  readonly salaryDropped: readonly SalaryDropped[]
}

export type SalaryDropped = Extract<ScenarioWarning, { readonly kind: 'salary-dropped' }>

/** The plan's dividend of the year, in a month the ledger has not reached. */
export interface PlannedDividend {
  readonly line: PlanLine
  readonly month: MonthKey
  readonly gross: TracedFigure
  readonly tax: TracedFigure
  /** What of the net settles what the owner owes the company on the day of the forecast. */
  readonly setOff: TracedFigure
  readonly cashOut: TracedFigure
}

/** How long cash at the year end lasts at the costs of the year's last three months, as Overview counts runway. */
export interface ForecastRunway {
  /** Null when those months cost nothing. */
  readonly months: number | null
  readonly cash: TracedFigure
  readonly monthlyCost: TracedFigure
}

export interface YearForecast {
  readonly year: number
  /** Ledger rows, owner advances and invoices after this day are left out. */
  readonly asOf: CivilDate
  readonly period: TaxPeriod
  readonly calendar: ForecastCalendar
  /**
   * Client revenue by delivery period. A later month, or a complete one no invoice delivers in yet,
   * takes the billing plan's expected invoices dated in it, else the average.
   */
  readonly revenue: ForecastLine
  /** Every other category the accrual view counts in profit, in the order of the categories tab, then the owner pay lines of the plan's scenarios. */
  readonly categories: readonly CategoryForecast[]
  readonly ownerPay: OwnerPayForecast | null
  readonly depreciation: ForecastLine
  /** Assets at or below the threshold, written off when put in use, planned purchases among them. */
  readonly smallInventory: ForecastLine
  /** Book value written off when an asset is disposed of. */
  readonly disposals: ForecastLine
  /** Purchases on the plan tab the ledger has not reached, kept as assets so the asset engine depreciates them or writes them off. */
  readonly plannedAssets: readonly Asset[]
  readonly plannedDividend: PlannedDividend | null
  readonly grantRelease: ForecastLine
  /** Sales, other operating income and the cost lines, by the year-end tab's line ids. */
  readonly lines: readonly ForecastPlLine[]
  readonly profitBeforeTax: ForecastLine
  /** What the PD build-up starts from, so a pay scenario can run it again with other owner pay. */
  readonly taxBaseInput: TaxBaseInput
  readonly taxBase: TaxBase
  /** PD lines 43 to 59, with line 56 the advances paid and still to come. */
  readonly liability: CitLiability
  readonly profitAfterTax: TracedFigure
  readonly cit: CitForecast
  /** Revenue of the year the clients pay after it ends. */
  readonly receivableAtYearEnd: TracedFigure
  /** December's costs on arrears categories, paid in January. Read positive. */
  readonly decemberArrears: TracedFigure
  /** On the day of the forecast. Positive means the state owes the company. */
  readonly vatPosition: TracedFigure
  readonly paymentLag: PaymentLag
  readonly cash: CashProjection
  readonly cashByMonth: readonly CashMonth[]
  readonly cashAtYearEnd: TracedFigure
  readonly runway: ForecastRunway
  readonly uninvoicedMonths: readonly UninvoicedMonth[]
  readonly notModelled: readonly UnmodelledPlanLine[]
}

/** A fact the forecast waits for: the company's registration day, which its tax periods count from. */
export type ForecastNeed = 'registration-day'

/** The fact the forecast waits for, or null when it can be worked out. */
export function forecastNeed(workbook: Pick<HrDooWorkbook, 'companyFacts'>): ForecastNeed | null {
  return workbook.companyFacts.companyRegistered === null ? 'registration-day' : null
}

/**
 * The year as it is likely to end, seen on `asOf`. Complete months come from the ledger and the
 * owner's advances as the accrual view counts them, the running month is shown and never counted,
 * and each later month takes the plan tab's row for the line, or for revenue the billing plan's
 * expected invoices, else the average of the line's last twelve actual months, or its last month
 * for a cost paid in arrears. The plan's owner pay scenarios set the owner pay, its purchases join
 * the asset books and its dividend leaves the cash. Depreciation and the grant release come from
 * their engines for the whole year. The PD build-up follows, with the advances paid and those
 * still to come on line 56, and the balance and new advance the year leaves to the next. A year
 * before the forecast year's schedule needs its return from the year-end tab, or else from its own
 * forecast.
 */
export function forecastYear(workbook: HrDooWorkbook, year: number, asOf: CivilDate, names: ForecastNames, rules: RuleSource = ruleValue): YearForecast {
  const registered = workbook.companyFacts.companyRegistered
  if (registered === null) {
    throw new RangeError(names.needsRegistered)
  }
  const known = knownOn(workbook, asOf)
  const forecasts = new Map<number, YearForecast>()
  const forecastOf = (target: number): YearForecast => {
    const made = forecasts.get(target) ?? forecastOne({ known, year: target, asOf, registered, names, rules, forecastOf })
    forecasts.set(target, made)
    return made
  }
  return forecastOf(year)
}

/** The plan editor's starting figure for a category: what a month with no plan row takes. */
export interface PlanDefault {
  readonly category: Category
  /** Signed as booked, so a cost is negative. */
  readonly average: TracedFigure
  /** True for a cost paid in arrears, which carries its last month forward. */
  readonly lastMonth: boolean
}

/**
 * What each category the forecast counts would take in a month of `year` with no plan row, seen on
 * `asOf`: the average of its last twelve actual months, or its last actual month for a cost paid
 * in arrears. It is the same line the forecast builds, so it needs no tax facts. A category whose
 * average runs against its bucket, such as refunds on a taxes category, is left out, since a plan
 * row reads income and costs both positive and would turn it around.
 */
export function planDefaults(workbook: HrDooWorkbook, year: number, asOf: CivilDate, names: ForecastNames, rules: RuleSource = ruleValue): PlanDefault[] {
  const known = knownOn(workbook, asOf)
  return categoryForecasts(known, year, calendarOf(known, year), [], null, categoryShares(known, year, rules), names).flatMap(({ category, forecast }) => {
    const { average } = forecast
    const against = average !== null && (category.bucket === 'income' ? average.amount < 0 : average.amount > 0)
    return average === null || against ? [] : [{ category, average, lastMonth: category.roles.includes(PACK_ROLES.arrears) }]
  })
}

function knownOn(workbook: HrDooWorkbook, asOf: CivilDate): HrDooWorkbook {
  return {
    ...workbook,
    transactions: workbook.transactions.filter((row) => row.date <= asOf),
    ownerAdvances: workbook.ownerAdvances.filter((advance) => advance.date <= asOf),
    invoices: workbook.invoices.filter((invoice) => invoice.issued <= asOf),
  }
}

function calendarOf(known: HrDooWorkbook, year: number): ForecastCalendar {
  const window = ledgerWindowOf(known.transactions)
  return {
    months: monthsFrom(monthKey(year, 1), monthKey(year, 12)),
    firstComplete: window?.firstCompleteMonth ?? null,
    lastComplete: window?.lastCompleteMonth ?? null,
    running: window?.partMonth ?? null,
  }
}

export interface ForecastContext {
  readonly known: HrDooWorkbook
  readonly year: number
  readonly asOf: CivilDate
  readonly registered: CivilDate
  readonly names: ForecastNames
  readonly rules: RuleSource
  /** The forecast of another year on the same day, which a later year's schedule and cash read. */
  readonly forecastOf: (year: number) => YearForecast
}

function forecastOne(context: ForecastContext): YearForecast {
  const { known, year, asOf, registered, names, rules } = context
  const period = taxPeriodOf(year, registered)
  const calendar = calendarOf(known, year)
  const plan = known.planLines.filter((line) => line.year === year)
  const guards = planGuards(plan, known.payScenarios, rules)
  const guarded = (line: PlanLine) => guards.find((guard) => guard.ids.includes(line.id)) ?? null
  const usable = plan.filter((line) => guarded(line) === null || line.kind === 'owner-pay-scenario')

  const ownerPayChoice = ownerPayPlan(plan, known.payScenarios, rules)
  const director = payrollDirector(known)
  const shares = categoryShares(known, year, rules)
  const handover: OwnerPayHandover | null = ownerPayChoice.kind === 'planned' && director !== null ? { lastActual: ownerPayLastActual(known, calendar, shares) } : null
  const ownerPay = handover === null || director === null || ownerPayChoice.kind !== 'planned' ? null : ownerPayForecast(ownerPayChoice.pay, director, known, calendar, handover, names, rules)
  const categories = [...categoryForecasts(known, year, calendar, usable, handover, shares, names), ...(ownerPay?.lines ?? [])]

  const delivered = new Map<number, DeliveredRevenue>()
  const deliveredIn = (target: number): DeliveredRevenue => {
    const made = delivered.get(target) ?? revenueByDelivery(known.invoices, target, rules)
    delivered.set(target, made)
    return made
  }
  const lastInvoiced = known.invoices.map(deliveredBy).sort()
  const lastInvoicedMonth = lastInvoiced[lastInvoiced.length - 1] ?? null
  const lastActualRevenue = calendar.lastComplete === null || lastInvoicedMonth === null ? null : minMonth(calendar.lastComplete, lastInvoicedMonth)
  // An invoice delivering after the last actual month is not counted yet, so it bills no plan row
  // here either. A month invoiced early then still reads its rows in full.
  const counted = known.invoices.filter((invoice) => lastActualRevenue !== null && deliveredBy(invoice) <= lastActualRevenue)
  const expected = expectedInvoices(known.billingPlan, counted)
  const clientName = (slug: string) => known.clients.find((client) => client.slug === slug)?.name || slug
  const revenue = forecastLine(calendar, {
    label: names.revenueByDelivery,
    basis: 'invoices',
    lastActual: lastActualRevenue,
    actual: (month) => deliveredIn(yearOfMonth(month)).months.find((entry) => entry.month === month)?.revenue ?? tracedFigure(names.deliveredIn(monthLabel(month)), ZERO, 'invoices', []),
    planned: (month) =>
      expectedRevenue(
        expected.filter((entry) => entry.month === month),
        month,
        clientName,
        names,
      ),
    paidAhead: () => null,
    comparison: (month) => billedPlan(known, month, clientName, names),
  })

  const plannedAssets = plannedAssetsOf(
    known.planLines.filter((line) => line.year <= year && guarded(line) === null),
    calendar,
    names,
  )
  const books = assetBooks([...known.assets, ...plannedAssets], known.grants, known.companyFacts, rules, assetCostsOf(known, rules).costOf)
  const scheduled = scheduledLines(calendar, books, year, names)

  const partsOn = (line: ForecastPlLine['line']): LinePart[] =>
    categories.filter((entry) => entry.line === line).map((entry) => ({ line: entry.forecast, sign: INCOME_LINES.some((income) => income === line) ? 1 : -1 }))
  const otherIncomeParts: LinePart[] = [{ line: scheduled.grantRelease, sign: 1 }, ...partsOn('other-operating-income')]
  const otherIncome = addedUpLine(calendar, names.otherIncome, otherIncomeParts)
  const financialIncomeParts = partsOn('financial-income')
  const financialIncome = addedUpLine(calendar, names.financialIncome, financialIncomeParts)
  const fromEngines: Partial<Record<CostLine, readonly ForecastLine[]>> = {
    depreciation: [scheduled.depreciation],
    'material-costs': [scheduled.smallInventory],
    'impairment-provisions-other': [scheduled.disposals],
  }
  const costLines = COST_LINES.map((line): ForecastPlLine => {
    const parts = [...partsOn(line), ...(fromEngines[line] ?? []).map((part): LinePart => ({ line: part, sign: 1 }))]
    return { line, forecast: addedUpLine(calendar, names.costLines[line], parts), parts }
  })
  const lines: ForecastPlLine[] = [
    { line: 'sales', forecast: revenue, parts: [{ line: revenue, sign: 1 }] },
    { line: 'other-operating-income', forecast: otherIncome, parts: otherIncomeParts },
    { line: 'financial-income', forecast: financialIncome, parts: financialIncomeParts },
    ...costLines,
  ]
  const profitBeforeTaxLine = addedUpLine(calendar, names.profitBeforeTax, [
    { line: revenue, sign: 1 },
    { line: otherIncome, sign: 1 },
    { line: financialIncome, sign: 1 },
    ...costLines.map((entry): LinePart => ({ line: entry.forecast, sign: -1 })),
  ])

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
    carDepreciationAllowed: carDepreciationAllowed(books.schedules, year),
    nonDeductible: costOfRole(PACK_ROLES.nonDeductible, names.neverAllowed),
    ...(donations === null ? {} : { donations: donationsOfYear(donations, year, registered, known.yearEndLines, (before) => context.forecastOf(before).taxBase.revenue) }),
    ...(listedSponsorships === null ? {} : { listedSponsorships }),
    depreciationAboveAllowed: depreciationAboveAllowed(books.schedules, year),
    relatedPartyInterestShortfall: relatedPartyInterest(known, year, subtractMoney(revenueTotal.amount, expenses.amount), lossesBroughtForward, rules),
    lossesBroughtForward,
  }
  const base = taxBase(taxBaseInput, rules)

  const cit = citOf(context, period, base)
  const profitAfterTax = tracedFigure(
    names.profitAfterTax,
    subtractMoney(base.profitBeforeTax.amount, cit.liability.liability.amount),
    'ledger',
    rulesOf([base.profitBeforeTax, cit.liability.liability]),
    [base.profitBeforeTax, deducted(cit.liability.liability)],
  )

  const byPolicy = accrualBookings(known, rules)
  const settlementSlugs = categoriesWithRole(known.categories, PACK_ROLES.vatSettlement)
  const settled = withDrill(
    tracedFigure(names.vatToDate, sumMoney(known.transactions.filter((row) => settlementSlugs.includes(row.category)).map((row) => row.amount)), 'ledger', []),
    drillToTransactions({ period: { preset: 'all' }, categories: settlementSlugs }),
  )
  const vat = vatPosition(bookingsAfterCutOff(byPolicy, arrearsCutOff(byPolicy, year, known.yearEndLines, known.categories)), monthOf(asOf), settled)

  const december = monthKey(year, 12)
  const decemberArrears = summed(
    names.decemberArrears,
    categories.filter((entry) => entry.category.roles.includes(PACK_ROLES.arrears)).map((entry) => deducted(monthOfLine(entry.forecast, december).figure)),
    'ledger',
  )
  const plannedDividend = plannedDividendOf(usable, calendar, known, asOf, names, rules)
  const paymentLag = paymentLagOf(known)
  const cash = cashProjection({
    year,
    calendar,
    known,
    asOf,
    revenue,
    categories,
    plannedAssets: plannedAssets.filter((asset) => yearOf(asset.bought) === year),
    dividend: plannedDividend === null ? null : ({ month: plannedDividend.month, cashOut: plannedDividend.cashOut } satisfies DividendCash),
    citObligations: cit.forecast.history,
    vatPosition: vat,
    paymentLag,
    carried: () => (year - 1 < yearOf(registered) ? null : context.forecastOf(year - 1).cash),
  })

  return {
    year,
    asOf,
    period,
    calendar,
    revenue,
    categories,
    ownerPay,
    depreciation: scheduled.depreciation,
    smallInventory: scheduled.smallInventory,
    disposals: scheduled.disposals,
    plannedAssets: plannedAssets.filter((asset) => yearOf(asset.bought) === year),
    plannedDividend,
    grantRelease: scheduled.grantRelease,
    lines,
    profitBeforeTax: profitBeforeTaxLine,
    taxBaseInput,
    taxBase: base,
    liability: cit.liability,
    profitAfterTax,
    cit: cit.forecast,
    receivableAtYearEnd: cash.receivableAtYearEnd,
    decemberArrears,
    vatPosition: vat,
    paymentLag,
    cash,
    cashByMonth: cash.months,
    cashAtYearEnd: cash.atYearEnd,
    runway: runwayOf(cash.atYearEnd, costLines, [scheduled.depreciation, scheduled.disposals], cit.forecast.history, year, names),
    uninvoicedMonths: deliveredIn(year).uninvoicedMonths,
    notModelled: unmodelled(plan, guards, ownerPayChoice, ownerPay, known, calendar),
  }
}

/**
 * Cash at the year end over the average monthly cost of October to December, as Overview counts
 * runway over its last three months: the costs with owner pay, less depreciation and disposals,
 * which pay nothing, and the corporate tax that falls due in those months.
 */
function runwayOf(
  cash: TracedFigure,
  costLines: readonly ForecastPlLine[],
  nonCash: readonly ForecastLine[],
  citObligations: readonly MatchedCitObligation[],
  year: number,
  names: ForecastNames,
): ForecastRunway {
  const lastThree = monthsFrom(monthKey(year, 10), monthKey(year, 12))
  const inMonths = (line: ForecastLine) => lastThree.map((month) => monthOfLine(line, month).figure)
  const costs = summed(
    names.lastQuarterCosts(monthRangeLabel(monthKey(year, 10), monthKey(year, 12))),
    [
      ...costLines.flatMap((entry) => inMonths(entry.forecast)),
      ...nonCash.flatMap((line) => inMonths(line).map(deducted)),
      ...citObligations.filter((entry) => lastThree.includes(monthOf(entry.obligation.dueOn))).map((entry) => entry.obligation.expected),
    ],
    'ledger',
  )
  const monthlyCost = tracedFigure(names.averageMonthlyCost, divideMoney(costs.amount, lastThree.length), 'ledger', costs.rules, [costs])
  return { months: costs.amount > 0 ? (cash.amount * lastThree.length) / costs.amount : null, cash, monthlyCost }
}
