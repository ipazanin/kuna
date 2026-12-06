import { tradePreview } from './tradePreview'
import type { TradePreview } from './tradePreview'
import { taxFreeFrom } from '../../holdings/domain/lots'
import type { RecordNotes } from '../../imports/domain/recordNotes'
import { foreignIncomeYear } from '../../tax/domain/foreignIncome'
import type { ForeignPayment } from '../../tax/domain/foreignIncome'
import type { InoDohDue } from '../../tax/domain/taxDeadlines'
import { FIRST_TAX_YEAR } from '../../tax/domain/taxRules'
import { taxSales } from '../../tax/domain/taxYear'
import type { TaxSale } from '../../tax/domain/taxYear'
import type { Income } from '../../workbook/domain/income'
import type { Instrument } from '../../workbook/domain/instrument'
import type { InvestmentBook } from '../../workbook/domain/investmentBook'
import type { Trade } from '../../workbook/domain/trade'
import { yearOf } from '../../../../shared/calendar/civilDate'
import type { CivilDate } from '../../../../shared/calendar/civilDate'
import type { RateBook } from '../../../../shared/money/rateBook'

/** What a saved buy or sale did: what it came to, the lot a buy opened, and the lots a sale closed with the tax it adds. */
export interface TradeEffect {
  readonly figures: TradePreview
  /** The day a buy's lot is past two years. */
  readonly taxFreeFrom: CivilDate
  /** The lots a sale closed as the tax sees them, null for a buy or a sale the lots refused. */
  readonly sale: TaxSale | null
}

export function tradeEffect(book: InvestmentBook, rates: RateBook, instrument: Instrument, trade: Trade): TradeEffect {
  return {
    figures: tradePreview(book, rates, instrument, trade),
    taxFreeFrom: taxFreeFrom(trade.date),
    sale: trade.side === 'sell' ? (taxSales(book, rates).find((sale) => sale.trade.id === trade.id) ?? null) : null,
  }
}

/** A payment's tax in its year: its own figures and route, and the year's INO-DOH days its route may follow. */
export interface PaymentTax {
  readonly payment: ForeignPayment
  readonly inoDohDue: InoDohDue
  /** The year's rate of a payment's Croatian tax, in percent. */
  readonly incomeRate: number
}

/** The tax of one payment, or null for one before the first year Kuna has rules for, a coupon, or a payment of a Croatian ISIN, which its year leaves out. */
export function paymentTax(book: InvestmentBook, rates: RateBook, importNotes: readonly RecordNotes[], income: Income): PaymentTax | null {
  const year = yearOf(income.date)
  if (year < FIRST_TAX_YEAR) return null
  const ofYear = foreignIncomeYear(book, rates, importNotes, year)
  const payment = ofYear.payments.find((entry) => entry.payment.id === income.id)
  return payment === undefined ? null : { payment, inoDohDue: ofYear.inoDohDue, incomeRate: ofYear.rules.rules.incomeRate }
}
