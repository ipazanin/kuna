import { LEDGER_WRITES } from '../../imports/application/ledgerWrites'
import { installedPack } from '../../packs/packContribution'
import { ITEM_WRITES } from '../../transactions/application/itemWrites'
import { SPLIT_WRITES } from '../../transactions/application/splitWrites'
import { storedItemsOfRow, storesItems } from '../../workbook/domain/rowItems'
import type { Repository, UnitOfWork } from '../../../../shared/storage/application/repository'
import type { RecordId } from '../../../../shared/storage/domain/recordId'
import { recordsOfKindIn } from '../../workbook/domain/readWorkbook'
import type { WorkbookRecords } from '../../workbook/domain/readWorkbook'
import { recordWithId } from '../../../../shared/storage/domain/recordsRead'
import type { RecordsRead } from '../../../../shared/storage/domain/recordsRead'
import type { WriteRules } from '../../../../shared/storage/domain/writeRules'
import type { OwnerShare, ShareFill, ShareTarget } from '../domain/ownerShare'
import { words } from '../domain/words'
import type { CompanyBookProblem } from '../../workbook/domain/companyBookProblem'

interface SharedRecord {
  readonly id: RecordId
  readonly ownerShare: OwnerShare | null
}

/** The share a record takes, from the one it holds. */
type ShareFrom = (held: OwnerShare | null) => OwnerShare | null

function changeShare<R extends SharedRecord>(repository: Repository<R>, read: RecordsRead<R, CompanyBookProblem>, id: RecordId, shareFrom: ShareFrom): void {
  const held = recordWithId(read, id)?.record
  if (held === undefined) {
    throw new Error(words.rowGone)
  }
  const share = shareFrom(held.ownerShare)
  if (held.ownerShare !== share) {
    repository.change(held, { ...held, ownerShare: share })
  }
}

/** The installed pack's owner advances. Their records carry the share as core's `OwnerAdvance` does. */
function ownerAdvances(records: WorkbookRecords): { readonly rules: WriteRules<SharedRecord, CompanyBookProblem>; readonly read: RecordsRead<SharedRecord, CompanyBookProblem> } {
  const naming = installedPack().workbook?.ownerAdvanceNaming
  if (naming === undefined) {
    throw new Error(words.noAdvances)
  }
  return { rules: naming.writes as WriteRules<SharedRecord, CompanyBookProblem>, read: recordsOfKindIn(records, naming.writes.kind) as RecordsRead<SharedRecord, CompanyBookProblem> }
}

function changeShareOf(unit: UnitOfWork, records: WorkbookRecords, target: ShareTarget, shareFrom: ShareFrom): void {
  switch (target.holder) {
    case 'ledger': {
      if (!storesItems(records)) return changeShare(unit.of(LEDGER_WRITES), records.ledger, target.id, shareFrom)
      const row = recordWithId(records.ledger, target.id)?.record
      const [item] = row === undefined ? [] : storedItemsOfRow(records.items, row)
      if (item === undefined) throw new Error(words.rowGone)
      return changeShare(unit.of(ITEM_WRITES), records.items, item.id, shareFrom)
    }
    case 'split-part':
      return storesItems(records) ? changeShare(unit.of(ITEM_WRITES), records.items, target.id, shareFrom) : changeShare(unit.of(SPLIT_WRITES), records.splits, target.id, shareFrom)
    case 'owner-advance': {
      const advances = ownerAdvances(records)
      return changeShare(unit.of(advances.rules), advances.read, target.id, shareFrom)
    }
  }
}

/** Writes one record's share, found by its id in the records the app read. A blank share clears the cell. */
export function writeOwnerShare(unit: UnitOfWork, records: WorkbookRecords, target: ShareTarget, share: OwnerShare | null): void {
  changeShareOf(unit, records, target, () => share)
}

/** Gives each record of the fills its category's new default, in the same write as the categories. A record that holds a share by then keeps it. */
export function fillShares(unit: UnitOfWork, records: WorkbookRecords, fills: readonly ShareFill[]): void {
  for (const fill of fills) {
    for (const target of fill.targets) {
      changeShareOf(unit, records, target, (held) => held ?? fill.ownerShare)
    }
  }
}
