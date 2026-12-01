import type { HoldingFigures } from './holding'
import type { CashFigures, PortfolioFigures } from './portfolioFigures'
import type { PriceGap } from './priceGaps'
import { isCashShort } from './accountCash'
import { DECIMAL_ZERO } from '../../../../shared/money/decimal'

/** What the Overview's notice names, each list in the file's order. */
export interface PricesNotice {
  /** Held instruments whose price is missing, stale or refused. */
  readonly gaps: readonly PriceGap[]
  /** Held and valued at a price entered by hand that is not late. */
  readonly byHand: readonly HoldingFigures[]
  /** Cash in a currency short by half a cent or more, which usually means a deposit or an exchange is missing. */
  readonly cashBelowZero: readonly CashFigures[]
}

export function pricesNotice(figures: PortfolioFigures, gaps: readonly PriceGap[]): PricesNotice {
  return {
    gaps,
    byHand: figures.holdings.filter((holding) => holding.quantity > DECIMAL_ZERO && !holding.late && holding.valuation?.close.byHand === true),
    cashBelowZero: figures.cash.filter((balance) => isCashShort(balance)),
  }
}

export function noticeIsEmpty(notice: PricesNotice): boolean {
  return notice.gaps.length === 0 && notice.byHand.length === 0 && notice.cashBelowZero.length === 0
}
