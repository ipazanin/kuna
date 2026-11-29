import type { CivilDate } from '../../../../../shared/calendar/civilDate'
import type { Money } from '../../../../../shared/money/money'
import type { CompanyBookProblem } from '../../../workbook/domain/companyBookProblem'
import type { AdvanceItemProblem } from './advanceRepayments'
import type { TripRowProblem } from './trips/tripBankRows'
import type { TripFault } from './trips/tripReading'
import type { TripProblem } from './trips/tripRules'

/** The sums of the accountant's figures that a year's total is checked against. */
export type YearEndTieParts = 'income-less-expenses' | 'asset-lines' | 'equity-and-liabilities'

/**
 * Why the pack's reading leaves a record out or doubts it, or why a company fact setting cannot be used. A field is named as the
 * tab stores it, a grant, a scenario, an employee and a category by their names, and an item by its id.
 */
export type HrDooProblem =
  | { readonly kind: 'listed-twice'; readonly key: string }
  | { readonly kind: 'key-listed-twice'; readonly key: string }
  | { readonly kind: 'no-grant-name' }
  | { readonly kind: 'fixed-then-assets-needs-parts' }
  | { readonly kind: 'straight-line-needs-period' }
  | { readonly kind: 'parts-go-together' }
  | { readonly kind: 'parts-negative' }
  | { readonly kind: 'parts-add-up'; readonly total: Money; readonly amount: Money }
  | { readonly kind: 'not-whole-or-amount'; readonly field: string; readonly text: string }
  | { readonly kind: 'no-date' }
  | { readonly kind: 'not-a-date-cell'; readonly text: string }
  | { readonly kind: 'no-amount' }
  | { readonly kind: 'no-label'; readonly label: string }
  | { readonly kind: 'not-a-number'; readonly text: string }
  | { readonly kind: 'zero' }
  | { readonly kind: 'negative-advance' }
  | { readonly kind: 'no-category' }
  | { readonly kind: 'not-on-categories'; readonly category: string }
  | { readonly kind: 'advance-bucket'; readonly category: string; readonly bucket: string }
  | { readonly kind: 'advance-item'; readonly problem: AdvanceItemProblem }
  | { readonly kind: 'no-asset-name' }
  | { readonly kind: 'before'; readonly later: string; readonly laterDay: CivilDate; readonly earlier: string; readonly earlierDay: CivilDate }
  | { readonly kind: 'not-a-flag'; readonly field: string; readonly text: string }
  | { readonly kind: 'no-grant-on-tab'; readonly grant: string }
  | { readonly kind: 'asset-payment-unchecked'; readonly byDateAndAmount: boolean; readonly day: CivilDate }
  | { readonly kind: 'asset-no-linked-payment'; readonly row: string }
  | { readonly kind: 'no-employee-name' }
  | { readonly kind: 'residence-city'; readonly problem: string }
  | { readonly kind: 'agreed-gross-above-zero' }
  | { readonly kind: 'not-whole-between'; readonly field: string; readonly text: string; readonly least: number; readonly most: number }
  | { readonly kind: 'director-twice' }
  | { readonly kind: 'no-city' }
  | { readonly kind: 'shared-iban'; readonly iban: string }
  | { readonly kind: 'no-scenario-name' }
  | { readonly kind: 'outside-year'; readonly field: string; readonly day: CivilDate; readonly year: number }
  | { readonly kind: 'not-a-tax-free-item'; readonly item: string }
  | { readonly kind: 'not-an-amount-above-zero'; readonly text: string; readonly or: 'floor' | 'max' | null }
  | { readonly kind: 'years-of-scenario'; readonly scenario: string; readonly years: readonly number[] }
  | { readonly kind: 'same-component'; readonly scenario: string }
  | { readonly kind: 'labels-differ'; readonly scenario: string }
  | { readonly kind: 'no-konto' }
  | { readonly kind: 'no-line' }
  | { readonly kind: 'not-a-line'; readonly line: string; readonly statement: string; readonly lines: readonly string[] }
  | { readonly kind: 'amount-not-a-number'; readonly text: string }
  | { readonly kind: 'amount-not-a-date'; readonly text: string }
  | { readonly kind: 'amount-not-a-rate'; readonly text: string }
  | { readonly kind: 'rate-above-one'; readonly rate: number }
  | { readonly kind: 'amount-not-whole'; readonly text: string }
  | { readonly kind: 'categories-on-konto-only' }
  | { readonly kind: 'not-on-categories-tab'; readonly categories: readonly string[] }
  | { readonly kind: 'tie'; readonly year: number; readonly parts: YearEndTieParts; readonly computed: Money; readonly line: string; readonly stated: Money; readonly apart: Money }
  | { readonly kind: 'plan-not-a-month'; readonly text: string }
  | { readonly kind: 'plan-no-item' }
  | { readonly kind: 'plan-revenue-elsewhere' }
  | { readonly kind: 'plan-scenario-has-no-month' }
  | { readonly kind: 'plan-no-scenario' }
  | { readonly kind: 'plan-purchase-needs-date' }
  | { readonly kind: 'plan-not-the-month-of'; readonly month: number; readonly date: CivilDate }
  | { readonly kind: 'plan-dividend-needs-month' }
  | { readonly kind: 'plan-not-in-year'; readonly date: CivilDate; readonly year: number }
  | { readonly kind: 'plan-scenario-listed-twice'; readonly from: CivilDate | null; readonly year: number }
  | { readonly kind: 'plan-item-listed-twice'; readonly item: string; readonly month: number | null; readonly year: number }
  | { readonly kind: 'plan-not-a-scenario'; readonly scenario: string }
  | { readonly kind: 'plan-not-an-item'; readonly item: string; readonly keywords: readonly string[] }
  | { readonly kind: 'trip-fault'; readonly fault: TripFault }
  | { readonly kind: 'trip-problem'; readonly problem: TripProblem }
  | { readonly kind: 'trip-row'; readonly problem: TripRowProblem }
  | { readonly kind: 'fact-not-a-day'; readonly value: string }
  | { readonly kind: 'fact-neither'; readonly value: string; readonly choices: readonly string[] }
  | { readonly kind: 'fact-not-a-flag'; readonly value: string }
  | { readonly kind: 'fact-not-a-rate'; readonly value: string }
  | { readonly kind: 'fact-rate-above-one'; readonly number: number }
  | { readonly kind: 'fact-rate-needs-sign'; readonly number: number }
  | { readonly kind: 'fact-rate-range' }

/** A problem of the pack's own as Company's reading carries it, which the pack words. */
export function packProblem(problem: HrDooProblem): CompanyBookProblem {
  return { kind: 'pack', problem }
}
