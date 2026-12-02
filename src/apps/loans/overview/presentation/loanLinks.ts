import type { RouteLocationRaw } from 'vue-router'

import type { BankLoan } from '../../workbook/domain/bankLoan'
import type { InformalLoan } from '../../workbook/domain/informalLoan'
import { BANK_LOAN_RECORDS, INFORMAL_LOAN_RECORDS } from '../../workbook/domain/loanKinds'
import type { BankLoanBook, InformalLoanBook, LoanBook } from '../../workbook/domain/readLoanBook'
import { keyOfRecordId, recordIdOf } from '../../../../shared/storage/domain/recordId'

export const LOANS_OVERVIEW_ROUTE = '/loans'
/** The Loans first run, with its step in the query. */
export const LOANS_START_ROUTE = '/loans/start'
export const LOANS_SETTINGS_ROUTE = '/loans/settings'
/** The Assistant tab of the Loans settings, which says whether the chat asks before it reads. */
export const LOANS_ASSISTANT_LINK = `${LOANS_SETTINGS_ROUTE}?tab=assistant`
export const BANK_LOAN_ROUTE = '/loans/bank-loan'
/** The page that adds a bank loan. */
export const BANK_LOAN_NEW_ROUTE = '/loans/bank-loan/new'
/** The page that edits the bank loan its bare UUID names in `?loan=`, opened at your part when `?field=share`. */
export const BANK_LOAN_EDIT_ROUTE = '/loans/bank-loan/edit'
export const INFORMAL_LOAN_ROUTE = '/loans/informal-loan'
/** The page that adds an informal loan. */
export const INFORMAL_LOAN_NEW_ROUTE = '/loans/informal-loan/new'
/** The page that edits the informal loan its bare UUID names in `?loan=`. */
export const INFORMAL_LOAN_EDIT_ROUTE = '/loans/informal-loan/edit'
export const SCENARIOS_ROUTE = '/loans/scenarios'
/** The field of the bank loan's edit page that `?field=` opens at. */
export const LOAN_SHARE_FIELD = 'share'

/** A bank loan's page, which names the loan by its bare UUID in `?loan=`. */
export function bankLoanLink(loan: Pick<BankLoan, 'id'>): RouteLocationRaw {
  return { path: BANK_LOAN_ROUTE, query: { loan: keyOfRecordId(BANK_LOAN_RECORDS, loan.id) } }
}

/** The page that adds a bank loan. */
export function newBankLoanLink(): RouteLocationRaw {
  return { path: BANK_LOAN_NEW_ROUTE }
}

/** The page that edits a bank loan, by its bare UUID, opened at your part when `atShare`, as the first line of Your part does. */
export function editBankLoanLink(loan: Pick<BankLoan, 'id'>, atShare = false): RouteLocationRaw {
  return { path: BANK_LOAN_EDIT_ROUTE, query: { loan: keyOfRecordId(BANK_LOAN_RECORDS, loan.id), ...(atShare ? { field: LOAN_SHARE_FIELD } : {}) } }
}

export function informalLoanLink(loan: Pick<InformalLoan, 'id'>): RouteLocationRaw {
  return { path: INFORMAL_LOAN_ROUTE, query: { loan: keyOfRecordId(INFORMAL_LOAN_RECORDS, loan.id) } }
}

/** The page that adds an informal loan. */
export function newInformalLoanLink(): RouteLocationRaw {
  return { path: INFORMAL_LOAN_NEW_ROUTE }
}

/** The page that edits an informal loan, by its bare UUID. */
export function editInformalLoanLink(loan: Pick<InformalLoan, 'id'>): RouteLocationRaw {
  return { path: INFORMAL_LOAN_EDIT_ROUTE, query: { loan: keyOfRecordId(INFORMAL_LOAN_RECORDS, loan.id) } }
}

/** The bank loan the page's `?loan=` names, or null when the file has none by that id. */
export function bankLoanNamed(book: LoanBook, key: unknown): BankLoanBook | null {
  return typeof key === 'string' ? (book.bankLoans.find((entry) => entry.loan.id === recordIdOf(BANK_LOAN_RECORDS, key)) ?? null) : null
}

export function informalLoanNamed(book: LoanBook, key: unknown): InformalLoanBook | null {
  return typeof key === 'string' ? (book.informalLoans.find((entry) => entry.loan.id === recordIdOf(INFORMAL_LOAN_RECORDS, key)) ?? null) : null
}
