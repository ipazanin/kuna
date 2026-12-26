// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'

import { billingTotals } from '../src/apps/company/billingPlan/domain/billingTotals'
import { expectedInvoices } from '../src/apps/company/billingPlan/domain/expectedInvoices'
import { itemStatistics } from '../src/apps/company/billingPlan/domain/itemStatistics'
import { plannedAgainstInvoiced } from '../src/apps/company/billingPlan/domain/plannedAgainstInvoiced'
import { billingRowLink } from '../src/apps/company/billingPlan/presentation/billingRowLinks'
import { billedRowsOf, billingRowView, billingView } from '../src/apps/company/billingPlan/presentation/billingView'
import { invoiceLink } from '../src/apps/company/receivables/presentation/invoiceLinks'
import { chartTokens } from '../src/shared/charts/chartTokens'
import { recordIdOf } from '../src/shared/storage/domain/recordId'
import type { BillingItem } from '../src/apps/company/workbook/domain/billingPlan'
import { BILLING_RECORDS } from '../src/apps/company/workbook/domain/coreKinds'
import { NO_CLIENT_INVOICING } from '../src/apps/company/workbook/domain/workbook'
import type { Invoice } from '../src/apps/company/workbook/domain/workbook'
import { invoiceOf, planRow } from './fixtures/billingPlan'

function figuresOf(plan: readonly BillingItem[], invoices: readonly Invoice[]) {
  return {
    totals: billingTotals(plan, invoices),
    matches: plannedAgainstInvoiced(plan, invoices),
    statistics: itemStatistics(plan),
    expected: expectedInvoices(plan, invoices),
  }
}

function viewOf(plan: readonly BillingItem[], invoices: readonly Invoice[], year: number) {
  return billingView(figuresOf(plan, invoices), { clients: [], invoices }, year, chartTokens())
}

describe('billingView', () => {
  it('lists the year’s plan rows newest date first, in the tab’s order within a date', () => {
    const plan = [
      planRow('Monthly Fee', '2026-08-31', 5000, 'north', 'August fee'),
      planRow('Monthly Fee', '2026-09-30', 5000, 'north', 'September fee'),
      planRow('Subscription', '2026-09-30', 200, 'north', 'September subscription'),
      planRow('Plane Tickets', '2026-09-12', 140, 'north', 'September ticket'),
      planRow('Monthly Fee', '2025-12-31', 5000, 'north', 'December fee'),
    ]
    const view = viewOf(plan, [invoiceOf('8-1-26', 10000, '2026-08-20')], 2026)

    expect(view.rows.map((row) => row.description)).toEqual(['September fee', 'September subscription', 'September ticket', 'August fee'])
    expect(view.rowsSummary).toBe('4 rows, 3 not invoiced yet')
  })

  it('sums the year in one line and names its largest item', () => {
    const plan = [
      planRow('Monthly Fee', '2026-08-31', 5000, 'north', 'August fee'),
      planRow('Monthly Fee', '2026-09-30', 5000, 'north', 'September fee'),
      planRow('Subscription', '2026-09-30', 200, 'north', 'September subscription'),
    ]
    const view = viewOf(plan, [invoiceOf('8-1-26', 5000, '2026-09-02')], 2026)

    expect(view.yearLine).toEqual({ planned: 1020000, invoiced: 500000, notInvoiced: 520000, rowCount: 3, openRowCount: 2, issuedInYear: 1 })
    expect(view.monthsSummary).toBe('1 of 2 months invoiced, €5,200.00 not invoiced yet')
    expect(view.itemsSummary).toBe('2 items in 2026, Monthly Fee the largest at 98%')
  })

  it('names the client of an invoice above the plan by its short name when the clients tab has no name for it, and links its page', () => {
    const invoice = invoiceOf('8-1-26', 7000, '2026-08-20', 'north')
    const view = viewOf([planRow('Monthly Fee', '2026-08-31', 5000, 'north')], [invoice], 2026)

    const august = view.months.find((month) => month.month === '2026-08')
    expect(august?.withoutPlanLines.map((line) => [line.number, line.clientName, line.to])).toEqual([['8-1-26', 'north', invoiceLink(invoice)]])
  })
})

describe('billingRowView', () => {
  it('shows a row of any year with its client by name, what is not invoiced yet and the invoices that billed it, each linking its page', () => {
    const fee = planRow('Monthly Fee', '2025-12-31', 5000, 'north', 'December fee')
    const invoice = invoiceOf('1-1-26', 3000, '2026-01-10')
    const plan = [fee, planRow('Monthly Fee', '2026-01-31', 5000, 'north', 'January fee')]

    const row = billingRowView(figuresOf(plan, [invoice]), [{ slug: 'north', name: 'Northwind', ibans: [], invoicing: NO_CLIENT_INVOICING }], fee.id, chartTokens())

    expect(row).toMatchObject({ item: 'Monthly Fee', clientName: 'Northwind', amount: 500000, open: 200000, status: 'part', to: billingRowLink(fee) })
    expect(row?.invoices.map((share) => [share.number, share.amount, share.to])).toEqual([['1-1-26', 300000, invoiceLink(invoice)]])
  })

  it('finds no row for an id the plan does not hold', () => {
    const plan = [planRow('Monthly Fee', '2026-01-31', 5000)]

    expect(billingRowView(figuresOf(plan, []), [], recordIdOf(BILLING_RECORDS, 'no-such-row'), chartTokens())).toBeNull()
  })
})

describe('billedRowsOf', () => {
  it('lists the rows whose Invoiced by names the invoice, oldest first, with what it billed of each', () => {
    const december = planRow('Monthly Fee', '2025-12-31', 5000, 'north', 'December fee')
    const january = planRow('Monthly Fee', '2026-01-31', 5000, 'north', 'January fee')
    const february = planRow('Monthly Fee', '2026-02-28', 5000, 'north', 'February fee')
    const earlier = invoiceOf('12-1-25', 3000, '2025-12-15')
    // 1-1-26 first fills what is left of December, 2,000, then 5,000 of January, and its last 1,000 reaches February ahead.
    const invoice = invoiceOf('1-1-26', 8000, '2026-01-10')
    const plan = [december, january, february, planRow('Monthly Fee', '2026-03-31', 5000, 'north', 'March fee')]
    const figures = figuresOf(plan, [earlier, invoice])

    const billed = billedRowsOf(figures, [], invoice.id, chartTokens())

    expect(billed.map(({ row, billed: amount }) => [row.description, amount, row.to])).toEqual([
      ['December fee', 200000, billingRowLink(december)],
      ['January fee', 500000, billingRowLink(january)],
      ['February fee', 100000, billingRowLink(february)],
    ])
    for (const { row } of billed) {
      expect(billingRowView(figures, [], row.id, chartTokens())?.invoices.map((share) => share.number)).toContain('1-1-26')
    }
  })

  it('lists no row for an invoice billed wholly above the plan', () => {
    const invoice = invoiceOf('5-1-26', 700, '2026-05-20', 'lumen')

    expect(billedRowsOf(figuresOf([planRow('Monthly Fee', '2026-05-31', 5000, 'north')], [invoice]), [], invoice.id, chartTokens())).toEqual([])
  })
})
