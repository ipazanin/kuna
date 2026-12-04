import { defineAsyncComponent } from 'vue'
import type { RouteLocationRaw } from 'vue-router'

import type { PackContribution } from '../packContribution'
import { language } from '../../../../shared/text/language'
import { COMPANY_FACT_SETTINGS } from './domain/companyFacts'
import type { CompanyFactsDraft } from './domain/companyFacts'
import { companyFactsErrorsInWords, hrDooKeptInWords, hrDooProblemInWords, hrDooRefusalInWords, hrDooSettingLabels } from './application/words'
import type { HrDooKeptReason } from './domain/hrDooKeptReason'
import type { HrDooProblem } from './domain/hrDooProblem'
import type { HrDooWriteRefusal } from './domain/hrDooWriteRefusal'
import { recordsOfKindIn } from '../../workbook/domain/readWorkbook'
import { linkAssetsToRows } from './application/assetLinkWrites'
import { linkPackToItems } from './application/itemLinkWrites'
import { ADVANCE_LABELS, addOwnerAdvance, linkRepayments } from './application/ownerAdvanceWrites'
import { proposedRepayments } from './domain/advanceRepayments'
import { presentedWorkbook } from '../../transactions/domain/presentedWorkbook'
import { EMPLOYEE_RECORDS, OWNER_ADVANCE_RECORDS } from './domain/hrDooKinds'
import { HR_DOO_PART, hrDooWorkbook } from './domain/hrDooPart'
import { tripRatesDemand } from './domain/trips/tripSettlement'
import { paysForTrip } from './domain/trips/tripPayments'
import { ruleValue } from './ruleset/ruleset'
import { vatOnPrivateShare } from './domain/vat/vatSplit'
import { unaccountedInView } from './domain/ownerAdvances'
import { ownerTakeOut } from './presentation/ownerTakeOut'
import { ownerPayments } from './domain/ownerPayments'
import { publishedOwnerPayments } from './application/moneyWithOwner'
import { packWaitingJobs } from './presentation/packWaitingJobs'
import { COMPANY_TRIP_EDIT_ROUTE, COMPANY_TRIP_NEW_ROUTE, COMPANY_TRIP_ROUTE, COMPANY_TRIP_SETTLEMENT_ROUTE, TRIPS_ROUTE, tripLink } from './presentation/trips/tripLinks'
import { COMPANY_ADVANCE_EDIT_ROUTE, COMPANY_ADVANCE_NEW_ROUTE, COMPANY_ADVANCE_ROUTE, COMPANY_LOAN_ROUTE, OWNER_ROUTE, advanceLink } from './presentation/ownerLinks'
import { words as tripWords } from './presentation/trips/words'
import { COMPANY_EMPLOYEE_EDIT_ROUTE, COMPANY_EMPLOYEE_NEW_ROUTE, COMPANY_EMPLOYEE_ROUTE, SALARIES_ROUTE } from './presentation/salaries/employeeLinks'
import { words as salaryWords } from './presentation/salaries/words'
import {
  COMPANY_ASSET_EDIT_ROUTE,
  COMPANY_ASSET_NEW_ROUTE,
  COMPANY_ASSET_ROUTE,
  COMPANY_GRANT_EDIT_ROUTE,
  COMPANY_GRANT_NEW_ROUTE,
  COMPANY_GRANT_ROUTE,
  YEAR_ROUTE,
} from './presentation/assets/assetLinks'
import { words as assetWords } from './presentation/assets/words'
import { tripLinksOfRow } from './domain/trips/tripBankRows'
import { categoriesToSort, missingCategoriesToSort } from './preset/presentation/categoriesToSort'
import { categoryClassHelp } from './preset/presentation/categoryClassHelp'
import { categoryNamingWords } from './presentation/categoryNamingWords'
import { words as packWords } from './presentation/words'
import { COMPANY_TAX_RULE_ROUTE, MARKED_TAX_RULE, TAX_RULES_TAB } from './ruleset/presentation/taxRuleLinks'
import { words as rulesetWords } from './ruleset/presentation/words'
import { firstVatOpenDay } from './domain/vatFiledDays'

/** The pages that break the taxes and the owner pay further down than the spending breakdown. */
const COST_GROUP_LINKS: Readonly<Record<string, { readonly label: string; readonly to: RouteLocationRaw }>> = {
  taxes: { label: packWords.links.yearTaxes, to: { path: '/company/year', query: { tab: 'taxes' } } },
  'owner-pay': { label: packWords.links.ownerTaken, to: { path: OWNER_ROUTE } },
}

