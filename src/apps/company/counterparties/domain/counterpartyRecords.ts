import { newRecordId, recordIdOf } from '../../../../shared/storage/domain/recordId'
import { fold, normaliseIban } from '../../../../shared/text/fold'
import { isIban } from '../../../../shared/text/iban'
import { COUNTERPARTY_RECORDS } from '../../workbook/domain/coreKinds'
import type { Counterparty } from '../../workbook/domain/workbook'

/** The counterparty with its names trimmed, each kept once when folded and none blank, its IBANs normalised and each once, and its note trimmed. */
export function tidiedCounterparty(counterparty: Counterparty): Counterparty {
  const names = counterparty.names.map((name) => name.trim()).filter((name, place, all) => fold(name) !== '' && all.findIndex((other) => fold(other) === fold(name)) === place)
  const ibans = [...new Set(counterparty.ibans.map(normaliseIban).filter((iban) => iban !== ''))]
  return { ...counterparty, names, ibans, note: counterparty.note.trim() }
}

/** A merged counterparty of these names and IBANs, with an id of its own and no note. */
export function newCounterparty(names: readonly string[], ibans: readonly string[] = []): Counterparty {
  return tidiedCounterparty({ id: recordIdOf(COUNTERPARTY_RECORDS, newRecordId()), names, ibans, note: '' })
}

/** The kept counterparty with the joined one's spellings and IBANs after its own, and both notes, so nothing either held is lost. */
export function mergedCounterparties(kept: Counterparty, joined: Counterparty): Counterparty {
  const note = [kept.note.trim(), joined.note.trim()].filter((text) => text !== '').join('\n')
  return tidiedCounterparty({ ...kept, names: [...kept.names, ...joined.names], ibans: [...kept.ibans, ...joined.ibans], note })
}

/** The names the owner flagged as persons, with every spelling of a merged counterparty that holds one of them, so no spelling of a person leaves under its own name. */
export function personSpellings(personNames: readonly string[], counterparties: readonly Pick<Counterparty, 'names'>[]): string[] {
  const flagged = new Set(personNames.map(fold))
  const spellings = counterparties.filter((counterparty) => counterparty.names.some((name) => flagged.has(fold(name)))).flatMap((counterparty) => counterparty.names)
  return [...new Set([...personNames, ...spellings])]
}

/** What a person sets on a counterparty: the name it shows under, the other spellings it keeps, its IBANs and a note. */
export type CounterpartyEdit = Pick<Counterparty, 'ibans' | 'note'> & { readonly name: string; readonly otherNames: readonly string[] }

/**
 * The counterparty with the edit: its first name, then the other spellings it keeps, so rows of a spelling taken off read on their
 * own again. A name other than the one it shows under is a rename, which keeps the old first name among the others, so its rows
 * stay. An unchanged name adds no spelling, so a counterparty its IBAN alone decides keeps no rows that only share its text.
 */
export function editedCounterparty(shown: { readonly name: string; readonly record: Counterparty }, edit: CounterpartyEdit): Counterparty {
  const first = shown.record.names.slice(0, 1)
  const renamed = edit.name.trim() !== shown.name.trim()
  return tidiedCounterparty({ ...shown.record, names: renamed ? [edit.name, ...first, ...edit.otherNames] : [...first, ...edit.otherNames], ibans: edit.ibans, note: edit.note })
}

/** What a merged counterparty is called where no rows are at hand: its first name, else its first IBAN, since one its IBAN alone decides keeps no spelling. */
export function counterpartyRecordName(counterparty: Pick<Counterparty, 'names' | 'ibans'>): string {
  return counterparty.names[0] ?? counterparty.ibans[0] ?? ''
}

/** Whether the counterparty holds the spelling once folded. */
export function holdsSpelling(counterparty: Pick<Counterparty, 'names'>, spelling: string): boolean {
  return fold(spelling) !== '' && counterparty.names.some((name) => fold(name) === fold(spelling))
}

/** The counterparty without the spelling, once folded. Its first name stays, since that is the name it shows under. */
export function withoutSpelling(counterparty: Counterparty, spelling: string): Counterparty {
  return { ...counterparty, names: counterparty.names.filter((name, place) => place === 0 || fold(name) !== fold(spelling)) }
}

/** The counterparty without the IBAN, however it is spaced. */
export function withoutIban(counterparty: Counterparty, iban: string): Counterparty {
  return { ...counterparty, ibans: counterparty.ibans.filter((held) => held !== normaliseIban(iban)) }
}

/** Why the edited counterparty cannot be kept, as `counterpartyProblem` says, where a typed name that folds blank is no name although the old one stays. */
export function counterpartyEditProblem(
  edited: Counterparty,
  name: string,
  counterparties: readonly Pick<Counterparty, 'id' | 'names' | 'ibans'>[],
  cardSettlementIbans: ReadonlySet<string>,
): CounterpartyProblem | null {
  return fold(name) === '' ? { kind: 'no-name' } : counterpartyProblem(edited, counterparties, cardSettlementIbans)
}

/** Why a merged counterparty cannot be kept, as a fact the reader and every write word for themselves. */
export type CounterpartyProblem =
  | { readonly kind: 'no-name' }
  | { readonly kind: 'name-taken'; readonly name: string; readonly holder: string }
  | { readonly kind: 'not-an-iban'; readonly iban: string }
  | { readonly kind: 'iban-taken'; readonly iban: string; readonly holder: string }
  | { readonly kind: 'card-settlement-iban'; readonly iban: string }

/**
 * Why the counterparty cannot be kept beside the others, or null when it can. It has a name that is not blank once folded or an
 * IBAN, and no other counterparty holds any of its names once folded or any of its IBANs, since a row reads under the one record
 * its own key names. Each IBAN is a valid one and none is a card settlement account, whose rows are the bank's and key on their merchant.
 */
export function counterpartyProblem(
  counterparty: Pick<Counterparty, 'id' | 'names' | 'ibans'>,
  counterparties: readonly Pick<Counterparty, 'id' | 'names' | 'ibans'>[],
  cardSettlementIbans: ReadonlySet<string>,
): CounterpartyProblem | null {
  if (counterparty.names.every((name) => fold(name) === '') && counterparty.ibans.length === 0) return { kind: 'no-name' }
  const others = counterparties.filter((other) => other.id !== counterparty.id)
  for (const name of counterparty.names) {
    const holder = others.find((other) => other.names.some((held) => fold(held) === fold(name)))
    if (holder !== undefined) return { kind: 'name-taken', name, holder: counterpartyRecordName(holder) }
  }
  for (const iban of counterparty.ibans) {
    if (!isIban(iban)) return { kind: 'not-an-iban', iban }
    if (cardSettlementIbans.has(iban)) return { kind: 'card-settlement-iban', iban }
    const holder = others.find((other) => other.ibans.includes(iban))
    if (holder !== undefined) return { kind: 'iban-taken', iban, holder: counterpartyRecordName(holder) }
  }
  return null
}
