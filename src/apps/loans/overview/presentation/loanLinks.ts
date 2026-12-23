import type { RouteLocationRaw } from 'vue-router'

import type { BankLoan } from '../../workbook/domain/bankLoan'
import type { InformalLoan } from '../../workbook/domain/informalLoan'
import type { LoanScenario } from '../../scenarios/domain/loanScenario'
import { BANK_LOAN_RECORDS, INFORMAL_LOAN_RECORDS, LOAN_SCENARIO_RECORDS, MOVEMENT_RECORDS } from '../../workbook/domain/loanKinds'
import type { Movement } from '../../workbook/domain/movement'
import type { BankLoanBook, InformalLoanBook, LoanBook, ScenarioBook } from '../../workbook/domain/readLoanBook'
import { keyOfRecordId, recordIdOf } from '../../../../shared/storage/domain/recordId'
import { PICKED_FOR } from '../../../../shared/ui/heldPage'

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
/** The page of one movement of an informal loan, by its bare UUID in `?movement=`. */
export const MOVEMENT_ROUTE = '/loans/informal-loan/movement'
/** The page that adds a movement to the informal loan its bare UUID names in `?loan=`. */
export const MOVEMENT_NEW_ROUTE = '/loans/informal-loan/movement/new'
/** The page that edits the movement its bare UUID names in `?movement=`. */
export const MOVEMENT_EDIT_ROUTE = '/loans/informal-loan/movement/edit'
export const SCENARIOS_ROUTE = '/loans/scenarios'
/** The page of one offer you are weighing, by its bare UUID in `?scenario=`. */
export const SCENARIO_ROUTE = '/loans/scenario'
/** The page that adds an offer, carrying the comparison Scenarios had in `?compare=`, `?base=` and `?savings=`. */
export const SCENARIO_NEW_ROUTE = '/loans/scenario/new'
/** The page that edits the offer its bare UUID names in `?scenario=`. */
export const SCENARIO_EDIT_ROUTE = '/loans/scenario/edit'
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

/** The page that adds an informal loan, picked into the field of another page held for it on Save when `pick` names one. */
export function newInformalLoanLink(pick?: string): RouteLocationRaw {
  return { path: INFORMAL_LOAN_NEW_ROUTE, query: pick === undefined ? {} : { [PICKED_FOR]: pick } }
}

/** The page that edits an informal loan, by its bare UUID. */
export function editInformalLoanLink(loan: Pick<InformalLoan, 'id'>): RouteLocationRaw {
  return { path: INFORMAL_LOAN_EDIT_ROUTE, query: { loan: keyOfRecordId(INFORMAL_LOAN_RECORDS, loan.id) } }
}

export function movementLink(movement: Pick<Movement, 'id'>): RouteLocationRaw {
  return { path: MOVEMENT_ROUTE, query: { movement: keyOfRecordId(MOVEMENT_RECORDS, movement.id) } }
}

/** The page that adds a movement to an informal loan. */
export function newMovementLink(loan: Pick<InformalLoan, 'id'>): RouteLocationRaw {
  return { path: MOVEMENT_NEW_ROUTE, query: { loan: keyOfRecordId(INFORMAL_LOAN_RECORDS, loan.id) } }
}

export function editMovementLink(movement: Pick<Movement, 'id'>): RouteLocationRaw {
  return { path: MOVEMENT_EDIT_ROUTE, query: { movement: keyOfRecordId(MOVEMENT_RECORDS, movement.id) } }
}

/** The movement the page's `?movement=` names with the informal loan it belongs to, or null when the file has none by that id. */
export function movementNamed(book: LoanBook, key: unknown): { readonly book: InformalLoanBook; readonly movement: Movement } | null {
  if (typeof key !== 'string') return null
  const id = recordIdOf(MOVEMENT_RECORDS, key)
  for (const entry of book.informalLoans) {
    const movement = entry.movements.find((held) => held.id === id)
    if (movement !== undefined) return { book: entry, movement }
  }
  return null
}

export function scenarioLink(scenario: Pick<LoanScenario, 'id'>): RouteLocationRaw {
  return { path: SCENARIO_ROUTE, query: { scenario: keyOfRecordId(LOAN_SCENARIO_RECORDS, scenario.id) } }
}

/** The comparison Scenarios shows, kept in its address. */
export type ScenariosQuery = Readonly<Partial<Record<'compare' | 'base' | 'savings', string>>>

/** The comparison of a Scenarios address, its other query left out. */
export function scenariosQueryOf(query: Readonly<Record<string, unknown>>): ScenariosQuery {
  return Object.fromEntries((['compare', 'base', 'savings'] as const).flatMap((name) => (typeof query[name] === 'string' ? [[name, query[name]]] : [])))
}

/** The page that adds an offer, which goes back to Scenarios with its comparison and the new offer picked. */
export function newScenarioLink(comparison: ScenariosQuery): RouteLocationRaw {
  return { path: SCENARIO_NEW_ROUTE, query: comparison }
}

export function editScenarioLink(scenario: Pick<LoanScenario, 'id'>): RouteLocationRaw {
  return { path: SCENARIO_EDIT_ROUTE, query: { scenario: keyOfRecordId(LOAN_SCENARIO_RECORDS, scenario.id) } }
}

/** The offer the page's `?scenario=` names, or null when the file has none by that id. A try on a loan you have is no offer. */
export function offerNamed(book: LoanBook, key: unknown): ScenarioBook | null {
  if (typeof key !== 'string') return null
  const id = recordIdOf(LOAN_SCENARIO_RECORDS, key)
  return book.scenarios.find((entry) => entry.scenario.id === id && entry.scenario.start.kind === 'offer') ?? null
}

/** The bank loan the page's `?loan=` names, or null when the file has none by that id. */
export function bankLoanNamed(book: LoanBook, key: unknown): BankLoanBook | null {
  return typeof key === 'string' ? (book.bankLoans.find((entry) => entry.loan.id === recordIdOf(BANK_LOAN_RECORDS, key)) ?? null) : null
}

export function informalLoanNamed(book: LoanBook, key: unknown): InformalLoanBook | null {
  return typeof key === 'string' ? (book.informalLoans.find((entry) => entry.loan.id === recordIdOf(INFORMAL_LOAN_RECORDS, key)) ?? null) : null
}
