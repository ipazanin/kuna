import type { Share } from '../../money/percent'
import type { StoredField } from './storedFields'

/** A word a label puts before one of its parts, such as the day a rate holds from. */
export type LabelName = 'from' | 'into' | 'month' | 'balance' | 'due' | 'paid'

/**
 * One part of what names a record for a person. Text reads as the file holds it in every language. Every other part is a
 * stored field whose language writes it: English keeps a day, an amount or a decimal as the file writes it and Croatian writes
 * it its own way, but for the shown day and amount, which both languages write.
 */
export type LabelPart =
  | string
  | { readonly kind: 'day'; readonly field: StoredField | undefined }
  | { readonly kind: 'shown-day'; readonly field: StoredField | undefined }
  | { readonly kind: 'money'; readonly field: StoredField | undefined }
  /** An amount of an account whose currency the fields do not say, so it is written without one. */
  | { readonly kind: 'shown-amount'; readonly field: StoredField | undefined }
  /** A decimal such as a quantity or a foreign amount, with the currency it is in, if any. */
  | { readonly kind: 'decimal'; readonly field: StoredField | undefined; readonly currency?: StoredField | undefined }
  | { readonly kind: 'percent'; readonly field: StoredField | undefined }
  | { readonly kind: 'month'; readonly field: StoredField | undefined }
  /** One of the values a field may hold, such as a trade's side, which the app words from the list it is `among`. */
  | { readonly kind: 'choice'; readonly among: string; readonly text: string }
  | { readonly kind: 'named'; readonly name: LabelName; readonly part: LabelPart }
  /** A split's new shares for its old ones. */
  | { readonly kind: 'ratio'; readonly newer: string; readonly older: string }
  /** A loan's yearly rate from a day: the rate as stored, and the rate it reads as, or null for text that is no rate. */
  | { readonly kind: 'rate'; readonly text: string; readonly rate: LabelRate | null; readonly from: StoredField | undefined }

/** A yearly rate as a label shows it: its percent as the shortest text, such as `3.18`, and the share of one it is. */
export interface LabelRate {
  readonly percent: string
  readonly share: Share
}

/** What names a record, part by part. A blank part drops out, and a label with no part left reads as unnamed. */
export type RecordLabel = readonly LabelPart[]
