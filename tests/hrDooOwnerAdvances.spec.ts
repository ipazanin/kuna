import { describe, expect, it } from 'vitest'

import { netOwed, ownerAdvances, unaccountedCost, unaccountedInView } from '../src/apps/company/packs/hr-doo/domain/ownerAdvances'
import { ownerLoans } from '../src/apps/company/packs/hr-doo/domain/ownerLoans'
import { ownerRecordsOfRow } from '../src/apps/company/packs/hr-doo/domain/ownerBankRows'
import { bucketTotals } from '../src/apps/company/workbook/domain/bucketTotals'
import { bookingOfAdvance } from '../src/apps/company/workbook/domain/workbook'
import type { OwnerAdvance } from '../src/apps/company/workbook/domain/workbook'
import { categoryTotals } from '../src/apps/company/spending/domain/categoryTotals'
import { monthlyProfitAndLoss } from '../src/apps/company/trends/domain/monthlyProfitAndLoss'
import { DEFAULT_FILTERS, EVERY_OWNER_ADVANCE } from '../src/apps/company/filters/domain/filterState'
import type { FilterState } from '../src/apps/company/filters/domain/filterState'
import { advanceDrill } from '../src/apps/company/filters/domain/drillTarget'
import { advancesLeftOutByBankFilters, scopeOwnerAdvances, scopeTransactions } from '../src/apps/company/transactions/domain/filterTransactions'
import type { ItemLabels } from '../src/apps/company/transactions/domain/filterTransactions'
import { exampleStudio } from './fixtures/exampleStudio'
import { PACK_CATEGORIES, withPackBuckets } from './fixtures/hrDooCategories'
import { NO_CARD_SETTLEMENT, civil, euros, ledger, windowOf } from './fixtures/ledger'
import type { RowSpec } from './fixtures/ledger'
import { withSplit } from './fixtures/splits'
import { LABEL_RECORDS } from '../src/apps/company/workbook/domain/coreKinds'
import { recordIdOf } from '../src/shared/storage/domain/recordId'
import { OWNER_ADVANCE_RECORDS } from '../src/apps/company/packs/hr-doo/domain/hrDooKinds'
import { itemIdOfRow } from '../src/apps/company/workbook/domain/splits'
import { BUCKET_COLOUR } from '../src/apps/company/workbook/domain/categoryColour'

/** No item carries a label in these books. */
const NO_LABELS: ItemLabels = new Map()

let nextRow = 1

function advance(date: string, amount: number, category = 'travel', description = 'Paid privately'): OwnerAdvance {
  nextRow += 1
  const defined = PACK_CATEGORIES.find((candidate) => candidate.slug === category)!
  return { date: civil(date), amount: euros(amount), description, category, family: defined.family, bucket: defined.bucket, ownerShare: null, id: recordIdOf(OWNER_ADVANCE_RECORDS, `row-${nextRow}`) }
}

function rows(specs: readonly RowSpec[]) {
  return withPackBuckets(ledger(specs))
}

