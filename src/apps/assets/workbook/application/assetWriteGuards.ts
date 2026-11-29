import { ASSET_PARTS, assetsRecordsOf, readAssetBook } from '../domain/readAssetBook'
import type { AssetBook } from '../domain/readAssetBook'
import { dependentRefusalsOf } from '../../../../shared/storage/application/dependentRefusals'
import type { RecordKind } from '../../../../shared/storage/domain/recordKind'
import type { RecordsRead } from '../../../../shared/storage/domain/recordsRead'
import type { FreshRecords } from '../../../../shared/storage/domain/writeRules'
import { words } from './words'

/** The book the records make, with the kind's records as `read` gives them. */
export function bookWith<R, P>(kind: RecordKind<R, P>, read: RecordsRead<R, P>, records: FreshRecords): AssetBook {
  return readAssetBook(assetsRecordsOf(<K, Q>(other: RecordKind<K, Q>) => (other.name === kind.name ? (read as RecordsRead<unknown, unknown> as RecordsRead<K, Q>) : records.of(other))))
}

/** Why a write would harm records of the asset parts that read the written kind. */
export const dependentRefusals = dependentRefusalsOf((records) => readAssetBook(assetsRecordsOf((kind) => records.of(kind))), ASSET_PARTS, words.bookProblem)
