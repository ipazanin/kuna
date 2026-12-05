import type { BillingItem } from './billingPlan'
import type { CompanyBookProblem } from './companyBookProblem'
import { BILLING_RECORDS } from './coreKinds'
import { withIdField } from '../../../../shared/storage/domain/recordCodec'
import type { RecordCodec } from '../../../../shared/storage/domain/recordCodec'
import { amountText, filledFields } from '../../../../shared/storage/domain/recordFields'
import type { RecordId } from '../../../../shared/storage/domain/recordId'
import { SHARED_ID_REASON, idSharing, problemOf, refusedProblems } from '../../../../shared/storage/domain/recordsRead'
import type { Reading, RecordProblem, RecordsRead } from '../../../../shared/storage/domain/recordsRead'
import { ownId, positiveMoney, refuse, requiredDate, slugOf, textOf } from '../../../../shared/storage/domain/storedFields'
import type { StoredFields } from '../../../../shared/storage/domain/storedFields'
import type { RecordLabel } from '../../../../shared/storage/domain/recordLabel'

export function billingItemOf(fields: StoredFields, id: RecordId | null): BillingItem {
  const item = textOf(fields.item)
  if (item === '') refuse<CompanyBookProblem>({ kind: 'no-item' })
  const date = fields.date === undefined ? refuse<CompanyBookProblem>({ kind: 'no-date' }) : requiredDate(fields, 'date')
  const amount = positiveMoney(fields, 'amount')
  const client = slugOf(fields.client)
  if (client === '') refuse<CompanyBookProblem>({ kind: 'no-client' })
  return { item, date, amount, client, description: textOf(fields.description), id: ownId(id) }
}

/** A billing plan item named by what it bills, its client, its day and its amount. */
function billingItemLabel(fields: StoredFields): RecordLabel {
  return [textOf(fields.item), textOf(fields.client), { kind: 'day', field: fields.date }, { kind: 'money', field: fields.amount }]
}

export const BILLING_CODEC: RecordCodec<BillingItem, CompanyBookProblem> = withIdField(BILLING_RECORDS, billingItemLabel, billingItemOf, (item) =>
  filledFields({ item: item.item, date: item.date, amount: amountText(item.amount), client: item.client, description: item.description }),
)

/** What is to be invoiced. A client the clients tab does not name leaves the item out. */
export function readBillingPlan(read: RecordsRead<BillingItem, CompanyBookProblem>, clientSlugs: ReadonlySet<string>): Reading<BillingItem, CompanyBookProblem> {
  const sharesId = idSharing(read)
  const facts: BillingItem[] = []
  const problems: RecordProblem<CompanyBookProblem>[] = refusedProblems(read)
  for (const stored of read.records) {
    if (!clientSlugs.has(stored.record.client)) {
      problems.push(problemOf<CompanyBookProblem>(stored, { kind: 'client-not-on-tab', client: stored.record.client }))
    } else if (sharesId(stored)) {
      problems.push(problemOf(stored, SHARED_ID_REASON))
    } else {
      facts.push(stored.record)
    }
  }
  return { facts, problems }
}
