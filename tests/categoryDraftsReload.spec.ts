import { nextTick, shallowRef } from 'vue'
import { describe, expect, it } from 'vitest'

import { categoryDraftsOf } from '../src/apps/company/categories/domain/categoryDrafts'
import type { CategoryDraft } from '../src/apps/company/categories/domain/categoryDrafts'
import { useCategoryDrafts } from '../src/apps/company/categories/presentation/useCategoryDrafts'
import { CATEGORY_RECORDS } from '../src/apps/company/workbook/domain/coreKinds'
import { draftsOfRecords, draftsOverReload } from '../src/apps/company/workbook/domain/recordDrafts'
import { recordsOfRows, spreadsheetTabOfKind } from '../src/apps/company/workbook/infrastructure/spreadsheetTab'
import { storedOf } from '../src/shared/storage/domain/recordsRead'

type Row = Readonly<Record<string, string>>

const EQUIPMENT: Row = { category: 'equipment', family: 'operating', bucket: 'operating' }
const SOFTWARE: Row = { category: 'software', family: 'operating', bucket: 'operating' }
const REVENUE: Row = { category: 'revenue', family: 'income', bucket: 'income' }

function categoriesOf(rows: readonly Row[]) {
  return recordsOfRows(
    spreadsheetTabOfKind(CATEGORY_RECORDS),
    rows.map((cells, index) => ({ sheetRow: index + 2, cells })),
  )
}

/** The drafts once the books holding `before` are read again holding `after`, with `typed` applied to the drafts first. */
function reloaded(before: readonly Row[], after: readonly Row[], typed: (drafts: CategoryDraft[]) => CategoryDraft[]): CategoryDraft[] {
  const storedBefore = storedOf(categoriesOf(before))
  const storedAfter = storedOf(categoriesOf(after))
  return draftsOverReload(typed(categoryDraftsOf(storedBefore)), storedBefore, storedAfter, categoryDraftsOf(storedAfter))
}

function labelled(drafts: CategoryDraft[], category: string, label: string): CategoryDraft[] {
  return drafts.map((draft) => (draft.category === category ? { ...draft, label } : draft))
}

describe('category drafts over a reload of the books', () => {
  it('keep what was typed on a category the reload left as it was', () => {
    const drafts = reloaded([EQUIPMENT, REVENUE], [EQUIPMENT, REVENUE], (opened) => labelled(opened, 'equipment', 'Tools'))

    expect(drafts.map((draft) => [draft.saved, draft.category, draft.label])).toEqual([
      [0, 'equipment', 'Tools'],
      [1, 'revenue', ''],
    ])
  })

  it('take the reloaded category where the reload changed it, and the typing on the rest', () => {
    const drafts = reloaded([EQUIPMENT, REVENUE], [EQUIPMENT, { ...REVENUE, label: 'Sales' }], (opened) => labelled(labelled(opened, 'equipment', 'Tools'), 'revenue', 'Income'))

    expect(drafts.map((draft) => draft.label)).toEqual(['Tools', 'Sales'])
  })

  it('follow a category by its name when the reload moves it, and add a category the reload brought', () => {
    const drafts = reloaded([EQUIPMENT, REVENUE], [SOFTWARE, REVENUE, EQUIPMENT], (opened) => labelled(opened, 'equipment', 'Tools'))

    expect(drafts.map((draft) => [draft.saved, draft.category, draft.label])).toEqual([
      [0, 'software', ''],
      [1, 'revenue', ''],
      [2, 'equipment', 'Tools'],
    ])
  })

  it('keep a category deleted in the editor out while the reload left it as it was, and drop one the reload took out', () => {
    const drafts = reloaded([EQUIPMENT, SOFTWARE, REVENUE], [EQUIPMENT, REVENUE], (opened) => opened.filter((draft) => draft.category !== 'equipment'))

    expect(drafts.map((draft) => draft.category)).toEqual(['revenue'])
  })

  it('keep a category added in the editor after the stored ones', () => {
    const added: CategoryDraft = { saved: null, savedName: '', category: 'travel', label: '', family: 'operating', bucket: 'operating', colour: '', roles: '', vat: '', ownerShare: '' }
    const drafts = reloaded([REVENUE], [EQUIPMENT, REVENUE], (opened) => [...opened, added])

    expect(drafts.map((draft) => [draft.saved, draft.category])).toEqual([
      [0, 'equipment'],
      [1, 'revenue'],
      [null, 'travel'],
    ])
  })
})

describe("a fact tab's drafts over a reload of the books", () => {
  it('keep what was typed in a row the reload left as it was, and take a row the reload changed', () => {
    const columns = [{ name: 'label', kind: 'text' as const }]
    const storedBefore = storedOf(categoriesOf([EQUIPMENT, REVENUE]))
    const storedAfter = storedOf(categoriesOf([EQUIPMENT, { ...REVENUE, label: 'Sales' }]))
    const typed = draftsOfRecords(storedBefore, columns).map((draft) => ({ ...draft, fields: { label: draft.saved === 0 ? 'Tools' : 'Income' } }))

    const drafts = draftsOverReload(typed, storedBefore, storedAfter, draftsOfRecords(storedAfter, columns))

    expect(drafts).toEqual([
      { saved: 0, fields: { label: 'Tools' } },
      { saved: 1, fields: { label: 'Sales' } },
    ])
  })
})

describe("the categories' editing", () => {
  it('keeps a category being typed when a sync reads the books again unchanged', async () => {
    const records = shallowRef(categoriesOf([EQUIPMENT, REVENUE]))
    const editing = useCategoryDrafts({ records: () => records.value, uses: () => new Map(), roles: () => [], classes: () => [], classHelp: () => null, shares: () => false })

    editing.update(0, 'label', 'Tools')
    records.value = categoriesOf([EQUIPMENT, REVENUE])
    await nextTick()

    expect(editing.drafts.value[0]?.label).toBe('Tools')
    expect(editing.dirty.value).toBe(true)
  })
})
