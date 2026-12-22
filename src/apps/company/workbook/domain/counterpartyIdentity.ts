import { fold, normaliseIban } from '../../../../shared/text/fold'
import type { Transaction } from './workbook'

/** What separates a payee's name from a description carried in the same field. */
const DESCRIPTION_MARK = ' · '

export interface CounterpartyIdentity {
  /** `iban:` plus the IBAN when it decides, else `name:` plus the folded name. */
  readonly key: string
  /** The folded payee name. A group's label is the alphabetically first of these. */
  readonly foldedName: string
  /** The payee name as the row writes it, without the description and the outer spaces. */
  readonly writtenName: string
  /** The IBAN the key holds, blank when the name decides. */
  readonly iban: string
}

/**
 * Who the other side of a row is. The IBAN decides when there is one, because a payee arrives
 * spelled several ways. Without one, the name up to the description mark decides, folded. A card
 * purchase settled against one of `cardSettlementIbans` carries the bank as its payee and the
 * merchant after the mark, so there the merchant's name decides.
 */
export function counterpartyIdentity(transaction: Pick<Transaction, 'counterparty' | 'counterpartyIban'>, cardSettlementIbans: ReadonlySet<string>): CounterpartyIdentity {
  const markAt = transaction.counterparty.indexOf(DESCRIPTION_MARK)
  const cardPurchase = isCardPurchase(transaction, cardSettlementIbans)
  const nameText = markAt === -1 ? transaction.counterparty : cardPurchase ? transaction.counterparty.slice(markAt + DESCRIPTION_MARK.length) : transaction.counterparty.slice(0, markAt)
  const writtenName = nameText.trim().replace(/\s+/g, ' ')
  const foldedName = fold(writtenName)
  const iban = cardPurchase ? '' : transaction.counterpartyIban
  return { key: iban === '' ? `name:${foldedName}` : counterpartyKeyOfIban(iban), foldedName, writtenName, iban }
}

/** The name a list gives a row's other side: the merchant of a card purchase, without the bank's text, and otherwise or when no merchant follows the mark, the counterparty as the row writes it. */
export function counterpartyName(transaction: Pick<Transaction, 'counterparty' | 'counterpartyIban'>, cardSettlementIbans: ReadonlySet<string>): string {
  const merchant = isCardPurchase(transaction, cardSettlementIbans) ? counterpartyIdentity(transaction, cardSettlementIbans).writtenName : ''
  return merchant || transaction.counterparty
}

function isCardPurchase(transaction: Pick<Transaction, 'counterpartyIban'>, cardSettlementIbans: ReadonlySet<string>): boolean {
  return cardSettlementIbans.has(normaliseIban(transaction.counterpartyIban))
}

/** A counterparty's key, or null when its rows name no counterparty and carry no IBAN, which has no page of its own. */
export function namedCounterpartyKey(key: string, name: string, iban: string): string | null {
  return name === '' && iban === '' ? null : key
}

/** The key of the counterparty an account stands for, such as a client's or an employee's IBAN. */
export function counterpartyKeyOfIban(iban: string): string {
  return `iban:${iban}`
}

/** Of the spellings a counterparty's rows use, with how many use each, the one used most, and of equals the alphabetically first, so a name does not flicker. */
export function mostUsedSpelling(spellings: ReadonlyMap<string, number>): string {
  return [...spellings].sort(([leftName, leftCount], [rightName, rightCount]) => rightCount - leftCount || leftName.localeCompare(rightName))[0]?.[0] ?? ''
}

/**
 * The label of every counterparty key the rows carry: the alphabetically first folded spelling,
 * so a label stays put as new rows arrive.
 */
export function counterpartyLabels(transactions: Iterable<Pick<Transaction, 'counterparty' | 'counterpartyIban'>>, cardSettlementIbans: ReadonlySet<string>): ReadonlyMap<string, string> {
  const labels = new Map<string, string>()
  for (const transaction of transactions) {
    const { key, foldedName } = counterpartyIdentity(transaction, cardSettlementIbans)
    const label = labels.get(key)
    if (label === undefined || foldedName < label) {
      labels.set(key, foldedName)
    }
  }
  return labels
}
