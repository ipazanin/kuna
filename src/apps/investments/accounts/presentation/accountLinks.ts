import type { RouteLocationRaw } from 'vue-router'

import { INVESTMENTS_GENERAL_ROUTE } from '../../overview/presentation/investmentLinks'
import { PICKED_FOR } from '../../transactions/presentation/heldTransaction'
import type { PickedField } from '../../transactions/presentation/heldTransaction'
import type { InvestmentAccount } from '../../workbook/domain/investmentAccount'
import { INVESTMENT_ACCOUNT_RECORDS } from '../../workbook/domain/investmentKinds'
import { keyOfRecordId, recordIdOf } from '../../../../shared/storage/domain/recordId'

/** An account's page, which names the account by its bare UUID in `?account=`. */
export const ACCOUNT_ROUTE = '/investments/account'
/** The page that adds an account, for a transaction's field with `?for=`. */
export const ACCOUNT_NEW_ROUTE = '/investments/account/new'
/** The page that edits the account its bare UUID names in `?account=`. */
export const ACCOUNT_EDIT_ROUTE = '/investments/account/edit'
/** The accounts as Settings lists them, on its General tab. */
export const ACCOUNTS_LINK = INVESTMENTS_GENERAL_ROUTE

export function accountLink(account: Pick<InvestmentAccount, 'id'>): RouteLocationRaw {
  return { path: ACCOUNT_ROUTE, query: { account: keyOfRecordId(INVESTMENT_ACCOUNT_RECORDS, account.id) } }
}

/** The page that adds an account, picked into a transaction's field on the way back when `pick` names one. */
export function newAccountLink(pick?: PickedField): RouteLocationRaw {
  return { path: ACCOUNT_NEW_ROUTE, query: pick === undefined ? {} : { [PICKED_FOR]: pick } }
}

export function editAccountLink(account: Pick<InvestmentAccount, 'id'>): RouteLocationRaw {
  return { path: ACCOUNT_EDIT_ROUTE, query: { account: keyOfRecordId(INVESTMENT_ACCOUNT_RECORDS, account.id) } }
}

/** The account the page's `?account=` names, or null when the file has none by that id. */
export function accountNamed(accounts: readonly InvestmentAccount[], key: unknown): InvestmentAccount | null {
  return typeof key === 'string' && key !== '' ? (accounts.find((account) => account.id === recordIdOf(INVESTMENT_ACCOUNT_RECORDS, key)) ?? null) : null
}
