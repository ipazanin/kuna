import { fold, normaliseIban } from '../../../../shared/text/fold'
import { cardSettlementAccounts } from '../../settings/domain/cardSettlementAccounts'
import type { Settings } from '../../settings/domain/settings'
import type { Counterparty, Transaction } from '../../workbook/domain/workbook'

/** What separates a payee's name from a description carried in the same field. */
const DESCRIPTION_MARK = ' · '

const IBAN_KEY = 'iban:'
const NAME_KEY = 'name:'

/** Who a row's other side is by the row alone, before any merge a person made. Rules, their suggestions and dismissals read this. */
export interface OwnCounterpartyIdentity {
  /** `iban:` plus the IBAN when it decides, else `name:` plus the folded name. */
  readonly key: string
  /** The folded payee name. A group's label is the alphabetically first of these. */
  readonly foldedName: string
  /** The payee name as the row writes it, without the description and the outer spaces. */
  readonly writtenName: string
  /** The IBAN the key holds, blank when the name decides. */
  readonly iban: string
}

/** Who a row's other side is once the merged counterparties are read: the merged one its own key names, else its own. */
export interface CounterpartyIdentity extends Omit<OwnCounterpartyIdentity, 'key'> {
  /** The merged counterparty's id when one holds the row's own key, else the own key. */
  readonly key: string
  readonly ownKey: string
  readonly merged: Counterparty | null
}

/** What reading a row's counterparty takes from the books: the card settlement accounts and every merged counterparty by each own key it holds. */
export interface CounterpartyReading {
  readonly cardSettlementIbans: ReadonlySet<string>
  /** Each merged counterparty under `name:` and each of its spellings folded, and under `iban:` and each of its IBANs. Each key is on one only. */
  readonly mergedByKey: ReadonlyMap<string, Counterparty>
}

/** How the books read counterparties, the only way a reading is made, so no lookup leaves out the merges. */
export function counterpartyReadingOf(books: { readonly settings: Pick<Settings, 'cardSettlementIbans'>; readonly counterparties: readonly Counterparty[] }): CounterpartyReading {
  const mergedByKey = new Map<string, Counterparty>()
  for (const counterparty of books.counterparties) {
    for (const key of ownKeysOf(counterparty)) mergedByKey.set(key, counterparty)
  }
  return { cardSettlementIbans: cardSettlementAccounts(books.settings), mergedByKey }
}

/** The own key a row spelled this way reads under when the name decides. */
export function spellingKey(name: string): string {
  return `${NAME_KEY}${fold(name)}`
}

/** The own key a row from this IBAN reads under, however the IBAN is spaced. */
export function ibanKey(iban: string): string {
  return counterpartyKeyOfIban(normaliseIban(iban))
}

/** Every own key a merged counterparty holds: one per spelling and one per IBAN. */
export function ownKeysOf(counterparty: Pick<Counterparty, 'names' | 'ibans'>): string[] {
  return [...counterparty.names.map(spellingKey), ...counterparty.ibans.map(ibanKey)]
}

/** A row's own key as a merged counterparty holds it, with an IBAN key's spaces gone. */
export function heldKeyOf(ownKey: string): string {
  return ownKey.startsWith(IBAN_KEY) ? ibanKey(ownKey.slice(IBAN_KEY.length)) : ownKey
}

/**
 * Who the other side of a row is by the row alone. The IBAN decides when there is one, because a payee arrives spelled several
 * ways. Without one, the name up to the description mark decides, folded. A card purchase settled against one of
 * `cardSettlementIbans` carries the bank as its payee and the merchant after the mark, so there the merchant's name decides.
 */
