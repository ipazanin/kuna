import type { CheckName } from './checkSetting'
import type { IncomeKind } from './income'
import type { InstrumentClass, InstrumentType, Quoting } from './instrument'
import type { Mix } from './mixGroup'
import type { CivilDate } from '../../../../shared/calendar/civilDate'
import type { CurrencyCode } from '../../../../shared/money/currencyCode'
import type { Decimal } from '../../../../shared/money/decimal'
import type { MailSearchFault } from '../../../../shared/mail/domain/mailSource'
import type { BookFault } from '../../../../shared/storage/domain/storedFields'

/**
 * Why the Investments file's reading leaves a record out or doubts it. A field is named by its name in the file, an
 * instrument by its name, and a group, a setting's key and a recipe as the file stores them.
 */
export type InvestmentBookProblem =
  | { readonly kind: 'not-a-decimal'; readonly field: string; readonly text: string }
  | { readonly kind: 'not-above-zero'; readonly field: string }
  | { readonly kind: 'below-zero'; readonly field: string }
  | { readonly kind: 'over-hundred'; readonly field: string }
  | { readonly kind: 'not-a-currency'; readonly field: string; readonly text: string }
  | { readonly kind: 'rate-for-euros' }
  | { readonly kind: 'no-rate'; readonly currency: CurrencyCode }
  | { readonly kind: 'not-a-country'; readonly field: string; readonly text: string }
  | { readonly kind: 'not-a-flag'; readonly field: string; readonly text: string }
  | { readonly kind: 'not-an-isin'; readonly text: string }
  | { readonly kind: 'not-an-exchange'; readonly text: string }
  | { readonly kind: 'bond-fields-without' }
  | { readonly kind: 'type-of-other-class'; readonly type: InstrumentType; readonly instrumentClass: InstrumentClass }
  | { readonly kind: 'quoting-of-other-type'; readonly quoted: Exclude<Quoting['kind'], 'unit'>; readonly type: InstrumentType }
  | { readonly kind: 'distribution-of-fund-only' }
  | { readonly kind: 'source-symbol-by-hand' }
  | { readonly kind: 'instrument-needed'; readonly income: IncomeKind }
  | { readonly kind: 'reversal-without-note' }
  | { readonly kind: 'withheld-against-gross' }
  | { readonly kind: 'withheld-over-gross' }
  | { readonly kind: 'fees-incomplete' }
  | { readonly kind: 'same-currencies' }
  | { readonly kind: 'units-or-cash' }
  | { readonly kind: 'same-accounts' }
  | { readonly kind: 'not-a-whole-number'; readonly field: string; readonly text: string }
  | { readonly kind: 'no-split' }
  | { readonly kind: 'same-instruments' }
  | { readonly kind: 'cost-share-outside'; readonly text: string }
  | { readonly kind: 'not-sources'; readonly text: string }
  | { readonly kind: 'start-without-mail' }
  | { readonly kind: 'mail-without-start' }
  | { readonly kind: 'check-changes-nothing' }
  | { readonly kind: 'mail-reader-no-recipe' }
  | { readonly kind: 'mail-reader-no-sender' }
  | { readonly kind: 'unsearchable'; readonly search: MailSearchFault }
  | { readonly kind: 'no-account'; readonly field: string }
  | { readonly kind: 'no-instrument'; readonly field: string }
  | { readonly kind: 'isin-shared'; readonly isin: string }
  | { readonly kind: 'rate-for-euro-instrument'; readonly instrument: string }
  | { readonly kind: 'no-rate-for-instrument'; readonly instrument: string; readonly currency: CurrencyCode }
  | { readonly kind: 'accrued-not-bond'; readonly instrument: string }
  | { readonly kind: 'received-in-other-currency'; readonly received: string; readonly currency: CurrencyCode; readonly parentCurrency: CurrencyCode }
  | { readonly kind: 'price-shares-day'; readonly instrument: string; readonly date: CivilDate }
  | { readonly kind: 'fund-mix-group-shared'; readonly instrument: string; readonly group: string }
  | { readonly kind: 'fund-mix-not-whole'; readonly instrument: string; readonly mix: Mix; readonly sum: Decimal }
  | { readonly kind: 'target-group-shared'; readonly group: string }
  | { readonly kind: 'targets-not-whole'; readonly mix: Mix; readonly sum: Decimal }
  | { readonly kind: 'check-shared'; readonly check: CheckName }
  | { readonly kind: 'mail-reader-shared'; readonly recipe: string }
  | { readonly kind: 'setting-unknown'; readonly key: string }
  | { readonly kind: 'not-a-city'; readonly key: string; readonly text: string }
  | BookFault
