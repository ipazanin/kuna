import { afterEach, describe, expect, it } from 'vitest'

import type { PriceGap } from '../src/apps/investments/holdings/domain/priceGaps'
import type { PricesNotice } from '../src/apps/investments/holdings/domain/pricesNotice'
import type { PriceSource } from '../src/apps/investments/workbook/domain/instrument'
import type { Language } from '../src/shared/text/language'
import { decimal, instrument } from './fixtures/investments'
import { civil } from './fixtures/ledger'
import { pinLanguage, unpinLanguage } from './support/pinnedLanguage'

afterEach(() => {
  unpinLanguage()
})

const late = (key: string, prices: PriceSource): PriceGap => ({
  instrument: instrument(key, { name: key, prices }),
  state: 'stale',
  reason: 'not-asked',
  close: { date: civil('2026-11-20'), price: decimal('10'), byHand: false },
})

const missing = (key: string, prices: PriceSource): PriceGap => ({ instrument: instrument(key, { name: key, prices }), state: 'missing', reason: 'not-asked', close: null })

/** In the file's order, so Alpha Vantage's holding comes first though Twelve Data leads the vendors. */
const NOT_ASKED: PricesNotice = {
  gaps: [late('Acme', 'alphavantage'), late('Birch', 'twelvedata'), missing('Cedar', 'twelvedata'), late('Dune', 'twelvedata'), late('Elm', 'twelvedata')],
  byHand: [],
  cashBelowZero: [],
}

async function linesIn(language: Language, hasKey: boolean) {
  await pinLanguage(language)
  const { noticeLines } = await import('../src/apps/investments/holdings/presentation/pricesNoticeLines')
  return noticeLines(NOT_ASKED, { fetching: false, hasKey: () => hasKey, accountName: () => '' }).problems
}

const english = (asked: string) => [
  `3 holdings are valued at late closes. Kuna has not asked Twelve Data for them since those closes. ${asked}`,
  `Cedar (CEDAR) has no price, so the value leaves it out. Kuna has not asked Twelve Data for it yet. ${asked}`,
  `Acme (ACME) is valued at its close of 20 Nov 2026, which is late. Kuna has not asked Alpha Vantage for it since. ${asked}`,
]

const croatian = (asked: string) => [
  `3 pozicije vrednuju se po zaključnim cijenama koje kasne. Kuna od tih zaključnih cijena nije pitala Twelve Data za njih. ${asked}`,
  `Cedar (CEDAR): nema cijene, pa nije u vrijednosti. Kuna još nije pitala Twelve Data. ${asked}`,
  `Acme (ACME): vrednuje se po zaključnoj cijeni od 20. 11. 2026., koja kasni. Kuna od tada nije pitala Alpha Vantage. ${asked}`,
]

describe('the Prices notice lines of holdings no fetch asked for since', () => {
  it.each([
    ['en', english('It asks once you add a key.'), ['Add a key for Twelve Data', 'Add a key for Twelve Data', 'Add a key for Alpha Vantage']],
    ['hr', croatian('Pita kad dodate ključ.'), ['Dodaj ključ za Twelve Data', 'Dodaj ključ za Twelve Data', 'Dodaj ključ za Alpha Vantage']],
  ] as const)('in %s, give a vendor one line per kind of gap in the vendors’ order, a lone holding by name, each with Add a key while this browser keeps none', async (language, texts, keyLabels) => {
    const lines = await linesIn(language, false)

    expect(lines.map((line) => line.text)).toEqual(texts)
    expect(lines.map((line) => line.addKey?.label)).toEqual(keyLabels)
    expect(lines.map((line) => line.addKey?.to)).toEqual([
      '/investments/settings?tab=prices#price-key-twelvedata',
      '/investments/settings?tab=prices#price-key-twelvedata',
      '/investments/settings?tab=prices#price-key-alphavantage',
    ])
  })

  it('leaves out Add a key and asks on the next fetch once this browser keeps a key for the vendor', async () => {
    const lines = await linesIn('en', true)

    expect(lines.map((line) => line.text)).toEqual(english('It asks on the next fetch.'))
    expect(lines.map((line) => line.addKey)).toEqual([null, null, null])
  })

  it('writes the holdings with no price together as well, in Croatian by the count', async () => {
    await pinLanguage('hr')
    const { noticeLines } = await import('../src/apps/investments/holdings/presentation/pricesNoticeLines')
    const notice: PricesNotice = { gaps: ['Fir', 'Gum', 'Hazel', 'Ivy', 'Juniper'].map((key) => missing(key, 'twelvedata')), byHand: [], cashBelowZero: [] }

    expect(noticeLines(notice, { fetching: false, hasKey: () => true, accountName: () => '' }).problems.map((line) => line.text)).toEqual([
      '5 pozicija nema cijene, pa ih vrijednost ne uključuje. Kuna još nije pitala Twelve Data za njih. Pita pri sljedećem dohvaćanju.',
    ])
  })
})
