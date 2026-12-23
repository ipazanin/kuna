import { describe, expect, it } from 'vitest'

import { counterpartyIdentity, counterpartyLabels, counterpartyName, ownCounterpartyIdentity, readsUnder } from '../src/apps/company/counterparties/domain/counterpartyIdentity'
import { counterpartyToEdit, otherCounterparties } from '../src/apps/company/counterparties/domain/counterpartyMerge'
import { counterpartyProblem, editedCounterparty } from '../src/apps/company/counterparties/domain/counterpartyRecords'
import { rowsByOwnKey, rowsOfIban, rowsOfSpelling } from '../src/apps/company/counterparties/domain/counterpartySpellings'
import { topCounterparties } from '../src/apps/company/spending/domain/topCounterparties'
import { PACK_CATEGORIES } from './fixtures/hrDooCategories'
import { PLAIN_READING, counterpartyReading, euros, ledger, mergedCounterparty, windowOf } from './fixtures/ledger'
import { withSplit } from './fixtures/splits'

const NO_CARD_SETTLEMENT: ReadonlySet<string> = PLAIN_READING.cardSettlementIbans

describe('ownCounterpartyIdentity', () => {
  it('goes by IBAN when the row has one, whatever the name says', () => {
    expect(ownCounterpartyIdentity({ counterparty: 'RELATIVE, VL. MARKO EXAMPLE', counterpartyIban: 'XX00FAKE0001' }, NO_CARD_SETTLEMENT).key).toBe('iban:XX00FAKE0001')
  })

  it('falls back to the folded name before the description mark', () => {
    expect(ownCounterpartyIdentity({ counterparty: 'Café Šime · lunch with a client', counterpartyIban: '' }, NO_CARD_SETTLEMENT)).toEqual({
      key: 'name:CAFE SIME',
      foldedName: 'CAFE SIME',
      writtenName: 'Café Šime',
      iban: '',
    })
  })

  it('goes by the merchant after the description mark when the IBAN is a card settlement account', () => {
    const settlement = counterpartyReading(['XX00FAKE0003']).cardSettlementIbans
    const cardPurchase = { counterparty: 'Example Bank d.d. · TRAM TICKETS,EXAMPLE.ORG', counterpartyIban: 'XX00 FAKE 0003' }

    expect(ownCounterpartyIdentity(cardPurchase, settlement)).toEqual({
      key: 'name:TRAM TICKETS,EXAMPLE.ORG',
      foldedName: 'TRAM TICKETS,EXAMPLE.ORG',
      writtenName: 'TRAM TICKETS,EXAMPLE.ORG',
      iban: '',
    })
    expect(ownCounterpartyIdentity(cardPurchase, NO_CARD_SETTLEMENT).key).toBe('iban:XX00 FAKE 0003')
  })
})

describe('counterpartyIdentity', () => {
  const settlement = 'XX00FAKE0003'
  const merged = mergedCounterparty('shop-name', ['Shop Name', 'SHOP NAME 1234 ZAGREB', 'SHOP NAME D.O.O.'], ['HR6212345670000000001'])
  const reading = counterpartyReading([settlement], [merged])

  it('reads every spelling and IBAN a merged counterparty holds under its id, keeping the own key', () => {
    const rows = [
      { counterparty: 'Example Bank d.d. · SHOP NAME 1234 ZAGREB', counterpartyIban: settlement },
      { counterparty: 'Example Bank d.d. ·  shop name d.o.o. ', counterpartyIban: settlement },
      { counterparty: 'Shop Name d.o.o.', counterpartyIban: 'HR6212345670000000001' },
    ]

    expect(rows.map((row) => counterpartyIdentity(row, reading)).map((identity) => [identity.key, identity.ownKey, identity.merged?.names[0]])).toEqual([
      [merged.id, 'name:SHOP NAME 1234 ZAGREB', 'Shop Name'],
      [merged.id, 'name:SHOP NAME D.O.O.', 'Shop Name'],
      [merged.id, 'iban:HR6212345670000000001', 'Shop Name'],
    ])
  })

  it('finds a merged IBAN the row writes with spaces', () => {
    expect(counterpartyIdentity({ counterparty: 'Shop Name d.o.o.', counterpartyIban: 'HR62 1234 5670 0000 0000 1' }, reading).key).toBe(merged.id)
  })

  it('keeps a row from an IBAN no merge holds apart, even when its name is a merged spelling', () => {
    expect(counterpartyIdentity({ counterparty: 'SHOP NAME D.O.O.', counterpartyIban: 'HR3512345670000000002' }, reading)).toMatchObject({
      key: 'iban:HR3512345670000000002',
      ownKey: 'iban:HR3512345670000000002',
      merged: null,
    })
  })

  it('reads a link to any spelling or IBAN of a merge under the merge, and any other key as it is', () => {
    expect(readsUnder(reading, 'name:SHOP NAME D.O.O.')).toBe(merged.id)
    expect(readsUnder(reading, 'iban:HR62 1234 5670 0000 0000 1')).toBe(merged.id)
    expect(readsUnder(reading, merged.id)).toBe(merged.id)
    expect(readsUnder(reading, 'name:OTHER SHOP')).toBe('name:OTHER SHOP')
  })
})

