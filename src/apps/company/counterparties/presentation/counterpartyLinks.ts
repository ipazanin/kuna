import type { RouteLocationRaw } from 'vue-router'

/** One counterparty's page, named by its identity's key in `?counterparty=`. */
export const COMPANY_COUNTERPARTY_ROUTE = '/company/counterparty'

/** The edit page of one counterparty, named by the same key as its page. */
export const COMPANY_COUNTERPARTY_EDIT_ROUTE = '/company/counterparty/edit'

/** A counterparty's page, by the key its rows read under: a merged one's id, else its IBAN where its rows carry one, else its folded name. */
export function counterpartyLink(key: string): RouteLocationRaw {
  return { path: COMPANY_COUNTERPARTY_ROUTE, query: { counterparty: key } }
}

/** A counterparty's edit page, by the same key as its page. */
export function editCounterpartyLink(key: string): RouteLocationRaw {
  return { path: COMPANY_COUNTERPARTY_EDIT_ROUTE, query: { counterparty: key } }
}

/** The page of the counterparty a group of rows stands for, a card merchant's included. Null when the rows name no counterparty. */
export function counterpartyGroupLink(group: { readonly counterparty: string | null }): RouteLocationRaw | null {
  return group.counterparty === null ? null : counterpartyLink(group.counterparty)
}

/** The counterparty key a page's `?counterparty=` names, or null when it names none. */
export function counterpartyKeyNamed(key: unknown): string | null {
  return typeof key === 'string' && key !== '' ? key : null
}
