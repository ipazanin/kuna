import type { RouteLocationRaw } from 'vue-router'

/** Every bank account of the company with its newest balance. */
export const COMPANY_ACCOUNTS_ROUTE = '/company/accounts'

/** One bank account, named by its short name in `?account=` and, for the later of accounts that share it, by `?copy=`. */
export const COMPANY_ACCOUNT_ROUTE = '/company/account'

/** The page that adds an account, with the short name it starts with in `?account=`, such as one ledger rows name already. */
export const COMPANY_ACCOUNT_NEW_ROUTE = '/company/account/new'

/** The page that edits the account `?account=` and `?copy=` name, opened at the source `?period=` names. */
export const COMPANY_ACCOUNT_EDIT_ROUTE = '/company/account/edit'

/** The query that names an account: its short name, and which of the accounts that share it from the second on. */
function accountQuery(slug: string, copy: number): Readonly<Record<string, string>> {
  return copy > 1 ? { account: slug, copy: String(copy) } : { account: slug }
}

/** The page of the account with this short name, or of the `copy`th account that has it. */
export function accountLink(slug: string, copy = 1): RouteLocationRaw {
  return { path: COMPANY_ACCOUNT_ROUTE, query: accountQuery(slug, copy) }
}

/** The page that adds an account, starting with the short name ledger rows already name it by, or blank. */
export function newAccountLink(slug: string | null = null): RouteLocationRaw {
  return { path: COMPANY_ACCOUNT_NEW_ROUTE, query: slug === null ? {} : { account: slug } }
}

/** The page that edits an account, by its short name and copy, opened at the place of a source or at the top. */
export function editAccountLink(slug: string, period: number | null = null, copy = 1): RouteLocationRaw {
  return { path: COMPANY_ACCOUNT_EDIT_ROUTE, query: { ...accountQuery(slug, copy), ...(period === null ? {} : { period: String(period) }) } }
}

/** The short name a page's `?account=` names, or null. */
export function accountSlugNamed(key: unknown): string | null {
  return typeof key === 'string' && key.trim() !== '' ? key.trim().toLowerCase() : null
}

/** Which of the accounts that share a short name a page's `?copy=` names, the first when it names none. */
export function accountCopyNamed(key: unknown): number {
  return typeof key === 'string' && /^[1-9]\d*$/.test(key) ? Number(key) : 1
}

/** The place of the source the edit page's `?period=` names, or null for none. */
export function accountPeriodNamed(key: unknown): number | null {
  return typeof key === 'string' && /^\d+$/.test(key) ? Number(key) : null
}
