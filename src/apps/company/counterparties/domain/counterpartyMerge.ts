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

/** Who an own key's rows are: the spelling they use most and the IBAN that decides, blank when the name does. Null when no row reads under the key. */
function ownCounterparty(rows: readonly CounterpartyRow[], reading: CounterpartyReading, key: string): { readonly name: string; readonly iban: string } | null {
  const own = rows.map((row) => counterpartyIdentity(row, reading)).filter((identity) => identity.key === key)
  const first = own[0]
  if (first === undefined) return null
  const spellings = new Map<string, number>()
  for (const identity of own) spellings.set(identity.writtenName, (spellings.get(identity.writtenName) ?? 0) + 1)
  return { name: shownCounterpartyName(null, spellings), iban: first.iban }
}

/**
 * The counterparty a key names, ready to edit: its merged record, or a new one of the spelling its rows use most with the IBAN
 * that decides who they are. Null when no record holds the key and no row reads under it.
 */
export function counterpartyToEdit(rows: readonly CounterpartyRow[], reading: CounterpartyReading, key: string): CounterpartyToEdit | null {
  const merged = mergedCounterpartyOf(reading, key)
  if (merged !== null) return { key: merged.id, name: merged.names[0] ?? '', record: merged, stored: true }
  const own = ownCounterparty(rows, reading, key)
  if (own === null) return null
  return { key, name: own.name, record: newCounterparty([own.name], own.iban === '' ? [] : [own.iban]), stored: false }
}

/**
 * The counterparty of the key as a merge takes it in: its merged record, or for a key the name decides its spelling, and for a key
 * an IBAN decides that IBAN alone, since other firms may spell themselves the same. Null when nothing reads under the key.
 */
export function counterpartyToMerge(rows: readonly CounterpartyRow[], reading: CounterpartyReading, key: string): Counterparty | null {
  const merged = mergedCounterpartyOf(reading, key)
  if (merged !== null) return merged
  const own = ownCounterparty(rows, reading, key)
  if (own === null) return null
  return own.iban === '' ? newCounterparty([own.name]) : newCounterparty([], [own.iban])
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
