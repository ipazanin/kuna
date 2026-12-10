import type { RouteLocationRaw } from 'vue-router'

import { counterpartyIdentity } from '../../workbook/domain/counterpartyIdentity'
import { rowsFoundLink } from '../../transactions/presentation/transactionsLinks'
import type { Transaction } from '../../workbook/domain/workbook'

/** One counterparty's page, named by its identity's key in `?counterparty=`. */
export const COMPANY_COUNTERPARTY_ROUTE = '/company/counterparty'

/** A counterparty's page, by its identity's key: its IBAN where its rows carry one, else its folded name. */
export function counterpartyLink(key: string): RouteLocationRaw {
  return { path: COMPANY_COUNTERPARTY_ROUTE, query: { counterparty: key } }
}

/**
 * The page of the counterparty a group of rows stands for. A card merchant's group opens Transactions searched for its name
 * instead, since a counterparty's page counts card purchases under the bank that settled them.
 */
export function counterpartyGroupLink(group: { readonly name: string; readonly iban: string; readonly rows: readonly Pick<Transaction, 'counterparty' | 'counterpartyIban'>[] }): RouteLocationRaw {
  const first = group.rows[0]
  const identity = first === undefined ? null : counterpartyIdentity(first)
  return identity !== null && identity.iban === group.iban ? counterpartyLink(identity.key) : rowsFoundLink(group.name)
}

/** The counterparty key a page's `?counterparty=` names, or null when it names none. */
export function counterpartyKeyNamed(key: unknown): string | null {
  return typeof key === 'string' && key !== '' ? key : null
}
