import { tradeFeesInEuros } from './fees'
import { receivedInEuros } from './lots'
import type { ClosedSale, InstrumentLots, Lot } from './lots'
import { closePerUnit, heldWorth, priceOfWorth } from './quoting'
import { closeIsLate } from '../../prices/domain/priceBook'
import { tradingDaysOf } from '../../prices/domain/tradingDays'
import type { Close, PriceBook } from '../../prices/domain/priceBook'
import type { RateBook } from '../../../../shared/money/rateBook'
import type { Income } from '../../workbook/domain/income'
import type { Instrument } from '../../workbook/domain/instrument'
import type { InvestmentBook } from '../../workbook/domain/investmentBook'
import type { Trade } from '../../workbook/domain/trade'
import type { Transfer } from '../../workbook/domain/transfer'
import type { CivilDate } from '../../../../shared/calendar/civilDate'
import { dayMonthsLater } from '../../../../shared/calendar/monthKey'
import { EURO } from '../../../../shared/money/currencyCode'
import { DECIMAL_ZERO, inEuros, scaledDecimal, subtractDecimal, sumDecimal } from '../../../../shared/money/decimal'
import type { Decimal } from '../../../../shared/money/decimal'
import { ZERO, ratioOf, subtractMoney, sumMoney } from '../../../../shared/money/money'
import type { Money } from '../../../../shared/money/money'
import type { RecordId } from '../../../../shared/storage/domain/recordId'
import type { Share } from '../../../../shared/money/percent'

/** What the figures are worked out from. */
export interface PortfolioSources {
  readonly book: InvestmentBook
  readonly prices: PriceBook
  readonly rates: RateBook
  /** The day the figures are for. */
  readonly today: CivilDate
}

/** Units valued at the latest close on or before a day, at the ECB rate of the close's own day. */
export interface Valuation {
  readonly close: Close
  /** The close as a price per unit held today: after every split since its day, and per gram for gold. */
  readonly price: Decimal
  /** Units of the quote currency per euro, null for an instrument quoted in euros. */
  readonly rate: Decimal | null
  /** In the quote currency, with a bond's interest accrued to the day valued rather than to the close's day. */
  readonly foreignValue: Decimal
  readonly value: Money
}

/** A value at two dates. */
export interface DayChange {
  readonly earlier: Money
  readonly later: Money
  readonly change: Money
  /** The change over the earlier value, null when that is zero. */
  readonly share: Share | null
}

/** The two dates "Last day" compares: the newest close among held instruments and the latest earlier day any of them closed. */
export interface LastDayDates {
  readonly from: CivilDate
  readonly to: CivilDate
}

export interface FirstAcquired {
  readonly date: CivilDate
  readonly by: 'buy' | 'spin-off'
}

/** What one instrument is worth, cost and earned. The money figures are in euros. */
export interface HoldingFigures {
  readonly instrument: Instrument
  readonly quantity: Decimal
  readonly units: ReadonlyMap<RecordId, Decimal>
  readonly lots: readonly Lot[]
  readonly sales: readonly ClosedSale[]
  readonly refused: readonly (Trade | Transfer)[]
  /** Null when nothing is held, or for a holding with no close or no rate, which the value leaves out. */
  readonly valuation: Valuation | null
  readonly late: boolean
  readonly cost: Money
  readonly costInCurrency: Decimal
  /** The cost of the open lots in the quote currency as a price, per unit, per gram or in percent of a bond's nominal. */
  readonly averageCost: Decimal | null
  readonly unrealised: Money | null
  /** The part of the unrealised gain from the price, at today's rate. */
  readonly pricePart: Money | null
  /** The rest of the unrealised gain, from the rate. */
  readonly currencyPart: Money | null
  readonly realised: Money
  /** Received after the tax withheld, without the part of a coupon that paid back accrued interest. */
  readonly income: Money
  /** Its value over the portfolio's. */
  readonly weight: Share | null
  readonly lastDay: DayChange | null
  /** The income of the last twelve months over the value. */
  readonly dividendYield: Share | null
  /** The fees of its trades, already inside its cost and proceeds. */
  readonly feesPaid: Money
  /** A trade without its fees entered, so the gain may be too high. */
  readonly feesMissing: boolean
  /** The day its first units came, by a buy or in a spin-off. Null before either. */
  readonly firstAcquired: FirstAcquired | null
}

export function dayChange(earlier: Money, later: Money): DayChange {
  const change = subtractMoney(later, earlier)
  return { earlier, later, change, share: ratioOf(change, earlier) }
}

/** A price of an earlier day as a price of the units held today, after every split of the instrument since that day. */
export function priceInTodaysUnits(book: InvestmentBook, instrument: Instrument, day: CivilDate, price: Decimal): Decimal {
  const { newUnits, oldUnits } = splitsSince(book, instrument, day)
  return scaledDecimal(price, oldUnits, newUnits)
}

/** A quantity of an earlier day as the units it is today, after every split of the instrument since that day. */
export function quantityInTodaysUnits(book: InvestmentBook, instrument: Instrument, day: CivilDate, quantity: Decimal): Decimal {
  const { newUnits, oldUnits } = splitsSince(book, instrument, day)
  return scaledDecimal(quantity, newUnits, oldUnits)
}

