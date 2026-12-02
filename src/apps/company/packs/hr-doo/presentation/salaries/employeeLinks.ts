import type { RouteLocationRaw } from 'vue-router'

import type { MonthKey } from '../../../../../../shared/calendar/monthKey'

export const SALARIES_ROUTE = '/company/salaries'

/** The employees table below the Salaries screen, opened and scrolled to. */
export const EMPLOYEES_LINK: RouteLocationRaw = { path: SALARIES_ROUTE, hash: '#employee-rows' }

/** One employee's page, named by their short name in `?employee=`. */
export const COMPANY_EMPLOYEE_ROUTE = '/company/employee'

/** The page that adds an employee. */
export const COMPANY_EMPLOYEE_NEW_ROUTE = '/company/employee/new'

/** The page that edits the employee `?employee=` names. */
export const COMPANY_EMPLOYEE_EDIT_ROUTE = '/company/employee/edit'

/** An employee's page, by their short name. */
export function employeeLink(slug: string): RouteLocationRaw {
  return { path: COMPANY_EMPLOYEE_ROUTE, query: { employee: slug } }
}

/** The page that adds an employee. */
export function newEmployeeLink(): RouteLocationRaw {
  return { path: COMPANY_EMPLOYEE_NEW_ROUTE }
}

/** The page that edits an employee, by their short name. */
export function editEmployeeLink(slug: string): RouteLocationRaw {
  return { path: COMPANY_EMPLOYEE_EDIT_ROUTE, query: { employee: slug } }
}

/** The short name a page's `?employee=` names, or null when it names none. */
export function employeeSlugNamed(key: unknown): string | null {
  return typeof key === 'string' && key !== '' ? key : null
}

/** The Month tab of Salaries on one payday, for one employee. */
export function employeeMonthLink(payday: MonthKey, slug: string): RouteLocationRaw {
  return { path: SALARIES_ROUTE, query: { tab: 'month', year: payday.slice(0, 4), month: payday, employee: slug } }
}
