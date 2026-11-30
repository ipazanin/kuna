import { describe, expect, it } from 'vitest'

import { latestBooked } from '../src/apps/company/transactions/domain/latestBooked'
import { bookingOrder } from '../src/apps/company/workbook/domain/bookingOrder'
import { euros, ledger } from './fixtures/ledger'

const GIVEN = ledger([
  { date: '2026-03-01', amount: 1000, category: 'revenue', counterparty: 'Client' },
  { date: '2026-03-09', amount: -60, category: 'office-supplies', counterparty: 'Paper shop' },
  { date: '2026-03-10', amount: -25, category: 'travel', account: 'main', counterparty: 'Rail' },
  { date: '2026-03-10', amount: -8, category: 'travel', account: 'savings', counterparty: 'Bus' },
  { date: '2026-03-10', amount: 300, category: 'revenue', account: 'main', counterparty: 'Second client' },
])
const ROWS = bookingOrder(GIVEN).entries.map((row, position) => ({ ...row, sequence: position + 1 }))

describe('the newest rows as booked', () => {
  it('lists by booking order, which runs through a day account by account', () => {
    expect(latestBooked(ROWS, 4).map((row) => row.counterparty)).toEqual(['Bus', 'Second client', 'Rail', 'Paper shop'])
  })

  it('keeps a split row whole, at the amount the bank booked', () => {
    expect(latestBooked(ROWS, 5).find((row) => row.counterparty === 'Paper shop')?.amount).toEqual(euros(-60))
  })

  it('lists every row of a book shorter than the count', () => {
    expect(latestBooked(ROWS, 10)).toHaveLength(5)
  })
})
