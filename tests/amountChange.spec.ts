import { describe, expect, it } from 'vitest'

import { retypedEntry } from '../src/apps/spending/entries/application/entryWrites'
import { amountChangeOf, atPartAmounts } from '../src/apps/spending/entries/domain/amountChange'
import { entrySplit } from '../src/apps/spending/entries/domain/entrySplit'
import type { ItemDraft } from '../src/apps/spending/entries/domain/entrySplit'
import { BANK_SYNC_KEY_PREFIX } from '../src/apps/spending/statements/domain/statementRows'
import { RECEIPT_RECORDS } from '../src/apps/spending/workbook/domain/spendingKinds'
import type { StoredRow } from '../src/apps/spending/workbook/domain/transaction'
import type { TransactionItem } from '../src/apps/spending/workbook/domain/transactionItem'
import { accountMoneyFromAmount } from '../src/shared/money/accountMoney'
import { recordIdOf } from '../src/shared/storage/domain/recordId'
import { ACCOUNTS, ACCOUNTS_FROM_FILES, CASH, CATEGORIES, OTP, category, row, wholeItems } from './fixtures/spending'

const COFFEE = category('Food/Eating out')
const GROCERIES = category('Food/Groceries')
const OTP_FROM_FILES = ACCOUNTS_FROM_FILES.find((account) => account.id === OTP.id)!

const part = (amount: number | 'rest', on: { readonly id: ItemDraft['category'] }, id: ItemDraft['id'] = null): ItemDraft => ({
  id,
  amount: amount === 'rest' ? 'rest' : accountMoneyFromAmount(amount),
  category: on.id,
  note: '',
})

/** The row split by hand into a coffee and a tip, as a quick add of two parts makes it. */
function splitByHand(stored: StoredRow): readonly TransactionItem[] {
  const split = entrySplit({ categories: CATEGORIES, accounts: ACCOUNTS_FROM_FILES, receipts: [], items: wholeItems([stored]) }, stored, [part(-2, COFFEE), part('rest', GROCERIES)])
  if ('refused' in split) throw new Error(`refused: ${split.refused}`)
  return split.parts
}

describe('who may change an amount', () => {
  it('lets a person change the whole amount of a cash entry they typed and did not split', () => {
    const coffee = row(CASH, '2026-11-17', -3, 'Food/Eating out')
    expect(amountChangeOf(coffee, CASH, wholeItems([coffee]))).toBe('whole')
  })

  it('lets a person change a cash entry they split through its parts', () => {
    const coffee = row(CASH, '2026-11-17', -3, null)
    expect(amountChangeOf(coffee, CASH, splitByHand(coffee))).toBe('parts')
  })

  it('keeps the amount the bank sync booked on an account it fills, split or not', () => {
    const synced = row(OTP, '2026-11-17', -3, null, { importKey: `${BANK_SYNC_KEY_PREFIX}one` })
    expect(amountChangeOf(synced, OTP, wholeItems([synced]))).toBe('fixed')
    expect(amountChangeOf(synced, OTP, splitByHand(synced))).toBe('fixed')
  })

  it("keeps the amount of a statement file's row on an account its files fill, split or not", () => {
    const filed = row(OTP, '2026-11-17', -3, null, { importKey: 'statement-row-1', source: 'statement' })
    expect(amountChangeOf(filed, OTP_FROM_FILES, wholeItems([filed]))).toBe('fixed')
    expect(amountChangeOf(filed, OTP_FROM_FILES, splitByHand(filed))).toBe('fixed')
  })

  it("keeps a receipt's printed lines and a loan plan's interest and principal on an entry typed by hand", () => {
    const coffee = row(CASH, '2026-11-17', -3, null)
    const parts = splitByHand(coffee)
    expect(
      amountChangeOf(
        coffee,
        CASH,
        parts.map((item) => ({ ...item, receipt: recordIdOf(RECEIPT_RECORDS, 'receipt-1') })),
      ),
    ).toBe('fixed')
    expect(
      amountChangeOf(
        coffee,
        CASH,
        parts.map((item) => ({ ...item, splitByLink: true })),
      ),
    ).toBe('fixed')
  })
})

describe("a hand split's amount follows its parts", () => {
  const coffee = row(CASH, '2026-11-17', -3, null)
  const parts = splitByHand(coffee)
  const [first, tip] = parts

  it('signs each typed part as the entry is and makes the entry what they add up to', () => {
    const retyped = atPartAmounts({ row: coffee, items: parts }, new Map([[tip!.id, accountMoneyFromAmount(1.5)]]))
    expect(retyped?.items.map((item) => item.amount)).toEqual([-200, -150])
    expect(retyped?.row.amount).toBe(-350)
  })

  it('refuses a part of zero, which would leave a part with no money', () => {
    expect(atPartAmounts({ row: coffee, items: parts }, new Map([[first!.id, accountMoneyFromAmount(0)]]))).toBeNull()
  })

  it('writes the typed amounts over the parts and the sum over the row', () => {
    const retyped = atPartAmounts({ row: coffee, items: parts }, new Map([[first!.id, accountMoneyFromAmount(2.2)]]))!
    const written = retypedEntry({ row: coffee, items: parts }, retyped)
    expect(written.items.map((item) => item.amount)).toEqual([-220, -100])
    expect(written.row.amount).toBe(-320)
  })

  it('changes the split with no rest, the entry following its parts', () => {
    const book = { categories: CATEGORIES, accounts: ACCOUNTS, receipts: [], items: parts }
    const split = entrySplit(book, coffee, [part(-2.5, COFFEE, first!.id), part(-0.75, GROCERIES, tip!.id)])
    if ('refused' in split) throw new Error(`refused: ${split.refused}`)
    expect(split.parts.map((item) => item.amount)).toEqual([-250, -75])
    expect(split.row.amount).toBe(-325)
  })

  it("refuses a split with no rest on a row the bank booked, whose amount stays the bank's", () => {
    const synced = row(OTP, '2026-11-17', -3, null, { importKey: `${BANK_SYNC_KEY_PREFIX}one` })
    const book = { categories: CATEGORIES, accounts: ACCOUNTS, receipts: [], items: splitByHand(synced) }
    expect(entrySplit(book, synced, [part(-2.5, COFFEE), part(-0.75, GROCERIES)])).toEqual({ refused: 'one-rest' })
  })
})
