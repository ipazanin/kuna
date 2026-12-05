import { sumMoney } from '../../../../shared/money/money'
import type { Money } from '../../../../shared/money/money'
import { restOfWhole } from '../../../../shared/money/partsOfWhole'
import { ownerShareProblem, ownerShareText, storedOwnerShare } from '../../owner-share/domain/ownerShare'
import type { OwnerShare } from '../../owner-share/domain/ownerShare'
import { INVOICE_RECORDS, ITEM_RECORDS, LABEL_RECORDS, SPLIT_PART_RECORDS } from './coreKinds'
import { withIdField } from '../../../../shared/storage/domain/recordCodec'
import type { RecordCodec } from '../../../../shared/storage/domain/recordCodec'
import { amountText, filledFields } from '../../../../shared/storage/domain/recordFields'
import { keyOfRecordId, recordIdOf } from '../../../../shared/storage/domain/recordId'
import type { RecordId } from '../../../../shared/storage/domain/recordId'
import { SHARED_ID_REASON, idSharing, problemOf } from '../../../../shared/storage/domain/recordsRead'
import type { ReadRecord, Reading, RecordProblem, RecordsRead } from '../../../../shared/storage/domain/recordsRead'
import { partOrder, rowsOfSplitKey } from './splits'
import type { LedgerSplit, SplitKey, SplitPart, StoredSplit } from './splits'
import { idsOf, idsText, ownId, refusalOr, refuse, requiredDate, requiredMoney, slugOf, textOf } from '../../../../shared/storage/domain/storedFields'
import type { StoredFields } from '../../../../shared/storage/domain/storedFields'
import type { Category, Transaction } from './workbook'
import type { RecordLabel } from '../../../../shared/storage/domain/recordLabel'
import { UNCLASSIFIED } from './bucket'
import type { CompanyBookProblem, PartsProblem } from './companyBookProblem'

/** One record of the `splits` tab: the key of a ledger row and one part of it. */
export interface SplitTabRow {
  readonly key: SplitKey
  readonly amount: Money
  /** Blank when the field is. */
  readonly category: string
  readonly note: string
  readonly ownerShare: OwnerShare | null
  readonly id: RecordId
}

interface SplitsReading extends Reading<SplitTabRow, CompanyBookProblem> {
  /** Each split whose guards pass, in the order its first part comes, its parts larger first. */
  readonly splits: readonly LedgerSplit[]
}

interface SplitParts {
  readonly key: SplitKey
  /** The ledger rows the key finds. */
  readonly found: readonly Transaction[]
  readonly parts: ReadRecord<SplitTabRow>[]
  /** How many records with this key cannot be read as a part. */
  unreadable: number
}

export function splitPartOf(fields: StoredFields, id: RecordId | null): SplitTabRow {
  const key = keyOfFields(fields)
  return { key, amount: requiredMoney(fields, 'amount'), category: slugOf(fields.category), note: textOf(fields.note), ownerShare: storedOwnerShare(fields.owner_share), id: ownId(id) }
}

/** A part of a split named by its category, its amount and its day. */
function splitPartLabel(fields: StoredFields): RecordLabel {
  return [textOf(fields.category), { kind: 'money', field: fields.amount }, { kind: 'day', field: fields.date }]
}

export const SPLIT_PART_CODEC: RecordCodec<SplitTabRow, CompanyBookProblem> = withIdField(SPLIT_PART_RECORDS, splitPartLabel, splitPartOf, (part) =>
  filledFields({
    date: part.key.date,
    account: part.key.account,
    row_amount: amountText(part.key.rowAmount),
    row_balance: amountText(part.key.rowBalance),
    row_id: part.key.rowId,
    amount: amountText(part.amount),
    category: part.category,
    note: part.note,
    owner_share: ownerShareText(part.ownerShare),
  }),
)

function keyOfFields(fields: StoredFields): SplitKey {
  const date = requiredDate(fields, 'date')
  const account = slugOf(fields.account)
  if (account === '') refuse<CompanyBookProblem>({ kind: 'no-account' })
  return { date, account, rowAmount: requiredMoney(fields, 'row_amount'), rowBalance: requiredMoney(fields, 'row_balance'), rowId: textOf(fields.row_id) || null }
}

