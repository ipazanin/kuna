import { drillToTransactions } from '../../../../filters/domain/drillTarget'
import type { Transaction } from '../../../../workbook/domain/workbook'
import type { HrDooWorkbook } from '../hrDooPart'
import { civilDate, yearOf } from '../../../../../../shared/calendar/civilDate'
import type { CivilDate } from '../../../../../../shared/calendar/civilDate'
import { addMonths, lastDayOf, monthKey, monthOf, yearOfMonth } from '../../../../../../shared/calendar/monthKey'
import type { MonthKey } from '../../../../../../shared/calendar/monthKey'
import { monthLabel } from '../../../../../../shared/calendar/monthLabel'
import { ZERO, negateMoney, subtractMoney, sumMoney } from '../../../../../../shared/money/money'
import type { Money } from '../../../../../../shared/money/money'
import { moneyAt, percentText } from '../../../../../../shared/money/percent'
import type { Percent } from '../../../../../../shared/money/percent'
import { ruleValue } from '../../ruleset/ruleset'
import type { Confidence, RuleCitation } from '../../ruleset/schema'
import type { TracedFigure } from '../../ruleset/tracedFigure'
import { withDrill } from '../accrual/accrualAdjustment'
import { equityBroughtForward } from '../accrual/accrualBalanceSheet'
import { outstandingFigure } from '../cit/matchCitPayments'
import { cashOnNewestBooking } from '../forecast/forecastCash'
import { monthOfLine } from '../forecast/forecastLines'
import { forecastYear } from '../forecast/forecastYear'
import type { YearForecast } from '../forecast/forecastYear'
import type { ForecastNames } from '../forecast/forecastNames'
import { clawbackExposure } from '../grants/grantRelease'
import { owedByOwnerOn } from './owedByOwner'
import { shortfallRate } from '../ownerLoanInterest'
import { PACK_ROLES, categoriesWithRole } from '../packRoles'
import { deducted, rulesOf, summed, tracedFigure } from '../payroll/payrollArithmetic'
import type { RuleSource } from '../payroll/payrollArithmetic'
import { filedShareCapital } from '../shareCapital'

/** The ways the year's profit can go to the owner, which a screen switches between. */
export type PayoutOptionId = 'after-adoption' | 'kept-now' | 'interim' | 'keep'

export interface PayoutOption {
  readonly id: PayoutOptionId
  readonly label: string
  /** The first day it can be paid. Null when nothing is paid. */
  readonly earliestOn: CivilDate | null
  /** The last day it can be decided or paid. Null when nothing is paid. */
  readonly latestOn: CivilDate | null
  readonly gross: TracedFigure
  /** The dividend tax rate on the first day it can be paid, or at the year end when nothing is paid. */
  readonly taxRate: Percent
  readonly dividendTax: TracedFigure
  readonly net: TracedFigure
  /** What the net payout settles of what the owner owes the company, instead of being paid out. */
  readonly setOff: TracedFigure
  /** The net less the set-off, the cash that reaches the owner's account. */
  readonly paidToOwner: TracedFigure
  /** The dividend tax paid to the state and what is paid to the owner. */
  readonly cashOut: TracedFigure
  /** Cash left after the payout: of the cash now for a payout made now, otherwise of cash at the year end with December settled and the tax balance paid. */
  readonly cashLeft: TracedFigure
  /** For a payout made now, the cash it is paid from. Null otherwise. */
  readonly cashNow: CashNow | null
  readonly owedByOwnerAfter: TracedFigure
  /** The yearly benefit in kind on what stays owed while no interest is charged, taxed through payroll. */
  readonly loanBenefitPerYear: TracedFigure
  readonly netAssetsAfter: TracedFigure
  /** Net assets after the payout stay at or above the share capital. */
  readonly capitalProtected: boolean
  /** What the grant's clawback terms put at risk on the first day it can be paid. */
  readonly clawbackExposure: TracedFigure
  /** For the interim payout, the part the year's profit does not cover, which is taxed as the owner's income. Null otherwise. */
  readonly shortfall: TracedFigure | null
  /** What stays in the company as retained earnings for later years. */
  readonly retainedAfter: TracedFigure
  /** How sure the law is that the payout is allowed. Null when nothing is in doubt. */
  readonly confidence: Confidence | null
}

