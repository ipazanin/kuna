import type { CostLine } from '../accrual/categoryLines'
import type { CashKind } from './forecastCash'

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
  readonly lines: ForecastLineNames
  readonly planActual: PlanActualNames
  readonly cash: CashNames
  readonly capacity: CapacityNames
  readonly owedOn: string
}

/** The labels of a forecast line's months and its average. */
export interface ForecastLineNames {
  readonly soFar: (label: string, month: string) => string
  readonly averaged: (label: string, month: string) => string
  readonly notForecast: (label: string, month: string) => string
  readonly noMonthToAverage: string
  readonly span: (label: string, months: string) => string
  readonly asIn: (month: string) => string
  readonly averageOf: (count: number, months: string) => string
}

/** The labels of the plan set against what the ledger booked. */
export interface PlanActualNames {
  readonly revenue: string
  readonly ownerPay: string
  readonly ownerPayPlanned: (month: string) => string
  readonly ownerPayBooked: (month: string) => string
  readonly actualLessPlanIn: (label: string, month: string) => string
  readonly planned: (label: string) => string
  readonly fromLedger: (label: string) => string
  readonly actualLessPlan: (label: string) => string
}

/** The labels of the cash the forecast projects. */
export interface CashNames {
  readonly kinds: Readonly<Record<CashKind, string>>
  readonly noInvoicePaid: string
  readonly clientsPay: (days: number) => string
  readonly atMonthEnd: (month: string) => string
  readonly atYearEnd: (year: number) => string
  readonly receivedAfter: (year: number) => string
  readonly atMonthEndForecast: (month: string) => string
  readonly atYearEndForecast: (year: number) => string
  readonly cashOn: string
  readonly nothingBefore: (year: number) => string
  readonly invoiceExpected: (number: string) => string
  readonly revenueExpected: (month: string) => string
  readonly cost: (name: string, month: string, arrears: boolean) => string
}

/** The labels of what a year can pay out. */
export interface CapacityNames {
  readonly retainedAtStart: (year: number) => string
  readonly lossesInto: (year: number) => string
  readonly distributable: string
  readonly netAssets: string
  readonly maxPayout: string
  readonly aboveCapital: string
  readonly balanceDueUnknown: string
  readonly decemberDue: string
  readonly cashAfterObligations: string
  readonly owedAfterPlanned: string
  readonly afterAdoption: (year: number) => string
  readonly keptNow: (year: number) => string
  readonly keptProfit: (year: number) => string
  readonly keptNowPayout: string
  readonly noYearEnd: string
  readonly onlyFor: (year: number) => string
  readonly keep: string
  readonly nothingPaid: string
  readonly dividendTax: (rate: string) => string
  readonly net: string
  readonly setOff: string
  readonly nothingSetOff: string
  readonly paidToOwner: string
  readonly cashOut: string
  readonly owedAfter: string
  readonly netAssetsAfter: string
  readonly cashLeft: string
  readonly benefitNoInterest: (rate: string) => string
  readonly benefitLess: (rate: string, carried: string) => string
  readonly nothingAtRisk: string
  readonly retainedAfter: string
  readonly interim: (year: number) => string
  readonly yearEnded: string
  readonly noCompleteMonth: string
  readonly profitTo: (month: string) => string
  readonly taxOnIt: (rate: string) => string
  readonly interimProfit: string
  readonly beyondRetained: string
  readonly interimPayout: string
  readonly yearsOwnProfit: string
  readonly shortfall: string
  readonly fallingDue: string
  readonly cashNow: string
  readonly largestPayout: string
  readonly noReserves: string
  readonly nothingRetained: string
  readonly retainedWithForecast: (year: number) => string
  readonly paidOutIn: (year: number) => string
  readonly paidAndPlanned: (year: number) => string
  readonly shareCapitalAt: (year: number) => string
  readonly minimumCapital: string
  readonly clawbackOf: (grant: string, label: string) => string
  readonly until: (label: string) => string
  readonly atRisk: string
}
