import { describe, expect, it } from 'vitest'

import { categoryEntryLines } from '../src/apps/spending/categories/domain/categoryEntries'
import { entriesAndSharedCosts } from '../src/apps/spending/sharedCosts/domain/sharedCostEntries'
import type { TransactionItem } from '../src/apps/spending/workbook/domain/transactionItem'
import { ITEM_RECORDS } from '../src/apps/spending/workbook/domain/spendingKinds'
import { accountMoneyFromAmount } from '../src/shared/money/accountMoney'
import { recordIdOf } from '../src/shared/storage/domain/recordId'
import { ACCOUNTS, CATEGORIES, OTP, RATES, category, row, wholeItems } from './fixtures/spending'

const groceries = row(OTP, '2026-10-30', -40, 'Food/Groceries')
const dinner = row(OTP, '2026-10-12', -120, 'Food/Eating out')
const fuel = row(OTP, '2026-10-14', -60, 'Transport/Fuel')
const market = row(OTP, '2026-10-20', -50, 'Transport/Fuel')
const marketParts: readonly TransactionItem[] = [
  { ...wholeItems([market])[0]!, amount: accountMoneyFromAmount(-30) },
  { ...wholeItems([market])[0]!, id: recordIdOf(ITEM_RECORDS, 'market-food'), amount: accountMoneyFromAmount(-20), category: category('Food/Groceries').id },
]
const transactions = [groceries, dinner, fuel, market]
const book = { sharedCosts: [], accounts: ACCOUNTS, transactions, items: [...wholeItems([groceries, dinner, fuel]), ...marketParts] }
const idsOf = (lines: ReturnType<typeof categoryEntryLines>) => lines.map((line) => (line.kind === 'entry' ? line.row.transaction.id : null))

describe('categoryEntryLines', () => {
  it('lists the entries with a part filed under a category, a split entry with one such part among them', () => {
    expect(idsOf(categoryEntryLines(entriesAndSharedCosts(book, RATES), CATEGORIES, category('Food/Groceries')))).toEqual([groceries.id, market.id])
  })

  it('lists the entries filed under a group or any of its children', () => {
    expect(idsOf(categoryEntryLines(entriesAndSharedCosts(book, RATES), CATEGORIES, category('Food')))).toEqual([groceries.id, market.id, dinner.id])
  })
})
