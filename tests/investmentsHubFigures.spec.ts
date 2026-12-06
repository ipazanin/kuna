import { describe, expect, it } from 'vitest'

import { investmentsHubFigures } from '../src/apps/investments/home/presentation/investmentsHubFigures'
import type { PriceGap } from '../src/apps/investments/holdings/domain/priceGaps'
import { euros } from './fixtures/ledger'
import { instrument } from './fixtures/investments'

function gap(key: string, state: PriceGap['state']): PriceGap {
  return { instrument: instrument(key), state, reason: 'not-asked', close: null }
}

describe('what Investments adds to Net worth', () => {
  it('leaves out a holding without a price, and names those it counts at a late price on a line of their own', () => {
    const figures = investmentsHubFigures({ value: euros(40_000), unpriced: [instrument('unpriced')] }, [
      gap('unpriced', 'missing'),
      gap('late-a', 'stale'),
      gap('late-b', 'stale'),
      gap('refused', 'refused'),
    ])

    expect(figures.leavesOut).toEqual(['1 holding without a price'])
    expect(figures.notes).toEqual(['2 holdings at a late price'])
  })
})
