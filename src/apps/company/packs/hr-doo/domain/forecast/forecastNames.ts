import type { CostLine } from '../accrual/categoryLines'

/** The labels the forecast gives its figures, which the build-ups name, handed in by the caller in the reader's language. */
export interface ForecastNames {
  readonly needsRegistered: string
  readonly revenueByDelivery: string
  readonly deliveredIn: (month: string) => string
  readonly otherIncome: string
  readonly financialIncome: string
  readonly costLines: Readonly<Record<CostLine, string>>
  readonly profitBeforeTax: string
  readonly revenue: string
  readonly expenses: string
  readonly pdRevenue: string
  readonly pdExpenses: string
  readonly representation: string
  readonly personalTransport: string
  readonly neverAllowed: string
  readonly donations: string
  readonly listedSponsorships: string
  readonly profitAfterTax: string
  readonly vatToDate: string
  readonly decemberArrears: string
  readonly planned: (label: string, month: string, note: string) => string
  readonly inMonth: (label: string, month: string) => string
  readonly setByScenario: (label: string, month: string) => string
  readonly onOwnerPayCategories: (label: string, month: string) => string
  readonly salaryFrom: (scenario: string) => string
  readonly salaryNone: (scenario: string, month: string) => string
  readonly salaryIn: (scenario: string, month: string) => string
  readonly rentFrom: (scenario: string) => string
  readonly rentIn: (scenario: string, month: string) => string
  readonly plannedPurchase: (note: string) => string
  readonly dividendPlanned: (month: string, note: string) => string
  readonly dividendToPay: (month: string) => string
  readonly paidSoFar: (month: string) => string
  readonly dividendTax: (rate: string) => string
  readonly dividendNet: string
  readonly setOff: string
  readonly cashOut: string
  readonly lastQuarterCosts: (months: string) => string
  readonly averageMonthlyCost: string
  readonly advancesPaid: (year: number) => string
  readonly advancesToCome: (year: number) => string
  readonly advancesPaidAndToCome: (year: number) => string
  readonly depreciation: string
  readonly depreciationIn: (month: string) => string
  readonly smallInventory: string
  readonly disposals: string
  readonly grantReleased: string
  readonly grantReleasedIn: (month: string) => string
  readonly billable: (item: string, client: string) => string
  readonly plannedRevenue: (month: string) => string
  readonly billedPlan: (month: string) => string
  readonly itemFor: (item: string, client: string) => string
}
