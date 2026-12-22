import { ecbRateText, keyOf, kindOfHappening, rateCurrency, textsOf } from '../domain/transactionDraft'
import type { TransactionStart, TransactionTexts } from '../domain/transactionDraft'
import type { TransactionRecord } from '../domain/listedTransactions'
import type { InvestmentBook } from '../../workbook/domain/investmentBook'
import { today } from '../../../../shared/calendar/civilDate'
import type { CurrencyCode } from '../../../../shared/money/currencyCode'
import type { RateBook } from '../../../../shared/money/rateBook'
import { newRecordId } from '../../../../shared/storage/domain/recordId'

/** How a transaction form starts: the record it changes or null, where a new one starts, and what else its save writes or answers. */
export interface TransactionFormStart {
  readonly editing: TransactionRecord | null
  readonly start?: Partial<Omit<TransactionStart, 'today'>>
  /** A buy of something already held: only buys are offered, and each is written with the deposit that paid for it, so one Undo takes both. */
  readonly alreadyHeld?: boolean
  /** The key a question of IBKR's report keeps on the record it books, so the question goes. */
  readonly importKey?: string
}

/** What a transaction's page types: the texts of its fields, whether the rate is the person's own, and the record's key. */
export interface TransactionFormFields {
  texts: TransactionTexts
  /** Whether the rate is the person's own rather than the ECB's, so a new date or currency leaves it alone. */
  rateTyped: boolean
  key: string
}

/** The currency an income takes from its holding, or null for another kind or a holding the book does not hold. */
export function incomeCurrency(texts: TransactionTexts, book: InvestmentBook): CurrencyCode | null {
  return kindOfHappening(texts.happened) === 'income' ? (book.instruments.find((candidate) => candidate.id === texts.instrument)?.currency ?? null) : null
}

/** The fields with the ECB's rate for their day and currency, unless the person typed a rate of their own. */
export function withEcbRate(fields: TransactionFormFields, book: InvestmentBook, rates: RateBook | null): TransactionFormFields {
  return fields.rateTyped ? fields : { ...fields, texts: { ...fields.texts, rate: ecbRateText(rates, rateCurrency(fields.texts, book), fields.texts.date) } }
}

/** The fields a transaction's page starts from: the record's, or a new one's from where it starts, an income in its holding's currency. */
export function transactionFieldsOf(started: TransactionFormStart, book: InvestmentBook, rates: RateBook | null): TransactionFormFields {
  const { editing } = started
  const begun = started.start
  const texts = textsOf(editing, { happened: begun?.happened ?? 'buy', instrument: begun?.instrument ?? null, today: today(), ...(begun?.texts === undefined ? {} : { texts: begun.texts }) }, book)
  const currency = incomeCurrency(texts, book)
  return withEcbRate({ texts: currency === null ? texts : { ...texts, currency }, rateTyped: editing !== null, key: editing === null ? newRecordId() : keyOf(editing) }, book, rates)
}

/** What of the fields tells a change: their texts, with the rate only when the person typed it, since the ECB's arrives after the page opens. */
export function comparedTransactionFields({ texts, rateTyped }: TransactionFormFields): TransactionTexts {
  return { ...texts, rate: rateTyped ? texts.rate : '' }
}