/** The cash a payout made now is paid from, on the day of the forecast. */
export interface CashNow {
  /** The bank balance on the newest booking. */
  readonly cash: TracedFigure
  /** Corporate tax and pay for complete months still unpaid, due by the end of the month of the newest booking. */
  readonly fallingDue: TracedFigure
  readonly available: TracedFigure
  /** The largest payout, its tax included, that the available cash covers. */
  readonly largestPayout: TracedFigure
}

/** Lines that are not law but weigh on how much to pay out. */
export interface DividendPrudence {
  /** What the grants' clawback terms put at risk at the year end, each with the day it applies until. */
  readonly clawbackExposure: TracedFigure
  readonly cashAtYearEnd: TracedFigure
  /** The corporate tax the year's return leaves to pay on its filing deadline. */
  readonly balanceDue: TracedFigure
  /** December's pay, rent and corporate tax advance, paid in January. Cash at the year end already settles the VAT position. */
  readonly decemberDue: TracedFigure
  readonly cashAfterObligations: TracedFigure
  /** What the owner owes the company on loans and advances, net, on the day of the forecast. */
  readonly owedByOwner: TracedFigure
  /** Profit is withheld when the position has seriously and lastingly worsened, which the members judge. */
  readonly deterioration: RuleCitation
}

export interface DividendCapacity {
  readonly year: number
  readonly profitAfterTax: TracedFigure
  /** Retained earnings the year starts with, before anything is paid out in it. */
  readonly retainedEarnings: TracedFigure
  readonly lossesBroughtForward: TracedFigure
  /**
   * The profit of the years the accountant has closed that is still in the company, after every payout booked since.
   * The year's planned dividend counts only once the year before is closed, since until then that year's own profit
   * covers it. Null when the year-end tab holds no year before it.
   */
  readonly keptProfit: TracedFigure | null
  /** Profit paid out in the year so far, with its tax. */
  readonly paidOutInYear: TracedFigure
  readonly distributable: TracedFigure
  /** The share capital, which net assets must still cover after a payout. */
  readonly shareCapital: TracedFigure
  /** Reserves the year starts with, which count in net assets but are not paid out. */
  readonly reserves: TracedFigure
  readonly netAssetsAtYearEnd: TracedFigure
  /** The distributable amount that leaves the share capital covered, never below nothing. */
  readonly maxPayout: TracedFigure
  /** The last day the members decide on the year's statements and the use of its profit. */
  readonly decideBy: CivilDate
  readonly prudence: DividendPrudence
  readonly options: readonly PayoutOption[]
}

/**
 * What the year's forecast leaves to pay out, and the four ways to do it: one payout once the
 * members adopt the statements, the profit kept from closed years paid out now, an interim payout in
 * the year capped at the profit of its complete months, or keeping it in the company. The first three
 * are set off against what the owner owes. Distributable profit is the year's profit after tax plus
 * retained earnings, less losses brought forward and what the year has paid out already. Planning
 * figures only.
 */
