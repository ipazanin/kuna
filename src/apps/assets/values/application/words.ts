import type { AssetKind, HouseRegion } from '../../workbook/domain/asset'
import { language } from '../../../../shared/text/language'
import type { Translation } from '../../../../shared/text/translation'

export const en = {
  /** What each kind of asset is called, on its pages and on the chat's cards. */
  kinds: { home: 'Flat or house', car: 'Car', other: 'Other' } satisfies Record<AssetKind, string>,
  /** The regions of the house price index, as the pages and the chat's cards name them. */
  regions: { zagreb: 'City of Zagreb', adriatic: 'Adriatic', rest: 'Rest of Croatia' } satisfies Record<HouseRegion, string>,
}

export const hr: Translation<typeof en> = {
  kinds: { home: 'Stan ili kuća', car: 'Automobil', other: 'Ostalo' },
  regions: { zagreb: 'Grad Zagreb', adriatic: 'Jadran', rest: 'Ostatak Hrvatske' },
}

export const words = language === 'hr' ? hr : en
