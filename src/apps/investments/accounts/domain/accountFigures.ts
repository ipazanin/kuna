import { valuationOn } from '../../holdings/domain/holding'
import type { HoldingFigures, PortfolioSources } from '../../holdings/domain/holding'
import type { CashFigures, PortfolioFigures } from '../../holdings/domain/portfolioFigures'
import { DECIMAL_ZERO } from '../../../../shared/money/decimal'
import type { Decimal } from '../../../../shared/money/decimal'
import { ZERO, sumMoney } from '../../../../shared/money/money'
import type { Money } from '../../../../shared/money/money'
import type { RecordId } from '../../../../shared/storage/domain/recordId'

/** A holding's units in one account, valued at the holding's latest close. */
export interface AccountHolding {
  readonly holding: HoldingFigures
  readonly units: Decimal
  /** Null while the holding has no close, or no rate for its day. */
  readonly value: Money | null
}

/** What one account holds: its holdings and its cash in each currency, and their value. */
export interface AccountFigures {
  readonly holdings: readonly AccountHolding[]
  readonly cash: readonly CashFigures[]
  /** The holdings and cash that have a value, in euros. */
  readonly value: Money
  /** True when a holding or a cash balance has no value yet, so `value` leaves it out. */
  readonly partial: boolean
}

/**
 * The account's holdings and cash. A holding held in this account alone keeps the value Holdings gives it, and one spread over
 * accounts values this account's units at the same close, so each account's value rounds once.
 */
export function accountFigures(figures: PortfolioFigures, sources: PortfolioSources, account: RecordId): AccountFigures {
  const holdings = figures.holdings.flatMap((holding): AccountHolding[] => {
    const units = holding.units.get(account) ?? DECIMAL_ZERO
    if (units <= DECIMAL_ZERO) return []
    const value = units === holding.quantity ? (holding.valuation?.value ?? null) : (valuationOn(holding.instrument, units, sources, sources.today)?.value ?? null)
    return [{ holding, units, value }]
  })
  const cash = figures.cash.filter((balance) => balance.account === account && balance.balance !== DECIMAL_ZERO)
  const values = [...holdings.map((held) => held.value), ...cash.map((balance) => balance.value)]
  return {
    holdings,
    cash,
    value: sumMoney(values.map((value) => value ?? ZERO)),
    partial: values.some((value) => value === null),
  }
}
