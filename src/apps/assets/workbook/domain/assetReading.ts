import { ASSET_KINDS, HOUSE_REGIONS } from './asset'
import type { Asset } from './asset'
import type { AssetBookProblem } from './assetBookProblem'
import { ASSET_RECORDS } from './assetKinds'
import { labelWords, withIdField } from '../../../../shared/storage/domain/recordCodec'
import type { RecordCodec } from '../../../../shared/storage/domain/recordCodec'
import { amountText, filledFields, partText } from '../../../../shared/storage/domain/recordFields'
import type { RecordId } from '../../../../shared/storage/domain/recordId'
import { optionalDate, optionalPart, ownId, positiveMoney, refuse, requiredChoice, requiredText, textOf } from '../../../../shared/storage/domain/storedFields'
import type { StoredFields } from '../../../../shared/storage/domain/storedFields'

/** A bare UUID, as Loans keeps the id of a bank loan. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function assetOf(fields: StoredFields, id: RecordId | null): Asset {
  const name = requiredText(fields, 'name')
  const kind = requiredChoice(fields, 'kind', ASSET_KINDS, 'kind of asset')
  const bought = optionalDate(fields, 'bought')
  const price = fields.price === undefined ? null : positiveMoney(fields, 'price')
  if (price !== null && bought === null) refuse<AssetBookProblem>({ kind: 'price-without-bought' })
  if (fields.region !== undefined && kind !== 'home') refuse<AssetBookProblem>({ kind: 'region-not-home' })
  if (fields.first_registration !== undefined && kind !== 'car') refuse<AssetBookProblem>({ kind: 'registration-not-car' })
  const loan = textOf(fields.loan)
  if (loan !== '' && !UUID.test(loan)) refuse<AssetBookProblem>({ kind: 'not-a-loan', loan })
  const share = optionalPart(fields, 'share')
  return {
    id: ownId(id),
    name,
    kind,
    bought,
    price,
    region: fields.region === undefined ? null : requiredChoice(fields, 'region', HOUSE_REGIONS),
    firstRegistration: optionalDate(fields, 'first_registration'),
    loan: loan === '' ? null : loan,
    ...(share === null ? {} : { share }),
    note: textOf(fields.note),
  }
}

export const ASSET_CODEC: RecordCodec<Asset, AssetBookProblem> = withIdField(
  ASSET_RECORDS,
  (fields) => labelWords([textOf(fields.name)]),
  assetOf,
  (asset) =>
    filledFields({
      name: asset.name,
      kind: asset.kind,
      bought: asset.bought,
      price: asset.price === null ? null : amountText(asset.price),
      region: asset.region,
      first_registration: asset.firstRegistration,
      loan: asset.loan,
      share: asset.share === undefined ? null : partText(asset.share),
      note: asset.note,
    }),
)
