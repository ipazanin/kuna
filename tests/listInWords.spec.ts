import { describe, expect, it } from 'vitest'

import { listInWords } from '../src/shared/text/listInWords'

describe('a list in words', () => {
  it('joins with and, or with or when any one will do', () => {
    expect(listInWords(['Loans', 'Investments', 'Assets'])).toBe('Loans, Investments and Assets')
    expect(listInWords(['Loans', 'Investments', 'Assets'], 'or')).toBe('Loans, Investments or Assets')
  })

  it('joins in the language it is given, whatever the screen shows', () => {
    expect(listInWords(['Krediti', 'Ulaganja', 'Imovina'], 'or', 'hr')).toBe('Krediti, Ulaganja ili Imovina')
    expect(listInWords(['Loans', 'Investments'], 'or', 'en')).toBe('Loans or Investments')
  })
})