/** The Croatian d.o.o. pack: owner pay, taxes, the accountant's year end, the assets and the employees, on core's screens and its own. */
export const hrDooPack: PackContribution = {
  workbook: HR_DOO_PART,
  screens: [
    { path: OWNER_ROUTE, title: packWords.screens.owner, icon: 'i-lucide-user-round', component: () => import('./presentation/OwnerScreen.vue') },
    { path: YEAR_ROUTE, title: packWords.screens.year, icon: 'i-lucide-calendar-check', component: () => import('./presentation/year/YearScreen.vue') },
    { path: SALARIES_ROUTE, title: packWords.screens.salaries, icon: 'i-lucide-users', component: () => import('./presentation/salaries/SalariesScreen.vue') },
    { path: TRIPS_ROUTE, title: packWords.screens.trips, icon: 'i-lucide-plane', component: () => import('./presentation/trips/TripsScreen.vue') },
  ],
  pages: [
    {
      path: COMPANY_TAX_RULE_ROUTE,
      needsRecord: true,
      under: '/company/settings',
      title: rulesetWords.page.taxRule,
      icon: 'i-lucide-scale',
      component: () => import('./ruleset/presentation/TaxRuleScreen.vue'),
    },
    {
      path: COMPANY_ADVANCE_ROUTE,
      needsRecord: true,
      under: OWNER_ROUTE,
      title: packWords.advancePage.advance,
      icon: 'i-lucide-receipt',
      component: () => import('./presentation/AdvanceScreen.vue'),
    },
    {
      path: COMPANY_ADVANCE_NEW_ROUTE,
      under: OWNER_ROUTE,
      title: packWords.advanceForm.addTitle,
      icon: 'i-lucide-file-plus',
      component: () => import('./presentation/AdvanceEditScreen.vue'),
    },
    {
      path: COMPANY_ADVANCE_EDIT_ROUTE,
      needsRecord: true,
      under: OWNER_ROUTE,
      title: packWords.advanceForm.editTitle,
      icon: 'i-lucide-file-pen',
      component: () => import('./presentation/AdvanceEditScreen.vue'),
    },
    {
      path: COMPANY_LOAN_ROUTE,
      needsRecord: true,
      under: OWNER_ROUTE,
      title: packWords.loanPage.loan,
      icon: 'i-lucide-hand-coins',
      component: () => import('./presentation/LoanScreen.vue'),
    },
    {
      path: COMPANY_EMPLOYEE_ROUTE,
      needsRecord: true,
      under: SALARIES_ROUTE,
      title: salaryWords.employeePage.employee,
      icon: 'i-lucide-user',
      component: () => import('./presentation/salaries/EmployeeScreen.vue'),
    },
    {
      path: COMPANY_EMPLOYEE_NEW_ROUTE,
      under: SALARIES_ROUTE,
      title: salaryWords.employeeForm.addTitle,
      icon: 'i-lucide-user-plus',
      component: () => import('./presentation/salaries/EmployeeEditScreen.vue'),
    },
    {
      path: COMPANY_EMPLOYEE_EDIT_ROUTE,
      needsRecord: true,
      under: SALARIES_ROUTE,
      title: salaryWords.employeeForm.editTitle,
      icon: 'i-lucide-user-pen',
      component: () => import('./presentation/salaries/EmployeeEditScreen.vue'),
    },
    {
      path: COMPANY_TRIP_ROUTE,
      needsRecord: true,
      under: TRIPS_ROUTE,
      title: tripWords.order.title,
      icon: 'i-lucide-plane',
      component: () => import('./presentation/trips/TripScreen.vue'),
    },
    {
      path: COMPANY_TRIP_NEW_ROUTE,
      under: TRIPS_ROUTE,
      title: tripWords.orderPage.addTitle,
      icon: 'i-lucide-file-plus',
      component: () => import('./presentation/trips/TripEditScreen.vue'),
    },
    {
      path: COMPANY_TRIP_EDIT_ROUTE,
      needsRecord: true,
      under: TRIPS_ROUTE,
      title: tripWords.orderPage.editTitle,
      icon: 'i-lucide-file-pen',
      component: () => import('./presentation/trips/TripEditScreen.vue'),
    },
    {
      path: COMPANY_TRIP_SETTLEMENT_ROUTE,
      needsRecord: true,
      under: TRIPS_ROUTE,
      title: tripWords.settlementPage.editTitle,
      icon: 'i-lucide-calculator',
      component: () => import('./presentation/trips/SettlementEditScreen.vue'),
    },
    {
      path: COMPANY_ASSET_ROUTE,
      needsRecord: true,
      under: YEAR_ROUTE,
      title: assetWords.assetPage.asset,
      icon: 'i-lucide-package',
      component: () => import('./presentation/assets/AssetScreen.vue'),
    },
    {
      path: COMPANY_ASSET_NEW_ROUTE,
      under: YEAR_ROUTE,
      title: assetWords.assetForm.addTitle,
      icon: 'i-lucide-package-plus',
      component: () => import('./presentation/assets/AssetEditScreen.vue'),
    },
    {
      path: COMPANY_ASSET_EDIT_ROUTE,
      needsRecord: true,
      under: YEAR_ROUTE,
      title: assetWords.assetForm.editTitle,
      icon: 'i-lucide-package-open',
      component: () => import('./presentation/assets/AssetEditScreen.vue'),
    },
    {
      path: COMPANY_GRANT_ROUTE,
      needsRecord: true,
      under: YEAR_ROUTE,
      title: assetWords.grantPage.grant,
      icon: 'i-lucide-hand-coins',
      component: () => import('./presentation/assets/GrantScreen.vue'),
    },
    {
      path: COMPANY_GRANT_NEW_ROUTE,
      under: YEAR_ROUTE,
      title: assetWords.grantForm.addTitle,
      icon: 'i-lucide-file-plus',
      component: () => import('./presentation/assets/GrantEditScreen.vue'),
    },
    {
      path: COMPANY_GRANT_EDIT_ROUTE,
      needsRecord: true,
      under: YEAR_ROUTE,
      title: assetWords.grantForm.editTitle,
      icon: 'i-lucide-file-pen',
      component: () => import('./presentation/assets/GrantEditScreen.vue'),
    },
  ],
  moved: [MARKED_TAX_RULE],
  waitingJobs: (workbook, asOf, rates) => packWaitingJobs(hrDooWorkbook(workbook), asOf, rates),
  ownerTakeOut: (workbook, asOf) => ownerTakeOut(hrDooWorkbook(workbook), asOf),
  moneyWithOwner: (workbook) => publishedOwnerPayments(ownerPayments(hrDooWorkbook(workbook))),
  paysForTrip,
  ownerAdvanceRecords: OWNER_ADVANCE_RECORDS,
  ownerAdvanceLink: advanceLink,
  addOwnerAdvance,
  vatOnPrivateShare,
  ratesDemand: (workbook) =>
    tripRatesDemand(
      hrDooWorkbook(workbook).trips.map((file) => file.trip),
      ruleValue,
    ),
  reviewCards: [
    {
      component: defineAsyncComponent(() => import('./presentation/UnaccountedCard.vue')),
      shows: (ledger) => unaccountedInView(hrDooWorkbook(ledger.booked), ledger.filters).length > 0,
    },
  ],
  settingsTabs: [{ value: TAX_RULES_TAB, label: rulesetWords.tab, icon: 'i-lucide-scale', component: defineAsyncComponent(() => import('./ruleset/presentation/RulesetPanel.vue')) }],
  settingsCards: [defineAsyncComponent(() => import('./presentation/LoanBucketSwitch.vue'))],
  companyFacts: {
    card: defineAsyncComponent(() => import('./presentation/CompanyFactsCard.vue')),
    factsOf: (workbook) => (workbook === null ? COMPANY_FACT_SETTINGS.defaults : hrDooWorkbook(workbook).companyFacts),
    errors: (facts: CompanyFactsDraft) => companyFactsErrorsInWords(facts, language),
  },
  settingLabels: hrDooSettingLabels(language),
  costGroupLinks: (group) => COST_GROUP_LINKS[group] ?? null,
  rowRecords: (workbook, row) =>
    tripLinksOfRow(
      hrDooWorkbook(workbook).trips.map((file) => file.trip),
      row,
      workbook,
    ).map(({ trip, link }) => ({ label: tripWords.bankRows.order, name: `${trip.number}, ${tripWords.bankRows.links[link].toLowerCase()}`, to: tripLink(trip.id) })),
  categoryClassHelp,
  categoriesToSort,
  missingCategoriesToSort,
  categoryNamingWords,
  // Only the pack's readers and fact settings put a problem in Company's pack case, so it is one of the pack's.
  problemInWords: (problem, saidIn) => hrDooProblemInWords(problem as HrDooProblem, saidIn),
  refusalInWords: (refusal, saidIn) => hrDooRefusalInWords(refusal as HrDooWriteRefusal, saidIn),
  // Only the pack's part keeps rows whole and items as they are, so each reason is one of the pack's.
  keptInWords: (why, saidIn) => hrDooKeptInWords(why as HrDooKeptReason, saidIn),
  onboarding: packWords.onboarding,
  // The records, not the workbook's employees, which drop an IBAN two of them share and a row listed twice.
  linkToRows: linkAssetsToRows,
  linkToItems: linkPackToItems,
  repaymentsOf: (workbook, added) => proposedRepayments(hrDooWorkbook(presentedWorkbook(workbook)), added),
  linkRepayments,
  firstOpenDay: firstVatOpenDay,
  labelCarriers: [ADVANCE_LABELS],
  employees: (records) => recordsOfKindIn(records, EMPLOYEE_RECORDS).records.map(({ record }) => ({ name: record.name || record.slug, employee: true, ibans: record.ibans })),
}
