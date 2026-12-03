import { describe, expect, it } from 'vitest'

import { addressBreaks } from '../src/shared/text/addressBreaks'

describe('addressBreaks', () => {
  it('cuts after each slash and keeps the slash with the part before it', () => {
    expect(addressBreaks('https://example.org/kuna/privacy.html')).toEqual(['https:/', '/', 'example.org/', 'kuna/', 'privacy.html'])
  })

  it('joins back to exactly the address', () => {
    const address = 'https://example.org/kuna/'
    expect(addressBreaks(address).join('')).toBe(address)
  })

  it('leaves text with no slash as one part', () => {
    expect(addressBreaks('Kuna')).toEqual(['Kuna'])
  })
})
