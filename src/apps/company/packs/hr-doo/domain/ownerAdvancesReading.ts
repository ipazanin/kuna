import { ownerShareProblem, ownerShareText, storedOwnerShare } from '../../../owner-share/domain/ownerShare'
import { withIdField } from '../../../../../shared/storage/domain/recordCodec'
import type { RecordCodec } from '../../../../../shared/storage/domain/recordCodec'
import { amountText, filledFields } from '../../../../../shared/storage/domain/recordFields'
import { keyOfRecordId } from '../../../../../shared/storage/domain/recordId'
import type { RecordId } from '../../../../../shared/storage/domain/recordId'
import { ITEM_RECORDS, LABEL_RECORDS } from '../../../workbook/domain/coreKinds'
import { SHARED_ID_REASON, idSharing, problemOf, recordWithId, refusedProblems } from '../../../../../shared/storage/domain/recordsRead'
import type { Reading, RecordProblem, RecordsRead } from '../../../../../shared/storage/domain/recordsRead'
import { idsOf, idsText, ownId, refuse, slugOf, textOf } from '../../../../../shared/storage/domain/storedFields'
import type { StoredFields } from '../../../../../shared/storage/domain/storedFields'
import { ADVANCE_BUCKETS } from '../../../workbook/domain/workbook'
import type { OwnerAdvance, Workbook } from '../../../workbook/domain/workbook'
import { advanceItemProblems } from './advanceRepayments'
import type { AdvanceItemProblem } from './advanceRepayments'
import { OWNER_ADVANCE_RECORDS } from './hrDooKinds'
import type { CompanyBookProblem } from '../../../workbook/domain/companyBookProblem'
import { packProblem } from './hrDooProblem'
import type { RecordLabel } from '../../../../../shared/storage/domain/recordLabel'

/** A cost the owner paid as the owner-advances tab holds it, before its category is looked up. */
export type OwnerAdvanceEntry = Omit<OwnerAdvance, 'family' | 'bucket'> & {
  /** The items of the payments to the owner that paid it back. Left out while none did. */
  readonly repaidBy?: readonly RecordId[]
}

/**
 * The items that paid each advance back, by the advance's id, in books that keep items. Books from before items have none, since
 * they match their advances to the payments to the owner on every read.
 */
export type RepaidBy = ReadonlyMap<RecordId, readonly RecordId[]>

/** The advances that count, and in books that keep items what paid each back. */
export interface OwnerAdvancesReading extends Reading<OwnerAdvance, CompanyBookProblem> {
  readonly repaidBy: RepaidBy | null
}

/**
 * A negative amount, the owner's private share of a company payment, belongs on the splits tab, so
 * it is refused.
 */
export function ownerAdvanceOf(fields: StoredFields, id: RecordId | null): OwnerAdvanceEntry {
  const date = fields.date === undefined ? refuse(packProblem({ kind: 'no-date' })) : (fields.date.date ?? refuse(packProblem({ kind: 'not-a-date-cell', text: fields.date.text })))
  const amount = fields.amount === undefined ? refuse(packProblem({ kind: 'no-amount' })) : (fields.amount.money ?? refuse(packProblem({ kind: 'not-a-number', text: fields.amount.text })))
  if (amount === 0) {
    refuse(packProblem({ kind: 'zero' }))
  }
  if (amount < 0) {
    refuse(packProblem({ kind: 'negative-advance' }))
  }
  const category = slugOf(fields.category)
  if (category === '') {
    refuse(packProblem({ kind: 'no-category' }))
  }
  const repaidBy = idsOf(fields.items, ITEM_RECORDS)
  const labels = idsOf(fields.label_ids, LABEL_RECORDS)
  return {
    date,
    amount,
    description: textOf(fields.description),
    category,
    ownerShare: storedOwnerShare(fields.owner_share),
    id: ownId(id),
    ...(repaidBy.length === 0 ? {} : { repaidBy }),
    ...(labels.length === 0 ? {} : { labels }),
  }
}

