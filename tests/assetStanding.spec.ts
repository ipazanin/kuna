import { describe, expect, it } from 'vitest'

import { assetStanding } from '../src/apps/company/packs/hr-doo/domain/assets/assetStanding'
import { ASSET_RECORDS } from '../src/apps/company/packs/hr-doo/domain/hrDooKinds'
import { grantStanding } from '../src/apps/company/packs/hr-doo/domain/grants/grantStanding'
import { recordIdOf } from '../src/shared/storage/domain/recordId'
import { STUDIO_ASSETS, STUDIO_GRANT, exampleStudio } from './fixtures/exampleStudio'

const [laptop, desk] = STUDIO_ASSETS
const funded = exampleStudio({ assets: [laptop!, { ...desk!, fundedBy: '' }] })

describe('assetStanding', () => {
  it('finds no asset the assets tab does not keep', () => {
    expect(assetStanding(funded, recordIdOf(ASSET_RECORDS, 'nothing'))).toBeNull()
  })

  it("gives an asset's depreciation, the ledger row that bought it and the grant that paid for it", () => {
    const standing = assetStanding(funded, laptop!.id)

    expect(standing?.schedule.asset.name).toBe(laptop!.name)
    // 50% a year from May 2025: 100.00 a month, eight months in 2025.
    expect(standing?.schedule.years.map((year) => [year.year, year.charge.amount])).toEqual([
      [2025, 80000],
      [2026, 120000],
      [2027, 40000],
    ])
    expect(standing?.payment?.row.date).toBe('2025-04-15')
    expect(standing?.grant).toEqual(STUDIO_GRANT)
  })

  it('names no grant for an asset no grant paid for', () => {
    expect(assetStanding(funded, desk!.id)?.grant).toBeNull()
  })
})

describe('grantStanding', () => {
  it('finds no grant the grants tab does not keep', () => {
    expect(grantStanding(funded, 'nothing')).toBeNull()
  })

  it('gives the assets a grant paid for and the bank row on a grant category on the day it was received', () => {
    const standing = grantStanding(funded, STUDIO_GRANT.slug)

    expect(standing?.assets.map((schedule) => schedule.asset.name)).toEqual([laptop!.name])
    expect(standing?.receipts.map((row) => [row.date, row.amount])).toEqual([['2025-07-01', 1000000]])
    expect(standing?.release.grant).toEqual(STUDIO_GRANT)
  })
})
