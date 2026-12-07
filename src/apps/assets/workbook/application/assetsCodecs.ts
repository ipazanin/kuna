import { ASSET_CODEC } from '../domain/assetReading'
import { ASSET_SHARE_CODEC } from '../domain/assetShareReading'
import { VALUATION_CODEC } from '../domain/valuationReading'
import { codecsOfKinds } from '../../../../shared/storage/domain/recordCodec'
import type { CodecOfKind, RecordCodec } from '../../../../shared/storage/domain/recordCodec'

const ASSETS_CODECS = [ASSET_CODEC, VALUATION_CODEC, ASSET_SHARE_CODEC] as readonly RecordCodec<unknown>[]

/** The codec of an Assets kind. Throws for a kind the Assets file does not keep. */
export const codecOfAssetsKind: CodecOfKind = codecsOfKinds(
  () => ASSETS_CODECS,
  (kind) => `The Assets file keeps no ${kind.noun.en.many}.`,
)
