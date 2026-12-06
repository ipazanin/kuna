import { describe, expect, it } from 'vitest'

import { editHoldingLink } from '../src/apps/investments/holdings/presentation/holdingLinks'
import { INVESTMENTS_PRICES_ROUTE } from '../src/apps/investments/overview/presentation/investmentLinks'
import { failureLines } from '../src/apps/investments/prices/presentation/failureLines'
import { book, instrument } from './fixtures/investments'

const KNOWN_ISIN = instrument('abc', { isin: 'US0000000AB1' })
const NO_ISIN = instrument('def', { name: 'Example Def' })
const BOOK = book({ instruments: [KNOWN_ISIN, NO_ISIN] })

describe('the last fetch’s failures on the Prices settings', () => {
  it('opens the holding’s edit page searching its ISIN, or else its name, for a symbol the vendor does not know or keeps for paid keys', () => {
    const lines = failureLines(
      [
        { series: 'twelvedata:ABC', day: '2026-10-29', reason: 'unknown-symbol' },
        { series: 'twelvedata:DEF', day: '2026-10-29', reason: 'not-on-free-key' },
      ],
      BOOK,
      [],
    )

    expect(lines.map((line) => line.link)).toEqual([
      { label: 'Find a listing', to: editHoldingLink(KNOWN_ISIN, 'search', 'US0000000AB1') },
      { label: 'Find a listing', to: editHoldingLink(NO_ISIN, 'search', 'Example Def') },
    ])
  })

  it('links a missing key to the Prices settings and leaves a failure Kuna asks again for without a link', () => {
    const lines = failureLines(
      [
        { series: 'twelvedata:ABC', day: '2026-10-29', reason: 'no-key' },
        { series: 'twelvedata:DEF', day: '2026-10-29', reason: 'limit' },
      ],
      BOOK,
      [],
    )

    expect(lines.map((line) => line.link)).toEqual([{ label: 'Prices settings', to: INVESTMENTS_PRICES_ROUTE }, null])
  })
})
