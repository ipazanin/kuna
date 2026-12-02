import { describe, expect, it } from 'vitest'

import { categoryFigures } from '../src/apps/company/categories/domain/categoryFigures'
import { euros, ledger, windowOf } from './fixtures/ledger'

const rows = ledger([
  { date: '2026-07-04', amount: 8000, category: 'revenue' },
  { date: '2026-07-14', amount: -1000, category: 'equipment' },
  { date: '2026-07-20', amount: -250, category: 'equipment' },
  { date: '2026-08-02', amount: -400, category: 'reimbursement-to-owner' },
  { date: '2026-08-03', amount: -5000, category: 'internal-transfer' },
  { date: '2026-09-10', amount: -300, category: 'equipment' },
  { date: '2026-09-11', amount: 300, category: 'equipment' },
  { date: '2026-10-01', amount: 2000, category: 'revenue' },
])
const window = windowOf('2026-07-04', '2026-10-01')

describe('categoryFigures', () => {
  it('counts a cost category positive over every month, and leaves out a month whose rows cancel out', () => {
    expect(categoryFigures(rows, 'equipment', window)).toEqual({
      counts: 'cost',
      total: euros(1250),
      months: [{ month: '2026-07', amount: euros(1250) }],
    })
  })

  it('counts income over every month, the part-month included, newest first', () => {
    expect(categoryFigures(rows, 'revenue', window)).toEqual({
      counts: 'income',
      total: euros(10000),
      months: [
        { month: '2026-10', amount: euros(2000) },
        { month: '2026-07', amount: euros(8000) },
      ],
    })
  })

  it('signs a financing category as booked, outside profit and loss', () => {
    expect(categoryFigures(rows, 'reimbursement-to-owner', window)).toEqual({ counts: 'outside', total: euros(-400), months: [{ month: '2026-08', amount: euros(-400) }] })
  })

  it('counts a neutral category nowhere', () => {
    expect(categoryFigures(rows, 'internal-transfer', window)).toEqual({ counts: null, total: euros(0), months: [] })
  })
})
