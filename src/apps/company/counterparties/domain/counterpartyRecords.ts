import { fold } from '../../../../shared/text/fold'
import { isIban } from '../../../../shared/text/iban'
import type { Counterparty } from '../../workbook/domain/workbook'

/** Why a merged counterparty cannot be kept, as a fact the reader and every write word for themselves. */
export type CounterpartyProblem =
  | { readonly kind: 'no-name' }
  | { readonly kind: 'name-taken'; readonly name: string; readonly holder: string }
  | { readonly kind: 'not-an-iban'; readonly iban: string }
  | { readonly kind: 'iban-taken'; readonly iban: string; readonly holder: string }
  | { readonly kind: 'card-settlement-iban'; readonly iban: string }

/**
 * Why the counterparty cannot be kept beside the others, or null when it can. It has a name that is not blank once folded, and no
 * other counterparty holds any of its names once folded or any of its IBANs, since a row reads under the one record its own key
 * names. Each IBAN is a valid one and none is a card settlement account, whose rows are the bank's and key on their merchant.
 */
export function counterpartyProblem(
  counterparty: Pick<Counterparty, 'id' | 'names' | 'ibans'>,
  counterparties: readonly Pick<Counterparty, 'id' | 'names' | 'ibans'>[],
  cardSettlementIbans: ReadonlySet<string>,
): CounterpartyProblem | null {
  if (counterparty.names.every((name) => fold(name) === '')) return { kind: 'no-name' }
  const others = counterparties.filter((other) => other.id !== counterparty.id)
  for (const name of counterparty.names) {
    const holder = others.find((other) => other.names.some((held) => fold(held) === fold(name)))
    if (holder !== undefined) return { kind: 'name-taken', name, holder: holder.names[0] ?? '' }
  }
  for (const iban of counterparty.ibans) {
    if (!isIban(iban)) return { kind: 'not-an-iban', iban }
    if (cardSettlementIbans.has(iban)) return { kind: 'card-settlement-iban', iban }
    const holder = others.find((other) => other.ibans.includes(iban))
    if (holder !== undefined) return { kind: 'iban-taken', iban, holder: holder.names[0] ?? '' }
  }
  return null
}
