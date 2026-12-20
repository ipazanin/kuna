// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'

import { INVESTMENTS_OPERATIONS } from '../src/apps/investments/assistant/operations/investmentsOperations'
import { INSTRUMENT_WRITES } from '../src/apps/investments/holdings/application/holdingWrites'
import { investmentsReader } from '../src/apps/investments/assistant/investmentsReader'
import { RECORD_NOTES_OF_EVERY_LANGUAGE } from '../src/apps/investments/imports/application/recordNotes'
import { words } from '../src/apps/investments/assistant/words'
import type { PriceGap } from '../src/apps/investments/holdings/domain/priceGaps'
import type { SearchedListing } from '../src/apps/investments/prices/application/symbolSearch'
import { DESK, investmentsDesk } from './fixtures/investmentsDesk'
import type { InvestmentsDesk } from './fixtures/investmentsDesk'
import { forgetCaches } from './fixtures/writeBack'
import { decimal } from './fixtures/investments'
import { civil } from './fixtures/ledger'
import { stepOf } from './fixtures/operationSteps'

const used = new Set<string>()
afterEach(async () => forgetCaches(used))

const bookOf = ({ store }: InvestmentsDesk) => store.state.workbook!.book
const shareOf = (desk: InvestmentsDesk) => bookOf(desk).instruments.find((instrument) => instrument.id === DESK.SHARE.id)!

function listing(symbol: string, fields: Partial<SearchedListing> = {}): SearchedListing {
  return { symbol, name: 'Example Tech', mic: null, market: 'NASDAQ', currency: 'USD', type: 'Common Stock', foundBy: ['Twelve Data'], sources: ['twelvedata'], proposedType: 'share', ...fields }
}

function listingStep(desk: InvestmentsDesk, fields: Readonly<Record<string, unknown>> = {}) {
  return stepOf(INVESTMENTS_OPERATIONS, 'change-price-listing', { instrument: desk.ref('instrument', DESK.SHARE.id), prices: null, sourceSymbol: null, foundAt: null, ...fields })
}

const notesOf = (desk: InvestmentsDesk) => desk.cards.at(-1)!.groups.flatMap((group) => group.notes)

describe("the chat's listing of a holding whose vendor gives no usable price", () => {
  it('proposes the one listing the symbol search finds for the ISIN, says where, and asks its closes again on Accept with one Undo', async () => {
    const desk = await investmentsDesk(used)
    await desk.store.write('ISIN', (unit) => unit.of(INSTRUMENT_WRITES).change(DESK.SHARE, { ...DESK.SHARE, isin: 'US0000000001' }))

    const answer = await desk.propose([listingStep(desk)])

    expect(answer.isError).toBe(false)
    expect(desk.listings.asked).toEqual(['US0000000001'])
    expect(notesOf(desk)).toMatchObject([{ label: words.cards.foundWhere, text: words.cards.foundBySearch(['Twelve Data'], 'US0000000001'), tone: 'neutral' }])
    expect(desk.cards[0]!.outside).toHaveLength(1)
    const result = await desk.accept()
    expect(shareOf(desk)).toMatchObject({ prices: 'twelvedata', sourceSymbol: 'SHARE.US' })
    expect(desk.fetches).toMatchObject({ count: 0, askedAgain: [['twelvedata:SHARE.US']] })
    expect(result.kind === 'done' && result.undo !== null ? (await result.undo()).kind : null).toBe('undone')
    expect(shareOf(desk).sourceSymbol).toBe('SHARE')
  })

  it('searches by name for an instrument with no ISIN, and leaves out the listing its vendor already refused', async () => {
    const desk = await investmentsDesk(used)
    desk.listings.found = [listing('SHARE')]

    const answer = await desk.propose([listingStep(desk)])

    expect(desk.listings.asked).toEqual(['Example Tech'])
    expect(answer.isError).toBe(true)
    expect(answer.text).toContain('Search the web')
  })

  it('lists the listings it found when several fit, and takes the one the step then names', async () => {
    const desk = await investmentsDesk(used)
    desk.listings.found = [listing('SHARE.US'), listing('SHARE.N', { market: 'NYSE', sources: ['twelvedata', 'alphavantage', 'coinbase'] })]

    const several = await desk.propose([listingStep(desk)])
    expect(several.isError).toBe(true)
    expect(several.text).toContain('twelvedata SHARE.US')
    expect(several.text).toContain('twelvedata, alphavantage or coinbase SHARE.N')

    expect((await desk.propose([listingStep(desk, { prices: 'twelvedata', sourceSymbol: 'SHARE.N' })])).isError).toBe(false)
    await desk.accept()
    expect(shareOf(desk).sourceSymbol).toBe('SHARE.N')
  })

  it('takes a listing the AI found on the web only with the address of a page its search cited, and warns to check it there', async () => {
    const desk = await investmentsDesk(used)
    desk.listings.found = []
    desk.cited.push('https://example.com/quote/SHARE.DEX?from=search')
    const web = (foundAt: string | null) => listingStep(desk, { prices: 'alphavantage', sourceSymbol: 'SHARE.DEX', foundAt })

    expect((await desk.propose([web(null)])).text).toContain('give foundAt')
    expect((await desk.propose([web('somewhere')])).isError).toBe(true)
    expect((await desk.propose([web('https://example.org/quote/SHARE.DEX')])).text).toContain('cited no page at example.org/quote/SHARE.DEX')
    expect(desk.cards).toEqual([])
    expect((await desk.propose([web('https://example.com/quote/SHARE.DEX')])).isError).toBe(false)

    expect(notesOf(desk)).toMatchObject([{ text: words.cards.foundOnWeb('example.com/quote/SHARE.DEX'), tone: 'warning' }])
    await desk.accept()
    expect(shareOf(desk)).toMatchObject({ prices: 'alphavantage', sourceSymbol: 'SHARE.DEX' })
    expect(desk.fetches.askedAgain).toEqual([['alphavantage:SHARE.DEX']])
  })

  it('takes a foundAt without the trailing slash of the page its search cited', async () => {
    const desk = await investmentsDesk(used)
    desk.listings.found = []
    desk.cited.push('https://x.example/q/')

    expect((await desk.propose([listingStep(desk, { prices: 'alphavantage', sourceSymbol: 'SHARE.DEX', foundAt: 'https://x.example/q' })])).isError).toBe(false)
  })

  it('asks for the web when no vendor search can be asked, and refuses half a listing', async () => {
    const desk = await investmentsDesk(used)
    desk.listings.canSearch = false

    expect((await desk.propose([listingStep(desk)])).text).toContain('none has its key')
    expect((await desk.propose([listingStep(desk, { prices: 'twelvedata' })])).text).toContain('together')
    expect(desk.listings.asked).toEqual([])
  })

  it('refuses a holding whose price is current, or whose gap waits for a key rather than a listing', async () => {
    const desk = await investmentsDesk(used)
    const gap: PriceGap = { instrument: DESK.SHARE, state: 'missing', reason: 'no-key', close: null }
    desk.listings.gaps = [gap]
    expect((await desk.propose([listingStep(desk)])).text).toContain('Settings, Prices')
    desk.listings.gaps = []
    expect((await desk.propose([listingStep(desk)])).text).toContain('current')
  })
})

