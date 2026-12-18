import type { RouteLocationRaw } from 'vue-router'

import { MOVEMENT_RECORDS } from '../../workbook/domain/loanKinds'
import type { Movement } from '../../workbook/domain/movement'
import { linksNaming } from '../../../../shared/app/rowLinks'
import type { AppLinkedRows } from '../../../../shared/app/rowLinks'
import { recordIdOf } from '../../../../shared/storage/domain/recordId'
import type { RecordId } from '../../../../shared/storage/domain/recordId'

/**
 * An entry in another app linked to a movement of an informal loan: who it paid and its page. An entry someone else paid for
 * you owns the movement, so its amount, day, kind and whether it exists are the entry's to change.
 */
export interface MovementEntry {
  readonly movement: RecordId
  readonly row: string
  readonly payee: string
  readonly to: RouteLocationRaw
  readonly ownsMovement: boolean
}

/** The entries linked to movements, or `unchecked` while an app that links failed to open, so its entries are unknown. */
export type MovementEntries = readonly MovementEntry[] | 'unchecked'

/**
 * The entries any app links to a movement, one per entry and movement, although each item of a split entry is linked on its own.
 * An entry with no account is one someone else paid for you, and owns its movement.
 */
export function movementEntriesFrom(linked: readonly AppLinkedRows[], loansApp: string): MovementEntries {
  const links = linksNaming(linked, loansApp)
  if (links === 'unchecked') return 'unchecked'
  const entries = new Map<string, MovementEntry>()
  for (const { row, account, payee, to, target } of links) {
    if (target.kind !== MOVEMENT_RECORDS.name) continue
    const movement = recordIdOf(MOVEMENT_RECORDS, target.key)
    entries.set(`${movement} ${row}`, { movement, row, payee, to, ownsMovement: account === null })
  }
  return [...entries.values()]
}

/** The entries linked to the movement, none while they are unchecked. */
export function entriesOf(entries: MovementEntries, movement: Pick<Movement, 'id'>): readonly MovementEntry[] {
  return entries === 'unchecked' ? [] : entries.filter((entry) => entry.movement === movement.id)
}

/** The entry that owns the movement, or null when Loans keeps it. Unchecked entries own nothing, so Loans keeps today's edits while it cannot see them. */
export function owningEntry(entries: MovementEntries, movement: Pick<Movement, 'id'>): MovementEntry | null {
  return entriesOf(entries, movement).find((entry) => entry.ownsMovement) ?? null
}

/** The first entry that owns one of the movements, such as those of a loan about to be deleted, or null. */
export function owningEntryAmong(entries: MovementEntries, movements: readonly Pick<Movement, 'id'>[]): MovementEntry | null {
  return movements.map((movement) => owningEntry(entries, movement)).find((owner) => owner !== null) ?? null
}

let readEntries: () => MovementEntries = () => []

/** Keeps how Loans reads the entries linked to its movements, which `app.ts` builds from what the shell hands over as Loans installs. */
export function readMovementEntriesThrough(read: () => MovementEntries): void {
  readEntries = read
}

/** The entries linked to movements on this page now. */
export function movementEntries(): MovementEntries {
  return readEntries()
}
