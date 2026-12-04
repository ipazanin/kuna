import { words } from './words'
import { typesOfQuoting } from '../domain/instrumentDraft'
import { FUND_DISTRIBUTIONS } from '../../workbook/domain/instrument'
import type { FundDistribution, InstrumentType, Quoting } from '../../workbook/domain/instrument'
import { COUNTRY_CODES, REGIONS, SECTORS } from '../../workbook/domain/mixGroup'
import type { Sector } from '../../workbook/domain/mixGroup'
import { countryName } from '../../../../shared/text/countryName'
import { naturalOrder } from '../../../../shared/text/naturalOrder'

/** The types the quoting allows, with their words. */
export function typeItems(quoted: Quoting['kind']): { readonly value: InstrumentType; readonly label: string }[] {
  return typesOfQuoting(quoted).map((value) => ({ value, label: words.types[value] }))
}

/** A field of the holding's edit page that a Change about it, or a fix of its price, opens at. */
export type InstrumentFocus = 'typed-facts-only' | 'search'

export const DISTRIBUTION_ITEMS: { readonly value: FundDistribution; readonly label: string }[] = FUND_DISTRIBUTIONS.map((value) => ({ value, label: words.distributions[value] }))

export const SECTOR_ITEMS: { readonly value: Sector; readonly label: string }[] = SECTORS.map((value) => ({ value, label: words.sectors[value] }))

/** The regions, then the countries by name with their code, so a search finds either. */
export const COUNTRY_ITEMS: { readonly value: string; readonly label: string }[] = [
  ...REGIONS.map((value) => ({ value, label: words.regions[value] })),
  ...COUNTRY_CODES.map((value) => ({ value, label: `${countryName(value)} (${value})` })).sort((left, right) => naturalOrder(left.label, right.label)),
]
