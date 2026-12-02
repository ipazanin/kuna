import type { CompanyWriteRefusal } from '../../../workbook/domain/companyWriteRefusal'
import type { SlugRefusal } from '../../../workbook/domain/slug'
import type { AdvanceItemProblem } from './advanceRepayments'
import type { TripRowProblem } from './trips/tripBankRows'

/**
 * Why a write to the pack's records is refused. A name still in use counts the records that use it: assets for a grant, travel
 * orders for an employee and plan rows for a scenario. A guard's `reason` is the guard's own sentence.
 */
export type HrDooWriteRefusal =
  | { readonly kind: 'advance-item'; readonly advance: string; readonly problem: AdvanceItemProblem }
  | { readonly kind: 'grant-name'; readonly refusal: SlugRefusal<number> }
  | { readonly kind: 'employee-name'; readonly refusal: SlugRefusal<number> }
  | { readonly kind: 'scenario-name'; readonly refusal: SlugRefusal<number> }
  | { readonly kind: 'already-a-scenario'; readonly scenario: string }
  | { readonly kind: 'scenario-stopped'; readonly scenario: { readonly slug: string; readonly label: string }; readonly reason: string }
  | { readonly kind: 'plan-guard'; readonly reason: string }
  | { readonly kind: 'plan-tab'; readonly reason: string }
  | { readonly kind: 'trip-still-named'; readonly trip: string; readonly count: number }
  | { readonly kind: 'trip-row'; readonly trip: string; readonly problem: TripRowProblem }

/** The pack's refusal as Company's refusals carry it. */
export function packRefusal(refusal: HrDooWriteRefusal): CompanyWriteRefusal {
  return { kind: 'pack', refusal }
}