/** The key a stored part names its bank row by, or null for one whose key cannot be read. */
export function storedSplitKey(fields: StoredFields): SplitKey | null {
  const key = refusalOr<SplitKey, CompanyBookProblem>(() => keyOfFields(fields))
  return 'made' in key ? key.made : null
}

/**
 * The parts of split ledger rows. The parts whose keys find the same ledger row make one split of it, a
 * key finding its row by the row id it holds, or without one by the date, account, row amount and row
 * balance. A split is refused whole, each of its parts reported, when the key finds no row or several,
 * a part of it cannot be read, it has fewer than
 * two parts, a part is zero or has the other sign to the row, the parts do not add up to the row, a
 * part's category is not on the categories tab, or a part has no id or one another part holds. The
 * bank row then counts whole. A part whose owner share cannot be read is reported and counts with none.
 */
export function readSplits(read: RecordsRead<SplitTabRow, CompanyBookProblem>, transactions: readonly Transaction[], categories: readonly Category[]): SplitsReading {
  const problems: RecordProblem<CompanyBookProblem>[] = []
  const groups = new Map<Transaction | string, SplitParts>()
  const groupOf = (key: SplitKey): SplitParts => {
    const found = rowsOfSplitKey(transactions, key)
    const id = found.length === 1 ? found[0]! : (key.rowId ?? `${key.date}|${key.account}|${key.rowAmount}|${key.rowBalance}`)
    const group = groups.get(id) ?? { key, found, parts: [], unreadable: 0 }
    groups.set(id, group)
    return group
  }
  for (const refused of read.refused) {
    problems.push(problemOf(refused, refused.reason))
    const key = storedSplitKey(refused.fields)
    if (key !== null) {
      groupOf(key).unreadable += 1
    }
  }
  const sharesId = idSharing(read)
  for (const stored of read.records) {
    const share = ownerShareProblem(stored.fields.owner_share)
    if (share !== null) {
      problems.push(problemOf(stored, share))
    }
    if (sharesId(stored)) {
      problems.push(problemOf(stored, SHARED_ID_REASON))
      groupOf(stored.record.key).unreadable += 1
    } else {
      groupOf(stored.record.key).parts.push(stored)
    }
  }

  const categoryBySlug = new Map(categories.map((category) => [category.slug, category]))
  const facts: SplitTabRow[] = []
  const splits: LedgerSplit[] = []
  for (const group of groups.values()) {
    const { found } = group
    const reasons = [...rowReasons(group, transactions), ...partReasons(group, categoryBySlug)]
    if (reasons.length > 0) {
      problems.push(...group.parts.map((stored) => problemOf<CompanyBookProblem>(stored, { kind: 'split-counts-whole', reasons })))
      continue
    }
    facts.push(...group.parts.map((stored) => stored.record))
    splits.push({
      row: found[0]!,
      parts: group.parts
        .map(({ record: part }): SplitPart => {
          const category = categoryBySlug.get(part.category)!
          return { amount: part.amount, category: part.category, family: category.family, bucket: category.bucket, note: part.note, ownerShare: part.ownerShare, id: part.id }
        })
        .sort(partOrder),
    })
  }
  return { facts, problems, splits }
}

/** The parts the splits tab holds for the row, whether its split is among the counted ones or was refused. */
export function storedSplitOfTab(
  read: RecordsRead<SplitTabRow, unknown>,
  splits: readonly LedgerSplit[],
  row: Pick<Transaction, 'id' | 'date' | 'account' | 'amount' | 'balance' | 'rowId'>,
): StoredSplit {
  const findsRow = (key: SplitKey | null) => key !== null && rowsOfSplitKey([row], key).length === 1
  const parts = read.records
    .map(({ record }) => record)
    .filter((part) => findsRow(part.key))
    .sort(partOrder)
  return {
    parts,
    refused: parts.length > 0 && !splits.some((split) => split.row.id === row.id),
    unreadable: read.refused.filter((refused) => findsRow(storedSplitKey(refused.fields))).length,
  }
}

