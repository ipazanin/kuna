import { describe, expect, it } from 'vitest'

import { entryCells, entryLine } from '../src/apps/spending/entries/presentation/entryLine'
import { words } from '../src/apps/spending/entries/presentation/words'
import type { EntryLead } from '../src/apps/spending/entries/presentation/entryLine'
import { euroRows } from '../src/apps/spending/rates/domain/euroRows'
import type { TransactionItem } from '../src/apps/spending/workbook/domain/transactionItem'
import { ITEM_RECORDS } from '../src/apps/spending/workbook/domain/spendingKinds'
import { accountMoneyFromAmount } from '../src/shared/money/accountMoney'
import { recordIdOf } from '../src/shared/storage/domain/recordId'
import { ACCOUNTS, CATEGORIES, OTP, RATES, category, row, wholeItems } from './fixtures/spending'

const byId = new Map(CATEGORIES.map((held) => [held.id, held]))
const meal = row(OTP, '2026-11-14', -84, 'Food/Eating out', { payee: 'Harbour bistro' })
const [whole] = wholeItems([meal])

function lineOf(items: readonly TransactionItem[], lead: EntryLead = 'payee') {
  const [shown] = euroRows({ accounts: ACCOUNTS, transactions: [meal], items }, RATES)
  return entryLine(shown!, byId, false, new Map(), lead)
}

describe('how an entry reads on Entries', () => {
  it('names only the entry payee while every part counts under it', () => {
    expect(lineOf([whole!]).title).toBe('Harbour bistro')
  })

  it('adds each other payee a part counts under once, after the entry payee', () => {
    const halves = [
      { ...whole!, amount: accountMoneyFromAmount(-42), payee: 'HARBOUR BISTRO' },
      { ...whole!, id: recordIdOf(ITEM_RECORDS, 'meal-ana'), amount: accountMoneyFromAmount(-21), category: category('Family and gifts/Gifts').id, payee: 'Ana' },
      { ...whole!, id: recordIdOf(ITEM_RECORDS, 'meal-ana-2'), amount: accountMoneyFromAmount(-21), payee: 'ana' },
    ]

    expect(lineOf(halves).title).toBe('Harbour bistro · Ana')
  })

  it('names who an entry not split counts under beside its payee', () => {
    expect(lineOf([{ ...whole!, payee: 'Ana' }])).toMatchObject({ title: 'Harbour bistro · Ana', details: 'Eating out' })
  })

  it("leads with the category on a payee's page, which names the payee", () => {
    expect(lineOf([whole!], 'category')).toMatchObject({ title: 'Eating out', details: '' })
  })

  it("leads with the note on a payee's page when the entry has one, with its category under it", () => {
    expect(lineOf([{ ...whole!, note: 'Team lunch' }], 'category')).toMatchObject({ title: 'Team lunch', details: 'Eating out' })
  })

  it("names who was paid on a payee's page when a part counts under someone else", () => {
    expect(lineOf([{ ...whole!, payee: 'Ana' }], 'category')).toMatchObject({ title: 'Eating out', details: 'Harbour bistro' })
  })
})

function cellsOf(items: readonly TransactionItem[], payee = 'Harbour bistro') {
  const [shown] = euroRows({ accounts: ACCOUNTS, transactions: [{ ...meal, payee }], items }, RATES)
  return entryCells(shown!, byId)
}

describe('how an entry reads in a table of entries', () => {
  it('gives the payee, the category and the note their own cells', () => {
    expect(cellsOf([{ ...whole!, note: 'Team lunch' }])).toEqual({ payee: 'Harbour bistro', category: 'Eating out', note: 'Team lunch' })
  })

  it('adds each other payee a part counts under to the payee cell', () => {
    expect(cellsOf([{ ...whole!, payee: 'Ana' }]).payee).toBe('Harbour bistro · Ana')
  })

  it('leaves the payee cell blank for an entry that names nobody', () => {
    expect(cellsOf([whole!], '').payee).toBe('')
  })

  it('says Split in the category cell of an entry that shows its parts, and leaves the note to them', () => {
    const halves = [
      { ...whole!, amount: accountMoneyFromAmount(-42), note: 'Lunch' },
      { ...whole!, id: recordIdOf(ITEM_RECORDS, 'meal-gift'), amount: accountMoneyFromAmount(-42), category: category('Family and gifts/Gifts').id },
    ]

    expect(cellsOf(halves)).toMatchObject({ category: words.splitEntry, note: '' })
  })
})
