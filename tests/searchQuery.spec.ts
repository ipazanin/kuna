import { describe, expect, it, vi } from 'vitest'

import { foundBy, searchQuery } from '../src/shared/text/searchQuery'
import { moneyFromCents } from '../src/shared/money/money'
import { accountMoneyFromCents } from '../src/shared/money/accountMoney'

describe('searchQuery', () => {
  it('is null for blank text, so every record is found', () => {
    expect(searchQuery('   ')).toBeNull()
    expect(foundBy(searchQuery(''), ['Corner market'], [moneyFromCents(-1250)])).toBe(true)
  })

  it('finds a record by any of its words, without accents or case', () => {
    const words = ['Kavana Đurđica', 'Coffee with a friend', 'Eating out']
    expect(foundBy(searchQuery('durdica'), words, [])).toBe(true)
    expect(foundBy(searchQuery('FRIEND'), words, [])).toBe(true)
    expect(foundBy(searchQuery('groceries'), words, [])).toBe(false)
  })

  it('finds an amount typed with a decimal point or a decimal comma, whatever its sign', () => {
    const amounts = [accountMoneyFromCents(-1250)]
    expect(foundBy(searchQuery('12.50'), [], amounts)).toBe(true)
    expect(foundBy(searchQuery('12,50'), [], amounts)).toBe(true)
    expect(foundBy(searchQuery('-12,50'), [], amounts)).toBe(true)
    expect(foundBy(searchQuery('12,5'), [], amounts)).toBe(true)
    expect(foundBy(searchQuery('12'), [], amounts)).toBe(false)
    expect(foundBy(searchQuery('12.51'), [], amounts)).toBe(false)
  })

  it('reads a whole number as an amount and as words, so 12 finds 12.00 and a reference that holds 12', () => {
    expect(foundBy(searchQuery('12'), [], [moneyFromCents(1200)])).toBe(true)
    expect(foundBy(searchQuery('12'), ['HR12-3456'], [moneyFromCents(900)])).toBe(true)
  })

  it('reads thousands grouped as English writes them', () => {
    expect(foundBy(searchQuery('1,500.00'), [], [moneyFromCents(150000)])).toBe(true)
  })
})

describe('searchQuery in Croatian', () => {
  async function croatian(): Promise<typeof import('../src/shared/text/searchQuery')> {
    vi.resetModules()
    vi.doMock('../src/shared/text/language', () => ({ language: 'hr', intlLocale: 'hr-HR' }))
    const module = await import('../src/shared/text/searchQuery')
    vi.doUnmock('../src/shared/text/language')
    return module
  }

  it('finds 12.50 typed with a decimal comma or a decimal point', async () => {
    const { foundBy: found, searchQuery: query } = await croatian()
    const amounts = [moneyFromCents(-1250)]
    expect(found(query('12,50'), [], amounts)).toBe(true)
    expect(found(query('12.50'), [], amounts)).toBe(true)
  })

  it('reads dots between groups of three as thousands', async () => {
    const { foundBy: found, searchQuery: query } = await croatian()
    expect(found(query('1.500,00'), [], [moneyFromCents(-150000)])).toBe(true)
  })
})