export function dividendCapacity(year: number, forecast: YearForecast, workbook: HrDooWorkbook, names: ForecastNames, rules: RuleSource = ruleValue): DividendCapacity {
  if (forecast.year !== year) {
    throw new RangeError(`The forecast is for ${forecast.year}, not ${year}.`)
  }
  const { asOf } = forecast
  const yearEnd = civilDate(year, 12, 31)
  const rows = workbook.transactions.filter((row) => row.date <= asOf)
  const distributableRule = rules('hr.ztd.distributable-profit', yearEnd)
  const protectionRule = rules('hr.ztd.capital-protection', yearEnd)
  if (protectionRule.value.netAssetsFloor.text !== 'share-capital') {
    throw new RangeError(`The capital protection rule in force on ${yearEnd} does not set the floor at the share capital.`)
  }

  let priorForecast: YearForecast | null = null
  const yearBefore = (): YearForecast => (priorForecast ??= forecastYear(workbook, year - 1, asOf, names, rules))
  const opening = openingEquity(year, forecast, workbook, names, rules, yearBefore)
  const retainedEarnings = { ...opening.retained, amount: opening.retained.amount > 0 ? opening.retained.amount : ZERO, label: names.capacity.retainedAtStart(year) }
  const lossesBroughtForward = tracedFigure(
    names.capacity.lossesInto(year),
    opening.retained.amount < 0 ? negateMoney(opening.retained.amount) : ZERO,
    opening.retained.basis,
    [distributableRule.citation],
    [opening.retained],
  )
  const paidOutInYear = paidOutIn(year, rows, workbook, forecast, names)
  const keptProfit = keptProfitBefore(year, rows, workbook, paidOutInYear, names)
  const distributableSteps = [forecast.profitAfterTax, retainedEarnings, deducted(lossesBroughtForward), deducted(paidOutInYear)]
  const distributable = tracedFigure(
    names.capacity.distributable,
    sumMoney(distributableSteps.map((step) => step.amount)),
    'ledger',
    [distributableRule.citation, ...rulesOf(distributableSteps)],
    distributableSteps,
  )

  const shareCapital = shareCapitalOf(workbook, year, names, rules)
  const netAssetsSteps = [shareCapital, opening.reserves, distributable]
  const netAssetsAtYearEnd = summed(names.capacity.netAssets, netAssetsSteps, 'ledger')
  const protectedPayout = subtractMoney(netAssetsAtYearEnd.amount, shareCapital.amount)
  const maxAmount = distributable.amount < protectedPayout ? distributable.amount : protectedPayout
  const maxPayout = tracedFigure(
    names.capacity.maxPayout,
    maxAmount > 0 ? maxAmount : ZERO,
    'ledger',
    [distributableRule.citation, protectionRule.citation],
    [distributable, tracedFigure(names.capacity.aboveCapital, protectedPayout, 'ledger', [protectionRule.citation], [netAssetsAtYearEnd, deducted(shareCapital)])],
  )

  const deadline = rules('hr.ztd.members-decision-deadline', yearEnd)
  const decideBy = lastDayOf(addMonths(monthKey(year, 12), deadline.value.monthsAfterFinancialYearEnd.count))

  const balanceDue = forecast.liability.balanceDue ?? tracedFigure(names.capacity.balanceDueUnknown, ZERO, 'ledger', [])
  const advancesAfterYearEnd = forecast.cit.obligations.filter((entry) => entry.obligation.dueOn > yearEnd && entry.outstanding > 0).map(outstandingFigure)
  const decemberDue = summed(names.capacity.decemberDue, [forecast.decemberArrears, ...advancesAfterYearEnd], 'ledger')
  const cashAfterObligations = summed(names.capacity.cashAfterObligations, [forecast.cashAtYearEnd, forecast.receivableAtYearEnd, deducted(decemberDue), deducted(balanceDue)], 'ledger')
  const owedNow = owedByOwnerOn(workbook, asOf, names)
  const owedByOwner =
    forecast.plannedDividend === null || forecast.plannedDividend.setOff.amount === 0
      ? owedNow
      : summed(names.capacity.owedAfterPlanned, [owedNow, deducted(forecast.plannedDividend.setOff)], 'ledger')
  const prudence: DividendPrudence = {
    clawbackExposure: clawbackOn(workbook, yearEnd, names),
    cashAtYearEnd: forecast.cashAtYearEnd,
    balanceDue,
    decemberDue,
    cashAfterObligations,
    owedByOwner,
    deterioration: rules('hr.ztd.withhold-on-deterioration', yearEnd).citation,
  }

  const payout: PayoutContext = { year, yearEnd, workbook, names, rules, yearBefore, netAssetsAtYearEnd, shareCapital, distributable, cashAfterObligations, owedByOwner }
  const afterAdoption = payoutOption(payout, {
    id: 'after-adoption',
    label: names.capacity.afterAdoption(year),
    earliestOn: civilDate(year + 1, 1, 1),
    latestOn: decideBy,
    gross: maxPayout,
    setsOff: true,
    shortfall: null,
    cashNow: null,
  })
  const keptNow = keptNowPayout(payout, forecast, rows, keptProfit)
  const interim = interimPayout(payout, forecast, rows, retainedEarnings, lossesBroughtForward, paidOutInYear)
  const keep = payoutOption(payout, {
    id: 'keep',
    label: names.capacity.keep,
    earliestOn: null,
    latestOn: null,
    gross: tracedFigure(names.capacity.nothingPaid, ZERO, 'ledger', []),
    setsOff: false,
    shortfall: null,
    cashNow: null,
  })

  return {
    year,
    profitAfterTax: forecast.profitAfterTax,
    retainedEarnings,
    lossesBroughtForward,
    keptProfit,
    paidOutInYear,
    distributable,
    shareCapital,
    reserves: opening.reserves,
    netAssetsAtYearEnd,
    maxPayout,
    decideBy,
    prudence,
    options: [afterAdoption, keptNow, interim, keep],
  }
}

