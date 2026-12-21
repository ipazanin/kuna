import type { ExpectedInvoice } from '../../../../billingPlan/domain/expectedInvoices'
import type { Invoice } from '../../../../workbook/domain/workbook'
import type { HrDooWorkbook } from '../hrDooPart'
import { monthOf } from '../../../../../../shared/calendar/monthKey'
import type { MonthKey } from '../../../../../../shared/calendar/monthKey'
import { monthLabel } from '../../../../../../shared/calendar/monthLabel'
import { NAMES_A_PARTY } from '../../ruleset/tracedFigure'
import type { TracedFigure } from '../../ruleset/tracedFigure'
import { summed, tracedFigure } from '../payroll/payrollArithmetic'
import type { ForecastNames } from './forecastNames'

/** The month an invoice delivers in last, or its issue month when it names no delivery period. */
export function deliveredBy(invoice: Invoice): MonthKey {
  return monthOf(invoice.deliveryPeriod?.to ?? invoice.issued)
}

/** The billing plan rows still to invoice in one month, each on the day it becomes billable. Null when there are none. */
export function expectedRevenue(due: readonly ExpectedInvoice[], month: MonthKey, clientName: (slug: string) => string, names: ForecastNames): TracedFigure | null {
  if (due.length === 0) {
    return null
  }
  const rows = due.flatMap((invoice) =>
    invoice.items.map((openRow): TracedFigure => ({
      ...tracedFigure(names.billable(openRow.row.item, clientName(invoice.client)), openRow.open, 'plan', []),
      on: openRow.row.date,
      [NAMES_A_PARTY]: true,
    })),
  )
  return summed(names.plannedRevenue(monthLabel(month)), rows, 'plan')
}

/** The billing plan's rows dated in a month, all of them, as the plan a month the ledger settles is compared with. Null when it has none. */
export function billedPlan(known: HrDooWorkbook, month: MonthKey, clientName: (slug: string) => string, names: ForecastNames): TracedFigure | null {
  const rows = known.billingPlan.filter((row) => monthOf(row.date) === month)
  if (rows.length === 0) {
    return null
  }
  return summed(
    names.billedPlan(monthLabel(month)),
    rows.map((row) => ({ ...tracedFigure(names.itemFor(row.item, clientName(row.client)), row.amount, 'plan', []), on: row.date, [NAMES_A_PARTY]: true })),
    'plan',
  )
}
