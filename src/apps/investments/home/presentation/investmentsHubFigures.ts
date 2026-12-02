import type { CountedHubPart, HubFigures } from '../../../../shared/app/appContribution'
import { plural } from '../../../../shared/text/translation'
import type { PortfolioFigures } from '../../holdings/domain/portfolioFigures'
import type { PriceGap } from '../../holdings/domain/priceGaps'
import { INVESTMENTS_OVERVIEW_ROUTE } from '../../overview/presentation/investmentLinks'
import { investmentsNetWorthParts } from '../domain/investmentsNetWorthParts'
import { words } from './words'

/** The portfolio's value for Net worth, the held instruments with no price that it leaves out, and those it counts at a late close. */
export function investmentsHubFigures(figures: Pick<PortfolioFigures, 'value'>, gaps: readonly PriceGap[]): HubFigures<CountedHubPart> {
  const unpriced = gaps.filter((gap) => gap.state === 'missing').length
  const late = gaps.filter((gap) => gap.state === 'stale').length
  return {
    parts: investmentsNetWorthParts(figures).map((part) => ({ ...part, key: 'investments value', label: words.investmentsValue, caption: null, to: INVESTMENTS_OVERVIEW_ROUTE })),
    leavesOut: unpriced === 0 ? [] : [plural(words.unpriced(unpriced), unpriced)],
    notes: late === 0 ? [] : [plural(words.latePrices(late), late)],
  }
}