interface PayoutContext {
  readonly year: number
  readonly yearEnd: CivilDate
  readonly workbook: HrDooWorkbook
  readonly names: ForecastNames
  readonly rules: RuleSource
  /** The year before's forecast, made once however many figures read it. */
  yearBefore(): YearForecast
  readonly netAssetsAtYearEnd: TracedFigure
  readonly shareCapital: TracedFigure
  readonly distributable: TracedFigure
  readonly cashAfterObligations: TracedFigure
  readonly owedByOwner: TracedFigure
}

interface PayoutChoice {
  readonly id: PayoutOptionId
  readonly label: string
  readonly earliestOn: CivilDate | null
  readonly latestOn: CivilDate | null
  readonly gross: TracedFigure
  /** Whether the net payout settles what the owner owes before any of it is paid in cash. */
  readonly setsOff: boolean
  readonly shortfall: TracedFigure | null
  /** For a payout made now, the cash it is weighed against instead of cash at the year end. */
  readonly cashNow: CashNow | null
}

function payoutOption(context: PayoutContext, choice: PayoutChoice): PayoutOption {
  const { names, rules, owedByOwner } = context
  const ruleDay = choice.earliestOn ?? context.yearEnd
  const taxRule = rules('hr.pit.dividend', ruleDay)
  const gross = choice.gross
  const dividendTax = tracedFigure(
    names.capacity.dividendTax(percentText(taxRule.value.rate.basisPoints)),
    moneyAt(gross.amount, taxRule.value.rate.basisPoints),
    'ledger',
    [taxRule.citation],
    [gross],
  )
  const net = tracedFigure(names.capacity.net, subtractMoney(gross.amount, dividendTax.amount), 'ledger', rulesOf([gross, dividendTax]), [gross, deducted(dividendTax)])
  const settled = choice.setsOff ? (net.amount < owedByOwner.amount ? net.amount : owedByOwner.amount) : ZERO
  const setOff = tracedFigure(choice.setsOff ? names.capacity.setOff : names.capacity.nothingSetOff, settled, 'ledger', [], choice.setsOff ? [net, owedByOwner] : [])
  const paidToOwner = summed(names.capacity.paidToOwner, [net, deducted(setOff)], 'ledger')
  const cashOut = summed(names.capacity.cashOut, [dividendTax, paidToOwner], 'ledger')
  const owedAfter = summed(names.capacity.owedAfter, [owedByOwner, deducted(setOff)], 'ledger')
  const benefitRule = rules('hr.pit.loan-benefit', ruleDay)
  const prescribed = benefitRule.value.minimumInterestRate.basisPoints
  const carried = context.workbook.companyFacts.ownerLoanInterest
  const netAssetsAfter = summed(names.capacity.netAssetsAfter, [context.netAssetsAtYearEnd, deducted(gross)], 'ledger')
  return {
    id: choice.id,
    label: choice.label,
    earliestOn: choice.earliestOn,
    latestOn: choice.latestOn,
    gross,
    taxRate: taxRule.value.rate.basisPoints,
    dividendTax,
    net,
    setOff,
    paidToOwner,
    cashOut,
    cashLeft: summed(names.capacity.cashLeft, [choice.cashNow === null ? context.cashAfterObligations : choice.cashNow.available, deducted(cashOut)], 'ledger'),
    cashNow: choice.cashNow,
    owedByOwnerAfter: owedAfter,
    loanBenefitPerYear: tracedFigure(
      carried === 0 ? names.capacity.benefitNoInterest(percentText(prescribed)) : names.capacity.benefitLess(percentText(prescribed), percentText(carried)),
      moneyAt(owedAfter.amount, shortfallRate(prescribed, carried)),
      'ledger',
      [benefitRule.citation],
      [owedAfter],
    ),
    netAssetsAfter,
    capitalProtected: netAssetsAfter.amount >= context.shareCapital.amount,
    clawbackExposure: choice.earliestOn === null ? tracedFigure(names.capacity.nothingAtRisk, ZERO, 'assets', []) : clawbackOn(context.workbook, choice.earliestOn, names),
    shortfall: choice.shortfall,
    retainedAfter: summed(names.capacity.retainedAfter, [context.distributable, deducted(gross)], 'ledger'),
    confidence: choice.id === 'interim' ? 'reading' : null,
  }
}

