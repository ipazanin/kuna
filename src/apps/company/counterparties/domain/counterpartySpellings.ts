import type { Transaction } from '../../workbook/domain/workbook'
import { heldKeyOf, ibanKey, ownCounterpartyIdentity, spellingKey } from './counterpartyIdentity'

/** How many bank rows read under each own key, as a merged counterparty holds keys, so a spelling or an IBAN finds its rows. */
export type RowsByOwnKey = ReadonlyMap<string, number>

export function rowsByOwnKey(rows: readonly Pick<Transaction, 'counterparty' | 'counterpartyIban'>[], cardSettlementIbans: ReadonlySet<string>): RowsByOwnKey {
  const counts = new Map<string, number>()
  for (const row of rows) {
    const key = heldKeyOf(ownCounterpartyIdentity(row, cardSettlementIbans).key)
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  return counts
}

/** The rows spelled this way, which leave a merged counterparty once the spelling is taken off it, since each own key is on one record. */
export function rowsOfSpelling(counts: RowsByOwnKey, name: string): number {
  return counts.get(spellingKey(name)) ?? 0
}

/** The rows from this IBAN, which leave a merged counterparty once the IBAN is taken off it. */
export function rowsOfIban(counts: RowsByOwnKey, iban: string): number {
  return counts.get(ibanKey(iban)) ?? 0
}