export function ownCounterpartyIdentity(transaction: Pick<Transaction, 'counterparty' | 'counterpartyIban'>, cardSettlementIbans: ReadonlySet<string>): OwnCounterpartyIdentity {
  const markAt = transaction.counterparty.indexOf(DESCRIPTION_MARK)
  const cardPurchase = isCardPurchase(transaction, cardSettlementIbans)
  const nameText = markAt === -1 ? transaction.counterparty : cardPurchase ? transaction.counterparty.slice(markAt + DESCRIPTION_MARK.length) : transaction.counterparty.slice(0, markAt)
  const writtenName = nameText.trim().replace(/\s+/g, ' ')
  const foldedName = fold(writtenName)
  const iban = cardPurchase ? '' : transaction.counterpartyIban
  return { key: iban === '' ? `${NAME_KEY}${foldedName}` : counterpartyKeyOfIban(iban), foldedName, writtenName, iban }
}

/** Who the other side of a row is: the merged counterparty that holds the row's own key, else the row's own. The own key decides, so a row from an IBAN no merge holds stays apart whatever its name. */
export function counterpartyIdentity(transaction: Pick<Transaction, 'counterparty' | 'counterpartyIban'>, reading: CounterpartyReading): CounterpartyIdentity {
  const own = ownCounterpartyIdentity(transaction, reading.cardSettlementIbans)
  const merged = reading.mergedByKey.get(heldKeyOf(own.key)) ?? null
  return { ...own, key: merged?.id ?? own.key, ownKey: own.key, merged }
}

/** The key a counterparty key from a link, a filter or a client's IBAN reads under, so a link to one spelling of a merged counterparty opens all of it. */
export function readsUnder(reading: CounterpartyReading, key: string): string {
  return mergedCounterpartyOf(reading, key)?.id ?? key
}

/** The merged counterparty a key names: by its id, or by one of its spellings or IBANs. Null when none holds it. */
export function mergedCounterpartyOf(reading: CounterpartyReading, key: string): Counterparty | null {
  return reading.mergedByKey.get(heldKeyOf(key)) ?? [...reading.mergedByKey.values()].find((merged) => merged.id === key) ?? null
}

/** The name a list gives a row's other side: the merchant of a card purchase, without the bank's text, and otherwise or when no merchant follows the mark, the counterparty as the row writes it. */
export function counterpartyName(transaction: Pick<Transaction, 'counterparty' | 'counterpartyIban'>, cardSettlementIbans: ReadonlySet<string>): string {
  const merchant = isCardPurchase(transaction, cardSettlementIbans) ? ownCounterpartyIdentity(transaction, cardSettlementIbans).writtenName : ''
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
  return `${IBAN_KEY}${iban}`
}

/**
 * The name a counterparty shows under: a merged one's first name, else, also for a merged one that keeps no spelling, of the
 * spellings its rows use, with how many use each, the one used most, and of equals the alphabetically first, so a name does not flicker.
 */
export function shownCounterpartyName(merged: Pick<Counterparty, 'names'> | null, spellings: ReadonlyMap<string, number>): string {
  return merged?.names[0] ?? [...spellings].sort(([leftName, leftCount], [rightName, rightCount]) => rightCount - leftCount || leftName.localeCompare(rightName))[0]?.[0] ?? ''
}

/**
 * The label of every counterparty key the rows read under: a merged counterparty's first name, else, also for one its IBANs alone
 * decide, the alphabetically first folded spelling, so a label stays put as new rows arrive.
 */
export function counterpartyLabels(transactions: Iterable<Pick<Transaction, 'counterparty' | 'counterpartyIban'>>, reading: CounterpartyReading): ReadonlyMap<string, string> {
  const labels = new Map<string, string>()
  for (const transaction of transactions) {
    const { key, foldedName, merged } = counterpartyIdentity(transaction, reading)
    const label = labels.get(key)
    const mergedName = merged?.names[0]
    if (mergedName !== undefined) labels.set(key, mergedName)
    else if (label === undefined || foldedName < label) labels.set(key, foldedName)
  }
  return labels
}

/** The IBANs a counterparty's rows count under it by: a merged counterparty's, else the one its row carries, and none when its name decides who it is. */
export function counterpartyIbans(identity: Pick<CounterpartyIdentity, 'merged' | 'iban'>): readonly string[] {
  return identity.merged?.ibans ?? (identity.iban === '' ? [] : [identity.iban])
}
