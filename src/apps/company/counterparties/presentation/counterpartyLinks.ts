import type { RouteLocationRaw } from 'vue-router'

/** One counterparty's page, named by its identity's key in `?counterparty=`. */
export const COMPANY_COUNTERPARTY_ROUTE = '/company/counterparty'

/** A counterparty's page, by its identity's key: its IBAN where its rows carry one, else its folded name. */
export function counterpartyLink(key: string): RouteLocationRaw {
  return { path: COMPANY_COUNTERPARTY_ROUTE, query: { counterparty: key } }
}

/** The page of the counterparty a group of rows stands for, a card merchant's included. Null when the rows name no counterparty. */
export function counterpartyGroupLink(group: { readonly counterparty: string | null }): RouteLocationRaw | null {
  return group.counterparty === null ? null : counterpartyLink(group.counterparty)
}

/** The counterparty key a page's `?counterparty=` names, or null when it names none. */
export function counterpartyKeyNamed(key: unknown): string | null {
  return typeof key === 'string' && key !== '' ? key : null
}
