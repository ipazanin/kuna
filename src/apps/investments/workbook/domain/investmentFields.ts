import { INSTRUMENT_RECORDS, INVESTMENT_ACCOUNT_RECORDS } from './investmentKinds'
import { CLASS_GROUPS, SECTORS, countryOf } from './mixGroup'
import type { Country, Mix, MixGroup } from './mixGroup'
import type { InvestmentBookProblem } from './investmentBookProblem'
import { EURO, currencyCodeOf } from '../../../../shared/money/currencyCode'
import type { CurrencyCode } from '../../../../shared/money/currencyCode'
import { DECIMAL_ZERO, decimalOfText, decimalText } from '../../../../shared/money/decimal'
import type { Decimal } from '../../../../shared/money/decimal'
import { keyOfRecordId, recordIdOf } from '../../../../shared/storage/domain/recordId'
import type { RecordId } from '../../../../shared/storage/domain/recordId'
import type { RecordKind } from '../../../../shared/storage/domain/recordKind'
import type { RecordLabel } from '../../../../shared/storage/domain/recordLabel'
import { refuse, requiredChoice, requiredText, textOf } from '../../../../shared/storage/domain/storedFields'
import type { StoredFields } from '../../../../shared/storage/domain/storedFields'

/** A decimal read from the field's text, never through a JavaScript number, or null for a blank field. */
export function optionalDecimal(fields: StoredFields, name: string): Decimal | null {
  return fields[name] === undefined ? null : requiredDecimal(fields, name)
}

/** A decimal read from the field's text, refused when the field is blank. */
export function requiredDecimal(fields: StoredFields, name: string): Decimal {
  const text = requiredText(fields, name)
  return decimalOfText(text) ?? refuse<InvestmentBookProblem>({ kind: 'not-a-decimal', field: name, text })
}

export function positiveDecimal(fields: StoredFields, name: string): Decimal {
  const value = requiredDecimal(fields, name)
  return value > DECIMAL_ZERO ? value : refuse({ kind: 'field-not-above-zero', field: name })
}

/** The whole, which a fund's mix and the targets add up to. */
export const HUNDRED_PERCENT = decimalOfText('100')!

/** Whether a percent is above zero and at most 100, as a target and a check's threshold are. */
export function fitsPercent(value: Decimal): boolean {
  return value > DECIMAL_ZERO && value <= HUNDRED_PERCENT
}

/** A percent above zero and at most 100. */
export function percentField(fields: StoredFields, name: string): Decimal {
  const value = positiveDecimal(fields, name)
  return value <= HUNDRED_PERCENT ? value : refuse<InvestmentBookProblem>({ kind: 'over-hundred', field: name })
}

/** Zero or more, refused when the field is blank. */
export function requiredUnsigned(fields: StoredFields, name: string): Decimal {
  const value = requiredDecimal(fields, name)
  return value >= DECIMAL_ZERO ? value : refuse<InvestmentBookProblem>({ kind: 'below-zero', field: name })
}

/** Zero or more, or null for a blank field. */
export function optionalUnsigned(fields: StoredFields, name: string): Decimal | null {
  return fields[name] === undefined ? null : requiredUnsigned(fields, name)
}

/** A decimal as the record stores it, or blank for none. */
export function decimalField(value: Decimal | null): string {
  return value === null ? '' : decimalText(value)
}

export function requiredCurrency(fields: StoredFields, name: string): CurrencyCode {
  const text = requiredText(fields, name)
  return currencyCodeOf(text) ?? refuse<InvestmentBookProblem>({ kind: 'not-a-currency', field: name, text })
}

/** Units of the currency per euro, above zero, filled exactly when the currency is not the euro. */
export function rateFor(fields: StoredFields, currency: CurrencyCode): Decimal | null {
  if (currency === EURO) {
    return fields.rate === undefined ? null : refuse<InvestmentBookProblem>({ kind: 'rate-for-euros' })
  }
  return fields.rate === undefined ? refuse<InvestmentBookProblem>({ kind: 'no-rate', currency }) : positiveDecimal(fields, 'rate')
}

function namedId(fields: StoredFields, field: string, kind: RecordKind): RecordId {
  return recordIdOf(kind, requiredText(fields, field))
}

/** The account a record names by the account's bare UUID in `field`. */
export function namedAccount(fields: StoredFields, field: string): RecordId {
  return namedId(fields, field, INVESTMENT_ACCOUNT_RECORDS)
}

/** The instrument a record names by the instrument's bare UUID in `field`. */
export function namedInstrument(fields: StoredFields, field: string): RecordId {
  return namedId(fields, field, INSTRUMENT_RECORDS)
}

/** The keys of the imported rows a record came from, kept in one cell as `a | b`, or none for one typed in. An older file holds one key. */
export function importKeysOf(fields: StoredFields): string[] {
  return textOf(fields.import_key)
    .split('|')
    .map((key) => key.trim())
    .filter((key) => key !== '')
}

/** The keys of a record as its cell keeps them, which `importKeysOf` reads back. */
export function importKeysText(keys: readonly string[]): string {
  return keys.join(' | ')
}

/** A country by its code or a region, or null for a blank field. */
export function optionalCountry(fields: StoredFields, name: string): Country | null {
  return textOf(fields[name]) === '' ? null : requiredCountry(fields, name)
}

/** A country by its code or a region, refused when the field is blank. */
function requiredCountry(fields: StoredFields, name: string): Country {
  const text = requiredText(fields, name)
  return countryOf(text) ?? refuse<InvestmentBookProblem>({ kind: 'not-a-country', field: name, text })
}

/** The mix in `mix`, one of `mixes`, and its group in `group`. An account is named by its bare UUID. */
export function mixGroupOf<Allowed extends Mix>(fields: StoredFields, mixes: readonly Allowed[]): Extract<MixGroup, { readonly mix: Allowed }> {
  const mix: Mix = requiredChoice(fields, 'mix', mixes, 'mix')
  let slice: MixGroup
  switch (mix) {
    case 'sector':
      slice = { mix, group: requiredChoice(fields, 'group', SECTORS, 'sector') }
      break
    case 'country':
      slice = { mix, group: requiredCountry(fields, 'group') }
      break
    case 'class':
      slice = { mix, group: requiredChoice(fields, 'group', CLASS_GROUPS, 'class') }
      break
    case 'currency':
      slice = { mix, group: requiredCurrency(fields, 'group') }
      break
    case 'account':
      slice = { mix, group: namedAccount(fields, 'group') }
      break
  }
  return slice as Extract<MixGroup, { readonly mix: Allowed }>
}

/** The group as a record stores it. */
export function groupField(slice: MixGroup): string {
  return slice.mix === 'account' ? keyOfRecordId(INVESTMENT_ACCOUNT_RECORDS, slice.group) : slice.group
}

/** A line of a fund's mix or a target, named by its mix, its group and its percent. An account's group is its bare UUID, which says nothing to a reader, so it is left out. */
export function mixLineLabel(fields: StoredFields): RecordLabel {
  return [{ kind: 'choice', among: 'mix', text: textOf(fields.mix) }, textOf(fields.mix) === 'account' ? '' : textOf(fields.group), { kind: 'percent', field: fields.percent }]
}
