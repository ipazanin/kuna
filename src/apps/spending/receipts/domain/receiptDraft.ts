import type { FiscalQr } from './fiscalQr'
import { isValidOib } from '../../../../shared/text/oib'
import { oibIn } from './oib'
import { sameMerchant } from './sameMerchant'
import { companyCategoryOf } from '../../workbook/domain/category'
import type { Category } from '../../workbook/domain/category'
import type { SpendingBook } from '../../workbook/domain/readSpendingBook'
import type { TransactionItem } from '../../workbook/domain/transactionItem'
import { parseCivilDate } from '../../../../shared/calendar/civilDate'
import type { CivilDate } from '../../../../shared/calendar/civilDate'
import { accountMoneyOfEuros, negateAccountMoney } from '../../../../shared/money/accountMoney'
import type { AccountMoney } from '../../../../shared/money/accountMoney'
import { addMoney, moneyFromAmount, subtractMoney, sumMoney, ZERO } from '../../../../shared/money/money'
import type { Money } from '../../../../shared/money/money'
import type { RecordId } from '../../../../shared/storage/domain/recordId'
import { fold } from '../../../../shared/text/fold'

export const LINE_KINDS = ['product', 'discount', 'deposit', 'tip', 'fee'] as const

/** One line as the model wrote it. */
export interface AnsweredLine {
  readonly printed: string
  readonly text: string
  readonly kind: (typeof LINE_KINDS)[number]
  readonly quantity: number | null
  readonly unitPrice: number | null
  readonly lineTotal: number
  /** A category's id, which must be one a receipt line may be filed under. */
  readonly category: string
}

/** A model's read of a receipt, as the schema lets it answer, with amounts in euros as numbers. */
export interface ReceiptAnswer {
  readonly merchant: { readonly name: string; readonly oib: string | null }
  readonly buyerOib: string | null
  /** The receipt is marked R1, with or without a buyer's OIB. */
  readonly markedR1: boolean
  readonly issuedOn: string | null
  readonly issuedAt: string | null
  readonly jir: string | null
  readonly zki: string | null
  readonly lines: readonly AnsweredLine[]
  readonly vat: readonly { readonly base: number; readonly tax: number }[]
  readonly total: number
  readonly unreadable: readonly string[]
}

/** A line as the draft shows it, its amount signed as money out is, in cents. */
export interface DraftLine {
  /** Where the line stood among the lines as the model wrote them, since a line with no amount drops out. */
  readonly place: number
  readonly printed: string
  readonly text: string
  readonly amount: AccountMoney
  /** Null for a category a receipt line may not be filed under. */
  readonly category: RecordId | null
}

/** A checked read, which nothing writes until you confirm it. */
export interface ReceiptRead {
  readonly merchant: string
  readonly merchantOib: string
  readonly buyerOib: string
  /** The QR code's when there is one. */
  readonly issuedOn: CivilDate | null
  readonly issuedTime: string
  readonly jir: string
  readonly zki: string
  /** The QR code's when there is one. Null when neither gives one above zero. */
  readonly total: Money | null
  readonly lines: readonly DraftLine[]
  /** A receipt for the company, whose lines all start under For the company. */
  readonly r1: boolean
  /** Marked R1, or naming a buyer, with no OIB to tell whose: only you can say whether it is for the company. */
  readonly r1Asked: boolean
  /** Names a buyer while there is no company OIB to compare it with, so its lines start as read. */
  readonly noCompanyOib: boolean
}

/** A check on a read that failed, with the figures it compared, or a part of the receipt the read could not make out. */
export type ReceiptNote =
  | { readonly kind: 'merchant-oib' | 'buyer-oib' | 'no-total' | 'no-date' }
  | { readonly kind: 'no-amount' | 'discount-above-zero'; readonly line: string }
  | { readonly kind: 'line-off'; readonly line: string; readonly worked: Money; readonly printed: Money }
  | { readonly kind: 'qr-total'; readonly total: Money }
  | { readonly kind: 'lines-off'; readonly lines: Money; readonly total: Money }
  | { readonly kind: 'vat-off'; readonly table: Money; readonly total: Money }
  | { readonly kind: 'time-unread'; readonly read: string }
  | { readonly kind: 'qr-issued'; readonly issuedOn: CivilDate; readonly issuedTime: string }
  | { readonly kind: 'unreadable'; readonly part: string }

