import type { BillingItem } from '../../workbook/domain/billingPlan'
import { readBillingPlan } from '../../workbook/domain/billingPlanReading'
import { definedClientSlugs } from '../../workbook/domain/clientsReading'
import { BILLING_RECORDS, CLIENT_RECORDS } from '../../workbook/domain/coreKinds'
import { newRecordId, recordIdOf } from '../../../../shared/storage/domain/recordId'
import type { WriteRules } from '../../../../shared/storage/domain/writeRules'
import type { BillingItemDraft } from '../domain/fillRestOfYear'
import type { CompanyBookProblem } from '../../workbook/domain/companyBookProblem'

/** Items to invoice, checked by their reader against the clients as they are now. */
export const BILLING_WRITES: WriteRules<BillingItem, CompanyBookProblem> = {
  kind: BILLING_RECORDS,
  reads: [CLIENT_RECORDS],
  undoable: true,
  read: (read, records) => readBillingPlan(read, definedClientSlugs(records.of(CLIENT_RECORDS))),
  refusals: () => [],
}

/** A new item to invoice, its text trimmed and its client in lower case, with an id of its own. */
export function newBillingItem(draft: BillingItemDraft): BillingItem {
  return {
    item: draft.item.trim(),
    date: draft.date,
    amount: draft.amount,
    client: draft.client.trim().toLowerCase(),
    description: draft.description.trim(),
    id: recordIdOf(BILLING_RECORDS, newRecordId()),
  }
}
