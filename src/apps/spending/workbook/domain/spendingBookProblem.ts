import type { DueProblem } from './budget'
import type { CategoryKind } from './category'
import type { PaidForYouProblem } from './paidForYou'
import type { SharedCostProblem } from './sharedCostReading'
import type { RuleProblem } from './spendingRule'
import type { EventProblem } from '../../events/domain/events'
import type { PayeeProblem } from '../../payees/domain/payeeDetails'
import type { MemberProblem } from '../../sharedCosts/domain/sharedCostMembers'
import type { ShortcutPartProblem } from '../../shortcuts/domain/shortcuts'
import type { CivilDate } from '../../../../shared/calendar/civilDate'
import type { MonthKey } from '../../../../shared/calendar/monthKey'
import type { AccountMoney } from '../../../../shared/money/accountMoney'
import type { CurrencyCode } from '../../../../shared/money/currencyCode'
import type { BookFault } from '../../../../shared/storage/domain/storedFields'

/**
 * Why the Spending file's reading leaves a record out or doubts it. A field is named by its name in the file, an account and a
 * label by their names, and an import key, a label's or an event's key and a setting's key as the file stores them.
 */
export type SpendingBookProblem =
  | { readonly kind: 'not-a-currency'; readonly text: string }
  | { readonly kind: 'bank-on-cash' }
  | { readonly kind: 'iban-on-cash' }
  | { readonly kind: 'sources-on-cash' }
  | { readonly kind: 'not-sources'; readonly text: string }
  | { readonly kind: 'not-cards'; readonly text: string }
  | { readonly kind: 'cards-on-cash' }
  | { readonly kind: 'bank-link-without-iban' }
  | { readonly kind: 'not-a-flag'; readonly field: string; readonly text: string }
  | { readonly kind: 'not-a-whole-number'; readonly field: string; readonly text: string }
  | { readonly kind: 'not-a-link'; readonly text: string }
  | { readonly kind: 'not-a-rule-link'; readonly text: string }
  | { readonly kind: 'iban-shared'; readonly accounts: readonly string[]; readonly iban: string; readonly currency: CurrencyCode }
  | { readonly kind: 'fixed-with-parent' }
  | { readonly kind: 'fixed-shared'; readonly fixed: CategoryKind }
  | { readonly kind: 'no-parent' }
  | { readonly kind: 'parent-has-parent' }
  | { readonly kind: 'parent-of-other-kind' }
  | { readonly kind: 'amount-is-zero' }
  | { readonly kind: 'no-account' }
  | { readonly kind: 'before-start-day'; readonly day: CivilDate }
  | { readonly kind: 'no-category' }
  | { readonly kind: 'pair-on-same-account' }
  | { readonly kind: 'pair-not-back' }
  | { readonly kind: 'paid-for-you'; readonly problem: PaidForYouProblem }
  | { readonly kind: 'not-a-month'; readonly field: string; readonly text: string }
  | { readonly kind: 'amount-below-zero' }
  | { readonly kind: 'due'; readonly problem: DueProblem }
  | { readonly kind: 'not-spending' }
  | { readonly kind: 'budget-shares-month'; readonly month: MonthKey }
  | { readonly kind: 'budget-on-group-and-child' }
  | { readonly kind: 'import-key-shared'; readonly key: string }
  | { readonly kind: 'held-row-no-key' }
  | { readonly kind: 'held-row-booked'; readonly key: string }
  | { readonly kind: 'held-row-shared'; readonly key: string }
  | { readonly kind: 'rule'; readonly problem: RuleProblem }
  | { readonly kind: 'rule-other-condition'; readonly column: string }
  | { readonly kind: 'not-days'; readonly field: string; readonly text: string }
  | { readonly kind: 'not-a-rule-currency'; readonly field: string; readonly text: string }
  | { readonly kind: 'cash-account-without-withdrawal' }
  | { readonly kind: 'withdrawal-not-transfer' }
  | { readonly kind: 'withdrawal-not-cash' }
  | { readonly kind: 'rule-shared-cost' }
  | { readonly kind: 'unknown-label' }
  | { readonly kind: 'not-issued-at'; readonly text: string }
  | { readonly kind: 'total-not-above-zero' }
  | { readonly kind: 'no-entry' }
  | { readonly kind: 'no-receipt' }
  | { readonly kind: 'receipt-entry-or-account' }
  | { readonly kind: 'part-entry-or-receipt' }
  | { readonly kind: 'waiting-on-no-account' }
  | { readonly kind: 'entry-has-receipt' }
  | { readonly kind: 'fiscal-code-shared' }
  | { readonly kind: 'sibling-part-left-out' }
  | { readonly kind: 'parts-do-not-add-up'; readonly sum: AccountMoney; readonly amount: AccountMoney }
  | { readonly kind: 'entry-without-part' }
  | { readonly kind: 'item-left-out' }
  | { readonly kind: 'uncategorised-not-alone' }
  | { readonly kind: 'transfer-leg-split' }
  | { readonly kind: 'line-after-move' }
  | { readonly kind: 'label-name-shared'; readonly name: string }
  | { readonly kind: 'no-label'; readonly key: string }
  | { readonly kind: 'no-event'; readonly key: string }
  | { readonly kind: 'event'; readonly problem: EventProblem }
  | { readonly kind: 'no-shortcut' }
  | { readonly kind: 'shortcut-part'; readonly problem: ShortcutPartProblem }
  | { readonly kind: 'shortcut-part-left-out' }
  | { readonly kind: 'shortcut-without-part' }
  | { readonly kind: 'payee'; readonly problem: PayeeProblem }
  | { readonly kind: 'shared-cost'; readonly problem: SharedCostProblem }
  | { readonly kind: 'member'; readonly problem: MemberProblem }
  | { readonly kind: 'person-payees-moved' }
  | { readonly kind: 'old-bank-link-moved' }
  | { readonly kind: 'setting-not-a-day'; readonly key: string; readonly text: string }
  | { readonly kind: 'setting-not-a-time'; readonly key: string; readonly text: string }
  | { readonly kind: 'setting-not-a-bank-account'; readonly key: string; readonly line: string }
  | { readonly kind: 'setting-not-a-put-off'; readonly key: string; readonly line: string }
  | BookFault
