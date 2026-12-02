import type { RecordId } from '../../../../../../shared/storage/domain/recordId'
import type { Grant } from '../grants/grants'
import type { HrDooWorkbook } from '../hrDooPart'
import { ruleValue } from '../../ruleset/ruleset'
import type { RuleSource } from '../payroll/payrollArithmetic'
import { assetBooks } from './assetBooks'
import { assetCostsOf, assetRegister } from './assetRegister'
import type { AssetPayment } from './assetRegister'
import type { DepreciationSchedule } from './depreciationSchedule'

/** One asset as the books make it out at the rates the workbook asks for: its depreciation, the ledger payment that bought it and the grant that paid for it. */
export interface AssetStanding {
  readonly schedule: DepreciationSchedule
  /** Null when no ledger row could be found for it. */
  readonly payment: AssetPayment | null
  /** Null when no grant paid for it, or its grant is not on the grants tab. */
  readonly grant: Grant | null
}

/** The standing of the asset with the id, or null when the assets tab keeps no such asset. */
export function assetStanding(workbook: HrDooWorkbook, id: RecordId, rules: RuleSource = ruleValue): AssetStanding | null {
  const position = workbook.assets.findIndex((candidate) => candidate.id === id)
  if (position < 0) return null
  const asset = workbook.assets[position]!
  const books = assetBooks(workbook.assets, workbook.grants, workbook.companyFacts, rules, assetCostsOf(workbook, rules).costOf)
  const register = assetRegister(workbook.assets, workbook.transactions, workbook.categories, rules)
  return {
    schedule: books.schedules[position]!,
    payment: register.assets[position]?.payment ?? null,
    grant: asset.fundedBy === '' ? null : (workbook.grants.find((grant) => grant.slug === asset.fundedBy) ?? null),
  }
}