/** The splits after the day as one, so that old units × newUnits ÷ oldUnits are the units of today. A split counts before the trades of its own day. */
function splitsSince(book: InvestmentBook, instrument: Instrument, day: CivilDate): { newUnits: bigint; oldUnits: bigint } {
  const later = book.splits.filter((split) => split.instrument === instrument.id && split.date > day)
  return {
    newUnits: later.reduce((product, split) => product * BigInt(split.newUnits), 1n),
    oldUnits: later.reduce((product, split) => product * BigInt(split.oldUnits), 1n),
  }
}

/** The quantity valued at the latest close on or before the day. Null when there is no close yet, or no rate for its day. */
export function valuationOn(instrument: Instrument, quantity: Decimal, sources: PortfolioSources, day: CivilDate): Valuation | null {
  const close = sources.prices.closeOnOrBefore(instrument, day)
  if (close === null) {
    return null
  }
  const rate = instrument.currency === EURO ? null : sources.rates.unitsPerEuroOnOrBefore(instrument.currency, close.date)
  if (instrument.currency !== EURO && rate === null) {
    return null
  }
  const price = closePerUnit(instrument.quoted, priceInTodaysUnits(sources.book, instrument, close.date, close.price))
  const foreignValue = heldWorth(instrument.quoted, quantity, price, day)
  return { close, price, rate, foreignValue, value: inEuros(foreignValue, rate) }
}

/** One instrument's figures, apart from its weight and its last day, which depend on the rest of the portfolio. */
export function holdingFigures(instrument: Instrument, lots: InstrumentLots, sources: PortfolioSources): Omit<HoldingFigures, 'weight' | 'lastDay'> {
  const { book, today } = sources
  const quantity = sumDecimal(lots.open.map((lot) => lot.quantity))
  const cost = sumMoney(lots.open.map((lot) => lot.cost))
  const costInCurrency = sumDecimal(lots.open.map((lot) => lot.costInCurrency))
  const held = quantity > DECIMAL_ZERO
  const valuation = held ? valuationOn(instrument, quantity, sources, today) : null
  const unrealised = valuation === null ? null : subtractMoney(valuation.value, cost)
  const pricePart = valuation === null ? null : valuation.rate === null ? unrealised : inEuros(subtractDecimal(valuation.foreignValue, costInCurrency), valuation.rate)

  const trades = book.trades.filter((trade) => trade.instrument === instrument.id)
  const income = book.income.filter((payment) => payment.instrument === instrument.id)
  const yearBefore = dayMonthsLater(today, -12)
  const received = (payments: readonly Income[]): Money => sumMoney(payments.map((payment) => receivedInEuros(payment, lots.paidBack)))
  const lastYearsIncome = received(income.filter((payment) => payment.date > yearBefore && payment.date <= today))
  const acquired = [
    ...trades.filter((trade) => trade.side === 'buy').map((trade): FirstAcquired => ({ date: trade.date, by: 'buy' })),
    ...book.spinOffs.filter((spinOff) => spinOff.received === instrument.id).map((spinOff): FirstAcquired => ({ date: spinOff.date, by: 'spin-off' })),
  ].sort((earlier, later) => earlier.date.localeCompare(later.date))

  return {
    instrument,
    quantity,
    units: lots.units,
    lots: lots.open,
    sales: lots.sales,
    refused: lots.refused,
    valuation,
    late: valuation !== null && closeIsLate(valuation.close, today, tradingDaysOf(instrument)),
    cost,
    costInCurrency,
    averageCost: held ? priceOfWorth(instrument.quoted, costInCurrency, quantity) : null,
    unrealised,
    pricePart,
    currencyPart: unrealised === null || pricePart === null ? null : subtractMoney(unrealised, pricePart),
    realised: sumMoney(lots.sales.flatMap((sale) => sale.lines.map((line) => line.gain))),
    income: received(income),
    dividendYield: valuation === null || valuation.value <= 0 ? null : ratioOf(lastYearsIncome, valuation.value),
    feesPaid: sumMoney(trades.map(tradeFeesInEuros)),
    feesMissing: trades.some((trade) => trade.fees === null),
    firstAcquired: acquired[0] ?? null,
  }
}

/** The quantity's change in value between the last day's dates. Null when either date has no close or no rate. */
export function lastDayOf(instrument: Instrument, quantity: Decimal, sources: PortfolioSources, dates: LastDayDates): DayChange | null {
  const earlier = valuationOn(instrument, quantity, sources, dates.from)
  const later = valuationOn(instrument, quantity, sources, dates.to)
  return earlier === null || later === null ? null : dayChange(earlier.value, later.value)
}

/** What a holding gained since it was first bought, in euros. */
export interface HoldingReturn {
  /** The price and currency parts with what its sales realised and its income. Null while what is held has no price. */
  readonly total: Money | null
  /** The total over what every unit it held cost: the open lots and the lots its sales closed. */
  readonly share: Share | null
  /** Null when nothing is held or what is held has no price. */
  readonly price: Money | null
  readonly currency: Money | null
  readonly realised: Money
  readonly income: Money
}

export function holdingReturn(holding: Omit<HoldingFigures, 'weight' | 'lastDay'>): HoldingReturn {
  const held = holding.quantity > DECIMAL_ZERO
  const unrealised = held ? holding.unrealised : ZERO
  const total = unrealised === null ? null : sumMoney([unrealised, holding.realised, holding.income])
  const paid = sumMoney([holding.cost, ...holding.sales.flatMap((sale) => sale.lines.map((line) => line.cost))])
  return {
    total,
    share: total === null || paid <= 0 ? null : ratioOf(total, paid),
    price: held ? holding.pricePart : null,
    currency: held ? holding.currencyPart : null,
    realised: holding.realised,
    income: holding.income,
  }
}
