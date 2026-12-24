import { afterEach, describe, expect, it } from 'vitest'

import { unitsText } from '../src/apps/investments/holdings/presentation/holdingText'
import { decimalOfText } from '../src/shared/money/decimal'
import type { Decimal } from '../src/shared/money/decimal'
import { pinLanguage, unpinLanguage } from './support/pinnedLanguage'

function quantity(text: string): Decimal {
  const parsed = decimalOfText(text)
  if (parsed === null) {
    throw new Error(`${text} is not a decimal.`)
  }
  return parsed
}

afterEach(() => {
  unpinLanguage()
})

describe('a quantity of units in words', () => {
  it('writes one unit alone and every other quantity as units, a fraction of one included', () => {
    expect(unitsText(quantity('1'))).toBe('1 unit')
    expect(unitsText(quantity('2'))).toBe('2 units')
    expect(unitsText(quantity('1.5'))).toBe('1.5 units')
    expect(unitsText(quantity('21'))).toBe('21 units')
  })

  it('writes kom. after every Croatian quantity', async () => {
    await pinLanguage('hr')
    const { unitsText: inCroatian } = await import('../src/apps/investments/holdings/presentation/holdingText')

    expect(inCroatian(quantity('1'))).toBe('1 kom.')
    expect(inCroatian(quantity('2'))).toBe('2 kom.')
    expect(inCroatian(quantity('1.5'))).toBe('1,5 kom.')
    expect(inCroatian(quantity('21'))).toBe('21 kom.')
  })
})
