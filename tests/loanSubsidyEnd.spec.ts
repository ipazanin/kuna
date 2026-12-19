import { describe, expect, it } from 'vitest'

import { typedSubsidy } from '../src/apps/loans/bankLoans/domain/subsidyTexts'
import { subsidyRunsPastLoan } from '../src/apps/loans/workbook/domain/bankLoan'

describe('a subsidy against the end of its loan', () => {
  it.each([
    { firstInstalment: 1, instalments: 12, loanInstalments: 12, runsPast: false },
    { firstInstalment: 49, instalments: 12, loanInstalments: 60, runsPast: false },
    { firstInstalment: 50, instalments: 12, loanInstalments: 60, runsPast: true },
    { firstInstalment: 60, instalments: 1, loanInstalments: 60, runsPast: false },
    { firstInstalment: 61, instalments: 1, loanInstalments: 60, runsPast: true },
  ])('covering $instalments from instalment $firstInstalment of $loanInstalments runs past the loan: $runsPast', ({ firstInstalment, instalments, loanInstalments, runsPast }) => {
    expect(subsidyRunsPastLoan({ firstInstalment, instalments }, loanInstalments)).toBe(runsPast)
  })

  it('refuses the typed subsidy that runs one instalment past the loan, and keeps the one that ends on its last', () => {
    const texts = { monthly: '10.00', payer: 'APN', firstInstalment: '49', instalments: '12' }

    expect(typedSubsidy(texts, 60).faults.instalments).toBeNull()
    expect(typedSubsidy(texts, 60).subsidy).toMatchObject({ firstInstalment: 49, instalments: 12 })
    expect(typedSubsidy(texts, 59).faults.instalments).toBe('past-the-end')
    expect(typedSubsidy(texts, 59).subsidy).toBeNull()
  })
})
