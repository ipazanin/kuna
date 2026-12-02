import type { CivilDate } from '../../../../shared/calendar/civilDate'
import { dayLabel } from '../../../../shared/calendar/dayLabel'
import type { Money } from '../../../../shared/money/money'
import { plural } from '../../../../shared/text/translation'
import { transactionLink } from '../../transactions/presentation/transactionsLinks'
import { listedRowKey } from '../../workbook/domain/splits'
import { daysPastDue } from '../domain/ageing'
import type { MatchedInvoice, PaymentRow } from '../domain/invoiceMatching'
import type { InvoiceLine, InvoicePaymentLine } from './InvoiceList.vue'
import { invoiceLink } from './invoiceLinks'
import { words } from './words'

function paymentLine(prefix: string): (allocation: { payment: PaymentRow; amount: Money }, index: number) => InvoicePaymentLine {
  return (allocation, index) => ({
    key: `${prefix}-${listedRowKey(allocation.payment.transaction)}-${index}`,
    date: dayLabel(allocation.payment.transaction.date),
    amount: allocation.amount,
    to: transactionLink(allocation.payment.transaction),
  })
}

/** How an invoice shows in a list of invoices as of a day: when it was due or how late it is, what is still owed and the payments matched to it. */
export function invoiceLineOf(invoice: MatchedInvoice, client: string, asOf: CivilDate): InvoiceLine {
  const days = daysPastDue(invoice, asOf)
  const { due } = invoice.invoice
  const open = invoice.remaining > 0
  const timing =
    !open || days < 0
      ? due === null
        ? words.panel.noDueDate
        : words.panel.due(dayLabel(due))
      : due === null
        ? plural(words.panel.sinceIssue(days), days)
        : days === 0
          ? words.panel.dueToday
          : plural(words.panel.pastDue(days), days)
  return {
    id: invoice.invoice.id,
    to: invoiceLink(invoice.invoice),
    number: invoice.invoice.number,
    client,
    item: invoice.invoice.item,
    issued: dayLabel(invoice.invoice.issued),
    timing,
    late: open && due !== null && days > 0,
    amount: invoice.invoice.amount,
    remaining: invoice.remaining,
    status: invoice.status,
    received: invoice.received === null ? null : dayLabel(invoice.received),
    payments: invoice.allocations.map(paymentLine('paid')),
    overpayments: invoice.overpayments.map(paymentLine('over')),
  }
}