/**
 * An interim payout now, on the profit of the year's complete months after corporate tax at the
 * year's rate. What the year paid out counts against retained earnings first, since the ledger does
 * not tell a dividend from an earlier advance, and only the rest, with any losses brought forward,
 * comes off the interim profit. Retained earnings themselves are paid out by the kept profit option.
 * The part that the year's own profit, split from retained earnings the same way, does not cover is
 * taxed as the owner's income.
 */
function interimPayout(
  context: PayoutContext,
  forecast: YearForecast,
  rows: readonly Transaction[],
  retainedEarnings: TracedFigure,
  lossesBroughtForward: TracedFigure,
  paidOut: TracedFigure,
): PayoutOption {
  const { year, yearEnd, names, rules } = context
  const { lastComplete } = forecast.calendar
  const december = monthKey(year, 12)
  const through = lastComplete === null || lastComplete < monthKey(year, 1) ? null : lastComplete > december ? december : lastComplete
  const label = names.capacity.interim(year)
  if (forecast.asOf > yearEnd || through === null) {
    return payoutOption(context, {
      id: 'interim',
      label,
      earliestOn: null,
      latestOn: null,
      gross: tracedFigure(forecast.asOf > yearEnd ? names.capacity.yearEnded : names.capacity.noCompleteMonth, ZERO, 'ledger', []),
      setsOff: false,
      shortfall: null,
      cashNow: null,
    })
  }
  const toDate = summed(
    names.capacity.profitTo(monthLabel(through)),
    forecast.profitBeforeTax.months.filter((entry) => entry.month <= through).map((entry) => entry.figure),
    'ledger',
  )
  const { rate } = forecast.liability
  const tax = tracedFigure(names.capacity.taxOnIt(percentText(rate.basisPoints)), moneyAt(toDate.amount > 0 ? toDate.amount : ZERO, rate.basisPoints), 'ledger', rate.rules, [toDate])
  const interimProfit = summed(names.capacity.interimProfit, [toDate, deducted(tax)], 'ledger')
  const beyondRetained = summed(names.capacity.beyondRetained, [paidOut, lossesBroughtForward, deducted(retainedEarnings)], 'ledger')
  const shortfallRule = rules('hr.cit.profit-advance-shortfall', yearEnd)
  const gross = atLeastZero(yearsOwnProfit(names.capacity.interimPayout, interimProfit, beyondRetained))
  const covered = atLeastZero(yearsOwnProfit(names.capacity.yearsOwnProfit, forecast.profitAfterTax, beyondRetained))
  const uncovered = subtractMoney(gross.amount, covered.amount)
  const cashNow = cashNowFor(context, forecast, rows, through, gross.amount)
  return payoutOption(context, {
    id: 'interim',
    label,
    earliestOn: forecast.asOf,
    latestOn: yearEnd,
    gross,
    setsOff: true,
    shortfall: tracedFigure(names.capacity.shortfall, uncovered > 0 ? uncovered : ZERO, 'ledger', [shortfallRule.citation], [gross, deducted(covered)]),
    cashNow,
  })
}

/** A profit of this year with what retained earnings do not cover taken off, so an advance never draws on earlier years. */
function yearsOwnProfit(label: string, profit: TracedFigure, beyondRetained: TracedFigure): TracedFigure {
  return summed(label, beyondRetained.amount > 0 ? [profit, deducted(beyondRetained)] : [profit], 'ledger')
}

function atLeastZero(figure: TracedFigure): TracedFigure {
  return figure.amount > 0 ? figure : { ...figure, amount: ZERO }
}

/**
 * The profit the closed years kept, paid out from the newest booking to the year end as far as the
 * cash covers it, and set off against what the owner owes. Only the year of the newest booking has
 * cash to pay it from.
 */