describe('owner advances', () => {
  it('repays advances oldest first from reimbursements to the owner, carrying one on into the next advance', () => {
    const book = ownerAdvances(
      [advance('2026-03-01', 50), advance('2026-01-10', 200), advance('2026-02-01', 100)],
      rows([
        { date: '2026-02-15', amount: -250, category: 'reimbursement-to-owner' },
        { date: '2026-03-20', amount: 30, category: 'reimbursement-from-owner' },
      ]),
      PACK_CATEGORIES,
      undefined,
    )

    expect(book.advances.map((line) => [line.advance.date, line.remaining, line.status, line.repaidOn])).toEqual([
      [civil('2026-01-10'), euros(0), 'repaid', civil('2026-02-15')],
      [civil('2026-02-01'), euros(50), 'open', null],
      [civil('2026-03-01'), euros(50), 'open', null],
    ])
    expect(book.advances[1]?.repayments.map((share) => share.applied)).toEqual([euros(50)])
    expect([book.advanced.amount, book.reimbursed.amount, book.outstanding.amount, book.openCount]).toEqual([euros(350), euros(250), euros(100), 2])
  })

  it('in books that keep items, pays an advance back by the items it names, and leaves each other payment less a same-day return unaccounted', () => {
    const paid = advance('2026-01-10', 80)
    const open = advance('2026-01-12', 40)
    const ledgerRows = rows([
      { date: '2026-02-15', amount: -80, category: 'reimbursement-to-owner' },
      { date: '2026-02-20', amount: -50, category: 'reimbursement-to-owner' },
      { date: '2026-02-20', amount: 20, category: 'reimbursement-from-owner' },
    ])
    const repaidBy = new Map([
      [paid.id, [itemIdOfRow(ledgerRows.find((row) => row.amount === euros(-80))!)]],
      [open.id, []],
    ])

    const book = ownerAdvances([paid, open], ledgerRows, PACK_CATEGORIES, repaidBy)

    expect(book.advances.map((line) => [line.status, line.remaining, line.repayments.map((share) => share.applied)])).toEqual([
      ['repaid', euros(0), [euros(80)]],
      ['open', euros(40), []],
    ])
    expect(book.unaccounted.map((line) => [line.payment.date, line.amount])).toEqual([[civil('2026-02-20'), euros(30)]])
    expect([book.reimbursed.amount, book.outstanding.amount]).toEqual([euros(110), euros(10)])
  })

  it('states a reimbursement no advance accounts for in the balance, signed', () => {
    const book = ownerAdvances([advance('2026-01-10', 80)], rows([{ date: '2026-02-15', amount: -200, category: 'reimbursement-to-owner' }]), PACK_CATEGORIES, undefined)

    expect(book.advances[0]?.status).toBe('repaid')
    expect(book.outstanding.amount).toBe(euros(-120))
  })

  it('lists what a reimbursement pays beyond every cost on file, which net owed counts as paid to the owner until the cost is added', () => {
    const ledgerRows = rows([
      { date: '2026-01-05', amount: -1000, category: 'owner-loan-out' },
      { date: '2026-02-15', amount: -100, category: 'reimbursement-to-owner' },
      { date: '2026-03-28', amount: -45, category: 'reimbursement-to-owner', description: 'Refund of a parking fee' },
    ])
    const advances = [advance('2026-01-20', 80)]
    const book = ownerAdvances(advances, ledgerRows, PACK_CATEGORIES, undefined)

    expect(book.unaccounted.map((line) => [line.payment.date, line.payment.amount, line.amount])).toEqual([
      [civil('2026-02-15'), euros(-100), euros(20)],
      [civil('2026-03-28'), euros(-45), euros(45)],
    ])
    expect(book.unaccountedTotal).toBe(euros(65))
    expect(netOwed(ownerLoans(ledgerRows, PACK_CATEGORIES), book, PACK_CATEGORIES).amount).toBe(euros(1065))

    // The costs the two payments repaid, added as the screen prefills them, settle the list and take net owed back to the loan.
    const settledAdvances = [...advances, advance('2026-02-14', 20), advance('2026-03-27', 45)]
    const settled = ownerAdvances(settledAdvances, ledgerRows, PACK_CATEGORIES, undefined)
    expect(settled.unaccounted).toEqual([])
    expect(netOwed(ownerLoans(ledgerRows, PACK_CATEGORIES), settled, PACK_CATEGORIES).amount).toBe(euros(1000))
  })

  it('starts the cost of an unaccounted reimbursement the day before the payment, for what no cost accounts for, paid back by the payment', () => {
    const ledgerRows = rows([{ date: '2026-02-15', amount: -100, category: 'reimbursement-to-owner', description: 'Refund of a parking fee' }])
    const line = ownerAdvances([advance('2026-01-20', 80)], ledgerRows, PACK_CATEGORIES, undefined).unaccounted[0]!

    expect(unaccountedCost(line)).toEqual({ date: civil('2026-02-14'), amount: euros(20), description: 'Refund of a parking fee', paidBackBy: itemIdOfRow(ledgerRows[0]!) })
  })

  it('matches every cost on file before a filter picks the unaccounted payments in view, so an account filter does not list covered payments', () => {
    const ledgerRows = rows([
      { date: '2026-02-15', amount: -100, category: 'reimbursement-to-owner', account: 'erste' },
      { date: '2026-03-28', amount: -45, category: 'reimbursement-to-owner', account: 'otp' },
    ])
    const booked = exampleStudio({ ownerAdvances: [advance('2026-01-20', 100)], transactions: ledgerRows, categories: PACK_CATEGORIES })
    const inView = (filters: FilterState) => unaccountedInView(booked, filters).map((line) => line.payment.date)

    expect(inView(DEFAULT_FILTERS)).toEqual([civil('2026-03-28')])
    expect(inView({ ...DEFAULT_FILTERS, accounts: ['erste', 'otp'] })).toEqual([civil('2026-03-28')])
    expect(inView({ ...DEFAULT_FILTERS, accounts: ['erste'] })).toEqual([])
  })

  it('names each unaccounted reimbursement by its own row', () => {
    const ledgerRows = rows([
      { date: '2026-02-15', amount: -100, category: 'reimbursement-to-owner' },
      { date: '2026-02-16', amount: -100, category: 'reimbursement-to-owner' },
    ])
    const book = ownerAdvances([advance('2026-01-20', 100)], ledgerRows, PACK_CATEGORIES, undefined)

    expect(book.unaccounted.map((line) => line.payment.date)).toEqual([civil('2026-02-16')])
  })

  it('reads a payment to the owner on a day the owner paid in as returning that payment first, so only the rest repays costs or counts as reimbursed', () => {
    const ledgerRows = rows([
      { date: '2026-02-10', amount: 30, category: 'reimbursement-from-owner' },
      { date: '2026-02-10', amount: -50, category: 'reimbursement-to-owner' },
      { date: '2026-03-01', amount: -80, category: 'reimbursement-to-owner' },
    ])
    const book = ownerAdvances([advance('2026-01-20', 100)], ledgerRows, PACK_CATEGORIES, undefined)

    expect(book.advances[0]?.repayments.map((share) => [share.repaidOn, share.applied])).toEqual([
      [civil('2026-02-10'), euros(20)],
      [civil('2026-03-01'), euros(80)],
    ])
    expect(book.unaccounted).toEqual([])
    expect([book.reimbursed.amount, book.outstanding.amount]).toEqual([euros(100), euros(0)])
  })

  it('lets a reimbursement repay the fewest costs it equals exactly before the oldest open ones', () => {
    // One payment repaid the flights and the client lunch, a later one the notary, the court fee and the tolls.
    const book = ownerAdvances(
      [
        advance('2025-06-14', 20, 'travel', 'Notary'),
        advance('2025-06-14', 4, 'travel', 'Court fee'),
        advance('2025-06-16', 150, 'travel', 'Flights'),
        advance('2025-06-19', 45, 'travel', 'Tolls'),
        advance('2025-06-20', 100, 'travel', 'Client lunch'),
      ],
      rows([
        { date: '2025-07-10', amount: -250, category: 'reimbursement-to-owner' },
        { date: '2025-12-09', amount: -69, category: 'reimbursement-to-owner' },
      ]),
      PACK_CATEGORIES,
      undefined,
    )

    expect(book.advances.map((line) => [line.advance.description, line.repaidOn])).toEqual([
      ['Court fee', civil('2025-12-09')],
      ['Notary', civil('2025-12-09')],
      ['Flights', civil('2025-07-10')],
      ['Tolls', civil('2025-12-09')],
      ['Client lunch', civil('2025-07-10')],
    ])
    expect(book.unaccounted).toEqual([])
  })

  it('nets the loans and the private costs the owner repaid against the advances the company owes, as one signed balance', () => {
    const ledgerRows = rows([
      { date: '2026-01-05', amount: -1000, category: 'owner-loan-out' },
      { date: '2026-02-05', amount: 400, category: 'owner-loan-repaid' },
      { date: '2026-02-15', amount: -100, category: 'reimbursement-to-owner' },
      { date: '2026-02-20', amount: 30, category: 'reimbursement-from-owner' },
    ])
    const loans = ownerLoans(ledgerRows, PACK_CATEGORIES)
    const advances = ownerAdvances([advance('2026-01-20', 250), advance('2026-03-01', 500)], ledgerRows, PACK_CATEGORIES, undefined)
    const owed = netOwed(loans, advances, PACK_CATEGORIES)

    // The owner owes 600 on the loan less the 30 paid back on a reimbursement category, and the company owes 650 of the 750 advanced.
    expect(owed).toMatchObject({ amount: euros(-80), loanBalance: euros(570), advancesOutstanding: euros(650) })
  })

  describe('the owner’s part of a split company payment', () => {
    // The company paid an order of 52.30, 12.80 of it private, split on the splits tab. The owner
    // paid back twice the part by mistake and the company returned the extra 12.80.
    const categories = [
      ...PACK_CATEGORIES,
      { slug: 'private-cost-for-owner', family: 'owner', bucket: 'owner-pay' as const, colour: BUCKET_COLOUR, roles: ['owner-loan-out'], vat: 'none' as const, ownerShare: null },
    ]
    const ledgerRows = withSplit(
      withPackBuckets(
        ledger([
          { date: '2025-03-14', amount: -52.3, category: 'office-supplies' },
          { date: '2025-04-02', amount: 25.6, category: 'reimbursement-from-owner' },
          { date: '2025-04-02', amount: -12.8, category: 'reimbursement-to-owner' },
        ]),
        categories,
      ),
      { date: '2025-03-14', amount: -52.3 },
      [
        [-39.5, 'office-supplies'],
        [-12.8, 'private-cost-for-owner', 'Private part of the online order'],
      ],
      categories,
    )

    it('counts as lent to the owner, so the order, the repayment and the return net to nothing owed in either part', () => {
      const book = ownerAdvances([], ledgerRows, categories, undefined)
      const loans = ownerLoans(ledgerRows, categories)

      expect([book.advanced.amount, book.reimbursed.amount, book.outstanding.amount, book.unaccounted]).toEqual([euros(0), euros(0), euros(0), []])
      // Lent 12.80 as the part and repaid 12.80, the 25.60 paid back less the 12.80 the company returned.
      expect(loans.loans.map((loan) => [loan.lentOn, loan.amount, loan.status, loan.repaidOn])).toEqual([[civil('2025-03-14'), euros(12.8), 'repaid', civil('2025-04-02')]])
      expect(netOwed(loans, book, categories)).toMatchObject({ amount: euros(0), loanBalance: euros(0), advancesOutstanding: euros(0) })
    })

    it('adds nothing to net owed beside a cost the owner paid, which stays owed in full', () => {
      const advances = [advance('2025-02-01', 100, 'travel')]

      expect(netOwed(ownerLoans(ledgerRows, categories), ownerAdvances(advances, ledgerRows, categories, undefined), categories).amount).toBe(euros(-100))
    })

    it('leaves the company part in office supplies and counts the owner’s part in owner pay, on the day of the payment', () => {
      expect(bucketTotals(ledgerRows)).toMatchObject({ operating: euros(39.5), ownerPay: euros(12.8) })
      const window = windowOf('2025-03-01', '2025-04-30')
      expect(categoryTotals(ledgerRows, { preset: 'all' }, window).find((total) => total.category === 'office-supplies')?.amount.amount).toBe(euros(39.5))
      expect(monthlyProfitAndLoss(ledgerRows, window).map((month) => [month.month, month.lines.operating.amount, month.lines.ownerPay.amount])).toEqual([
        ['2025-03', euros(39.5), euros(12.8)],
        ['2025-04', euros(0), euros(0)],
      ])
    })

    it('drills to the part, apart from the costs the owner paid', () => {
      const advances = [advance('2025-02-01', 100, 'travel')]
      const book = ownerAdvances(advances, ledgerRows, categories, undefined)
      const part = ownerLoans(ledgerRows, categories).loans[0]!
      const listed = (filters: Partial<FilterState>) => {
        const applied = { ...DEFAULT_FILTERS, ...filters }
        return [
          ...scopeTransactions(ledgerRows, applied, NO_LABELS, NO_CARD_SETTLEMENT).map((row) => `${row.category} ${row.amount}`),
          ...scopeOwnerAdvances(advances, applied).map((line) => `advance ${line.date}`),
        ]
      }

      expect(listed(book.advanced.drill.filters)).toEqual(['advance 2025-02-01'])
      expect(listed(part.drill.filters)).toEqual([`private-cost-for-owner ${euros(-12.8)}`])
    })
  })

  it('drills every advance figure to rows Transactions lists, the advances among them', () => {
    const ledgerRows = rows([
      { date: '2026-01-05', amount: -1000, category: 'owner-loan-out' },
      { date: '2026-01-06', amount: -80, category: 'travel' },
      { date: '2026-02-15', amount: -100, category: 'reimbursement-to-owner' },
      { date: '2026-02-20', amount: 30, category: 'reimbursement-from-owner' },
    ])
    const advances = [advance('2026-01-20', 250), advance('2026-03-01', 80)]
    const book = ownerAdvances(advances, ledgerRows, PACK_CATEGORIES, undefined)
    const loans = ownerLoans(ledgerRows, PACK_CATEGORIES)
    const owed = netOwed(loans, book, PACK_CATEGORIES)
    const listed = (filters: Partial<FilterState>) => {
      const applied = { ...DEFAULT_FILTERS, ...filters }
      return [
        ...scopeTransactions(ledgerRows, applied, NO_LABELS, NO_CARD_SETTLEMENT).map((row) => `${row.category} ${row.amount}`),
        ...scopeOwnerAdvances(advances, applied).map((line) => `advance ${line.date}`),
      ]
    }

    expect(listed(book.advanced.drill.filters)).toEqual(['advance 2026-01-20', 'advance 2026-03-01'])
    expect(listed(book.outstanding.drill.filters)).toEqual([`reimbursement-to-owner ${euros(-100)}`, 'advance 2026-01-20', 'advance 2026-03-01'])
    expect(listed(advanceDrill(book.advances[1]!.advance).filters)).toEqual(['advance 2026-03-01'])
    expect(listed(loans.repaid.drill.filters)).toEqual([`reimbursement-from-owner ${euros(30)}`])
    expect(listed(owed.drill.filters)).toEqual([
      `reimbursement-from-owner ${euros(30)}`,
      `reimbursement-to-owner ${euros(-100)}`,
      `owner-loan-out ${euros(-1000)}`,
      'advance 2026-01-20',
      'advance 2026-03-01',
    ])
  })

  it('names the loan a bank row lends or repays and the costs of the owner it pays back, with what of the row goes to each', () => {
    const first = advance('2026-01-10', 200)
    const second = advance('2026-02-01', 100)
    const ledgerRows = rows([
      { date: '2026-01-10', amount: -1000, category: 'owner-loan-out' },
      { date: '2026-02-10', amount: 400, category: 'owner-loan-repaid' },
      { date: '2026-02-15', amount: -250, category: 'reimbursement-to-owner' },
    ])
    const books = { transactions: ledgerRows, categories: PACK_CATEGORIES, ownerAdvances: [first, second] }
    const recordsOf = (amount: number) =>
      ownerRecordsOfRow(
        books,
        ledgerRows.find((row) => row.amount === euros(amount))!,
      ).map((record) => [record.kind, record.kind === 'reimbursed' ? record.advance.id : record.loan.lentOn, record.amount])

    expect(recordsOf(-1000)).toEqual([['lent', civil('2026-01-10'), euros(1000)]])
    expect(recordsOf(400)).toEqual([['repaid', civil('2026-01-10'), euros(400)]])
    // 250 pays back the first cost's 200 in full and 50 of the second.
    expect(recordsOf(-250)).toEqual([
      ['reimbursed', first.id, euros(200)],
      ['reimbursed', second.id, euros(50)],
    ])
  })
})

