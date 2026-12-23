import type { Counterparty, Transaction } from '../../workbook/domain/workbook'
import { counterpartyIdentity, mergedCounterpartyOf, readsUnder, shownCounterpartyName } from './counterpartyIdentity'
import type { CounterpartyReading } from './counterpartyIdentity'
import { newCounterparty } from './counterpartyRecords'

type CounterpartyRow = Pick<Transaction, 'counterparty' | 'counterpartyIban'>

/** A counterparty as its edit page edits it: the merged record that holds it, or a new one its rows spell. */
export interface CounterpartyToEdit {
  /** The key its rows read under. */
  readonly key: string
  readonly name: string
  readonly record: Counterparty
  /** Whether the record is kept in the books, so Unmerge can take it out. */
  readonly stored: boolean
}

/**
 * The counterparty a key names, ready to edit or to join in: its merged record, or for a key the name decides a new one of the
 * spelling its rows use most, and for a key an IBAN decides one of that IBAN alone, since other firms may spell themselves the
 * same. Its name is the one it shows under, which for an IBAN with no spelling kept is the text its rows use most. Null when no
 * record holds the key and no row reads under it.
 */
export function counterpartyToEdit(rows: readonly CounterpartyRow[], reading: CounterpartyReading, key: string): CounterpartyToEdit | null {
  const shown = readsUnder(reading, key)
  const identities = rows.map((row) => counterpartyIdentity(row, reading)).filter((identity) => identity.key === shown)
  const merged = mergedCounterpartyOf(reading, key)
  const spellings = new Map<string, number>()
  for (const identity of identities) spellings.set(identity.writtenName, (spellings.get(identity.writtenName) ?? 0) + 1)
  const name = shownCounterpartyName(merged, spellings)
  if (merged !== null) return { key: merged.id, name, record: merged, stored: true }
  const first = identities[0]
  if (first === undefined) return null
  return { key, name, record: first.iban === '' ? newCounterparty([name]) : newCounterparty([], [first.iban]), stored: false }
}

/** The counterparty of the key as a merge takes it in, the record `counterpartyToEdit` starts from. Null when nothing reads under the key. */
export function counterpartyToMerge(rows: readonly CounterpartyRow[], reading: CounterpartyReading, key: string): Counterparty | null {
  return counterpartyToEdit(rows, reading, key)?.record ?? null
}

/** A counterparty a merge may take in, by the key its rows read under and its label, with the IBAN that decides who it is. */
export interface CounterpartyChoice {
  readonly key: string
  readonly label: string
  readonly iban: string
}

/**
 * Every counterparty the rows read under except the one with this key, each by the name its page shows, in the order of those
 * names. Rows that name no one are left out.
 */
export function otherCounterparties(rows: readonly CounterpartyRow[], reading: CounterpartyReading, key: string): CounterpartyChoice[] {
  const shown = readsUnder(reading, key)
  const byKey = new Map<string, { readonly merged: Counterparty | null; readonly iban: string; readonly spellings: Map<string, number> }>()
  for (const identity of rows.map((row) => counterpartyIdentity(row, reading))) {
    if (identity.key === shown) continue
    const held = byKey.get(identity.key) ?? { merged: identity.merged, iban: identity.merged === null ? identity.iban : '', spellings: new Map<string, number>() }
    held.spellings.set(identity.writtenName, (held.spellings.get(identity.writtenName) ?? 0) + 1)
    byKey.set(identity.key, held)
  }
  return [...byKey]
    .map(([other, held]) => ({ key: other, label: shownCounterpartyName(held.merged, held.spellings), iban: held.iban }))
    .filter((choice) => choice.label !== '' || choice.iban !== '')
    .sort((one, other) => one.label.localeCompare(other.label))
}
