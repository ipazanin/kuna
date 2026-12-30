import { describe, expect, it } from 'vitest'

import { counterpartyFigures } from '../src/apps/company/counterparties/domain/counterpartyFigures'
import { PACK_CATEGORIES } from './fixtures/hrDooCategories'
import { PLAIN_READING, counterpartyReading, euros, ledger, mergedCounterparty } from './fixtures/ledger'
import { withSplit } from './fixtures/splits'

describe('counterpartyFigures', () => {
  const rows = ledger([
    { date: '2026-07-03', amount: -100, counterparty: 'Žuta Tiskara d.o.o.', iban: 'XX00FAKE0001', category: 'office-supplies' },
    { date: '2026-08-03', amount: -200, counterparty: 'ZUTA TISKARA', iban: 'XX00FAKE0001', category: 'office-supplies' },
    { date: '2026-08-20', amount: 50, counterparty: 'ZUTA TISKARA', iban: 'XX00FAKE0001', category: 'office-supplies' },
    { date: '2026-08-05', amount: -1500, counterparty: 'Alex Example', iban: 'XX00FAKE0020', category: 'salary-net' },
    { date: '2026-09-09', amount: -30, counterparty: 'Model API · plan', category: 'ai-services' },
  ])

  it('adds up what came in and went out over every month, newest month first, named by its most used spelling', () => {
    const figures = counterpartyFigures(rows, rows, 'iban:XX00FAKE0001', PLAIN_READING)

    expect(figures).toMatchObject({
      name: 'ZUTA TISKARA',
      ibans: ['XX00FAKE0001'],
      moneyIn: euros(50),
      moneyOut: euros(300),
      firstDay: '2026-07-03',
      lastDay: '2026-08-20',
    })
    expect(figures?.rows.map((row) => row.date)).toEqual(['2026-08-20', '2026-08-03', '2026-07-03'])
    expect(figures?.months).toEqual([
      { month: '2026-08', moneyIn: euros(50), moneyOut: euros(200) },
      { month: '2026-07', moneyIn: euros(0), moneyOut: euros(100) },
    ])
  })

  it('finds a counterparty with no IBAN by its folded name', () => {
    expect(counterpartyFigures(rows, rows, 'name:MODEL API', PLAIN_READING)).toMatchObject({
      name: 'Model API',
      ibans: [],
      moneyOut: euros(30),
      rows: rows.filter((row) => row.counterparty === 'Model API · plan'),
    })
  })

  it('finds a card merchant by its folded name, apart from the bank that settled its purchases', () => {
    const settlement = 'XX00FAKE0003'
    const cards = ledger([
      { date: '2026-08-10', amount: -40, counterparty: 'Example Bank d.d. · TRAM TICKETS,EXAMPLE.ORG', iban: settlement, category: 'travel' },
      { date: '2026-09-12', amount: -30, counterparty: 'Example Bank d.d. · BAKERY ROW,EXAMPLE CITY', iban: settlement, category: 'equipment' },
    ])
    const cardAccounts = counterpartyReading([settlement])

    expect(counterpartyFigures(cards, cards, 'name:TRAM TICKETS,EXAMPLE.ORG', cardAccounts)).toMatchObject({
      name: 'TRAM TICKETS,EXAMPLE.ORG',
      ibans: [],
      moneyOut: euros(40),
      rows: cards.filter((row) => row.category === 'travel'),
    })
    expect(counterpartyFigures(cards, cards, `iban:${settlement}`, cardAccounts)).toBeNull()
  })

  it('counts every spelling and IBAN of a merged counterparty under its name, from a link to any of them', () => {
    const settlement = 'XX00FAKE0003'
    const supplier = ledger([
      { date: '2026-08-10', amount: -40, counterparty: 'Example Bank d.d. · SHOP NAME 1234 ZAGREB', iban: settlement, category: 'equipment' },
      { date: '2026-08-12', amount: -25, counterparty: 'Example Bank d.d. · SHOP NAME D.O.O.', iban: settlement, category: 'equipment' },
      { date: '2026-09-20', amount: -300, counterparty: 'Shop Name d.o.o.', iban: 'HR6212345670000000001', category: 'equipment' },
    ])
    const merged = mergedCounterparty('shop-name', ['Shop Name', 'SHOP NAME 1234 ZAGREB', 'SHOP NAME D.O.O.'], ['HR6212345670000000001', 'HR3512345670000000002'])
    const reading = counterpartyReading([settlement], [merged])

    for (const key of [merged.id, 'name:SHOP NAME D.O.O.', 'iban:HR6212345670000000001']) {
      expect(counterpartyFigures(supplier, supplier, key, reading), key).toMatchObject({
        name: 'Shop Name',
        ibans: ['HR6212345670000000001', 'HR3512345670000000002'],
        moneyOut: euros(365),
        rows: supplier,
        firstDay: '2026-08-10',
        lastDay: '2026-09-20',
      })
    }
  })

  it('files a split row under each category its parts take, counting the row once in each, and lists each part as a row', () => {
    const split = withSplit(
      rows,
      { date: '2026-08-03', amount: -200 },
      [
        [-150, 'office-supplies'],
        [-50, 'travel'],
      ],
      PACK_CATEGORIES,
    )
    const figures = counterpartyFigures(rows, split, 'iban:XX00FAKE0001', PLAIN_READING)

    expect(figures?.categories).toEqual([
      { category: 'office-supplies', amount: euros(-200), rowCount: 3 },
      { category: 'travel', amount: euros(-50), rowCount: 1 },
    ])
    expect(figures?.rows.map((row) => [row.date, row.amount])).toEqual([
      ['2026-08-20', euros(50)],
      ['2026-08-03', euros(-150)],
      ['2026-08-03', euros(-50)],
      ['2026-07-03', euros(-100)],
    ])
  })

  it('has no figures for a counterparty no row names', () => {
    expect(counterpartyFigures(rows, rows, 'iban:XX00FAKE9999', PLAIN_READING)).toBeNull()
  })
})
