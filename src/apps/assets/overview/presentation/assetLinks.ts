import type { RouteLocationRaw } from 'vue-router'

import type { Asset } from '../../workbook/domain/asset'
import { ASSET_RECORDS } from '../../workbook/domain/assetKinds'
import type { AssetBook, AssetWithValuations } from '../../workbook/domain/readAssetBook'
import { keyOfRecordId, recordIdOf } from '../../../../shared/storage/domain/recordId'

export const ASSETS_OVERVIEW_ROUTE = '/assets'
/** The page that adds an asset. */
export const ASSET_NEW_ROUTE = '/assets/asset/new'
/** The page that edits the asset its bare UUID names in `?asset=`, opened at your part when `?field=share`. */
export const ASSET_EDIT_ROUTE = '/assets/asset/edit'
/** The field of the asset's edit page that `?field=` opens at. */
export const ASSET_SHARE_FIELD = 'share'
/** The Assets first run, with its step in the query. */
export const ASSETS_START_ROUTE = '/assets/start'
export const ASSETS_SETTINGS_ROUTE = '/assets/settings'
/** The Assistant tab of the Assets settings, which says whether the chat asks before it reads. */
export const ASSETS_ASSISTANT_LINK = `${ASSETS_SETTINGS_ROUTE}?tab=assistant`

/** The page that adds an asset. */
export function newAssetLink(): RouteLocationRaw {
  return { path: ASSET_NEW_ROUTE }
}

/** The page that edits an asset, by its bare UUID, opened at your part when `atShare`, as the first line of Your part does. */
export function editAssetLink(asset: Pick<Asset, 'id'>, atShare = false): RouteLocationRaw {
  return { path: ASSET_EDIT_ROUTE, query: { asset: keyOfRecordId(ASSET_RECORDS, asset.id), ...(atShare ? { field: ASSET_SHARE_FIELD } : {}) } }
}

/** The asset the page's `?asset=` names, or null when the file has none by that id. */
export function assetNamed(book: AssetBook, key: unknown): AssetWithValuations | null {
  return typeof key === 'string' ? (book.assets.find((entry) => entry.asset.id === recordIdOf(ASSET_RECORDS, key)) ?? null) : null
}