/** A split counts only on a ledger row that no other row shares its key with, since the screens find the split by that key. */
function rowReasons(group: SplitParts, transactions: readonly Transaction[]): PartsProblem[] {
  const { key, found, unreadable } = group
  const row = { account: key.account, date: key.date, amount: key.rowAmount, balance: key.rowBalance }
  const sharing = found.length === 1 ? transactions.filter((transaction) => transaction.id === found[0]!.id).length : 0
  const reasons: PartsProblem[] = []
  if (found.length === 0) reasons.push(key.rowId === null ? { kind: 'no-row', row } : { kind: 'no-row-with-id', rowId: key.rowId, row })
  if (found.length > 1) reasons.push(key.rowId === null ? { kind: 'several-rows', count: found.length, row } : { kind: 'several-rows-with-id', count: found.length, rowId: key.rowId })
  if (sharing > 1) reasons.push({ kind: 'shares-key', row })
  if (unreadable > 0) reasons.push({ kind: 'unreadable-parts', count: unreadable })
  return reasons
}

/** The parts against the row the key finds, or against the row amount the key holds when it finds none or several. */
function partReasons(group: SplitParts, categoryBySlug: ReadonlyMap<string, Category>): PartsProblem[] {
  const { parts } = group
  const rowAmount = group.found.length === 1 ? group.found[0]!.amount : group.key.rowAmount
  const reasons: PartsProblem[] = []
  if (parts.length + group.unreadable < 2) {
    reasons.push({ kind: 'one-part' })
  }
  for (const stored of parts) {
    const part = stored.record
    if (part.amount === 0) {
      reasons.push({ kind: 'part-zero', part: stored.label })
    } else if (Math.sign(part.amount) !== Math.sign(rowAmount)) {
      reasons.push({ kind: 'part-other-sign', part: stored.label })
    }
    if (part.category === '') {
      reasons.push({ kind: 'part-no-category', part: stored.label })
    } else if (!categoryBySlug.has(part.category)) {
      reasons.push({ kind: 'part-not-on-tab', category: part.category, part: stored.label })
    }
  }
  const amounts = parts.map((stored) => stored.record.amount)
  if (group.unreadable === 0 && parts.length >= 2 && restOfWhole(rowAmount, amounts) !== 0) {
    reasons.push({ kind: 'parts-add-up', total: sumMoney(amounts), rowAmount })
  }
  return reasons
}

/** One record of the `items` tab: what of a ledger row's money counts in which category. */
export interface ItemRecord {
  /** The `rowId` of the ledger row whose money it is. */
  readonly row: string
  /** The same sign as the row, never zero. */
  readonly amount: Money
  /** Blank, or one the categories tab lacks, only on a row's one item, which then waits on To review. */
  readonly category: string
  readonly note: string
  readonly ownerShare: OwnerShare | null
  /** The invoice whose payment this item is, or null for an item that pays none. */
  readonly invoice: RecordId | null
  /** The labels it carries, which count none of its money elsewhere. */
  readonly labels: readonly RecordId[]
  readonly id: RecordId
}

/**
 * A new item of a row, paying the invoice given or none and carrying the labels given or none. A write that adds an item builds it
 * here, and one that changes an item spreads the one held, so no writer drops a field it does not set.
 */
export function newItemRecord(
  row: string,
  id: RecordId,
  filed: Pick<ItemRecord, 'amount' | 'category' | 'note' | 'ownerShare'> & { readonly invoice?: RecordId | null; readonly labels?: readonly RecordId[] },
): ItemRecord {
  return { row, amount: filed.amount, category: filed.category, note: filed.note, ownerShare: filed.ownerShare, invoice: filed.invoice ?? null, labels: filed.labels ?? [], id }
}

function itemOf(fields: StoredFields, id: RecordId | null): ItemRecord {
  const row = textOf(fields.row_id)
  if (row === '') refuse<CompanyBookProblem>({ kind: 'no-row-id' })
  const invoice = textOf(fields.invoice_id)
  return {
    row,
    amount: requiredMoney(fields, 'amount'),
    category: slugOf(fields.category),
    note: textOf(fields.note),
    ownerShare: storedOwnerShare(fields.owner_share),
    invoice: invoice === '' ? null : recordIdOf(INVOICE_RECORDS, invoice),
    labels: idsOf(fields.label_ids, LABEL_RECORDS),
    id: ownId(id),
  }
}

/** An item named by its category and its amount. */
function itemLabel(fields: StoredFields): RecordLabel {
  return [
    { kind: 'choice', among: 'category', text: textOf(fields.category) },
    { kind: 'money', field: fields.amount },
  ]
}

