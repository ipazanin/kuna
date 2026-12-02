import { describe, expect, it } from 'vitest'

import { employeeStanding } from '../src/apps/company/packs/hr-doo/domain/employees/employeeStanding'
import { salaryReconciliation } from '../src/apps/company/packs/hr-doo/domain/salaries/salaryReconciliation'
import { BUCKET_COLOUR } from '../src/apps/company/workbook/domain/categoryColour'
import type { Category } from '../src/apps/company/workbook/domain/workbook'
import { NO_RATES } from '../src/shared/money/rateBook'
import { director } from './fixtures/employees'
import { STUDIO_ADVANCES, exampleStudio } from './fixtures/exampleStudio'
import { withPackBuckets } from './fixtures/hrDooCategories'
import { ledger } from './fixtures/ledger'

const ANA_ACCOUNT = 'XX00FAKE0000000000000101'
const DORA_ACCOUNT = 'XX00FAKE0000000000000105'

const CATEGORIES: readonly Category[] = [
  { slug: 'salary-net', family: 'owner-pay', bucket: 'owner-pay', colour: BUCKET_COLOUR, roles: ['salary', 'arrears'], vat: 'none', ownerShare: null },
  { slug: 'office', family: 'operating', bucket: 'operating', colour: BUCKET_COLOUR, roles: [], vat: 'none', ownerShare: null },
]

const ana = director({ employee: 'ana', name: 'Ana Primjer', iban: ANA_ACCOUNT, director: false, agreed_gross: '1800' })
const dora = director({ iban: DORA_ACCOUNT })

const books = exampleStudio({
  categories: CATEGORIES,
  transactions: withPackBuckets(
    ledger([
      { date: '2026-03-10', amount: -1300, category: 'salary-net', iban: ANA_ACCOUNT, counterparty: 'Ana Primjer' },
      { date: '2026-03-10', amount: -900, category: 'salary-net', iban: DORA_ACCOUNT, counterparty: 'Dora Example' },
      { date: '2026-04-10', amount: -1300, category: 'salary-net', iban: ANA_ACCOUNT, counterparty: 'Ana Primjer' },
      { date: '2026-04-20', amount: -80, category: 'office', iban: 'XX00FAKE0000000000000900', counterparty: 'Paper shop' },
    ]),
    CATEGORIES,
  ),
  employees: [ana, dora],
  director: dora,
})
const reconciliation = salaryReconciliation(books, NO_RATES)

describe('employeeStanding', () => {
  it('finds no employee the employees tab does not keep', () => {
    expect(employeeStanding(books, reconciliation, 'nobody')).toBeNull()
  })

  it("lists an employee's paydays and the bank rows to their accounts, newest first, and no one else's", () => {
    const standing = employeeStanding(books, reconciliation, 'ana')

    expect(standing?.pay.map((entry) => entry.payday)).toEqual(['2026-04', '2026-03'])
    expect(standing?.pay.map((entry) => entry.unpaid)).toEqual([true, false])
    expect(standing?.payments.map((row) => row.date)).toEqual(['2026-04-10', '2026-03-10'])
    expect(standing?.advances).toEqual([])
    expect(standing?.trips).toEqual([])
  })

  it('gives the costs the owner paid privately to the director alone', () => {
    expect(employeeStanding(books, reconciliation, 'dora')?.advances).toEqual(STUDIO_ADVANCES)
    expect(employeeStanding(books, reconciliation, 'dora')?.payments.map((row) => row.date)).toEqual(['2026-03-10'])
  })
})
