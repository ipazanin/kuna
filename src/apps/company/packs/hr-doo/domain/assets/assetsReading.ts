import { SHARED_ID_REASON, idSharing, problemOf, refusedProblems } from '../../../../../../shared/storage/domain/recordsRead'
import type { Reading, RecordProblem, RecordsRead } from '../../../../../../shared/storage/domain/recordsRead'
import { ASSET_GROUPS, NEW_ASSET_DEFAULTS } from './assets'
import type { Asset } from './assets'
import { labelWords, withIdField } from '../../../../../../shared/storage/domain/recordCodec'
import type { RecordCodec } from '../../../../../../shared/storage/domain/recordCodec'
import { amountText, filledFields } from '../../../../../../shared/storage/domain/recordFields'
import { keyOfRecordId, newRecordId, recordIdOf } from '../../../../../../shared/storage/domain/recordId'
import { ITEM_RECORDS } from '../../../../workbook/domain/coreKinds'
import type { RecordId } from '../../../../../../shared/storage/domain/recordId'
import { ASSET_RECORDS } from '../hrDooKinds'
import { sharedKeys } from '../../../../../../shared/storage/domain/sharedKeys'
import { booleanOf, optionalDate, ownId, positiveMoney, refuse, requiredChoice, requiredDate, slugOf, textOf } from '../../../../../../shared/storage/domain/storedFields'
import type { StoredFields } from '../../../../../../shared/storage/domain/storedFields'
import type { CompanyBookProblem } from '../../../../workbook/domain/companyBookProblem'
import { packProblem } from '../hrDooProblem'
import type { HrDooProblem } from '../hrDooProblem'

/** An asset made from its fields as an editor makes one, keeping the id it was stored with, or with one of its own. */
export function assetOfFields(fields: StoredFields, storedId: RecordId | null): Asset {
  return assetOf(fields, storedId ?? recordIdOf(ASSET_RECORDS, newRecordId()))
}

export function assetOf(fields: StoredFields, id: RecordId | null): Asset {
  const name = textOf(fields.asset)
  if (name === '') refuse(packProblem({ kind: 'no-asset-name' }))
  const bought = requiredDate(fields, 'bought')
  const inUse = optionalDate(fields, 'in_use') ?? bought
  if (inUse < bought) refuse({ kind: 'field-before', later: 'in_use', laterDay: inUse, earlier: 'bought', earlierDay: bought })
  const costNet = positiveMoney(fields, 'cost_net')
  const group = requiredChoice(fields, 'group', ASSET_GROUPS)
  const doubledRate =
    fields.doubled === undefined ? NEW_ASSET_DEFAULTS.doubledRate : (booleanOf(fields.doubled) ?? refuse(packProblem({ kind: 'not-a-flag', field: 'doubled', text: fields.doubled.text })))
  const disposed = optionalDate(fields, 'disposed')
  if (disposed !== null && disposed < inUse) refuse({ kind: 'field-before', later: 'disposed', laterDay: disposed, earlier: 'in_use', earlierDay: inUse })
  return {
    name,
    bought,
    inUse,
    costNet,
    group,
    doubledRate,
    disposed,
    fundedBy: slugOf(fields.funded_by),
    ledgerReference: textOf(fields.ledger_reference),
    rowId: textOf(fields.row_id) || null,
    note: textOf(fields.note),
    id: ownId(id),
    ...(textOf(fields.item) === '' ? {} : { payment: recordIdOf(ITEM_RECORDS, textOf(fields.item)) }),
  }
}

/** The field of an asset's row that a problem with it is about, the name for one about the row as a whole. */
export function assetFieldOf(problem: CompanyBookProblem): string {
  if (problem.kind === 'field-before') return problem.later
  if (problem.kind === 'fields-go-together') return problem.first
  if (problem.kind !== 'pack') return 'field' in problem ? problem.field : 'asset'
  const own = problem.problem as HrDooProblem
  switch (own.kind) {
    case 'not-a-flag':
      return own.field
    case 'no-grant-on-tab':
      return 'funded_by'
    default:
      return 'asset'
  }
}

export const ASSET_CODEC: RecordCodec<Asset, CompanyBookProblem> = withIdField(
  ASSET_RECORDS,
  (fields) => labelWords([textOf(fields.asset)]),
  assetOf,
  (asset) =>
    filledFields({
      asset: asset.name,
      bought: asset.bought,
      // A blank in_use reads as the day it was bought, so that day is kept blank.
      in_use: asset.inUse === asset.bought ? null : asset.inUse,
      cost_net: amountText(asset.costNet),
      group: asset.group,
      doubled: asset.doubledRate ? true : null,
      disposed: asset.disposed,
      funded_by: asset.fundedBy,
      ledger_reference: asset.ledgerReference,
      item: asset.payment === undefined ? null : keyOfRecordId(ITEM_RECORDS, asset.payment),
      row_id: asset.rowId,
      note: asset.note,
    }),
)

/**
 * The assets. A name on more than one record leaves out every record of it, since depreciation
 * would count the asset twice. A grant the grants tab does not hold is reported and the asset kept.
 */
export function readAssets(read: RecordsRead<Asset, CompanyBookProblem>, grantSlugs: ReadonlySet<string>): Reading<Asset, CompanyBookProblem> {
  const sharesId = idSharing(read)
  const problems: RecordProblem<CompanyBookProblem>[] = [...refusedProblems(read), ...read.records.filter(sharesId).map((stored) => problemOf(stored, SHARED_ID_REASON))]
  const unshared = read.records.filter((stored) => !sharesId(stored))
  const keyOf = (asset: Asset): string => asset.name.toLowerCase()
  const listedTwice = sharedKeys(
    unshared.map((stored) => stored.record),
    keyOf,
  )
  const facts: Asset[] = []
  for (const stored of unshared) {
    const asset = stored.record
    if (listedTwice.has(keyOf(asset))) {
      problems.push(problemOf(stored, packProblem({ kind: 'listed-twice', key: asset.name })))
      continue
    }
    if (asset.fundedBy !== '' && !grantSlugs.has(asset.fundedBy)) {
      problems.push(problemOf(stored, packProblem({ kind: 'no-grant-on-tab', grant: asset.fundedBy })))
    }
    facts.push(asset)
  }
  return { facts, problems }
}