export const ITEM_CODEC: RecordCodec<ItemRecord, CompanyBookProblem> = withIdField(ITEM_RECORDS, itemLabel, itemOf, (item) =>
  filledFields({
    row_id: item.row,
    amount: amountText(item.amount),
    category: item.category,
    note: item.note,
    owner_share: ownerShareText(item.ownerShare),
    invoice_id: item.invoice === null ? undefined : keyOfRecordId(INVOICE_RECORDS, item.invoice),
    label_ids: idsText(item.labels, LABEL_RECORDS),
  }),
)

/** The items of the ledger rows, as the `items` tab holds them. */
export interface ItemsReading {
  /** The records that count, in the order the tab holds them. */
  readonly facts: readonly ItemRecord[]
  readonly problems: readonly RecordProblem<CompanyBookProblem>[]
  /** Each row whose items pass the guards, by the row's record id, with its items larger first. */
  readonly itemsByRow: ReadonlyMap<RecordId, readonly SplitPart[]>
  /** The rows the tab holds no item of, which count whole and wait on To review. */
  readonly rowsWithoutItems: readonly Transaction[]
}

/** The items the tab holds for one row id. */
interface RowItems {
  readonly rowId: string
  readonly found: readonly Transaction[]
  readonly items: ReadRecord<ItemRecord>[]
  unreadable: number
}

/**
 * The items of the ledger rows, grouped by the row id each names. A row's items count when they find exactly one row, can all be
 * read, none is zero or signed against the row, each has a category the categories tab defines, but for a row's one item, which
 * waits on To review with none or one the tab lacks, and they add up to the row to the cent. Otherwise every item of the row is reported and the row
 * counts whole with no category, so it waits on To review. An item whose owner share cannot be read is reported and counts with none.
 */
export function readItems(read: RecordsRead<ItemRecord, CompanyBookProblem>, transactions: readonly Transaction[], categories: readonly Category[]): ItemsReading {
  const problems: RecordProblem<CompanyBookProblem>[] = []
  const groups = new Map<string, RowItems>()
  const groupOf = (rowId: string): RowItems => {
    const group = groups.get(rowId) ?? { rowId, found: transactions.filter((row) => row.rowId === rowId), items: [], unreadable: 0 }
    groups.set(rowId, group)
    return group
  }
  for (const refused of read.refused) {
    problems.push(problemOf(refused, refused.reason))
    const rowId = textOf(refused.fields.row_id)
    if (rowId !== '') groupOf(rowId).unreadable += 1
  }
  const sharesId = idSharing(read)
  for (const stored of read.records) {
    const share = ownerShareProblem(stored.fields.owner_share)
    if (share !== null) problems.push(problemOf(stored, share))
    if (sharesId(stored)) {
      problems.push(problemOf(stored, SHARED_ID_REASON))
      groupOf(stored.record.row).unreadable += 1
    } else {
      groupOf(stored.record.row).items.push(stored)
    }
  }

  const categoryBySlug = new Map(categories.map((category) => [category.slug, category]))
  const facts: ItemRecord[] = []
  const itemsByRow = new Map<RecordId, readonly SplitPart[]>()
  for (const group of groups.values()) {
    const reasons = [...itemRowReasons(group, transactions), ...itemReasons(group, categoryBySlug)]
    if (reasons.length > 0) {
      problems.push(...group.items.map((stored) => problemOf<CompanyBookProblem>(stored, { kind: 'items-wait-on-review', reasons })))
      continue
    }
    facts.push(...group.items.map((stored) => stored.record))
    itemsByRow.set(
      group.found[0]!.id,
      group.items
        .map(({ record: item }): SplitPart => {
          const category = categoryBySlug.get(item.category)
          return {
            amount: item.amount,
            category: item.category,
            family: category?.family ?? UNCLASSIFIED,
            bucket: category?.bucket ?? UNCLASSIFIED,
            note: item.note,
            ownerShare: item.ownerShare,
            id: item.id,
          }
        })
        .sort(partOrder),
    )
  }
  const named = new Set([...groups.values()].flatMap((group) => group.found.map((row) => row.id)))
  return { facts, problems, itemsByRow, rowsWithoutItems: transactions.filter((row) => !named.has(row.id)) }
}

/** The invoice each item pays, by the item's id, and a problem on each item that names an invoice the invoices tab lacks. */
export interface ItemInvoices {
  readonly paid: ReadonlyMap<RecordId, RecordId>
  readonly problems: readonly RecordProblem<CompanyBookProblem>[]
}

