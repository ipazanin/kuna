import { describe, expect, it } from 'vitest'

import { countryName } from '../src/shared/text/countryName'
import { pinLanguage, unpinLanguage } from './support/pinnedLanguage'

describe('countryName', () => {
  it('names a country from its ISO 3166 code, in any case', () => {
    expect(countryName('IE')).toBe('Ireland')
    expect(countryName(' us ')).toBe('United States')
  })

  it('gives back a code Intl does not know as a country, such as an international ISIN prefix', () => {
    expect(countryName('XS')).toBe('XS')
    expect(countryName('World')).toBe('World')
    expect(countryName('')).toBe('')
  })

  it('names the country in Croatian when Croatian is on screen', async () => {
    await pinLanguage('hr')
    const { countryName: croatianName } = await import('../src/shared/text/countryName')
    expect(croatianName('DE')).toBe('Njemačka')
    unpinLanguage()
  })
})
