import type { PeriodsChangeRefusal } from '../../../../shared/app/accountSource'
import type { CivilDate } from '../../../../shared/calendar/civilDate'
import type { Money } from '../../../../shared/money/money'
import type { RecordLabel } from '../../../../shared/storage/domain/recordLabel'
import type { AccountRefusal } from '../../accounts/domain/accountGuards'
import type { CategoryRefusal } from '../../categories/domain/categoryGuards'
import type { ClientRefusal } from '../../invoicing/domain/clientGuards'
import type { InvoiceRefusal } from '../../receivables/domain/invoiceGuards'
import type { LabelsClash } from '../../settings/domain/settingProblem'

/** A ledger row a refused split or item write names, by its account, day and amount. */
export interface RefusedRow {
  readonly account: string
  readonly date: CivilDate
  readonly amount: Money
}

/** A pack's refusal, which only the pack words. */
export interface PackRefusal {
  readonly kind: 'pack'
  readonly refusal: unknown
}

/**
 * Why a write to the Company file is refused. An account, a category and a setting are named by their names, and a row by its
 * label. A pack's refusal is the pack's own, which only the pack words.
 */
export type CompanyWriteRefusal =
  | { readonly kind: 'client'; readonly refusal: ClientRefusal }
  | { readonly kind: 'category'; readonly refusal: CategoryRefusal }
  | { readonly kind: 'invoice'; readonly refusal: InvoiceRefusal }
  | { readonly kind: 'account'; readonly refusal: AccountRefusal }
  | { readonly kind: 'account-periods'; readonly account: string; readonly refusal: PeriodsChangeRefusal; readonly undoing: boolean }
  | { readonly kind: 'ledger-before-newest'; readonly account: string; readonly date: CivilDate; readonly newest: CivilDate }
  | { readonly kind: 'ledger-opens-elsewhere'; readonly account: string; readonly opening: Money; readonly balance: Money }
  | { readonly kind: 'ledger-booked-after'; readonly account: string; readonly date: CivilDate; readonly balance: Money }
  | { readonly kind: 'ledger-statements-fill'; readonly account: string }
  | { readonly kind: 'ledger-not-a-category'; readonly category: string }
  | { readonly kind: 'ledger-keeps-row-id'; readonly row: RecordLabel }
  | { readonly kind: 'label-blank-name' }
  | { readonly kind: 'label-name-taken'; readonly name: string }
  | { readonly kind: 'label-still-carried'; readonly name: string }
  | { readonly kind: 'setting-key-on-rows'; readonly key: string; readonly rows: number }
  /** A card settlement account the change adds is an IBAN this merged counterparty, by its first name, holds. */
  | { readonly kind: 'card-settlement-merged'; readonly iban: string; readonly counterparty: string }
  | LabelsClash
  /** `why` is the pack's own fact for keeping the row whole or its items as they are, which only the pack words. */
  | { readonly kind: 'row-kept-whole'; readonly row: RefusedRow; readonly why: unknown }
  | { readonly kind: 'items-kept'; readonly row: RefusedRow; readonly why: unknown }
  /** The row's parts are in different categories, so only a change to its split files it otherwise. */
  | { readonly kind: 'split-in-categories'; readonly row: RefusedRow }
  /** A part would carry labels in books from before items, which keep none. */
  | { readonly kind: 'labels-before-items' }
  /** The row pays these invoices, by their numbers, and the change would move money a person placed on them. */
  | { readonly kind: 'placed-money'; readonly row: RefusedRow; readonly invoices: readonly string[] }
  | PackRefusal