/** The invoices the counted items pay, of those the invoices tab holds. An item naming any other pays none. */
export function readItemInvoices(read: RecordsRead<ItemRecord, CompanyBookProblem>, counted: ReadonlySet<RecordId>, invoices: ReadonlySet<RecordId>): ItemInvoices {
  const problems: RecordProblem<CompanyBookProblem>[] = []
  const paid = new Map<RecordId, RecordId>()
  for (const stored of read.records) {
    const { invoice, id } = stored.record
    if (invoice === null || !counted.has(id)) continue
    if (invoices.has(invoice)) paid.set(id, invoice)
    else problems.push(problemOf<CompanyBookProblem>(stored, { kind: 'no-invoice', invoice: keyOfRecordId(INVOICE_RECORDS, invoice) }))
  }
  return { paid, problems }
}

/** The labels each counted item carries, by the item's id, and an item that carries none left out. */
export interface ItemLabels {
  readonly labelled: ReadonlyMap<RecordId, readonly RecordId[]>
  readonly problems: readonly RecordProblem<CompanyBookProblem>[]
}

/** The labels the counted items carry, of those the labels tab holds. A label it lacks is reported on the item, which carries it no more. */
export function readItemLabels(read: RecordsRead<ItemRecord, CompanyBookProblem>, counted: ReadonlySet<RecordId>, labels: ReadonlySet<RecordId>): ItemLabels {
  const problems: RecordProblem<CompanyBookProblem>[] = []
  const labelled = new Map<RecordId, readonly RecordId[]>()
  for (const stored of read.records) {
    if (!counted.has(stored.record.id)) continue
    const known = stored.record.labels.filter((label) => labels.has(label))
    stored.record.labels
      .filter((label) => !labels.has(label))
      .forEach((label) => problems.push(problemOf<CompanyBookProblem>(stored, { kind: 'no-label', label: keyOfRecordId(LABEL_RECORDS, label) })))
    if (known.length > 0) labelled.set(stored.record.id, known)
  }
  return { labelled, problems }
}

/** Items count only on a ledger row that no other row shares its id or its key with. */
function itemRowReasons(group: RowItems, transactions: readonly Transaction[]): PartsProblem[] {
  const { rowId, found, unreadable } = group
  const sharing = found.length === 1 ? transactions.filter((transaction) => transaction.id === found[0]!.id).length : 0
  const [row] = found
  const reasons: PartsProblem[] = []
  if (found.length === 0) reasons.push({ kind: 'no-item-row', rowId })
  if (found.length > 1) reasons.push({ kind: 'several-rows-with-id', count: found.length, rowId })
  if (sharing > 1 && row !== undefined) reasons.push({ kind: 'shares-key', row: { account: row.account, date: row.date, amount: row.amount, balance: row.balance } })
  if (unreadable > 0) reasons.push({ kind: 'unreadable-parts', count: unreadable })
  return reasons
}

/** The items against the one row their id finds. */
function itemReasons(group: RowItems, categoryBySlug: ReadonlyMap<string, Category>): PartsProblem[] {
  const [row] = group.found
  if (row === undefined || group.found.length > 1) return []
  const { items } = group
  const reasons: PartsProblem[] = []
  for (const stored of items) {
    const item = stored.record
    if (item.amount === 0) {
      reasons.push({ kind: 'part-zero', part: stored.label })
    } else if (Math.sign(item.amount) !== Math.sign(row.amount)) {
      reasons.push({ kind: 'part-other-sign', part: stored.label })
    }
    const alone = items.length + group.unreadable === 1
    if (item.category === '') {
      if (!alone) reasons.push({ kind: 'no-category-beside', part: stored.label })
    } else if (!alone && !categoryBySlug.has(item.category)) {
      reasons.push({ kind: 'part-not-on-tab', category: item.category, part: stored.label })
    }
  }
  const amounts = items.map((stored) => stored.record.amount)
  if (group.unreadable === 0 && restOfWhole(row.amount, amounts) !== 0) {
    reasons.push({ kind: 'parts-add-up', total: sumMoney(amounts), rowAmount: row.amount })
  }
  return reasons
}

/** The problem on a ledger row the items tab holds no item of, which counts whole and waits on To review. */
export function rowWithoutItems(stored: Pick<RecordProblem<CompanyBookProblem>, 'id' | 'label'>): RecordProblem<CompanyBookProblem> {
  return problemOf<CompanyBookProblem>(stored, { kind: 'no-items' })
}
