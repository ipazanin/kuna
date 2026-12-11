import { computed, nextTick, shallowReactive } from 'vue'
import { describe, expect, it, vi } from 'vitest'

import type { Booking } from '../src/apps/investments/imports/presentation/waitingImport'
import { NO_RATES } from '../src/shared/money/rateBook'
import { book } from './fixtures/investments'

vi.mock('../src/apps/investments/holdings/presentation/usePortfolio', () => ({
  usePortfolio: () => ({ sources: computed(() => ({ rates: NO_RATES })) }),
}))
vi.mock('../src/apps/investments/prices/presentation/usePrices', () => ({
  usePrices: () => ({ state: shallowReactive({ fetching: null, copy: null }), fetchRates: async () => ({ kind: 'written', file: null }) }),
}))
vi.mock('../src/apps/investments/prices/presentation/useCloseLookup', () => ({
  useCloseLookup: () => ({ lookUp: async () => new Map() }),
}))
vi.mock('../src/apps/investments/prices/presentation/useSplitLookup', () => ({
  useSplitLookup: () => ({ vendorName: 'Alpha Vantage', hasKey: () => false, lookUp: async () => new Map() }),
}))
/** The books on screen, as the store holds them, which a spec switches to other books. */
const store = vi.hoisted(() => ({ state: null as unknown as { workbook: unknown; choice: { readonly id: string } } }))

vi.mock('../src/apps/investments/workbook/application/investmentsStore', () => {
  store.state = shallowReactive({ workbook: { book: book({}) }, choice: { id: 'portfolio-file' } })
  return { useInvestmentsBooks: () => store }
})

const { heldWorkbookImport, importBooking, importWaitingOn, resumeImport, waitWhileBooking } = await import('../src/apps/investments/imports/presentation/waitingImport')

const BOOKING: Booking = { importKey: 'report-row-7', row: 'Trades · BUY · ABC', start: { happened: 'buy', texts: { quantity: '3', price: '12.5' } } }

describe('an import left waiting while Book adds its row on the transaction page', () => {
  it('keeps the one running import and its answers for the screen that opens it again', () => {
    heldWorkbookImport().choose('asked', 'report-row-9', 'leave-out')

    expect(heldWorkbookImport().choices.value.asked).toEqual({ 'report-row-9': 'leave-out' })
  })

  it('gives the add page the row it books, and opens again once on its own screen and place at the step it was on', () => {
    waitWhileBooking({ page: '/investments/settings?tab=general', host: 'mail-upload', step: 'questions', report: null, booking: BOOKING })

    expect(importBooking('report-row-7')?.booking).toBe(BOOKING)
    expect(importBooking('report-row-8')).toBeNull()
    expect(importBooking(null)).toBeNull()
    expect(importWaitingOn('/investments', 'mail-upload')).toBeNull()
    expect(importWaitingOn('/investments/settings?tab=general', 'mail-review')).toBeNull()
    expect(importWaitingOn('/investments/settings?tab=general', 'mail-upload')?.step).toBe('questions')

    expect(resumeImport('/investments/settings?tab=general', 'mail-upload')?.page).toBe('/investments/settings?tab=general')
    expect(resumeImport('/investments/settings?tab=general', 'mail-upload')).toBeNull()
    expect(importBooking('report-row-7')).toBeNull()
  })

  it('drops the waiting import and its answers once other books are on screen, so it never opens against them and the add page sees it go', async () => {
    heldWorkbookImport().choose('asked', 'report-row-9', 'leave-out')
    waitWhileBooking({ page: '/investments', host: 'workbook', step: 'questions', report: null, booking: BOOKING })
    const onAddPage = computed(() => importBooking('report-row-7'))
    expect(onAddPage.value?.booking).toBe(BOOKING)

    store.state.choice = { id: 'another-portfolio-file' }
    await nextTick()

    expect(onAddPage.value).toBeNull()
    expect(importBooking('report-row-7')).toBeNull()
    expect(importWaitingOn('/investments', 'workbook')).toBeNull()
    expect(heldWorkbookImport().choices.value.asked).toEqual({})
  })
})