describe('advances in profit and loss', () => {
  const ledgerRows = rows([
    { date: '2026-01-04', amount: 5000, category: 'revenue' },
    { date: '2026-01-10', amount: -300, category: 'accounting' },
    { date: '2026-02-11', amount: -120, category: 'reimbursement-to-owner' },
  ])
  const advances = [advance('2026-01-22', 120, 'travel'), advance('2026-02-03', 40, 'payroll-tax')]
  const bookings = [...ledgerRows, ...advances.map(bookingOfAdvance)]

  it('counts as a cost on its date, in its category, while the reimbursement stays financing', () => {
    expect(bucketTotals(bookings)).toMatchObject({ income: euros(5000), operating: euros(420), taxes: euros(40), net: euros(4540) })
    const window = windowOf('2026-01-04', '2026-03-02')
    expect(monthlyProfitAndLoss(bookings, window).map((month) => [month.month, month.lines.cost.amount])).toEqual([
      ['2026-01', euros(420)],
      ['2026-02', euros(40)],
      ['2026-03', euros(0)],
    ])
    expect(categoryTotals(bookings, { preset: 'all' }, window).find((total) => total.category === 'travel')?.amount.amount).toBe(euros(120))
  })

  it('follows the filters an advance can answer, and drops out of a filter on an account, a counterparty or review', () => {
    expect(scopeOwnerAdvances(advances, DEFAULT_FILTERS)).toHaveLength(2)
    expect(scopeOwnerAdvances(advances, { ...DEFAULT_FILTERS, buckets: ['taxes'] }).map((line) => line.category)).toEqual(['payroll-tax'])
    expect(scopeOwnerAdvances(advances, { ...DEFAULT_FILTERS, amount: { min: null, max: euros(-100) } }).map((line) => line.category)).toEqual(['travel'])
    expect(scopeOwnerAdvances(advances, { ...DEFAULT_FILTERS, text: 'privately' })).toHaveLength(2)
    expect(scopeOwnerAdvances(advances, { ...DEFAULT_FILTERS, accounts: ['main'] })).toEqual([])
    expect(scopeOwnerAdvances(advances, { ...DEFAULT_FILTERS, counterparties: ['name:SOMEBODY'] })).toEqual([])
    expect(scopeOwnerAdvances(advances, { ...DEFAULT_FILTERS, needsReview: true })).toEqual([])
    const berlin = recordIdOf(LABEL_RECORDS, 'berlin')
    const labelled = advances.map((line, at) => (at === 0 ? { ...line, labels: [berlin] } : line))
    expect(scopeOwnerAdvances(labelled, { ...DEFAULT_FILTERS, labels: [berlin] })).toEqual([labelled[0]])
    expect(scopeOwnerAdvances(advances, { ...DEFAULT_FILTERS, text: 'owner' })).toHaveLength(2)
    expect(scopeOwnerAdvances(advances, { ...DEFAULT_FILTERS, categories: ['accounting', EVERY_OWNER_ADVANCE] })).toHaveLength(2)
    expect(scopeTransactions(ledgerRows, { ...DEFAULT_FILTERS, categories: [EVERY_OWNER_ADVANCE] }, NO_LABELS, NO_CARD_SETTLEMENT)).toEqual([])
  })

  it('counts the advances in the period that only an account, counterparty or review filter leaves out', () => {
    const window = windowOf('2026-01-04', '2026-03-02')
    const all = { ...DEFAULT_FILTERS, period: { preset: 'all' as const } }

    expect(advancesLeftOutByBankFilters(advances, all, window)).toBe(0)
    expect(advancesLeftOutByBankFilters(advances, { ...all, accounts: ['main'] }, window)).toBe(2)
    expect(advancesLeftOutByBankFilters(advances, { ...all, labels: [recordIdOf(LABEL_RECORDS, 'berlin')] }, window)).toBe(0)
    expect(advancesLeftOutByBankFilters(advances, { ...all, accounts: ['main'], buckets: ['taxes'] }, window)).toBe(1)
    expect(advancesLeftOutByBankFilters(advances, { ...all, needsReview: true, period: { preset: 'custom', range: { from: civil('2026-02-01'), to: civil('2026-02-28') } } }, window)).toBe(1)
  })
})
