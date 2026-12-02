import { latestOf } from '../../../../shared/calendar/civilDate'
import type { CivilDate } from '../../../../shared/calendar/civilDate'
import { expectedInvoices } from '../../billingPlan/domain/expectedInvoices'
import type { ExpectedInvoice } from '../../billingPlan/domain/expectedInvoices'
import { amountsOwed } from '../../receivables/domain/ageing'
import type { AmountsOwed } from '../../receivables/domain/ageing'
import { daysToPaid } from '../../receivables/domain/daysToPaid'
import type { DaysToPaid } from '../../receivables/domain/daysToPaid'
import { receivablesOf } from '../../receivables/domain/invoiceMatching'
import type { ClientReceivables } from '../../receivables/domain/invoiceMatching'
import type { Workbook } from '../../workbook/domain/workbook'

/** Where one client stands over every month: its invoices with the payments matched to them, what it owes, how long it takes to pay and what the plan still has to bill it. */
export interface ClientStanding {
  readonly receivables: ClientReceivables
  /** As of the newest booking, null while the ledger has none. */
  readonly owed: AmountsOwed | null
  readonly asOf: CivilDate | null
  /** Over every invoice paid. */
  readonly paid: DaysToPaid
  /** Whether any row of the billing plan names the client. */
  readonly planned: boolean
  /** The plan's months the invoices have not billed yet, oldest first. */
  readonly toInvoice: readonly ExpectedInvoice[]
}

/** The standing of the client the short name names, read from the books as booked, or null when the clients tab and the invoices name no such client. */
export function clientStanding(booked: Workbook, slug: string): ClientStanding | null {
  const receivables = receivablesOf(booked).clients.find((entry) => entry.client.slug === slug)
  if (receivables === undefined) return null
  const asOf = latestOf(booked.transactions.map((transaction) => transaction.date))
  return {
    receivables,
    owed: asOf === null ? null : amountsOwed(receivables.invoices, asOf),
    asOf,
    paid: daysToPaid(receivables.invoices, null),
    planned: booked.billingPlan.some((row) => row.client === slug),
    toInvoice: expectedInvoices(booked.billingPlan, booked.invoices).filter((expected) => expected.client === slug),
  }
}