describe('counterpartyName', () => {
  const settlement = counterpartyReading(['XX00FAKE0003']).cardSettlementIbans

  it('names a card purchase by its merchant, without the bank', () => {
    expect(counterpartyName({ counterparty: 'Example Bank d.d. ·  TRAM TICKETS,EXAMPLE.ORG ', counterpartyIban: 'XX00 FAKE 0003' }, settlement)).toBe('TRAM TICKETS,EXAMPLE.ORG')
  })

  it('keeps any other row as written, description and all', () => {
    expect(counterpartyName({ counterparty: 'Café Šime · lunch with a client', counterpartyIban: '' }, settlement)).toBe('Café Šime · lunch with a client')
    expect(counterpartyName({ counterparty: 'Example Bank d.d. · TRAM TICKETS,EXAMPLE.ORG', counterpartyIban: 'XX00FAKE0003' }, NO_CARD_SETTLEMENT)).toBe(
      'Example Bank d.d. · TRAM TICKETS,EXAMPLE.ORG',
    )
  })

  it('keeps a card purchase with nothing after the mark as written', () => {
    expect(counterpartyName({ counterparty: 'Example Bank d.d. · ', counterpartyIban: 'XX00FAKE0003' }, settlement)).toBe('Example Bank d.d. · ')
  })

  it('leaves a row with no counterparty blank', () => {
    expect(counterpartyName({ counterparty: '', counterpartyIban: '' }, settlement)).toBe('')
  })
})

describe('counterpartyLabels', () => {
  it('labels each key with its alphabetically first folded spelling', () => {
    const labels = counterpartyLabels(
      [
        { counterparty: 'Žuta tiskara d.o.o.', counterpartyIban: 'XX00FAKE0001' },
        { counterparty: 'ZUTA TISKARA', counterpartyIban: 'XX00FAKE0001' },
        { counterparty: 'Bistro Harbour · lunch', counterpartyIban: '' },
      ],
      PLAIN_READING,
    )

    expect([...labels]).toEqual([
      ['iban:XX00FAKE0001', 'ZUTA TISKARA'],
      ['name:BISTRO HARBOUR', 'BISTRO HARBOUR'],
    ])
  })

  it('labels a card purchase by its merchant, so the filter offers the merchant and not the bank', () => {
    const labels = counterpartyLabels([{ counterparty: 'Example Bank d.d. · TRAM TICKETS,EXAMPLE.ORG', counterpartyIban: 'XX00FAKE0003' }], counterpartyReading(['XX00FAKE0003']))

    expect([...labels]).toEqual([['name:TRAM TICKETS,EXAMPLE.ORG', 'TRAM TICKETS,EXAMPLE.ORG']])
  })
})

