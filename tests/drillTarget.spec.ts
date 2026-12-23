import { describe, expect, it } from 'vitest'

import { applyDrill } from '../src/apps/company/filters/domain/drillTarget'
import { DEFAULT_FILTERS } from '../src/apps/company/filters/domain/filterState'
import { PLAIN_READING, counterpartyReading, euros, mergedCounterparty } from './fixtures/ledger'

describe('applyDrill', () => {
  it('narrows the current filters and takes the drill’s period', () => {
    const current = { ...DEFAULT_FILTERS, accounts: ['erste'], text: 'hosting' }

    expect(applyDrill(current, { period: { preset: 'l3' }, buckets: ['operating'] }, PLAIN_READING)).toEqual({
      ...current,
      period: { preset: 'l3' },
      buckets: ['operating'],
    })
  })

  it('intersects a list both sides narrow', () => {
    const current = { ...DEFAULT_FILTERS, buckets: ['operating', 'taxes'] as const }

    expect(applyDrill(current, { buckets: ['income', 'operating', 'taxes', 'owner-pay'] }, PLAIN_READING)?.buckets).toEqual(['operating', 'taxes'])
  })

  it('returns null when the drill and the filters cannot both hold, since no row is behind the figure', () => {
    expect(applyDrill({ ...DEFAULT_FILTERS, buckets: ['taxes'] }, { buckets: ['income'] }, PLAIN_READING)).toBeNull()
    expect(applyDrill({ ...DEFAULT_FILTERS, amount: { min: euros(10), max: null } }, { amount: { min: null, max: euros(-0.01) } }, PLAIN_READING)).toBeNull()
  })

  it('intersects amount ranges', () => {
    const current = { ...DEFAULT_FILTERS, amount: { min: euros(-500), max: null } }

    expect(applyDrill(current, { amount: { min: null, max: euros(-0.01) } }, PLAIN_READING)?.amount).toEqual({ min: euros(-500), max: euros(-0.01) })
  })

  it('keeps the review queue on once either side asks for it', () => {
    expect(applyDrill(DEFAULT_FILTERS, { needsReview: true }, PLAIN_READING)?.needsReview).toBe(true)
    expect(applyDrill({ ...DEFAULT_FILTERS, needsReview: true }, { buckets: ['income'] }, PLAIN_READING)?.needsReview).toBe(true)
  })

  it('meets a filter on one spelling or IBAN of a merged counterparty with a drill on the whole of it', () => {
    const shop = mergedCounterparty('shop', ['SHOP NAME 1234 ZAGREB', 'SHOP NAME D.O.O.'], ['HR1210010051863000160'])
    const reading = counterpartyReading([], [shop])
    const filtered = { ...DEFAULT_FILTERS, counterparties: ['name:SHOP NAME D.O.O.', 'iban:HR12 1001 0051 8630 0016 0'] }

    expect(applyDrill(filtered, { counterparties: [shop.id] }, reading)?.counterparties).toEqual(filtered.counterparties)
    expect(applyDrill({ ...DEFAULT_FILTERS, counterparties: [shop.id] }, { counterparties: ['name:SHOP NAME 1234 ZAGREB'] }, reading)?.counterparties).toEqual([shop.id])
    expect(applyDrill(filtered, { counterparties: ['name:OTHER SHOP'] }, reading)).toBeNull()
  })
})