function keptNowPayout(context: PayoutContext, forecast: YearForecast, rows: readonly Transaction[], keptProfit: TracedFigure | null): PayoutOption {
  const { year, yearEnd, names } = context
  const label = names.capacity.keptNow(year)
  const newestYear = yearOf(forecast.asOf)
  if (newestYear !== year || keptProfit === null) {
    return payoutOption(context, {
      id: 'kept-now',
      label,
      earliestOn: null,
      latestOn: null,
      gross: tracedFigure(newestYear !== year ? names.capacity.onlyFor(newestYear) : names.capacity.noYearEnd, ZERO, 'ledger', []),
      setsOff: false,
      shortfall: null,
      cashNow: null,
    })
  }
  const { firstComplete, lastComplete } = forecast.calendar
  const completeMonth = firstComplete !== null && lastComplete !== null && lastComplete >= firstComplete ? lastComplete : null
  const cashNow = cashNowFor(context, forecast, rows, completeMonth, keptProfit.amount)
  return payoutOption(context, {
    id: 'kept-now',
    label,
    earliestOn: forecast.asOf,
    latestOn: yearEnd,
    gross: tracedFigure(names.capacity.keptNowPayout, cashNow.largestPayout.amount, 'ledger', [], [keptProfit, cashNow.available]),
    setsOff: true,
    shortfall: null,
    cashNow,
  })
}

/**
 * The cash on the newest booking, less the corporate tax due by the end of its month, overdue
 * included, and the pay for the last complete month that the ledger has not paid yet. The dividend
 * tax is withheld from the gross, so the gross is all the cash the payout takes.
 */
function cashNowFor(context: PayoutContext, forecast: YearForecast, rows: readonly Transaction[], lastComplete: MonthKey | null, gross: Money): CashNow {
  const { names } = context
  const dueBy = lastDayOf(monthOf(forecast.asOf))
  const taxDue = forecast.cit.history.filter((entry) => entry.outstanding > 0 && entry.obligation.dueOn <= dueBy).map(outstandingFigure)
  const payDue = lastComplete === null ? [] : unpaidPay(context, forecast, lastComplete)
  const cash = cashOnNewestBooking({ transactions: rows, problems: context.workbook.problems }, names)
  const fallingDue = { ...summed(names.capacity.fallingDue, [...taxDue, ...payDue], 'ledger'), on: dueBy }
  const available = summed(names.capacity.cashNow, [cash, deducted(fallingDue)], 'ledger')
  const allowed = available.amount < gross ? available.amount : gross
  const largestPayout = tracedFigure(names.capacity.largestPayout, allowed > 0 ? allowed : ZERO, 'ledger', available.rules, [available])
  return { cash, fallingDue, available, largestPayout }
}

/** The pay of a complete month that the ledger has not paid yet, from the forecast of that month's year, which in January is the year before. */
function unpaidPay(context: PayoutContext, forecast: YearForecast, month: MonthKey): TracedFigure[] {
  const holding = yearOfMonth(month) === forecast.year ? forecast : context.yearBefore()
  return holding.categories
    .filter((entry) => entry.category.roles.includes(PACK_ROLES.arrears))
    .map((entry) => monthOfLine(entry.forecast, month))
    .filter((line) => !line.bases.includes('actual'))
    .map((line) => deducted(line.figure))
}

/**
 * Retained earnings and reserves the year starts with: nothing in a first period, the year-end
 * tab's figures when it holds the year before, or else the year before's own opening, less what it
 * paid out, plus its forecast profit after tax.
 */
function openingEquity(
  year: number,
  forecast: YearForecast,
  workbook: HrDooWorkbook,
  names: ForecastNames,
  rules: RuleSource,
  yearBefore: () => YearForecast,
): { readonly reserves: TracedFigure; readonly retained: TracedFigure } {
  if (forecast.period.first) {
    return { reserves: tracedFigure(names.capacity.noReserves, ZERO, 'ledger', []), retained: tracedFigure(names.capacity.nothingRetained, ZERO, 'ledger', []) }
  }
  const fromTab = equityBroughtForward(workbook.yearEndLines, year)
  if (fromTab !== null) {
    return fromTab
  }
  const prior = yearBefore()
  const before = openingEquity(year - 1, prior, workbook, names, rules, () => forecastYear(workbook, year - 2, forecast.asOf, names, rules))
  const steps = [
    before.retained,
    deducted(
      paidOutIn(
        year - 1,
        workbook.transactions.filter((row) => row.date <= forecast.asOf),
        workbook,
        prior,
        names,
      ),
    ),
    prior.profitAfterTax,
  ]
  return {
    reserves: before.reserves,
    retained: tracedFigure(names.capacity.retainedWithForecast(year), sumMoney(steps.map((step) => step.amount)), 'ledger', rulesOf(steps), steps),
  }
}