describe('a change of an instrument from the chat', () => {
  const fields = 'name symbol quoted coupon maturity type class isin exchange currency prices sourceSymbol sector country ter distribution typedFactsOnly note'
  const left = Object.fromEntries(fields.split(' ').map((name) => [name, null]))
  const change = (desk: InvestmentsDesk, id: string, changed: Readonly<Record<string, unknown>>) =>
    stepOf(INVESTMENTS_OPERATIONS, 'change-instrument', { instrument: desk.ref('instrument', id), ...left, sectors: [], countries: [], mix: 'keep', ...changed })

  it('asks the changed series again on Accept, as the holding dialog does after a save', async () => {
    const desk = await investmentsDesk(used)
    await desk.propose([change(desk, DESK.SHARE.id, { sourceSymbol: 'EXT.US' })])
    await desk.accept()
    expect(desk.fetches).toMatchObject({ count: 0, askedAgain: [['twelvedata:EXT.US']] })
  })

  it('leaves the changed instrument and its new mix to the steps after it on the card', async () => {
    const desk = await investmentsDesk(used)

    const answer = await desk.propose([
      change(desk, DESK.FUND.id, { name: 'Example Renamed Fund', mix: 'replace', countries: [{ group: 'US', percent: '100' }] }),
      change(desk, DESK.FUND.id, { ter: '0.15' }),
    ])

    // The fund changes once, from the file's record to the second step's, beside the one mix line the first step adds.
    expect(answer.text).toContain('The card shows 2 changes.')
    await desk.accept()
    const fund = bookOf(desk).instruments.find((instrument) => instrument.id === DESK.FUND.id)!
    expect(fund).toMatchObject({ name: 'Example Renamed Fund', ter: decimal('0.15') })
    expect(bookOf(desk).fundMixes.filter((line) => line.instrument === DESK.FUND.id)).toMatchObject([{ slice: { mix: 'country', group: 'US' }, percent: decimal('100') }])
  })
})

describe('the price gaps the chat reads', () => {
  it('lists each held instrument whose price is missing, late or refused, with why and whether a listing fixes it', async () => {
    const desk = await investmentsDesk(used)
    const gaps: readonly PriceGap[] = [
      { instrument: DESK.SHARE, state: 'missing', reason: 'unknown-symbol', close: null },
      { instrument: DESK.FUND, state: 'stale', reason: 'limit', close: { date: civil('2026-10-20'), price: decimal('10'), byHand: false } },
    ]
    const reader = investmentsReader({
      status: () => 'open',
      book: () => bookOf(desk),
      sources: () => null,
      taxShown: () => false,
      mailReport: () => null,
      vendors: () => [],
      prices: () => null,
      mailReader: () => null,
      gaps: () => gaps,
      importNotes: RECORD_NOTES_OF_EVERY_LANGUAGE,
    })
    const rows = reader.kinds.find((kind) => kind.name === 'price-gap')!.rows()
    const fieldsOf = (at: number) => Object.fromEntries(rows[at]!.fields.map((field) => [field.name, 'ids' in field ? field.ids : 'value' in field ? field.value : null]))

    expect(fieldsOf(0)).toMatchObject({ instrument: [DESK.SHARE.id], state: 'missing', reason: 'unknown-symbol', closeDay: null, fixedByListing: true })
    expect(fieldsOf(1)).toMatchObject({ instrument: [DESK.FUND.id], state: 'stale', reason: 'limit', closeDay: '2026-10-20', fixedByListing: false })
  })
})
