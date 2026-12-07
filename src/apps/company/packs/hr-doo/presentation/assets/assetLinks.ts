import type { RouteLocationRaw } from 'vue-router'

import { keyOfRecordId, recordIdOf } from '../../../../../../shared/storage/domain/recordId'
import type { RecordId } from '../../../../../../shared/storage/domain/recordId'
import type { Asset } from '../../domain/assets/assets'
import { ASSET_RECORDS } from '../../domain/hrDooKinds'

export const YEAR_ROUTE = '/company/year'

/** The Assets tab of Year, with the register and the grants. */
export const ASSETS_LINK: RouteLocationRaw = { path: YEAR_ROUTE, query: { tab: 'assets' } }

/** The Statements tab of Year, with the year-end konto rows. */
export const YEAR_STATEMENTS_LINK: RouteLocationRaw = { path: YEAR_ROUTE, query: { tab: 'statements' } }

/** The Plan tab of Year. */
export const YEAR_PLAN_LINK: RouteLocationRaw = { path: YEAR_ROUTE, query: { tab: 'plan' } }

/** One asset's page, named by its bare id in `?asset=`. */
export const COMPANY_ASSET_ROUTE = '/company/asset'

/** The page that adds an asset. */
export const COMPANY_ASSET_NEW_ROUTE = '/company/asset/new'

/** The page that edits the asset `?asset=` names. */
export const COMPANY_ASSET_EDIT_ROUTE = '/company/asset/edit'

/** One grant's page, named by its short name in `?grant=`. */
export const COMPANY_GRANT_ROUTE = '/company/grant'

/** The page that adds a grant. */
export const COMPANY_GRANT_NEW_ROUTE = '/company/grant/new'

/** The page that edits the grant `?grant=` names. */
export const COMPANY_GRANT_EDIT_ROUTE = '/company/grant/edit'

/** An asset's page. */
export function assetLink(asset: Pick<Asset, 'id'>): RouteLocationRaw {
  return { path: COMPANY_ASSET_ROUTE, query: { asset: keyOfRecordId(ASSET_RECORDS, asset.id) } }
}

/** The page that edits an asset. */
export function editAssetLink(asset: Pick<Asset, 'id'>): RouteLocationRaw {
  return { path: COMPANY_ASSET_EDIT_ROUTE, query: { asset: keyOfRecordId(ASSET_RECORDS, asset.id) } }
}

/** The page that adds an asset. */
export function newAssetLink(): RouteLocationRaw {
  return { path: COMPANY_ASSET_NEW_ROUTE }
}

/** The id of the asset a page's `?asset=` names, or null when it names none. */
export function assetIdNamed(key: unknown): RecordId | null {
  return typeof key === 'string' && key !== '' ? recordIdOf(ASSET_RECORDS, key) : null
}

/** A grant's page, by its short name. */
export function grantLink(slug: string): RouteLocationRaw {
  return { path: COMPANY_GRANT_ROUTE, query: { grant: slug } }
}

/** The page that edits a grant, by its short name. */
export function editGrantLink(slug: string): RouteLocationRaw {
  return { path: COMPANY_GRANT_EDIT_ROUTE, query: { grant: slug } }
}

/** The page that adds a grant. */
export function newGrantLink(): RouteLocationRaw {
  return { path: COMPANY_GRANT_NEW_ROUTE }
}

/** The short name a page's `?grant=` names, or null when it names none. */
export function grantSlugNamed(key: unknown): string | null {
  return typeof key === 'string' && key !== '' ? key : null
}
