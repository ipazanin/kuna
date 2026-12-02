import { describe, expect, it } from 'vitest'

import { counterpartyFigures } from '../src/apps/company/counterparties/domain/counterpartyFigures'
import { PACK_CATEGORIES } from './fixtures/hrDooCategories'
import { euros, ledger } from './fixtures/ledger'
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
    const figures = counterpartyFigures(rows, rows, 'iban:XX00FAKE0001')

    expect(figures).toMatchObject({
      name: 'ZUTA TISKARA',
      iban: 'XX00FAKE0001',
      moneyIn: euros(50),
      moneyOut: euros(300),
      rowCount: 3,
      firstDay: '2026-07-03',
      lastDay: '2026-08-20',
    })
    expect(figures?.months).toEqual([
      { month: '2026-08', moneyIn: euros(50), moneyOut: euros(200) },
      { month: '2026-07', moneyIn: euros(0), moneyOut: euros(100) },
    ])
  })

  it('finds a counterparty with no IBAN by its folded name', () => {
    expect(counterpartyFigures(rows, rows, 'name:MODEL API')).toMatchObject({ name: 'Model API', iban: '', moneyOut: euros(30), rowCount: 1 })
  })

  it('files a split row under each category its parts take, counting the row once in each', () => {
    const split = withSplit(
      rows,
      { date: '2026-08-03', amount: -200 },
      [
        [-150, 'office-supplies'],
        [-50, 'travel'],
      ],
      PACK_CATEGORIES,
    )

    expect(counterpartyFigures(rows, split, 'iban:XX00FAKE0001')?.categories).toEqual([
      { category: 'office-supplies', amount: euros(-200), rowCount: 3 },
      { category: 'travel', amount: euros(-50), rowCount: 1 },
    ])
  })

  it('has no figures for a counterparty no row names', () => {
    expect(counterpartyFigures(rows, rows, 'iban:XX00FAKE9999')).toBeNull()
  })
})
