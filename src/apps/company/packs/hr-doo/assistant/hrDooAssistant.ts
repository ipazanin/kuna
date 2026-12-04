import { LEDGER_PERIOD } from '../../../assistant/companyAssistant'
import type { PackAssistant } from '../../../assistant/companyAssistant'
import { COMPANY_FACT_SETTINGS } from '../domain/companyFacts'
import * as hrDooKinds from '../domain/hrDooKinds'
import { words as salaryWords } from '../presentation/salaries/words'
import { COMPANY_ADVANCE_ROUTE, COMPANY_LOAN_ROUTE } from '../presentation/ownerLinks'
import { COMPANY_EMPLOYEE_ROUTE } from '../presentation/salaries/employeeLinks'
import { COMPANY_TRIP_ROUTE } from '../presentation/trips/tripLinks'
import { words as tripWords } from '../presentation/trips/words'
import { COMPANY_ASSET_ROUTE, COMPANY_GRANT_ROUTE } from '../presentation/assets/assetLinks'
import { words as assetWords } from '../presentation/assets/words'
import { words as packWords } from '../presentation/words'
import { ITEM_RECORDS } from '../../../workbook/domain/coreKinds'
import { words as yearWords } from '../presentation/year/words'
import { COMPANY_TAX_RULE_ROUTE, TAX_RULES_LINK } from '../ruleset/presentation/taxRuleLinks'
import { words as rulesetWords } from '../ruleset/presentation/words'
import type { AssistantPlace } from '../../../../../shared/app/appContribution'
import { TAX_RULE_KIND } from './buildUpRead'
import { hrDooReader } from './packReader'

const YEAR = { year: 'year' } as const satisfies AssistantPlace['params']
const EMPLOYEE = { kind: hrDooKinds.EMPLOYEE_RECORDS.name }

/**
 * The tabs of the pack's own screens, the pages of an owner advance, of a loan to the owner, of an employee, of a travel order, of an
 * asset and of a grant, and its tab on Settings, with the query keys a link may fill. A loan is named by the part of its loan-out row.
 */
const PLACES: readonly AssistantPlace[] = [
  { route: '/company/owner?tab=taken', title: packWords.owner.tabs.taken, params: { p: LEDGER_PERIOD } },
  { route: '/company/owner?tab=owed', title: packWords.owner.tabs.owed, params: { p: LEDGER_PERIOD } },
  { route: COMPANY_ADVANCE_ROUTE, title: packWords.advancePage.advance, params: { advance: { kind: hrDooKinds.OWNER_ADVANCE_RECORDS.name } } },
  { route: COMPANY_LOAN_ROUTE, title: packWords.loanPage.loan, params: { loan: { kind: ITEM_RECORDS.name } } },
  { route: '/company/year?tab=forecast', title: yearWords.tabs.forecast, params: YEAR },
  { route: '/company/year?tab=plan', title: yearWords.tabs.plan, params: YEAR },
  { route: '/company/year?tab=pay', title: yearWords.tabs.pay, params: YEAR },
  { route: '/company/year?tab=taxes', title: yearWords.tabs.taxes, params: YEAR },
  { route: '/company/year?tab=assets', title: yearWords.tabs.assets, params: YEAR },
  { route: '/company/year?tab=accountant', title: yearWords.tabs.accountant, params: YEAR },
  { route: '/company/year?tab=statements', title: yearWords.tabs.statements, params: YEAR },
  { route: '/company/salaries?tab=month', title: salaryWords.screen.tabs.month, params: { year: 'year', month: 'month', employee: EMPLOYEE } },
  { route: '/company/salaries?tab=over-time', title: salaryWords.screen.tabs.overTime, params: { year: 'year', employee: EMPLOYEE } },
  { route: '/company/salaries?tab=people', title: salaryWords.screen.tabs.people, params: { year: 'year', month: 'month' } },
  { route: COMPANY_EMPLOYEE_ROUTE, title: salaryWords.employeePage.employee, params: { employee: EMPLOYEE } },
  { route: COMPANY_TRIP_ROUTE, title: tripWords.order.title, params: { trip: { kind: hrDooKinds.TRIP_RECORDS.name } } },
  { route: COMPANY_ASSET_ROUTE, title: assetWords.assetPage.asset, params: { asset: { kind: hrDooKinds.ASSET_RECORDS.name } } },
  { route: COMPANY_GRANT_ROUTE, title: assetWords.grantPage.grant, params: { grant: { kind: hrDooKinds.GRANT_RECORDS.name } } },
  { route: TAX_RULES_LINK, title: rulesetWords.tab },
  { route: COMPANY_TAX_RULE_ROUTE, title: rulesetWords.page.taxRule, params: { rule: { kind: TAX_RULE_KIND } } },
]

/** What the Croatian d.o.o. pack adds to what Company tells the chat and to what it reads. */
export const HR_DOO_ASSISTANT: PackAssistant = {
  kinds: Object.values(hrDooKinds),
  places: PLACES,
  settings: COMPANY_FACT_SETTINGS.definitions.map(({ key, note }) => ({ key, note })),
  reader: hrDooReader,
}