describe('topCounterparties', () => {
  const rows = ledger([
    { date: '2026-07-03', amount: -100, counterparty: 'Žuta Tiskara d.o.o.', iban: 'XX00FAKE0001', category: 'equipment' },
    { date: '2026-08-03', amount: -200, counterparty: 'ZUTA TISKARA', iban: 'XX00FAKE0001', category: 'equipment' },
    { date: '2026-08-05', amount: -1500, counterparty: 'Alex Example', iban: 'XX00FAKE0020', category: 'salary-net' },
    { date: '2026-08-06', amount: -800, counterparty: 'Alex Example', iban: 'XX00FAKE0020', category: 'reimbursement-to-owner' },
    { date: '2026-08-07', amount: 500, counterparty: 'Alex Example', iban: 'XX00FAKE0020', category: 'owner-loan-repaid' },
    { date: '2026-08-08', amount: -5000, counterparty: 'Own savings', iban: 'XX00FAKE0099', category: 'internal-transfer' },
    { date: '2026-09-09', amount: -87.36, counterparty: 'MODEL API', category: 'zzz-test' },
    { date: '2026-09-10', amount: -30, counterparty: 'Model API', category: 'ai-services' },
  ])
  const window = windowOf('2026-07-03', '2026-10-01')
  const thirdQuarter = { preset: 'quarter', year: 2026, quarter: 3 } as const
  const top = topCounterparties(rows, thirdQuarter, window, PLAIN_READING)

  it('ranks debits by counterparty, leaving out neutral and financing but not unclassified rows', () => {
    expect(top.map((payee) => [payee.label, payee.total, payee.transactionCount])).toEqual([
      ['Alex Example', euros(1500), 1],
      ['ZUTA TISKARA', euros(300), 2],
      ['Model API', euros(117.36), 2],
    ])
  })

  it('labels a group by the spelling its rows use most, as written, and of equals the alphabetically first', () => {
    expect(top.find((payee) => payee.key === 'iban:XX00FAKE0001')?.label).toBe('ZUTA TISKARA')
    const often = ledger([
      { date: '2026-07-03', amount: -10, counterparty: 'Pixel Studio d.o.o.', iban: 'XX00FAKE0002' },
      { date: '2026-08-03', amount: -10, counterparty: 'Pixel Studio', iban: 'XX00FAKE0002' },
      { date: '2026-09-03', amount: -10, counterparty: '  Pixel   Studio · design work', iban: 'XX00FAKE0002' },
    ])
    expect(topCounterparties(often, thirdQuarter, window, PLAIN_READING)[0]?.label).toBe('Pixel Studio')
  })

  it('draws the 12 months up to the end of the period, whatever its length', () => {
    const strip = top.find((payee) => payee.key === 'iban:XX00FAKE0001')?.strip ?? []
    expect(strip).toHaveLength(12)
    expect(strip.slice(-3)).toEqual([
      { month: '2026-07', amount: euros(100) },
      { month: '2026-08', amount: euros(200) },
      { month: '2026-09', amount: 0 },
    ])
    expect(strip[0]?.month).toBe('2025-10')
  })

  it('ends the strip of a rolling window with the month so far', () => {
    const strip = topCounterparties(rows, { preset: 'l3' }, window, PLAIN_READING).find((payee) => payee.key === 'iban:XX00FAKE0001')?.strip ?? []
    expect(strip.slice(-3).map((cell) => cell.month)).toEqual(['2026-08', '2026-09', '2026-10'])
  })

  it('tags a payee paid in most months as monthly and one paid once as one-off', () => {
    const rows = ledger([
      { date: '2026-01-05', amount: -50, counterparty: 'Rent', iban: 'XX00FAKE0030' },
      { date: '2026-02-05', amount: -50, counterparty: 'Rent', iban: 'XX00FAKE0030' },
      { date: '2026-03-05', amount: -50, counterparty: 'Rent', iban: 'XX00FAKE0030' },
      { date: '2026-04-05', amount: -50, counterparty: 'Rent', iban: 'XX00FAKE0030' },
      { date: '2026-04-09', amount: -900, counterparty: 'Laptop Store', iban: 'XX00FAKE0031' },
      { date: '2026-04-10', amount: -20, counterparty: 'Cafe', iban: 'XX00FAKE0032' },
      { date: '2026-02-10', amount: -20, counterparty: 'Cafe', iban: 'XX00FAKE0032' },
      { date: '2026-05-01', amount: 1, counterparty: 'Bank' },
    ])
    // The ledger covers January to April in full: four strip months, paid in all four by Rent.
    const rhythms = topCounterparties(rows, { preset: 'all' }, windowOf('2026-01-01', '2026-05-01'), PLAIN_READING).map((payee) => [payee.label, payee.rhythm])

    expect(rhythms).toEqual([
      ['Laptop Store', 'one-off'],
      ['Rent', 'monthly'],
      ['Cafe', null],
    ])
  })

  it('counts a split row as one payment, still one-off, and once under each category its parts take', () => {
    const rows = withSplit(
      ledger([{ date: '2026-04-09', amount: -120, counterparty: 'Office Shop', iban: 'XX00FAKE0033', category: 'office-supplies' }]),
      { date: '2026-04-09', amount: -120 },
      [
        [-80, 'office-supplies'],
        [-30, 'travel'],
        [-10, 'office-supplies'],
      ],
      PACK_CATEGORIES,
    )
    const [shop] = topCounterparties(rows, { preset: 'all' }, windowOf('2026-01-01', '2026-05-01'), PLAIN_READING)

    expect([shop?.transactionCount, shop?.rhythm]).toEqual([1, 'one-off'])
    expect(shop?.categories.map((part) => [part.category, part.amount.amount, part.transactionCount])).toEqual([
      ['office-supplies', euros(90), 1],
      ['travel', euros(30), 1],
    ])
  })

  it('splits each payee by category, largest first, each part drilling to its own debits', () => {
    const owner = ledger([
      { date: '2026-08-05', amount: -1500, counterparty: 'Alex Example', iban: 'XX00FAKE0020', category: 'salary-net' },
      { date: '2026-08-06', amount: -700, counterparty: 'Alex Example', iban: 'XX00FAKE0020', category: 'owner-loan-out' },
      { date: '2026-09-05', amount: -1500, counterparty: 'Alex Example', iban: 'XX00FAKE0020', category: 'salary-net' },
      { date: '2026-09-07', amount: -40, counterparty: 'Alex Example', iban: 'XX00FAKE0020', category: 'zzz-test' },
    ])
    const [alex] = topCounterparties(owner, thirdQuarter, window, PLAIN_READING)

    expect(alex?.categories.map((part) => [part.category, part.bucket, part.amount.amount, part.transactionCount])).toEqual([
      ['salary-net', 'owner-pay', euros(3000), 2],
      ['owner-loan-out', 'owner-pay', euros(700), 1],
      ['zzz-test', 'unclassified', euros(40), 1],
    ])
    expect(alex?.categories[1]?.amount.drill.filters).toEqual({
      period: thirdQuarter,
      counterparties: ['iban:XX00FAKE0020'],
      categories: ['owner-loan-out'],
      amount: { min: null, max: -1 },
    })
  })

  it('ranks card purchases under their merchants, not under the bank that settled them', () => {
    const settlement = 'XX00FAKE0003'
    const cards = ledger([
      { date: '2026-08-10', amount: -40, counterparty: 'Example Bank d.d. · TRAM TICKETS,EXAMPLE.ORG', iban: settlement, category: 'travel' },
      { date: '2026-09-10', amount: -25, counterparty: 'Example Bank d.d. · TRAM TICKETS,EXAMPLE.ORG', iban: settlement, category: 'travel' },
      { date: '2026-09-12', amount: -30, counterparty: 'Example Bank d.d. · BAKERY ROW,EXAMPLE CITY', iban: settlement, category: 'equipment' },
    ])

    const payees = topCounterparties(cards, thirdQuarter, window, counterpartyReading([settlement]))

    expect(payees.map((payee) => [payee.key, payee.label, payee.total])).toEqual([
      ['name:TRAM TICKETS,EXAMPLE.ORG', 'TRAM TICKETS,EXAMPLE.ORG', euros(65)],
      ['name:BAKERY ROW,EXAMPLE CITY', 'BAKERY ROW,EXAMPLE CITY', euros(30)],
    ])
  })

  it('ranks a merged counterparty once under its name, its card spellings and its IBAN together', () => {
    const settlement = 'XX00FAKE0003'
    const supplier = ledger([
      { date: '2026-08-10', amount: -40, counterparty: 'Example Bank d.d. · SHOP NAME 1234 ZAGREB', iban: settlement, category: 'equipment' },
      { date: '2026-08-12', amount: -25, counterparty: 'Example Bank d.d. · SHOP NAME D.O.O.', iban: settlement, category: 'equipment' },
      { date: '2026-09-20', amount: -300, counterparty: 'Shop Name d.o.o.', iban: 'HR6212345670000000001', category: 'equipment' },
    ])
    const merged = mergedCounterparty('shop-name', ['Shop Name', 'SHOP NAME 1234 ZAGREB', 'SHOP NAME D.O.O.'], ['HR6212345670000000001'])

    const payees = topCounterparties(supplier, thirdQuarter, window, counterpartyReading([settlement], [merged]))

    expect(payees.map((payee) => [payee.key, payee.label, payee.total, payee.transactionCount])).toEqual([[merged.id, 'Shop Name', euros(365), 3]])
    expect(payees[0]?.categories[0]?.amount.drill).toMatchObject({ filters: { counterparties: [merged.id] } })
  })

  it('keeps to the limit', () => {
    expect(topCounterparties(rows, thirdQuarter, window, PLAIN_READING, 2)).toHaveLength(2)
  })
})

