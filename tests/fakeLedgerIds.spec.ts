import { describe, expect, it } from 'vitest'

import { fakeLedgerRowId, fakeWorkbookRecords } from '../src/apps/company/workbook/infrastructure/fake/fakeWorkbook'
import { fakeStaffOf } from '../src/apps/company/packs/hr-doo/infrastructure/fake/fakeStaff'
import { ID_FIELD } from '../src/shared/storage/domain/recordCodec'
import type { RecordFields } from '../src/shared/storage/domain/recordFields'

const VARIANTS = {
  drive: fakeWorkbookRecords('drive'),
  browser: fakeWorkbookRecords('browser'),
  'browser-donations': fakeWorkbookRecords('browser', null, true),
  'one-employee': fakeWorkbookRecords('drive', fakeStaffOf('one-employee')),
  'five-employees': fakeWorkbookRecords('drive', fakeStaffOf('five-employees')),
} as const

function ledgerOf(variant: keyof typeof VARIANTS): readonly RecordFields[] {
  return VARIANTS[variant]['ledger-row'] ?? []
}

function fieldsOf(row: RecordFields): string {
  return [row.date, row.account, row.counterparty, row.description, row.amount].join('|')
}

const ROW = { date: '2026-03-04', account: 'main', counterparty: 'Example Client Ltd', description: 'Invoice 2026-02', amount: '7200.00' }

describe('fake ledger ids', () => {
  it.each(Object.keys(VARIANTS) as (keyof typeof VARIANTS)[])('gives every ledger row of the %s fake an id of its own', (variant) => {
    const ids = ledgerOf(variant).map((row) => row[ID_FIELD])

    expect(ids.every((id) => typeof id === 'string' && id.startsWith('00000000-0000-4000-8000-0008'))).toBe(true)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('gives a row the same id in every fake that holds it, so the rows a variant adds move no other id', () => {
    const idsByFields = new Map<string, Set<unknown>>()
    for (const variant of Object.keys(VARIANTS) as (keyof typeof VARIANTS)[]) {
      for (const row of ledgerOf(variant)) {
        idsByFields.set(fieldsOf(row), (idsByFields.get(fieldsOf(row)) ?? new Set()).add(row[ID_FIELD]))
      }
    }
    const donations = new Set(ledgerOf('browser-donations').map((row) => row[ID_FIELD]))

    expect([...idsByFields.values()].filter((ids) => ids.size > 1)).toEqual([])
    expect(ledgerOf('drive').filter((row) => !donations.has(row[ID_FIELD]))).toEqual([])
  })

  it('makes the id from the row’s own fields and its count among earlier equal rows', () => {
    const id = fakeLedgerRowId(ROW, 0)

    expect(fakeLedgerRowId({ ...ROW, balance: '120.00', reference: 'FAKE-REF-0001' }, 0)).toBe(id)
    expect(fakeLedgerRowId(ROW, 1)).not.toBe(id)
    expect(fakeLedgerRowId({ ...ROW, amount: '7200.01' }, 0)).not.toBe(id)
    expect(id).toMatch(/^00000000-0000-4000-8000-0008[0-9a-f]{8}$/)
  })
})
