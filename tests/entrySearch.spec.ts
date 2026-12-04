import { describe, expect, it } from 'vitest'

import { entriesFound } from '../src/apps/spending/entries/presentation/entrySearch'
import { entriesAndSharedCosts } from '../src/apps/spending/sharedCosts/domain/sharedCostEntries'
import type { EntriesLine } from '../src/apps/spending/sharedCosts/domain/sharedCostEntries'
import { BY_DAYS } from '../src/apps/spending/workbook/domain/event'
import type { SharedCost } from '../src/apps/spending/workbook/domain/sharedCost'
import { SHARED_COST_RECORDS } from '../src/apps/spending/workbook/domain/spendingKinds'
import { recordIdOf } from '../src/shared/storage/domain/recordId'
import { searchQuery } from '../src/shared/text/searchQuery'
import { civil } from './fixtures/ledger'
import { ACCOUNTS, CATEGORIES, OTP, RATES, category, row, wholeItems } from './fixtures/spending'

const GIFTS = category('Family and gifts/Gifts')

/** A made-up gift for Ana bought at a bookshop, beside a market's groceries and a café with a note. */
const GIFT: SharedCost = {
  id: recordIdOf(SHARED_COST_RECORDS, 'shared-cost-gift'),
  day: civil('2026-11-20'),
  payee: 'Ana',
  category: GIFTS.id,
  labels: [],
  event: BY_DAYS,
  note: 'Birthday',
  settled: false,
}
const bookshop = row(OTP, '2026-11-20', -40, 'In a shared cost', { payee: 'Bookshop' })
const market = row(OTP, '2026-11-21', -12.5, 'Food/Groceries', { payee: 'Corner market' })
const cafe = row(OTP, '2026-11-22', -3.2, 'Food/Eating out', { payee: 'Café', note: 'Espresso with Ivo' })

const ROWS = [bookshop, market, cafe]
const ITEMS = wholeItems(ROWS).map((item) => (item.transaction === bookshop.id ? { ...item, sharedCost: GIFT.id } : item))
const LINES = entriesAndSharedCosts({ accounts: ACCOUNTS, transactions: ROWS, items: ITEMS, sharedCosts: [GIFT] }, RATES)
const BY_ID = new Map(CATEGORIES.map((candidate) => [candidate.id, candidate]))

function found(text: string): string[] {
  return entriesFound(LINES, searchQuery(text), BY_ID).map((line: EntriesLine) => (line.kind === 'entry' ? line.row.transaction.payee : `shared:${line.entry.sharedCost.payee}`))
}

describe('entriesFound', () => {
  it('keeps every line while the search is blank', () => {
    expect(found('')).toHaveLength(LINES.length)
  })

  it("finds an entry by its payee, its note or its category's name", () => {
    expect(found('corner')).toEqual(['Corner market'])
    expect(found('espresso')).toEqual(['Café'])
    expect(found('eating out')).toEqual(['Café'])
  })

  it('finds an entry by its amount typed with a decimal comma or point', () => {
    expect(found('12,50')).toEqual(['Corner market'])
    expect(found('3.20')).toEqual(['Café'])
  })

  it("finds a shared cost by its name, its note, its category or one of its entries' payees and amounts", () => {
    expect(found('birthday')).toEqual(['shared:Ana'])
    expect(found('gifts')).toEqual(['shared:Ana'])
    expect(found('bookshop')).toEqual(['shared:Ana'])
    expect(found('40,00')).toEqual(['shared:Ana'])
  })
})
