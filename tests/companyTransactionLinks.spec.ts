import { describe, expect, it } from 'vitest'

import { transactionLink, transactionNamed } from '../src/apps/company/transactions/presentation/transactionsLinks'
import { splitLedger } from '../src/apps/company/workbook/domain/splits'
import { PACK_CATEGORIES } from './fixtures/hrDooCategories'
import { euros, ledger } from './fixtures/ledger'
import { splitOf } from './fixtures/splits'

const ROWS = ledger([
  { date: '2026-03-09', amount: -60, category: 'office-supplies', counterparty: 'Paper shop' },
  { date: '2026-03-10', amount: -25, category: 'travel', counterparty: 'Rail' },
])
const ORDER = ROWS.find((row) => row.amount === euros(-60))!
const PARTS = splitLedger(ROWS, [
  splitOf(
    ORDER,
    [
      [-15, 'owner-loan-out', 'The owner’s pens'],
      [-45, 'office-supplies', 'Paper'],
    ],
    PACK_CATEGORIES,
  ),
]).filter((row) => row.split !== undefined)

/** The key a link puts in the address, read back as the page reads it. */
function keyOf(row: (typeof ROWS)[number]): unknown {
  const link = transactionLink(row)
  return typeof link === 'object' && 'query' in link ? link.query?.transaction : undefined
}

describe('the page of a Company bank row', () => {
  it('is found again from the key its link names', () => {
    expect(transactionNamed(ROWS, keyOf(ORDER))).toBe(ORDER)
  })

  it('opens from each part of a split row on the row as booked', () => {
    expect(PARTS).toHaveLength(2)
    expect(PARTS.map((part) => transactionNamed(ROWS, keyOf(part)))).toEqual([ORDER, ORDER])
  })

  it('finds no row for a key the books do not hold, or for none', () => {
    expect(transactionNamed(ROWS, 'none')).toBeNull()
    expect(transactionNamed(ROWS, undefined)).toBeNull()
  })
})