describe('a merged counterparty on its edit page', () => {
  const shop = mergedCounterparty('shop', ['Shop Name', 'SHOP NAME 1234 ZAGREB'], ['HR1210010051863000160'])
  const reading = counterpartyReading([], [shop])
  const rows = ledger([
    { date: '2026-03-02', amount: -40, counterparty: 'SHOP NAME 1234 ZAGREB' },
    { date: '2026-03-09', amount: -40, counterparty: 'Shop name 1234 Zagreb' },
    { date: '2026-03-12', amount: -300, counterparty: 'Shop Name d.o.o.', iban: 'HR12 1001 0051 8630 0016 0' },
    { date: '2026-03-15', amount: -25, counterparty: 'SHOP NAME D.O.O.' },
  ])

  it('counts the rows that leave with each spelling and IBAN, an IBAN however it is spaced', () => {
    const counts = rowsByOwnKey(rows, reading.cardSettlementIbans)

    expect(rowsOfSpelling(counts, 'shop name 1234 zagreb')).toBe(2)
    expect(rowsOfIban(counts, 'HR1210010051863000160')).toBe(1)
    expect(rowsOfSpelling(counts, 'Shop Name')).toBe(0)
  })

  it('offers every other counterparty to join, by the name its page shows and the IBAN that decides who it is', () => {
    expect(otherCounterparties(rows, reading, 'name:SHOP NAME 1234 ZAGREB')).toEqual([{ key: 'name:SHOP NAME D.O.O.', label: 'SHOP NAME D.O.O.', iban: '' }])
    expect(otherCounterparties(rows, reading, 'name:SHOP NAME D.O.O.')).toEqual([{ key: shop.id, label: 'Shop Name', iban: '' }])
    expect(otherCounterparties(rows, PLAIN_READING, 'name:SHOP NAME D.O.O.').map((other) => [other.label, other.iban])).toEqual([
      ['Shop name 1234 Zagreb', ''],
      ['Shop Name d.o.o.', 'HR12 1001 0051 8630 0016 0'],
    ])
  })

  it('edits a counterparty no record holds as a new one of its IBAN alone, shown under the text its rows use most, or of its spelling when the name decides', () => {
    const own = counterpartyToEdit(rows, PLAIN_READING, 'iban:HR12 1001 0051 8630 0016 0')

    expect(own).toMatchObject({ key: 'iban:HR12 1001 0051 8630 0016 0', name: 'Shop Name d.o.o.', stored: false, record: { names: [], ibans: ['HR1210010051863000160'] } })
    expect(counterpartyToEdit(rows, PLAIN_READING, 'name:SHOP NAME D.O.O.')).toMatchObject({ name: 'SHOP NAME D.O.O.', stored: false, record: { names: ['SHOP NAME D.O.O.'], ibans: [] } })
    expect(counterpartyToEdit(rows, reading, 'name:SHOP NAME 1234 ZAGREB')).toMatchObject({ key: shop.id, name: 'Shop Name', stored: true })
    expect(counterpartyToEdit(rows, reading, 'name:NOBODY')).toBeNull()
  })

  it('keeps a note on a counterparty its IBAN decides without the rows that only share its text, and still shows it under that text', () => {
    const sameText = ledger([
      { date: '2026-03-12', amount: -300, counterparty: 'Shop Name d.o.o.', iban: 'HR12 1001 0051 8630 0016 0' },
      { date: '2026-03-15', amount: -25, counterparty: 'Shop Name d.o.o.' },
    ])
    const shown = counterpartyToEdit(sameText, PLAIN_READING, 'iban:HR12 1001 0051 8630 0016 0')!

    const noted = editedCounterparty(shown, { name: shown.name, otherNames: [], ibans: shown.record.ibans, note: 'Pays for catering by transfer.' })
    const kept = counterpartyReading([], [noted])

    expect(noted).toMatchObject({ names: [], ibans: ['HR1210010051863000160'], note: 'Pays for catering by transfer.' })
    expect(counterpartyProblem(noted, [noted], kept.cardSettlementIbans)).toBeNull()
    expect(sameText.map((row) => [row.counterpartyIban, counterpartyIdentity(row, kept).key])).toEqual(
      expect.arrayContaining([
        ['HR12 1001 0051 8630 0016 0', noted.id],
        ['', 'name:SHOP NAME D.O.O.'],
      ]),
    )
    expect(counterpartyToEdit(sameText, kept, noted.id)).toMatchObject({ name: 'Shop Name d.o.o.', stored: true })
  })
})
