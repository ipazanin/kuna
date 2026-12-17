import type { MailSearchFault } from '../../../../shared/mail/domain/mailSource'
import type { InvoicePatternProblem } from '../../invoicing/domain/invoiceTerms'
import type { DefinedBucket } from '../../workbook/domain/bucket'
import type { CurrencyFault } from './settings'

/** A bucket labelled with a name another bucket already has, by its label or by Kuna's own name for it. */
export interface LabelsClash {
  readonly kind: 'setting-labels-clash'
  readonly taken: DefinedBucket
  readonly bucket: DefinedBucket
  readonly label: string
  /** Whether the bucket that has the name labels itself with it, and not only keeps Kuna's name. */
  readonly takenIsLabelled: boolean
}

/** Why a setting's value cannot be used, as reading the settings tab and the settings forms find it. A value is named as it was typed. */
export type SettingProblem =
  | { readonly kind: 'setting-not-a-version'; readonly value: string }
  | { readonly kind: 'setting-newer-version'; readonly version: number; readonly read: number }
  | { readonly kind: 'setting-not-a-flag'; readonly value: string }
  | { readonly kind: 'setting-not-a-day'; readonly value: string }
  | { readonly kind: 'setting-currency'; readonly fault: CurrencyFault }
  | { readonly kind: 'setting-unknown-locale'; readonly locale: string }
  | { readonly kind: 'setting-not-a-locale'; readonly locale: string }
  | { readonly kind: 'setting-label-blank' }
  | { readonly kind: 'setting-label-too-long'; readonly most: number }
  | { readonly kind: 'setting-label-reserved'; readonly label: string }
  | { readonly kind: 'setting-label-taken'; readonly bucket: DefinedBucket }
  | LabelsClash
  | { readonly kind: 'setting-not-ibans'; readonly ibans: readonly string[] }
  | { readonly kind: 'setting-review-label-format' }
  | { readonly kind: 'setting-review-label-taken'; readonly label: string }
  | { readonly kind: 'setting-name-the-subject' }
  | { readonly kind: 'setting-mail-search'; readonly fault: MailSearchFault }
  | { readonly kind: 'setting-amount-above-zero' }
  | { readonly kind: 'setting-item-too-long'; readonly most: number }
  | { readonly kind: 'setting-name-the-item' }
  | { readonly kind: 'setting-not-an-iban'; readonly text: string }
  | { readonly kind: 'setting-not-an-oib'; readonly text: string }
  | { readonly kind: 'setting-invoice-pattern'; readonly problem: InvoicePatternProblem }
