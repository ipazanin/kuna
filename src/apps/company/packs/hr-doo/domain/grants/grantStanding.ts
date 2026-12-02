import type { Transaction } from '../../../../workbook/domain/workbook'
import { assetBooks } from '../assets/assetBooks'
import { assetCostsOf } from '../assets/assetRegister'
import type { DepreciationSchedule } from '../assets/depreciationSchedule'
import type { HrDooWorkbook } from '../hrDooPart'
import { PACK_ROLES, categoriesWithRole } from '../packRoles'
import { ruleValue } from '../../ruleset/ruleset'
import type { RuleSource } from '../payroll/payrollArithmetic'
import type { GrantReleaseSchedule } from './grantRelease'

/** One grant as the books make it out at the rates the workbook asks for: its release, the assets it paid for and the bank rows that brought it in. */
export interface GrantStanding {
  readonly release: GrantReleaseSchedule
  /** In the order of the assets tab. */
  readonly assets: readonly DepreciationSchedule[]
  /** The bank rows, or their parts, on a grant category on the day it was received. */
  readonly receipts: readonly Transaction[]
}

/** The standing of the grant with the short name, or null when the grants tab keeps no such grant. */
export function grantStanding(workbook: HrDooWorkbook, slug: string, rules: RuleSource = ruleValue): GrantStanding | null {
  const position = workbook.grants.findIndex((candidate) => candidate.slug === slug)
  if (position < 0) return null
  const grant = workbook.grants[position]!
  const books = assetBooks(workbook.assets, workbook.grants, workbook.companyFacts, rules, assetCostsOf(workbook, rules).costOf)
  const grantCategories = new Set(categoriesWithRole(workbook.categories, PACK_ROLES.grant))
  return {
    release: books.grants[position]!,
    assets: books.schedules.filter((schedule) => schedule.asset.fundedBy === slug),
    receipts: workbook.transactions.filter((row) => row.date === grant.received && grantCategories.has(row.category)),
  }
}
