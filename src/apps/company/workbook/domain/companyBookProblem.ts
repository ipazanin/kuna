import type { CivilDate } from '../../../../shared/calendar/civilDate'
import type { Money } from '../../../../shared/money/money'
import type { RecordLabel } from '../../../../shared/storage/domain/recordLabel'
import type { BookFault } from '../../../../shared/storage/domain/storedFields'
import type { Bucket } from './bucket'
import type { CounterpartyProblem } from '../../counterparties/domain/counterpartyRecords'
import type { RegisterLinesProblem } from '../../invoicing/domain/invoiceLine'
import type { TemplateProblem } from '../../invoicing/domain/invoiceTemplate'
import type { LabelsClash, SettingProblem } from '../../settings/domain/settingProblem'
import type { CurrencyFault } from '../../settings/domain/settings'

/** The ledger row a split or a row's items name, by the account, day, amount and balance that keep it. */
export interface NamedRow {
  readonly account: string
  readonly date: CivilDate
  readonly amount: Money
  readonly balance: Money
}

/** Why the parts of a split, or the items of a row, do not count. A part is named by its label. */
export type PartsProblem =
  | { readonly kind: 'no-row'; readonly row: NamedRow }
  | { readonly kind: 'no-row-with-id'; readonly rowId: string; readonly row: NamedRow }
  | { readonly kind: 'several-rows'; readonly count: number; readonly row: NamedRow }
  | { readonly kind: 'several-rows-with-id'; readonly count: number; readonly rowId: string }
  | { readonly kind: 'shares-key'; readonly row: NamedRow }
  | { readonly kind: 'unreadable-parts'; readonly count: number }
  | { readonly kind: 'one-part' }
  | { readonly kind: 'part-zero'; readonly part: RecordLabel }
  | { readonly kind: 'part-other-sign'; readonly part: RecordLabel }
  | { readonly kind: 'part-no-category'; readonly part: RecordLabel }
  | { readonly kind: 'part-not-on-tab'; readonly category: string; readonly part: RecordLabel }
  | { readonly kind: 'parts-add-up'; readonly total: Money; readonly rowAmount: Money }
  | { readonly kind: 'no-item-row'; readonly rowId: string }
  | { readonly kind: 'no-category-beside'; readonly part: RecordLabel }

/** A pack's problem, which only the pack words. */
export interface PackProblem {
  readonly kind: 'pack'
  readonly problem: unknown
}

/** Why a setting's value cannot be used: core's problem, or the pack's for a key the pack reads. */
export type SettingRefusal = SettingProblem | PackProblem

/**
 * Why the Company file's reading leaves a record out or doubts it. A field and a rule's column are named as the file stores them,
 * and a category, an account, a client and a rule by their names. A pack's problem is the pack's own, which only the pack words.
 */
