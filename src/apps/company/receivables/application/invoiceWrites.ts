import type { UnitOfWork } from '../../../../shared/storage/application/repository'
import type { RecordsRead } from '../../../../shared/storage/domain/recordsRead'
import { ITEM_WRITES } from '../../transactions/application/itemWrites'
import { definedClientSlugs } from '../../workbook/domain/clientsReading'
import { CLIENT_RECORDS, INVOICE_RECORDS } from '../../workbook/domain/coreKinds'
import { readInvoices } from '../../workbook/domain/invoicesReading'
import { textOf } from '../../../../shared/storage/domain/storedFields'
import type { StoredFields } from '../../../../shared/storage/domain/storedFields'
import type { ItemRecord } from '../../workbook/domain/splitsReading'
import type { Invoice } from '../../workbook/domain/workbook'
import { pickedEdits, pickedUntouched } from '../../../../shared/storage/domain/writeRules'
import type { WriteRules } from '../../../../shared/storage/domain/writeRules'
import { invoiceChangeRefusals } from '../domain/invoiceGuards'
import type { CompanyBookProblem } from '../../workbook/domain/companyBookProblem'
import type { CompanyWriteRefusal } from '../../workbook/domain/companyWriteRefusal'

function invoiceOfFields(fields: StoredFields): { readonly number: string; readonly amount: string | number; readonly lines: string } {
  return { number: textOf(fields.number), amount: fields.amount?.number ?? textOf(fields.amount), lines: textOf(fields.lines) }
}

/** An invoice's number is on no other record, whatever the client, its amount is above zero and its lines add up to it, and its client is on the clients tab. */
export const INVOICE_WRITES: WriteRules<Invoice, CompanyBookProblem, CompanyWriteRefusal> = {
  kind: INVOICE_RECORDS,
  reads: [CLIENT_RECORDS],
  undoable: true,
  read: (read, records) => readInvoices(read, definedClientSlugs(records.of(CLIENT_RECORDS))),
  refusals: (change) =>
    invoiceChangeRefusals(
      pickedEdits(change, invoiceOfFields),
      pickedUntouched(change, (fields) => ({ number: textOf(fields.number) })),
    ).map((refusal) => ({ kind: 'invoice', refusal })),
}

/** Deletes the invoice, and the payments placed on it wait to be placed again. */
export function removeInvoice(unit: UnitOfWork, items: RecordsRead<ItemRecord, CompanyBookProblem>, invoice: Invoice): void {
  unit.of(INVOICE_WRITES).remove(invoice)
  for (const { record } of items.records) {
    if (record.invoice === invoice.id) unit.of(ITEM_WRITES).change(record, { ...record, invoice: null })
  }
}
