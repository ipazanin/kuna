import { describe, expect, it } from 'vitest'

import { brandOf, lookalikePayees } from '../src/apps/spending/payees/domain/payeeLookalikes'
import { payeeToMerge } from '../src/apps/spending/payees/domain/payeeMerge'
import type { Payee } from '../src/apps/spending/workbook/domain/payee'
import { PAYEE_RECORDS, SETTING_RECORDS } from '../src/apps/spending/workbook/domain/spendingKinds'
import { PAYEES_NOT_SAME_KEY, payeesNotSameOf, payeesNotSameText } from '../src/apps/spending/workbook/domain/spendingSettings'
import { recordIdOf } from '../src/shared/storage/domain/recordId'
import { settingRow } from '../src/shared/storage/domain/settingRows'
import { OTP, row, spendingBook } from './fixtures/spending'

// All made up.
const FUEL_IBAN = 'HR6212345670000000001'
const ROW_IBAN = 'HR3512345670000000002'

function payee(key: string, names: readonly string[], details: Partial<Payee> = {}): Payee {
  return { id: recordIdOf(PAYEE_RECORDS, key), names, ibans: [], party: null, taxId: '', website: '', note: '', ...details }
}

function candidate(name: string, ibans: readonly string[] = []) {
  return { key: name.toUpperCase(), name, ibans }
}

describe("a payee's brand", () => {
  it.each([
    ['FUEL CO BS 1234 SPLIT', 'FUEL'],
    ['Fuel Co d.d.', 'FUEL'],
    ['SUMUP *Corner cafe', 'CORNER'],
    ['CAFFE BAR Lantern', 'LANTERN'],
    ['T00123456 FUEL', 'FUEL'],
    ['A1 Mobile', 'A1'],
    ['d.o.o. 12345', null],
  ])('reads %s as %s', (name, brand) => {
    expect(brandOf(name)).toBe(brand)
  })
})

describe('payees that look like one firm', () => {
  it('group the payees whose names lead with the same brand or that share an IBAN, in the order they come', () => {
    const groups = lookalikePayees(
      [candidate('Bakery'), candidate('FUEL CO BS 12 SPLIT'), candidate('Fuel Co d.d.'), candidate('Corner shop', [ROW_IBAN]), candidate('CS ZAGREB 4', [ROW_IBAN]), candidate('Market')],
      [],
      new Set(),
      [],
    )
    expect(groups).toEqual([
      ['FUEL CO BS 12 SPLIT', 'FUEL CO D.D.'],
      ['CORNER SHOP', 'CS ZAGREB 4'],
    ])
  })

  it('read every name of a payee you keep, and match a person by IBAN only, since people share first names', () => {
    const fuel = payee('fuel', ['Fuel Co', 'FUEL STATION 7'])
    const groups = lookalikePayees(
      [candidate('Ana Horvat'), candidate('Ana Kovac', [FUEL_IBAN]), candidate('Ana Maric', [FUEL_IBAN]), candidate('Fuel Co'), candidate('FUEL CARD 991')],
      [fuel],
      new Set(['ANA HORVAT', 'ANA KOVAC', 'ANA MARIC']),
      [],
    )
    expect(groups).toEqual([
      ['ANA KOVAC', 'ANA MARIC'],
      ['FUEL CO', 'FUEL CARD 991'],
    ])
  })

  it('never match two payees said not to be the same, while a payee new to the brand still joins them', () => {
    const before = [candidate('FUEL CO'), candidate('FUEL STATION')]
    expect(lookalikePayees(before, [], new Set(), [['FUEL CO', 'FUEL STATION']])).toEqual([])
    expect(lookalikePayees([...before, candidate('FUEL CARD')], [], new Set(), [['FUEL CO', 'FUEL STATION']])).toEqual([['FUEL CO', 'FUEL STATION', 'FUEL CARD']])
  })
})

describe('the payees said not to be the same', () => {
  it('read back as they were written, one group per line, dropping a line of one key', () => {
    const groups = [
      ['FUEL CO', 'FUEL STATION'],
      ['BAKERY', 'BAKERY 2', 'BAKER STREET'],
    ]
    expect(payeesNotSameOf(payeesNotSameText(groups))).toEqual(groups)
    expect(payeesNotSameOf('FUEL CO\n\nBAKERY\tBAKER STREET')).toEqual([['BAKERY', 'BAKER STREET']])
    expect(spendingBook([], { settingRows: [settingRow(SETTING_RECORDS, PAYEES_NOT_SAME_KEY, payeesNotSameText(groups))] }).settings.payeesNotSame).toEqual(groups)
  })
})

describe('a payee as a merge takes them', () => {
  it('carry the IBANs their entries carry that no other payee holds, beside the record you keep', () => {
    const fuel = payee('fuel', ['Fuel Co'], { ibans: [FUEL_IBAN] })
    const other = payee('other', ['Corner shop'], { ibans: [ROW_IBAN] })
    const rows = [
      row(OTP, '2026-11-03', -20, 'Food/Groceries', { payee: 'Fuel Co', counterpartyIban: 'hr35 1234 5670 0000 0000 2' }),
      row(OTP, '2026-11-04', -20, 'Food/Groceries', { payee: 'FUEL STATION 7', counterpartyIban: 'HR1210010051863000160' }),
      row(OTP, '2026-11-05', -20, 'Food/Groceries', { payee: 'FUEL STATION 7', counterpartyIban: '12345' }),
    ]
    const book = spendingBook(rows, { payees: [fuel, other] })

    expect(payeeToMerge(book, 'FUEL CO')).toEqual(fuel)
    expect(payeeToMerge(book, 'FUEL STATION 7')).toMatchObject({ names: ['FUEL STATION 7'], ibans: ['HR1210010051863000160'] })
    expect(payeeToMerge(book, 'NOBODY')).toBeNull()
  })
})
