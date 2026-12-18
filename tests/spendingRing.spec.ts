import { describe, expect, it } from 'vitest'
import { spendingRing } from '../src/apps/spending/overview/presentation/spendingRing'
import type { RingSpent, RingWays } from '../src/apps/spending/overview/presentation/spendingRing'
import { moneyFromAmount, sumMoney } from '../src/shared/money/money'
import type { Money } from '../src/shared/money/money'
import type { RecordId } from '../src/shared/storage/domain/recordId'
import { CATEGORIES, category } from './fixtures/spending'

const WAYS: RingWays = {
  drill: (group) => `/drill/${group.id}`,
  open: (opened) => `/open/${opened.id}`,
  opens: 'its entries',
  describe: (total, parts) => `${total}: ${parts}`,
}

function spentOn(paths: readonly (readonly [path: string, amount: number])[]): RingSpent {
  const byCategory = new Map<RecordId, Money>(paths.map(([path, amount]) => [category(path).id, moneyFromAmount(amount)]))
  const groups = new Set(paths.map(([path]) => category(path).parent))
  const byGroup = new Map<RecordId, Money>(
    [...groups].flatMap((group) => (group === null ? [] : [[group, sumMoney(paths.filter(([path]) => category(path).parent === group).map(([, amount]) => moneyFromAmount(amount)))] as const])),
  )
  return { byGroup, byCategory }
}

function ringOf(paths: readonly (readonly [path: string, amount: number])[], opened: string | null = null) {
  return spendingRing(spentOn(paths), CATEGORIES, () => '--series-1', opened === null ? null : category(opened), WAYS)
}

const FOOD_AND_HOME = [
  ['Food/Groceries', 40],
  ['Home/Rent', 600],
] as const

describe('whether a spending ring compares anything', () => {
  it('compares two groups', () => {
    expect(ringOf(FOOD_AND_HOME).compares).toBe(true)
  })

  it('compares nothing when the spending sits in one group, even across its categories', () => {
    const ring = ringOf([
      ['Food/Groceries', 40],
      ['Food/Eating out', 12],
    ])
    expect(ring.parts).toHaveLength(1)
    expect(ring.compares).toBe(false)
  })

  it('compares nothing when nothing is spent', () => {
    expect(ringOf([]).compares).toBe(false)
  })

  it('keeps a group opened on one category, since its ring holds the way back to every group', () => {
    const ring = ringOf(FOOD_AND_HOME, 'Food')
    expect(ring.parts).toHaveLength(1)
    expect(ring.compares).toBe(true)
  })

  it('compares nothing in an opened group that spent nothing', () => {
    expect(ringOf([['Home/Rent', 600]], 'Food').compares).toBe(false)
  })
})