/** Your answer to a receipt marked R1 with no buyer's OIB. */
export type R1Answer = 'company' | 'personal'

/** The read once you say whose an R1 receipt is: every line under For the company, or as read. */
export function withR1Answer(read: ReceiptRead, answer: R1Answer, company: RecordId): ReceiptRead {
  return answer === 'company' ? { ...read, r1: true, lines: read.lines.map((line) => ({ ...line, category: company })) } : read
}

/** What a receipt line may be filed under: spending categories a person can pick, so no group with children and nothing hidden, itself or by its group. For the company stays with the R1 rule. */
export function receiptCategories(categories: readonly Category[]): readonly Category[] {
  const byId = new Map(categories.map((category) => [category.id, category]))
  const parents = new Set(categories.map((category) => category.parent))
  return categories.filter((category) => category.kind === 'spending' && !category.hidden && !parents.has(category.id) && !(category.parent !== null && byId.get(category.parent)?.hidden))
}

/** Confirmed lines that remember a category, newest receipt first. */
function rememberedLines(book: Pick<SpendingBook, 'receipts' | 'items'>, merchantOib: string, merchant: string): readonly Pick<TransactionItem, 'printed' | 'category'>[] {
  return [...book.receipts]
    .filter((receipt) => sameMerchant(receipt, { merchant, merchantOib }))
    .sort((one, other) => other.issuedOn.localeCompare(one.issuedOn))
    .flatMap((receipt) => book.items.filter((line) => line.receipt === receipt.id && line.printed !== ''))
}

/** What a read is checked against beside the answer itself. */
export interface DraftContext {
  readonly qr: FiscalQr | null
  readonly book: Pick<SpendingBook, 'receipts' | 'items' | 'categories'>
  /** Company's OIB, blank unless Company's books are open here with one. */
  readonly companyOib: string
}

const CLOCK = /^(\d{1,2})[:.](\d{2})(?:[:.]\d{2})?$/

/** A time as tills print it, such as `6:42`, `18.42` or `18:42:10`, as `HH:mm`, or null for anything else. */
function clockOf(text: string): string | null {
  const [, hours, minutes] = CLOCK.exec(text.trim()) ?? []
  if (hours === undefined || minutes === undefined || Number(hours) > 23 || Number(minutes) > 59) return null
  return `${hours.padStart(2, '0')}:${minutes}`
}

/**
 * Turns a model's read into a draft: amounts become cents at once, and the checks run on cents. Each failed check is a note
 * with the difference, and no figure is changed to pass one. The QR code's total and time win over the read's, with a note
 * when they differ. A line's category comes from the newest confirmed line of the same printed text at the same merchant, then
 * the model's pick. A receipt whose buyer is Company's OIB starts every line under For the company, and one naming a buyer while
 * there is no company OIB starts them as read and says so. One marked R1 with no buyer's OIB starts them as read, and asks.
 */
