import type { RouteLocationRaw } from 'vue-router'

/** Every bank account of the company with its newest balance. */
export const COMPANY_ACCOUNTS_ROUTE = '/company/accounts'

/** One bank account, named by its short name in `?account=`. */
export const COMPANY_ACCOUNT_ROUTE = '/company/account'

/** The page of the account with this short name. */
export function accountLink(slug: string): RouteLocationRaw {
  return { path: COMPANY_ACCOUNT_ROUTE, query: { account: slug } }
}

/** The short name a page's `?account=` names, or null. */
export function accountSlugNamed(key: unknown): string | null {
  return typeof key === 'string' && key.trim() !== '' ? key.trim().toLowerCase() : null
}
