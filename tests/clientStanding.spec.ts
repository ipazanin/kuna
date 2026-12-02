import { describe, expect, it } from 'vitest'

import { clientStanding } from '../src/apps/company/invoicing/domain/clientStanding'
import { BUCKET_COLOUR } from '../src/apps/company/workbook/domain/categoryColour'
import { NO_CLIENT_INVOICING } from '../src/apps/company/workbook/domain/workbook'
import type { Category, Client } from '../src/apps/company/workbook/domain/workbook'
import { invoiceOf, planRow } from './fixtures/billingPlan'
import { emptyCompany } from './fixtures/emptyCompany'
import { civil, euros, ledger } from './fixtures/ledger'

const NORTH = 'XX00FAKE0000000000000101'
const SOUTH = 'XX00FAKE0000000000000201'

const CLIENTS: readonly Client[] = [
  { slug: 'north', name: 'North Ltd', ibans: [NORTH], invoicing: NO_CLIENT_INVOICING },
  { slug: 'south', name: 'South GmbH', ibans: [SOUTH], invoicing: NO_CLIENT_INVOICING },
]
const CATEGORIES: readonly Category[] = [{ slug: 'fees', family: 'income', bucket: 'income', colour: BUCKET_COLOUR, roles: ['revenue'], vat: 'none', ownerShare: null }]

const books = emptyCompany({
  clients: CLIENTS,
  categories: CATEGORIES,
  transactions: ledger([
    { date: '2026-02-10', amount: 1000, category: 'fees', iban: NORTH, counterparty: 'North' },
    { date: '2026-03-20', amount: 500, category: 'fees', iban: SOUTH, counterparty: 'South' },
    { date: '2026-04-30', amount: 200, category: 'fees', iban: NORTH, counterparty: 'North' },
  ]),
  invoices: [invoiceOf('1-1-26', 1000, '2026-01-31'), invoiceOf('2-1-26', 1000, '2026-02-28'), invoiceOf('3-1-26', 500, '2026-02-28', 'south')],
  billingPlan: [planRow('Fee', '2026-01-31', 1000), planRow('Fee', '2026-02-28', 1000), planRow('Fee', '2026-03-31', 1000), planRow('Fee', '2026-04-30', 1000)],
})

describe('clientStanding', () => {
  it("counts only the client's own invoices, payments and open plan months", () => {
    const north = clientStanding(books, 'north')

    expect(north?.receivables.invoices.map((matched) => matched.invoice.number)).toEqual(['1-1-26', '2-1-26'])
    expect(north?.receivables.payments).toHaveLength(2)
    // Invoice 1 is paid in full on 10 Feb, 10 days after issue. The 200 of 30 Apr goes towards invoice 2, which still owes 800
    // and, with no due date, is late from its issue day.
    expect(north?.owed).toEqual({ outstanding: euros(800), overdue: euros(800), openCount: 1, overdueCount: 1 })
    expect(north?.paid).toEqual({ days: [10], median: 10, mean: 10 })
    expect(north?.asOf).toBe(civil('2026-04-30'))
    expect(north?.planned).toBe(true)
    expect(north?.toInvoice.map((expected) => [expected.month, expected.amount])).toEqual([
      ['2026-03', euros(1000)],
      ['2026-04', euros(1000)],
    ])
  })

  it('says a client the plan never names has nothing planned', () => {
    const south = clientStanding(books, 'south')

    expect(south?.planned).toBe(false)
    expect(south?.toInvoice).toEqual([])
    expect(south?.owed?.outstanding).toBe(euros(0))
  })

  it('finds no client the clients tab and the invoices never name', () => {
    expect(clientStanding(books, 'west')).toBeNull()
  })

  it('counts nothing owed on books with no booking yet', () => {
    const standing = clientStanding(emptyCompany({ clients: CLIENTS }), 'north')

    expect(standing?.asOf).toBeNull()
    expect(standing?.owed).toBeNull()
  })
})
