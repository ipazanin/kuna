import type { Asset } from './asset'
import type { AssetBookProblem } from './assetBookProblem'
import { ASSET_RECORDS, ASSET_SHARE_RECORDS, VALUATION_RECORDS } from './assetKinds'
import type { AssetShare } from './assetShare'
import type { Valuation } from './valuation'
import type { RecordKind, RecordNoun } from '../../../../shared/storage/domain/recordKind'
import { problemOf, readEach } from '../../../../shared/storage/domain/recordsRead'
import type { Reading, RecordProblem, RecordsRead } from '../../../../shared/storage/domain/recordsRead'
import { sharedKeys } from '../../../../shared/storage/domain/sharedKeys'
import { partChangeDoubt } from '../../../../shared/money/yourPart'

/** What the Assets file holds of each kind. */
export interface AssetsRecords {
  readonly assets: RecordsRead<Asset, AssetBookProblem>
  readonly valuations: RecordsRead<Valuation, AssetBookProblem>
  readonly assetShares: RecordsRead<AssetShare, AssetBookProblem>
}

/** The kind each part of the records holds. */
export const ASSET_PARTS: { readonly [Part in keyof AssetsRecords]: RecordKind<AssetsRecords[Part]['records'][number]['record'], AssetsRecords[Part]['refused'][number]['reason']> } = {
  assets: ASSET_RECORDS,
  valuations: VALUATION_RECORDS,
  assetShares: ASSET_SHARE_RECORDS,
}

/** The records of every Assets kind, as `of` gives each kind. */
export function assetsRecordsOf(of: <R, P>(kind: RecordKind<R, P>) => RecordsRead<R, P>): AssetsRecords {
  return { assets: of(ASSET_PARTS.assets), valuations: of(ASSET_PARTS.valuations), assetShares: of(ASSET_PARTS.assetShares) }
}

/** Which records of each kind count, and why the rest do not or are doubted. */
export type AssetReadings = { readonly [Part in keyof AssetsRecords]: Reading<AssetsRecords[Part]['records'][number]['record'], AssetBookProblem> }

/** An asset with the valuations and the share changes that name it, each oldest first. */
export interface AssetWithValuations {
  readonly asset: Asset
  readonly valuations: readonly Valuation[]
  readonly shares: readonly AssetShare[]
  /** Another asset names its loan too, so neither counts the loan. */
  readonly loanShared: boolean
}

/** A record problem with the kind of the record it is about, by its name and by what a sentence calls it. */
export interface AssetProblem extends RecordProblem<AssetBookProblem> {
  readonly kind: string
  readonly noun: RecordNoun
}

export interface AssetBook {
  readonly assets: readonly AssetWithValuations[]
  readonly readings: AssetReadings
  /** Every kind's problems, in the order of the kinds. */
  readonly problems: readonly AssetProblem[]
}

/**
 * Reads the Assets file with the rules across records: a valuation or a share change names an asset that counts, is not
 * before the day it was bought, and is the only one of its kind for its asset on its day. A bank loan goes on one asset, so two assets that name
 * the same loan both count but are doubted, and neither counts the loan.
 */
export function readAssetBook(records: AssetsRecords): AssetBook {
  const read = readEach(records.assets, () => [])
  const sharedLoans = sharedKeys(
    records.assets.records.flatMap((stored) => (stored.record.loan === null ? [] : [stored.record.loan])),
    (loan) => loan,
  )
  const sharesLoan = (asset: Asset): boolean => asset.loan !== null && sharedLoans.has(asset.loan)
  const assetReading = {
    facts: read.facts,
    problems: [...read.problems, ...records.assets.records.filter((stored) => sharesLoan(stored.record)).map((stored) => problemOf<AssetBookProblem>(stored, { kind: 'loan-shared' }))],
  }
  const assets = new Map(assetReading.facts.map((asset) => [asset.id, asset]))
  const sharingDay = sharedKeys(records.valuations.records, (stored) => `${stored.record.asset} ${stored.record.date}`)
  const valuations = readEach(records.valuations, ({ record: valuation }): AssetBookProblem[] => {
    const asset = assets.get(valuation.asset)
    if (asset === undefined) return [{ kind: 'no-asset' }]
    if (asset.bought !== null && valuation.date < asset.bought) return [{ kind: 'valuation-before-bought', date: valuation.date, asset: asset.name, bought: asset.bought }]
    return sharingDay.has(`${valuation.asset} ${valuation.date}`) ? [{ kind: 'valuation-shares-day', asset: asset.name, date: valuation.date }] : []
  })
  const changingDay = sharedKeys(records.assetShares.records, (stored) => `${stored.record.asset} ${stored.record.from}`)
  const assetShares = readEach(records.assetShares, ({ record: change }): AssetBookProblem[] => {
    const asset = assets.get(change.asset)
    if (asset === undefined) return [{ kind: 'no-asset' }]
    const doubt = partChangeDoubt(change.from, asset.bought, changingDay.has(`${change.asset} ${change.from}`))
    if (doubt === 'before-start' && asset.bought !== null) return [{ kind: 'share-before-bought', from: change.from, asset: asset.name, bought: asset.bought }]
    return doubt === 'same-day' ? [{ kind: 'share-changes-same-day', asset: asset.name, from: change.from }] : []
  })
  const readings: AssetReadings = { assets: assetReading, valuations, assetShares }
  return {
    assets: assetReading.facts.map((asset) => ({
      asset,
      valuations: valuations.facts.filter((valuation) => valuation.asset === asset.id).sort((earlier, later) => earlier.date.localeCompare(later.date)),
      shares: assetShares.facts.filter((change) => change.asset === asset.id).sort((earlier, later) => earlier.from.localeCompare(later.from)),
      loanShared: sharesLoan(asset),
    })),
    readings,
    problems: (Object.keys(ASSET_PARTS) as (keyof AssetsRecords)[]).flatMap((part) =>
      readings[part].problems.map((problem) => ({ kind: ASSET_PARTS[part].name, noun: ASSET_PARTS[part].noun, ...problem })),
    ),
  }
}
