import { describe, expect, it } from 'vitest'

import { BANK_CODES_CHECKED_ON, bankOfIban } from '../src/shared/text/ibanBank'

const DAY_MS = 86_400_000

describe('the bank an IBAN names', () => {
  it('is the Croatian bank its bank code names, however the IBAN is spaced or cased', () => {
    expect(bankOfIban('HR1210010051863000160')).toBe('Hrvatska narodna banka')
    expect(bankOfIban('hr12 1001 0051 8630 0016 0')).toBe('Hrvatska narodna banka')
  })

  it('is none for a bank code no Croatian bank has', () => {
    expect(bankOfIban('HR6212345670000000001')).toBeNull()
  })

  it("is none for another country's IBAN, even with a Croatian bank's code in its place", () => {
    expect(bankOfIban('SI5610010051863000160')).toBeNull()
  })

  it('is none until the IBAN holds the whole bank code', () => {
    expect(bankOfIban('HR121001005')).toBe('Hrvatska narodna banka')
    expect(bankOfIban('HR12100100')).toBeNull()
    expect(bankOfIban('')).toBeNull()
  })

  it('was checked against HNB within the last year', () => {
    const daysSinceCheck = (Date.now() - Date.parse(BANK_CODES_CHECKED_ON)) / DAY_MS
    expect(
      daysSinceCheck,
      `The bank code table in src/shared/text/ibanBank.ts was last checked on ${BANK_CODES_CHECKED_ON}. Recheck it against HNB's list of leading numbers (https://www.hnb.hr/temeljne-funkcije/platni-promet/vodeci-brojevi-pruzatelja-platnih-usluga), then set BANK_CODES_CHECKED_ON to today.`,
    ).toBeLessThanOrEqual(365)
  })
})
