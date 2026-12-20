import { describe, expect, it } from 'vitest'

import { editHoldingLink } from '../src/apps/investments/holdings/presentation/holdingLinks'
import { PRICE_VENDORS } from '../src/apps/investments/prices/infrastructure/vendors/priceVendors'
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

  it('points a missing key at its vendor’s key field below and leaves a failure Kuna asks again for without a way to fix it', () => {
    const lines = failureLines(
      [
        { series: 'twelvedata:ABC', day: '2026-10-29', reason: 'no-key' },
        { series: 'twelvedata:DEF', day: '2026-10-29', reason: 'limit' },
      ],
      BOOK,
      [],
    )

    expect(lines.map((line) => [line.link, line.addKey, line.advice])).toEqual([
      [null, null, 'Kuna asks again later today.'],
      [null, { vendorId: 'twelvedata', label: 'Add a key for twelvedata' }, 'Add your twelvedata key below.'],
    ])
  })

  it('lists the vendors without a key in the vendors’ order, whatever order the prices file names them in', () => {
    const lines = failureLines(
      [
        { series: 'alphavantage:XYZ', day: '2026-10-29', reason: 'no-key' },
        { series: 'twelvedata:ABC', day: '2026-10-29', reason: 'no-key' },
        { series: 'twelvedata:DEF', day: '2026-10-29', reason: 'no-key' },
      ],
      BOOK,
      PRICE_VENDORS,
    )

    expect(lines.map((line) => [line.what, line.addKey?.vendorId])).toEqual([
      ['Twelve Data: 2 series', 'twelvedata'],
      ['XYZ', 'alphavantage'],
    ])
  })

  it('gives the series a vendor got nothing for without a key one line per vendor, which names the series only when it is alone', () => {
    const lines = failureLines(
      [
        { series: 'twelvedata:ABC', day: '2026-10-29', reason: 'no-key' },
        { series: 'alphavantage:XYZ', day: '2026-10-29', reason: 'no-key' },
        { series: 'twelvedata:DEF', day: '2026-10-29', reason: 'no-key' },
        { series: 'twelvedata:GHI', day: '2026-10-29', reason: 'limit' },
      ],
      BOOK,
      [],
    )

    expect(lines.map((line) => [line.what, line.why, line.advice])).toEqual([
      ['GHI', "twelvedata's limit was reached.", 'Kuna asks again later today.'],
      ['twelvedata: 2 series', 'No key in this browser.', 'Add your key below.'],
      ['XYZ', 'No alphavantage key in this browser.', 'Add your alphavantage key below.'],
    ])
  })
})