export type CompanyBookProblem =
  | { readonly kind: 'category-not-all-filled' }
  | { readonly kind: 'not-a-bucket'; readonly bucket: string }
  | { readonly kind: 'unknown-vat'; readonly vat: string; readonly category: string }
  | { readonly kind: 'category-defined-twice'; readonly category: string }
  | { readonly kind: 'no-date' }
  | { readonly kind: 'not-a-date-cell'; readonly text: string }
  | { readonly kind: 'no-account' }
  | { readonly kind: 'no-amount'; readonly field: string }
  | { readonly kind: 'not-a-number'; readonly field: string; readonly text: string }
  | { readonly kind: 'ledger-key-shared'; readonly reference: string }
  | { readonly kind: 'balances-unchained'; readonly account: string; readonly date: CivilDate }
  | { readonly kind: 'split-counts-whole'; readonly reasons: readonly PartsProblem[] }
  | { readonly kind: 'no-row-id' }
  | { readonly kind: 'no-items' }
  | { readonly kind: 'items-wait-on-review'; readonly reasons: readonly PartsProblem[] }
  | { readonly kind: 'no-invoice'; readonly invoice: string }
  | { readonly kind: 'no-label'; readonly label: string }
  | { readonly kind: 'no-account-name' }
  | { readonly kind: 'not-sources'; readonly text: string }
  | { readonly kind: 'start-without-mail' }
  | { readonly kind: 'mail-without-start' }
  | { readonly kind: 'account-currency'; readonly fault: CurrencyFault }
  | { readonly kind: 'other-currency'; readonly account: string; readonly currency: string; readonly workbook: string }
  | { readonly kind: 'account-named-twice'; readonly account: string }
  | { readonly kind: 'no-key' }
  | { readonly kind: 'dismissed-twice'; readonly key: string }
  | { readonly kind: 'no-item' }
  | { readonly kind: 'no-client' }
  | { readonly kind: 'client-not-on-tab'; readonly client: string }
  | { readonly kind: 'invoice-no-number' }
  | { readonly kind: 'invoice-amount-not-a-number'; readonly text: string }
  | { readonly kind: 'invoice-issued-not-a-date'; readonly text: string }
  | { readonly kind: 'invoice-due-not-a-date'; readonly text: string }
  | { readonly kind: 'invoice-listed-twice'; readonly number: string; readonly client: string }
  | { readonly kind: 'invoice-client-missing'; readonly client: string; readonly number: string }
  | { readonly kind: 'invoice-period-unread'; readonly problem: BookFault }
  | { readonly kind: 'invoice-bad-lines'; readonly problems: readonly RegisterLinesProblem[] }
  | { readonly kind: 'client-no-name' }
  | { readonly kind: 'client-no-iban' }
  | { readonly kind: 'client-unknown-language'; readonly tag: string }
  | { readonly kind: 'client-reverse-charge'; readonly text: string }
  | { readonly kind: 'client-bad-lines'; readonly problems: readonly TemplateProblem[] }
  | { readonly kind: 'client-on-several-rows'; readonly client: string; readonly rows: number }
  | { readonly kind: 'client-shared-iban'; readonly iban: string }
  | { readonly kind: 'counterparty'; readonly problem: CounterpartyProblem }
  | { readonly kind: 'rule-unknown-columns'; readonly columns: readonly string[] }
  | { readonly kind: 'rule-no-id' }
  | { readonly kind: 'rule-shared-id' }
  | { readonly kind: 'rule-order-not-a-number'; readonly text: string }
  | { readonly kind: 'rule-enabled-not-a-flag'; readonly text: string }
  | { readonly kind: 'rule-unknown-confidence'; readonly text: string }
  | { readonly kind: 'rule-undefined-category'; readonly category: string }
  | { readonly kind: 'rule-no-condition' }
  | { readonly kind: 'rule-not-a-direction'; readonly text: string }
  | { readonly kind: 'rule-not-true-false-or-blank'; readonly column: string; readonly text: string }
  | { readonly kind: 'rule-not-true-or-blank'; readonly column: string; readonly text: string }
  | { readonly kind: 'rule-not-a-revenue-code'; readonly code: string }
  | { readonly kind: 'rule-labels-without-category' }
  | { readonly kind: 'rule-no-label'; readonly label: string }
  | { readonly kind: 'rule-no-labels-before-items' }
  | { readonly kind: 'unreadable-owner-share'; readonly text: string }
  | { readonly kind: 'owner-shares-count-as-zero'; readonly held: number; readonly role: string; readonly carriers: readonly { readonly slug: string; readonly bucket: Bucket }[] }
  /** `why` is the pack's own fact for keeping the row whole, which only the pack words. */
  | { readonly kind: 'split-kept-whole'; readonly account: string; readonly date: CivilDate; readonly why: unknown }
  | SettingRefusal
  | { readonly kind: 'setting-set-twice' }
  | { readonly kind: 'setting-default-used'; readonly problem: SettingRefusal }
  | { readonly kind: 'setting-no-key' }
  | { readonly kind: 'setting-unknown-key' }
  | { readonly kind: 'setting-labels-reset'; readonly clash: LabelsClash }
  | BookFault