export function receiptDraft(answer: ReceiptAnswer, { qr, book, companyOib }: DraftContext): { readonly read: ReceiptRead; readonly notes: readonly ReceiptNote[] } {
  const notes: ReceiptNote[] = []
  const merchantOib = oibIn(answer.merchant.oib ?? '')
  const buyerOib = oibIn(answer.buyerOib ?? '')
  if ((answer.merchant.oib ?? '').trim() !== '' && !isValidOib(merchantOib)) notes.push({ kind: 'merchant-oib' })
  if (buyerOib !== '' && !isValidOib(buyerOib)) notes.push({ kind: 'buyer-oib' })

  const company = companyCategoryOf(book.categories)?.id ?? null
  const r1 = buyerOib !== '' && company !== null && buyerOib === companyOib
  const r1Asked = buyerOib === '' && company !== null && (answer.markedR1 || (answer.buyerOib ?? '').trim() !== '')
  const remembered = rememberedLines(book, merchantOib, answer.merchant.name)
  const pickable = receiptCategories(book.categories)
  const pickableId = (id: string | null): RecordId | null => pickable.find((category) => category.id === id)?.id ?? null

  const answered = answer.lines.flatMap((line, place) => {
    const cents = moneyFromAmount(line.lineTotal)
    if (cents === 0) {
      notes.push({ kind: 'no-amount', line: line.printed })
      return []
    }
    if (line.quantity !== null && line.unitPrice !== null) {
      const worked = moneyFromAmount(line.quantity * line.unitPrice)
      if (Math.abs(worked - cents) > 1) notes.push({ kind: 'line-off', line: line.printed, worked, printed: cents })
    }
    if (line.kind === 'discount' && cents > 0) notes.push({ kind: 'discount-above-zero', line: line.printed })
    const memory = line.printed === '' ? undefined : remembered.find((held) => fold(held.printed) === fold(line.printed))
    // A line remembered under For the company, or a category hidden since, says nothing of this receipt.
    const picked = (memory === undefined ? null : pickableId(memory.category)) ?? pickableId(line.category)
    return [{ cents, line: { place, printed: line.printed, text: line.text, amount: negateAccountMoney(accountMoneyOfEuros(cents)), category: r1 ? company : picked } }]
  })

  const readTotal = moneyFromAmount(answer.total)
  if (qr === null && readTotal <= 0) notes.push({ kind: 'no-total' })
  if (qr !== null && qr.total !== readTotal) notes.push({ kind: 'qr-total', total: qr.total })
  const total = qr?.total ?? (readTotal > 0 ? readTotal : null)

  const sum = sumMoney(answered.map(({ cents }) => cents))
  if (total !== null && answered.length > 0 && Math.abs(subtractMoney(sum, total)) > answered.length) notes.push({ kind: 'lines-off', lines: sum, total })
  if (total !== null && answer.vat.length > 0) {
    const table = answer.vat.reduce((held, row) => addMoney(addMoney(held, moneyFromAmount(row.base)), moneyFromAmount(row.tax)), ZERO)
    if (Math.abs(subtractMoney(table, total)) > answer.vat.length) notes.push({ kind: 'vat-off', table, total })
  }

  const readOn = answer.issuedOn === null ? null : parseCivilDate(answer.issuedOn)
  if (qr === null && readOn === null) notes.push({ kind: 'no-date' })
  const readTime = answer.issuedAt === null ? null : clockOf(answer.issuedAt)
  if (qr === null && answer.issuedAt !== null && readTime === null) notes.push({ kind: 'time-unread', read: answer.issuedAt })
  if (qr !== null && ((readOn !== null && readOn !== qr.issuedOn) || (readTime !== null && readTime !== qr.issuedTime))) {
    notes.push({ kind: 'qr-issued', issuedOn: qr.issuedOn, issuedTime: qr.issuedTime })
  }
  notes.push(...answer.unreadable.map((part): ReceiptNote => ({ kind: 'unreadable', part })))

  return {
    read: {
      merchant: answer.merchant.name.trim(),
      merchantOib,
      buyerOib,
      issuedOn: qr?.issuedOn ?? readOn,
      issuedTime: qr?.issuedTime ?? readTime ?? '',
      jir: qr?.jir || (answer.jir ?? ''),
      zki: qr?.zki || (answer.zki ?? ''),
      total,
      lines: answered.map(({ line }) => line),
      r1,
      r1Asked,
      noCompanyOib: buyerOib !== '' && company !== null && companyOib === '',
    },
    notes,
  }
}
