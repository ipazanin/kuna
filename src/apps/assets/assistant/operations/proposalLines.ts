import { words as assetWords } from '../../asset/presentation/words'
import { words as valueWords } from '../../values/presentation/words'
import type { LoansOnScreen } from '../../loans/application/assetLoans'
import type { Asset } from '../../workbook/domain/asset'
import type { AssetShare } from '../../workbook/domain/assetShare'
import { ASSET_SHARE_RECORDS, VALUATION_RECORDS } from '../../workbook/domain/assetKinds'
import type { AssetBook } from '../../workbook/domain/readAssetBook'
import type { Valuation } from '../../workbook/domain/valuation'
import { words as assetsWords } from '../../words'
import type { ProposalGroup } from '../../../../shared/app/assistantOperations'
import { withRemoved } from '../../../../shared/app/cardRecords'
import { fieldNameIn, proposalGroups } from '../../../../shared/app/proposalGroups'
import type { CardField, ProposalDescriber, ProposedRecord } from '../../../../shared/app/proposalGroups'
import type { CivilDate } from '../../../../shared/calendar/civilDate'
import { dayLabel } from '../../../../shared/calendar/dayLabel'
import { formatMoney } from '../../../../shared/money/moneyFormat'
import type { Money } from '../../../../shared/money/money'
import { percentText } from '../../../../shared/money/percent'
import type { CheckedWrite } from '../../../../shared/storage/application/recordWrites'
import { labelInWords } from '../../../../shared/storage/application/words'

const KEPT_FIELDS = ['id'] as const

/** The fields Kuna keeps by itself, which no operation sets, so a card leaves them off. */
export const KEPT_BY_KUNA: ReadonlySet<string> = new Set(KEPT_FIELDS)

const DAY_FIELDS: ReadonlySet<string> = new Set(['bought', 'firstRegistration', 'date', 'from'])

/** The kinds a card names by the asset they belong to. */
const UNDER_ASSET: ReadonlySet<string> = new Set([VALUATION_RECORDS.name, ASSET_SHARE_RECORDS.name])

/** The amount a field holds, for a field that holds one. */
function moneyIn(field: string, record: ProposedRecord): Money | null {
  if (field === 'price') return (record as Pick<Asset, 'price'>).price
  if (field === 'value') return (record as Pick<Valuation, 'value'>).value
  return null
}

/** The records the chat writes, whose fields a card names. */
type CardRecord = Asset | Valuation | AssetShare

const FIELD_NAMES: Readonly<Record<CardField<CardRecord, (typeof KEPT_FIELDS)[number]>, string>> = {
  name: assetWords.assetForm.name,
  kind: assetWords.assetForm.kind,
  bought: assetWords.assetForm.bought,
  price: assetWords.assetForm.price,
  region: assetWords.assetForm.region,
  firstRegistration: assetWords.assetForm.firstRegistration,
  loan: assetWords.assetForm.loan,
  share: assetWords.assetForm.share,
  from: assetWords.shareDialog.from,
  note: assetsWords.form.note,
  asset: assetWords.asset,
  date: assetWords.valuationDialog.date,
  value: assetWords.valuationDialog.value,
}

/** A field's name on the card, as the page or dialog that sets it names it. */
export function fieldName(field: string): string {
  return fieldNameIn(FIELD_NAMES, field)
}

/**
 * What a checked write does, grouped by verb and kind in the order it does it, in Kuna's words and never the model's. A loan shows by the name Loans lists it under.
 * `after` is the book as the card's write leaves it, which names what the card adds or renames, while an asset the card removes reads as it was.
 */
export function proposalGroupsOf(checked: CheckedWrite, before: AssetBook, after: AssetBook, loans: LoansOnScreen): readonly ProposalGroup[] {
  const assets = withRemoved(after.readings.assets.facts, before.readings.assets.facts, (asset) => asset.id)
  const namesOf = new Map<unknown, string>(assets.map((asset) => [asset.id, asset.name]))
  for (const loan of Array.isArray(loans) ? loans : []) namesOf.set(loan.key, loan.name)
  const describer: ProposalDescriber = {
    keptByKuna: KEPT_BY_KUNA,
    fieldName,
    shown: (_kind, field, record) => {
      const value = record[field]
      if (value === null || value === undefined || value === '') return null
      if (field === 'kind') return valueWords.kinds[value as keyof typeof valueWords.kinds]
      if (field === 'region') return valueWords.regions[value as keyof typeof valueWords.regions]
      const share = field === 'share' ? (record as Partial<Pick<AssetShare, 'share'>>).share : undefined
      if (share !== undefined) return percentText(share)
      const money = moneyIn(field, record)
      if (money !== null) return formatMoney(money)
      if (DAY_FIELDS.has(field)) return dayLabel(value as CivilDate)
      return namesOf.get(value) ?? String(value)
    },
    label: (kind, record, fallback) =>
      UNDER_ASSET.has(kind.name) ? (namesOf.get(record['asset']) ?? fallback) : typeof record['name'] === 'string' && record['name'] !== '' ? record['name'] : fallback,
    warns: () => false,
  }
  return proposalGroups(checked, () => describer, labelInWords)
}
