import { describe, expect, it } from 'vitest'

import { companyLabelInWords, en as companyEn } from '../src/apps/company/workbook/application/words'
import { readWorkbook } from '../src/apps/company/workbook/domain/readWorkbook'
import { fakeWorkbookSnapshot } from './fixtures/fakeBooks'
import { readSnapshot } from '../src/apps/company/workbook/infrastructure/spreadsheetTab'
import { HR_DOO, hrDooWorkbook } from '../src/apps/company/packs/hr-doo/domain/hrDooPart'
import { hrDooPack } from '../src/apps/company/packs/hr-doo/hrDooPack'

const snapshot = fakeWorkbookSnapshot('2026-10-16T08:00:00.000Z', 'browser')
const { records, workbook } = readSnapshot(snapshot)
const identity = { id: workbook.id, source: workbook.source, title: workbook.title, syncedAt: workbook.syncedAt }

describe('the pack part', () => {
  it('reads the pack records into the part, and hands core the owner advances and the rows it keeps whole', () => {
    const books = hrDooWorkbook(workbook)

    expect(Object.keys(workbook.packParts)).toEqual([HR_DOO.name])
    expect(books.assets.length).toBeGreaterThan(0)
    expect(books.yearEndLines.length).toBeGreaterThan(0)
    expect(books.director?.residenceCity).toBe('Zagreb')
    expect(workbook.ownerAdvances).toBe(books.ownerAdvances)
    expect(workbook.ownerAdvances.length).toBeGreaterThan(0)
    expect(workbook.rowsKeptWhole.size).toBeGreaterThan(0)
  })

  it('leaves core as it is without the pack, which then reads none of its records and reports its keys as unknown', () => {
    const core = readWorkbook(identity, records, null)
    const withPack = readWorkbook(identity, records, hrDooPack.workbook)

    expect(core.packParts).toEqual({})
    expect(core.ownerAdvances).toEqual([])
    expect(core.rowsKeptWhole.size).toBe(0)
    expect(core.transactions).toEqual(withPack.transactions)
    expect(core.invoices).toEqual(withPack.invoices)
    expect(core.settings).toEqual(withPack.settings)
    const settingProblems = core.problems.filter((problem) => problem.tab === 'settings')
    expect(settingProblems.length).toBeGreaterThan(0)
    expect(
      settingProblems.every((problem) => companyLabelInWords(problem.label).startsWith('hr_') && companyEn.bookProblem(problem.reason) === 'not a setting this app knows, so it is kept but not used'),
    ).toBe(true)
    expect(withPack.problems.filter((problem) => problem.tab === 'settings')).toEqual([])
    expect(() => hrDooWorkbook(core)).toThrow('without the hr-doo pack')
  })
})