/**
 * The retained earnings after the newest year the year-end tab holds before the year, less what the
 * ledger paid out in each year since. The year's planned dividend comes off too once the tab holds the
 * year before, which it is paid from. Null without such a year.
 */
function keptProfitBefore(year: number, rows: readonly Transaction[], workbook: HrDooWorkbook, paidOutInYear: TracedFigure, names: ForecastNames): TracedFigure | null {
  const closedYears = [...new Set(workbook.yearEndLines.map((line) => line.year))].filter((closed) => closed < year).sort((earlier, later) => later - earlier)
  const [newest] = closedYears.flatMap((closed) => {
    const opening = equityBroughtForward(workbook.yearEndLines, closed + 1)
    return opening === null ? [] : [{ closed, retained: opening.retained }]
  })
  if (newest === undefined) {
    return null
  }
  const yearsBetween = Array.from({ length: year - newest.closed - 1 }, (_, offset) => newest.closed + 1 + offset)
  const paidThisYear = newest.closed === year - 1 ? paidOutInYear : paidOutOfLedger(year, rows, workbook, names)
  const steps = [newest.retained, ...yearsBetween.map((between) => deducted(paidOutOfLedger(between, rows, workbook, names))), deducted(paidThisYear)]
  return summed(names.capacity.keptProfit(year), steps, 'ledger')
}

/** Profit paid out in the year and the tax on it, read positive, with the dividend the plan still has to come in it. */
function paidOutIn(year: number, rows: readonly Transaction[], workbook: HrDooWorkbook, forecast: YearForecast, names: ForecastNames): TracedFigure {
  const fromLedger = paidOutOfLedger(year, rows, workbook, names)
  const planned = forecast.plannedDividend
  return planned === null ? fromLedger : summed(names.capacity.paidAndPlanned(year), [fromLedger, planned.gross], 'ledger')
}

/** Profit the ledger paid out in the year and the tax on it, read positive. */
function paidOutOfLedger(year: number, rows: readonly Transaction[], workbook: HrDooWorkbook, names: ForecastNames): TracedFigure {
  const slugs = categoriesWithRole(workbook.categories, PACK_ROLES.profitDistribution)
  const paid = rows.filter((row) => slugs.includes(row.category) && yearOf(row.date) === year)
  return withDrill(
    tracedFigure(names.capacity.paidOutIn(year), negateMoney(sumMoney(paid.map((row) => row.amount))), 'ledger', []),
    drillToTransactions({ period: { preset: 'year', year }, categories: slugs }),
  )
}

/** The share capital from the latest year-end tab before the year, else the statutory minimum. */
function shareCapitalOf(workbook: HrDooWorkbook, year: number, names: ForecastNames, rules: RuleSource): TracedFigure {
  const filed = filedShareCapital(workbook.yearEndLines, year - 1)
  if (filed !== null) {
    return tracedFigure(names.capacity.shareCapitalAt(filed.year), filed.amount, 'accountant', [])
  }
  const minimum = rules('hr.ztd.min-share-capital', civilDate(year, 12, 31))
  return tracedFigure(names.capacity.minimumCapital, minimum.value.minimumShareCapital.cents, 'ledger', [minimum.citation])
}

/** What the grants' clawback terms put at risk on a day, each grant with the last day its amount applies. */
function clawbackOn(workbook: HrDooWorkbook, on: CivilDate, names: ForecastNames): TracedFigure {
  const steps = workbook.grants.flatMap((grant) => {
    const exposure = clawbackExposure(grant, on)
    if (exposure === null) {
      return []
    }
    const named = { ...exposure.amount, label: names.capacity.clawbackOf(grant.slug, exposure.amount.label) }
    return [exposure.until === null ? named : { ...named, label: names.capacity.until(named.label), on: exposure.until }]
  })
  return { ...summed(names.capacity.atRisk, steps, 'assets'), on }
}
