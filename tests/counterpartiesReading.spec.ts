import { describe, expect, it } from 'vitest'

import { companyLabelInWords, en as companyEn } from '../src/apps/company/workbook/application/words'
import { COUNTERPARTY_CODEC, readCounterparties } from '../src/apps/company/workbook/domain/counterpartiesReading'
import { COUNTERPARTY_RECORDS } from '../src/apps/company/workbook/domain/coreKinds'
import { readDocument } from '../src/apps/company/workbook/infrastructure/companyDocument'
import { fakeWorkbookDocument } from '../src/apps/company/workbook/infrastructure/fake/fakeWorkbook'
import { CORE_TABS, recordsOfRows } from '../src/apps/company/workbook/infrastructure/spreadsheetTab'
import { recordIdOf } from '../src/shared/storage/domain/recordId'

const SETTLEMENT = 'HR1210010051863000160'

/** The counterparties tab of these rows, read against one card settlement account. */
function readTab(rows: readonly Readonly<Record<string, string>>[]) {
  const reading = readCounterparties(
    recordsOfRows(
      CORE_TABS.counterparties,
      rows.map((cells, index) => ({ sheetRow: index + 2, cells })),
    ),
    new Set([SETTLEMENT]),
  )
  return { facts: reading.facts, problems: reading.problems.map((problem) => [companyLabelInWords(problem.label), companyEn.bookProblem(problem.reason)]) }
}

describe('the counterparties tab', () => {
  it('reads names one per line and IBANs separated by commas, normalised, and writes them back the same way', () => {
    const { facts, problems } = readTab([
      { names: 'Shop Name\n SHOP NAME 1234 ZAGREB \n\nSHOP NAME D.O.O.', ibans: 'HR62 1234 5670 0000 0000 1, HR3512345670000000002', note: 'One supplier', id: 'shop' },
    ])

    expect(problems).toEqual([])
    expect(facts).toEqual([
      {
        id: recordIdOf(COUNTERPARTY_RECORDS, 'shop'),
        names: ['Shop Name', 'SHOP NAME 1234 ZAGREB', 'SHOP NAME D.O.O.'],
        ibans: ['HR6212345670000000001', 'HR3512345670000000002'],
        note: 'One supplier',
      },
    ])
    expect(COUNTERPARTY_CODEC.fieldsOf(facts[0]!)).toEqual({
      names: 'Shop Name\nSHOP NAME 1234 ZAGREB\nSHOP NAME D.O.O.',
      ibans: 'HR6212345670000000001, HR3512345670000000002',
      note: 'One supplier',
      id: 'shop',
    })
  })

  it('leaves out both counterparties that share a spelling once folded, saying which', () => {
    const { facts, problems } = readTab([
      { names: 'Shop Name\nSHOP NAME D.O.O.', id: 'one' },
      { names: 'Other Shop\nShop Name d.o.o.', id: 'two' },
    ])

    expect(facts).toEqual([])
    expect(problems).toEqual([
      ['Shop Name', 'another merged counterparty, Other Shop, is also called SHOP NAME D.O.O., so a row could not tell the two apart'],
      ['Other Shop', 'another merged counterparty, Shop Name, is also called Shop Name d.o.o., so a row could not tell the two apart'],
    ])
  })

  it('leaves out a counterparty holding a card settlement account, another one’s IBAN, or neither a name nor an IBAN', () => {
    const { facts, problems } = readTab([
      { names: 'Card Shop', ibans: SETTLEMENT, id: 'card' },
      { names: 'Shop Name', ibans: 'HR6212345670000000001', id: 'one' },
      { names: 'Same Account', ibans: 'HR6212345670000000001', id: 'two' },
      { names: 'Typo Shop', ibans: 'HR0012345670000000001', id: 'typo' },
      { note: 'Nobody', id: 'nobody' },
    ])

    expect(facts).toEqual([])
    expect(problems.map(([, reason]) => reason)).toEqual([
      `${SETTLEMENT} is an account card purchases settle against, so its rows read under their merchant`,
      'another merged counterparty, Same Account, holds the IBAN HR6212345670000000001 too',
      'another merged counterparty, Shop Name, holds the IBAN HR6212345670000000001 too',
      'HR0012345670000000001 is not an IBAN',
      'has no name',
    ])
  })

  it('reads a counterparty its IBAN alone decides, which keeps no spelling', () => {
    const { facts, problems } = readTab([{ ibans: 'HR3512345670000000002', note: 'Pays by transfer', id: 'by-iban' }])

    expect(problems).toEqual([])
    expect(facts).toEqual([{ id: recordIdOf(COUNTERPARTY_RECORDS, 'by-iban'), names: [], ibans: ['HR3512345670000000002'], note: 'Pays by transfer' }])
  })

  it('reads no counterparty from books without the tab', () => {
    const at = '2026-01-01T00:00:00.000Z'
    const document = fakeWorkbookDocument(at, 'drive', null)
    const { [COUNTERPARTY_RECORDS.name]: _merged, ...withoutTab } = document.records
    const { workbook, records } = readDocument({ id: 'fake', source: 'drive', title: 'Fake workbook', syncedAt: at }, { ...document, records: withoutTab })

    expect(records.counterparties).toEqual({ records: [], refused: [] })
    expect(workbook.counterparties).toEqual([])
  })
})
