import { describe, expect, it } from 'vitest'

import { DEFAULT_FILTERS } from '../src/apps/company/filters/domain/filterState'
import type { FilterState } from '../src/apps/company/filters/domain/filterState'
import { filterTransactions, scopeTransactions, wholeRowLabels } from '../src/apps/company/transactions/domain/filterTransactions'
import type { ItemLabels } from '../src/apps/company/transactions/domain/filterTransactions'
import { ITEM_RECORDS, LABEL_RECORDS } from '../src/apps/company/workbook/domain/coreKinds'
import { wholeItemId } from '../src/apps/company/workbook/domain/splits'
import { recordIdOf } from '../src/shared/storage/domain/recordId'
import { PLAIN_READING, counterpartyReading, euros, ledger, mergedCounterparty, windowOf } from './fixtures/ledger'

/** No item carries a label in these books. */
const NO_LABELS: ItemLabels = new Map()

const window = windowOf('2026-06-03', '2026-10-05')

const rows = ledger([
  { date: '2026-06-03', amount: 7200, category: 'revenue', counterparty: 'Northwind Ltd', iban: 'XX00FAKE0010' },
  { date: '2026-07-12', amount: -1100, category: 'salary-net', counterparty: 'Alex Example', iban: 'XX00FAKE0020' },
  { date: '2026-08-09', amount: -70, category: 'travel', counterparty: 'BISTRO HARBOUR · lunch', description: 'Ručak s klijentom' },
  { date: '2026-09-20', amount: -150, category: 'accounting', account: 'legacy', counterparty: 'Brightdesk', iban: 'XX00FAKE0040', flaggedBy: 'ai' },
  { date: '2026-10-05', amount: -6.4, category: 'mystery', counterparty: 'SNACK KIOSK' },
])

function amountsFor(filters: Partial<FilterState>): number[] {
  return filterTransactions(rows, { ...DEFAULT_FILTERS, period: { preset: 'all' }, ...filters }, NO_LABELS, PLAIN_READING, window).map((row) => row.amount)
}

describe('filterTransactions', () => {
  it('applies the period, against the whole ledger’s window', () => {
    expect(amountsFor({ period: { preset: 'l3' } })).toEqual([euros(-6.4), euros(-150), euros(-70)])
    expect(amountsFor({ period: { preset: 'all' } })).toHaveLength(5)
  })

  it('narrows by account, bucket, family and category', () => {
    expect(amountsFor({ accounts: ['legacy'] })).toEqual([euros(-150)])
    expect(amountsFor({ buckets: ['owner-pay', 'unclassified'] })).toEqual([euros(-6.4), euros(-1100)])
    expect(amountsFor({ families: ['income'] })).toEqual([euros(7200)])
    expect(amountsFor({ categories: ['travel', 'accounting'] })).toEqual([euros(-150), euros(-70)])
  })

  it('narrows by counterparty key, IBAN first, else the folded name before the description mark', () => {
    expect(amountsFor({ counterparties: ['iban:XX00FAKE0020'] })).toEqual([euros(-1100)])
    expect(amountsFor({ counterparties: ['name:BISTRO HARBOUR'] })).toEqual([euros(-70)])
  })

  it('matches text with accents and case folded away', () => {
    expect(amountsFor({ text: 'rucak' })).toEqual([euros(-70)])
    expect(amountsFor({ text: 'northwind' })).toEqual([euros(7200)])
  })

  it('bounds the signed amount at both ends, ends included', () => {
    expect(amountsFor({ amount: { min: euros(-150), max: euros(-6.4) } })).toEqual([euros(-6.4), euros(-150), euros(-70)])
    expect(amountsFor({ amount: { min: euros(0.01), max: null } })).toEqual([euros(7200)])
  })

  it('keeps the rows no rule settled and the unclassified ones when asked for the review queue', () => {
    expect(amountsFor({ needsReview: true })).toEqual([euros(-6.4), euros(-150)])
  })

  it('scopes without the period, for screens that apply their own', () => {
    expect(scopeTransactions(rows, { ...DEFAULT_FILTERS, period: { preset: 'l3' }, accounts: ['main'] }, NO_LABELS, PLAIN_READING)).toHaveLength(4)
  })

  it('keeps the card purchases of the merchant picked, not every purchase the bank settled', () => {
    const settlement = 'XX00FAKE0003'
    const cards = ledger([
      { date: '2026-08-10', amount: -40, counterparty: 'Example Bank d.d. · TRAM TICKETS,EXAMPLE.ORG', iban: settlement, category: 'travel' },
      { date: '2026-09-12', amount: -30, counterparty: 'Example Bank d.d. · BAKERY ROW,EXAMPLE CITY', iban: settlement, category: 'equipment' },
    ])

    const picked = scopeTransactions(cards, { ...DEFAULT_FILTERS, counterparties: ['name:BAKERY ROW,EXAMPLE CITY'] }, NO_LABELS, counterpartyReading([settlement]))

    expect(picked.map((row) => row.amount)).toEqual([euros(-30)])
  })

  it('keeps every row of a merged counterparty when one of its IBANs is picked, as a client drill picks it', () => {
    const settlement = 'XX00FAKE0003'
    const supplier = ledger([
      { date: '2026-08-10', amount: -40, counterparty: 'Example Bank d.d. · SHOP NAME 1234 ZAGREB', iban: settlement, category: 'equipment' },
      { date: '2026-08-12', amount: -25, counterparty: 'Example Bank d.d. · SHOP NAME D.O.O.', iban: settlement, category: 'equipment' },
      { date: '2026-08-20', amount: -300, counterparty: 'Shop Name d.o.o.', iban: 'HR6212345670000000001', category: 'equipment' },
      { date: '2026-08-21', amount: -9, counterparty: 'Example Bank d.d. · OTHER SHOP', iban: settlement, category: 'equipment' },
    ])
    const merged = mergedCounterparty('shop-name', ['Shop Name', 'SHOP NAME 1234 ZAGREB', 'SHOP NAME D.O.O.'], ['HR6212345670000000001'])

    const picked = scopeTransactions(supplier, { ...DEFAULT_FILTERS, counterparties: ['iban:HR62 1234 5670 0000 0000 1'] }, NO_LABELS, counterpartyReading([settlement], [merged]))

    expect(picked.map((row) => row.amount)).toEqual([euros(-300), euros(-25), euros(-40)])
  })

  it('keeps a row a part of which carries a label picked, and a split row as the bank booked it by any label of its parts', () => {
    const berlin = recordIdOf(LABEL_RECORDS, 'berlin')
    const office = recordIdOf(LABEL_RECORDS, 'office')
    const [first, second] = rows
    const labelled: ItemLabels = new Map([[wholeItemId(second!), [berlin]]])
    expect(scopeTransactions(rows, { ...DEFAULT_FILTERS, labels: [berlin, office] }, labelled, PLAIN_READING)).toEqual([second])
    expect(scopeTransactions(rows, { ...DEFAULT_FILTERS, labels: [office] }, labelled, PLAIN_READING)).toEqual([])

    const part = recordIdOf(ITEM_RECORDS, 'part-1')
    const split = { row: first!, parts: [{ id: part, amount: first!.amount, category: 'revenue', family: 'income', bucket: 'income' as const, note: '', ownerShare: null }] }
    const wholes = wholeRowLabels(new Map([[part, [office]]]), [split])
    expect(scopeTransactions(rows, { ...DEFAULT_FILTERS, labels: [office] }, wholes, PLAIN_READING)).toEqual([first])
  })
})