/** An owner's advance named by its description, its amount and its day. */
function ownerAdvanceLabel(fields: StoredFields): RecordLabel {
  return [textOf(fields.description), { kind: 'money', field: fields.amount }, { kind: 'day', field: fields.date }]
}

export const OWNER_ADVANCE_CODEC: RecordCodec<OwnerAdvanceEntry, CompanyBookProblem> = withIdField(OWNER_ADVANCE_RECORDS, ownerAdvanceLabel, ownerAdvanceOf, (advance) =>
  filledFields({
    date: advance.date,
    amount: amountText(advance.amount),
    description: advance.description,
    category: advance.category,
    owner_share: ownerShareText(advance.ownerShare),
    items: idsText(advance.repaidBy ?? [], ITEM_RECORDS),
    label_ids: idsText(advance.labels ?? [], LABEL_RECORDS),
  }),
)

/**
 * A cost the owner paid counts as a cost, so a category outside the operating and taxes buckets leaves it out. An owner share it
 * cannot read is reported and counts as none. In books that keep items each advance names the items that paid it back, none while
 * it is open, and books from before items name none, since they match each advance to the payments on every read. A label the
 * labels tab lacks is reported, and the advance carries the others.
 */
export function readOwnerAdvances(
  read: RecordsRead<OwnerAdvanceEntry, CompanyBookProblem>,
  categories: readonly { readonly slug: string; readonly family: string; readonly bucket: OwnerAdvance['bucket'] }[],
  itemsStored: boolean,
  labels: ReadonlySet<RecordId>,
): OwnerAdvancesReading {
  const categoryBySlug = new Map(categories.map((category) => [category.slug, category]))
  const sharesId = idSharing(read)
  const advances: OwnerAdvance[] = []
  const problems: RecordProblem<CompanyBookProblem>[] = refusedProblems(read)
  for (const stored of read.records) {
    const share = ownerShareProblem(stored.fields.owner_share)
    if (share !== null) {
      problems.push(problemOf(stored, share))
    }
    const { category: slug } = stored.record
    const category = categoryBySlug.get(slug)
    if (category === undefined) {
      problems.push(problemOf(stored, packProblem({ kind: 'not-on-categories', category: slug })))
    } else if (!(ADVANCE_BUCKETS as readonly string[]).includes(category.bucket)) {
      problems.push(problemOf(stored, packProblem({ kind: 'advance-bucket', category: slug, bucket: category.bucket })))
    } else if (sharesId(stored)) {
      problems.push(problemOf(stored, SHARED_ID_REASON))
    } else {
      const { repaidBy: _repaidBy, labels: carried = [], ...advance } = stored.record
      carried.filter((label) => !labels.has(label)).forEach((label) => problems.push(problemOf(stored, packProblem({ kind: 'no-label', label: keyOfRecordId(LABEL_RECORDS, label) }))))
      const known = carried.filter((label) => labels.has(label))
      advances.push({ ...advance, family: category.family, bucket: category.bucket, ...(known.length === 0 ? {} : { labels: known }) })
    }
  }
  const repaidBy = new Map(advances.map((advance) => [advance.id, recordWithId(read, advance.id)?.record.repaidBy ?? []]))
  return { facts: advances, problems, repaidBy: itemsStored ? repaidBy : null }
}

/** The problems of the items the advances name as what paid them back, each on its advance. */
export function advanceItemProblemsOf(
  read: RecordsRead<OwnerAdvanceEntry, CompanyBookProblem>,
  reading: OwnerAdvancesReading,
  ledger: Pick<Workbook, 'transactions' | 'splits' | 'categories'>,
): RecordProblem<AdvanceItemProblem>[] {
  if (reading.repaidBy === null) return []
  return [...advanceItemProblems(reading.facts, reading.repaidBy, ledger)].flatMap(([id, problems]) =>
    problems.map((problem) => problemOf({ id, label: recordWithId(read, id)?.label ?? [id] }, problem)),
  )
}
