import type { DateRange } from '../../../../shared/calendar/dateRange'
import { INVOICE_RECORDS } from './coreKinds'
import { labelWords } from '../../../../shared/storage/domain/recordCodec'
import type { RecordCodec } from '../../../../shared/storage/domain/recordCodec'
import { amountText, filledFields } from '../../../../shared/storage/domain/recordFields'
import { keyOfRecordId, recordIdOf } from '../../../../shared/storage/domain/recordId'
import type { RecordId } from '../../../../shared/storage/domain/recordId'
import { problemOf, refusedProblems } from '../../../../shared/storage/domain/recordsRead'
import type { Reading, RecordProblem, RecordsRead } from '../../../../shared/storage/domain/recordsRead'
import { sharedKeys } from '../../../../shared/storage/domain/sharedKeys'
import { keyedId, optionalPeriod, refusalOr, refuse, slugOf, textOf } from '../../../../shared/storage/domain/storedFields'
import type { BookFault, StoredFields } from '../../../../shared/storage/domain/storedFields'
import { linesOfText, registerLinesProblems, textOfLines } from '../../invoicing/domain/invoiceLine'
import type { Invoice } from './workbook'
import type { CompanyBookProblem } from './companyBookProblem'

/** What an invoice is kept by: its client and its number. */
export function invoiceKeyOf(invoice: Pick<Invoice, 'client' | 'number'>): string {
  return JSON.stringify([invoice.client, invoice.number])
}

export function invoiceIdOf(invoice: Pick<Invoice, 'client' | 'number'>): RecordId {
  return recordIdOf(INVOICE_RECORDS, invoiceKeyOf(invoice))
}

/** The number an invoice's id keeps it by, as for an invoice a write gives a new number. */
export function invoiceNumberOf(id: RecordId): string {
  const key: unknown = JSON.parse(keyOfRecordId(INVOICE_RECORDS, id))
  return Array.isArray(key) && typeof key[1] === 'string' ? key[1] : keyOfRecordId(INVOICE_RECORDS, id)
}

/**
 * An invoice needs its number, client, amount and issue date. A delivery period that cannot be read leaves the issue date standing for
 * it, and lines that do not read or do not add up to the amount leave the invoice without lines.
 */
export function invoiceOf(fields: StoredFields, id: RecordId | null): Invoice {
  const number = textOf(fields.number)
  if (number === '') {
    refuse<CompanyBookProblem>({ kind: 'invoice-no-number' })
  }
  const client = slugOf(fields.client)
  if (client === '') {
    refuse<CompanyBookProblem>({ kind: 'no-client' })
  }
  const amount = fields.amount?.money ?? refuse<CompanyBookProblem>({ kind: 'invoice-amount-not-a-number', text: textOf(fields.amount) })
  const issued = fields.issued?.date ?? refuse<CompanyBookProblem>({ kind: 'invoice-issued-not-a-date', text: textOf(fields.issued) })
  const due = fields.due === undefined ? null : (fields.due.date ?? refuse<CompanyBookProblem>({ kind: 'invoice-due-not-a-date', text: fields.due.text }))
  const period = deliveryPeriodOf(fields)
  const lines = textOf(fields.lines)
  const kept = lines === '' || registerLinesProblems(lines, amount).length > 0 ? null : linesOfText(lines)
  return {
    number,
    client,
    item: textOf(fields.item),
    ...(kept === null ? {} : { lines: kept }),
    amount,
    issued,
    due,
    deliveryPeriod: 'made' in period ? period.made : null,
    id: keyedId(id),
  }
}

export const INVOICE_CODEC: RecordCodec<Invoice, CompanyBookProblem> = {
  kind: INVOICE_RECORDS,
  key: (fields) => {
    const client = slugOf(fields.client)
    const number = textOf(fields.number)
    return client === '' || number === '' ? null : invoiceKeyOf({ client, number })
  },
  label: (fields) => labelWords([textOf(fields.number)]),
  make: invoiceOf,
  fieldsOf: (invoice) =>
    filledFields({
      number: invoice.number,
      client: invoice.client,
      item: invoice.item,
      lines: invoice.lines === undefined ? undefined : textOfLines(invoice.lines),
      amount: amountText(invoice.amount),
      issued: invoice.issued,
      due: invoice.due,
      period_from: invoice.deliveryPeriod?.from,
      period_to: invoice.deliveryPeriod?.to,
    }),
}

function deliveryPeriodOf(fields: StoredFields) {
  return refusalOr<DateRange | null, BookFault>(() => optionalPeriod(fields, 'period_from', 'period_to'))
}

/**
 * A number used twice for one client leaves out every record of it, since the matching would count
 * the invoice twice. A client the clients tab lacks, a delivery period that cannot be read and lines
 * that do not add up to the amount are reported, and the invoice kept.
 */
export function readInvoices(read: RecordsRead<Invoice, CompanyBookProblem>, clientSlugs: ReadonlySet<string>): Reading<Invoice, CompanyBookProblem> {
  const keyOf = (invoice: Invoice): string => `${invoice.client} ${invoice.number}`
  const shared = sharedKeys(
    read.records.map((stored) => stored.record),
    keyOf,
  )
  const invoices: Invoice[] = []
  const problems: RecordProblem<CompanyBookProblem>[] = refusedProblems(read)
  for (const stored of read.records) {
    const invoice = stored.record
    if (shared.has(keyOf(invoice))) {
      problems.push(problemOf<CompanyBookProblem>(stored, { kind: 'invoice-listed-twice', number: invoice.number, client: invoice.client }))
      continue
    }
    if (!clientSlugs.has(invoice.client)) {
      problems.push(problemOf<CompanyBookProblem>(stored, { kind: 'invoice-client-missing', client: invoice.client, number: invoice.number }))
    }
    const period = deliveryPeriodOf(stored.fields)
    if ('refused' in period) {
      problems.push(problemOf<CompanyBookProblem>(stored, { kind: 'invoice-period-unread', problem: period.refused }))
    }
    const lines = registerLinesProblems(textOf(stored.fields.lines), invoice.amount)
    if (lines.length > 0) {
      problems.push(problemOf<CompanyBookProblem>(stored, { kind: 'invoice-bad-lines', problems: lines }))
    }
    invoices.push(invoice)
  }
  return { facts: invoices, problems }
}
