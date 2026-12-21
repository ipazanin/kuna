import { yearOf } from '../../../../../../shared/calendar/civilDate'
import { monthOf } from '../../../../../../shared/calendar/monthKey'
import { monthLabel } from '../../../../../../shared/calendar/monthLabel'
import type { AssetBooks } from '../assets/assetBooks'
import { citLiability } from '../cit/citLiability'
import type { CitLiability, TaxPeriod } from '../cit/citLiability'
import { citSchedule, firstAdvanceAtNewAmount } from '../cit/citSchedule'
import type { CitSchedule } from '../cit/citSchedule'
import { matchCitPayments, outstandingFigure } from '../cit/matchCitPayments'
import { closedYearReturn } from '../cit/priorReturn'
import type { PriorReturn } from '../cit/priorReturn'
import type { TaxBase } from '../cit/taxBase'
import { summed, tracedFigure } from '../payroll/payrollArithmetic'
import { scheduledLine } from './forecastLines'
import type { ForecastCalendar, ForecastLine } from './forecastLines'
import type { ForecastNames } from './forecastNames'
import type { CitForecast, ForecastContext } from './forecastYear'
import { uncapitalised } from '../../../../../../shared/text/capitalised'

export interface ScheduledLines {
  readonly depreciation: ForecastLine
  readonly smallInventory: ForecastLine
  readonly disposals: ForecastLine
  readonly grantRelease: ForecastLine
}

/** Depreciation, write-offs and the grant release of every month of the year, from the asset and grant engines. */
export function scheduledLines(calendar: ForecastCalendar, books: AssetBooks, year: number, names: ForecastNames): ScheduledLines {
  const writtenOff = (treatment: 'small-inventory' | 'depreciated', label: string) =>
    scheduledLine(calendar, label, (month) =>
      summed(
        names.inMonth(label, monthLabel(month)),
        books.schedules.flatMap((schedule) =>
          schedule.treatment === treatment && schedule.writeOff !== null && monthOf(schedule.writeOff.on) === month
            ? [{ ...schedule.writeOff.figure, label: `${schedule.asset.name}, ${uncapitalised(schedule.writeOff.figure.label)}` }]
            : [],
        ),
        'assets',
      ),
    )
  return {
    depreciation: scheduledLine(calendar, names.depreciation, (month) =>
      summed(
        names.depreciationIn(monthLabel(month)),
        books.schedules.flatMap((schedule) =>
          schedule.months
            .filter((entry) => entry.month === month)
            .map((entry) => tracedFigure(schedule.asset.name, entry.charge, 'assets', schedule.years.find((charge) => charge.year === year)?.charge.rules ?? [])),
        ),
        'assets',
      ),
    ),
    smallInventory: writtenOff('small-inventory', names.smallInventory),
    disposals: writtenOff('depreciated', names.disposals),
    grantRelease: scheduledLine(calendar, names.grantReleased, (month) =>
      summed(
        names.grantReleasedIn(monthLabel(month)),
        books.grants.flatMap((schedule) =>
          schedule.months
            .filter((entry) => entry.month === month && entry.released !== 0)
            .map((entry) => tracedFigure(schedule.grant.slug, entry.released, 'assets', schedule.years.find((released) => released.year === year)?.released.rules ?? [])),
        ),
        'assets',
      ),
    ),
  }
}

/** The schedules of every year from the first tax period, matched to the bank rows, and the year's liability on them. */
export function citOf(context: ForecastContext, period: TaxPeriod, base: TaxBase): { readonly liability: CitLiability; readonly forecast: CitForecast } {
  const { known, year, asOf, registered, names, rules } = context
  const facts = known.companyFacts
  const firstYear = yearOf(registered)
  const returnOf = (taxYear: number): PriorReturn => closedYearReturn(known.yearEndLines, taxYear, registered, rules) ?? context.forecastOf(taxYear).liability
  const returnsBefore = (taxYear: number) => [taxYear - 1, taxYear - 2].filter((prior) => prior >= firstYear).map(returnOf)
  const schedules = Array.from({ length: year - firstYear + 1 }, (_, offset) => firstYear + offset).map((taxYear) => citSchedule(taxYear, returnsBefore(taxYear), facts, rules))
  const own = schedules[schedules.length - 1] as CitSchedule
  const matching = matchCitPayments(schedules, known.transactions, known.categories, asOf)
  const obligations = matching.obligations.filter((entry) => own.obligations.includes(entry.obligation))
  const advancesPaid = matching.advancesPaid.find((entry) => entry.year === year)?.paid ?? summed(names.advancesPaid(year), [], 'ledger')
  const advancesToCome = summed(names.advancesToCome(year), obligations.filter((entry) => entry.obligation.kind === 'advance' && entry.outstanding > 0).map(outstandingFigure), 'ledger')
  const liability = citLiability(base, period, summed(names.advancesPaidAndToCome(year), [advancesPaid, advancesToCome], 'ledger'), rules)
  const thisReturn = closedYearReturn(known.yearEndLines, year, registered, rules) ?? liability
  const nextYear = citSchedule(year + 1, [thisReturn, ...(year - 1 >= firstYear ? [returnOf(year - 1)] : [])], facts, rules)
  const newAdvanceMonth = firstAdvanceAtNewAmount(year + 1, rules)
  return {
    liability,
    forecast: {
      obligations,
      history: matching.obligations,
      advancesPaid,
      advancesToCome,
      nextYear,
      balanceDue: nextYear.obligations.find((entry) => entry.kind === 'balance-due' && entry.taxYear === year) ?? null,
      newAdvance: nextYear.obligations.find((entry) => entry.kind === 'advance' && entry.month === newAdvanceMonth) ?? null,
      unmatched: matching.unmatched,
    },
  }
}
