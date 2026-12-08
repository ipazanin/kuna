import { describe, expect, it } from 'vitest'

import { exportReminderDue } from '../src/shared/storage/domain/exportReminder'
import { accountDraftErrors as accountDraftErrorsFacts, accountsOfDrafts } from '../src/apps/company/accounts/domain/accountDrafts'
import { en as accountEditorWords } from '../src/apps/company/accounts/presentation/words'
import type { AccountDraft } from '../src/apps/company/accounts/domain/accountDrafts'
import { categoriesOfDrafts, categoryDraftErrors as categoryDraftErrorsFacts } from '../src/apps/company/categories/domain/categoryDrafts'
import { draftErrorsInWords } from '../src/apps/company/workbook/domain/recordDrafts'
import { en as categoryEditorWords } from '../src/apps/company/categories/presentation/words'
import type { CategoryDraft } from '../src/apps/company/categories/domain/categoryDrafts'
import { knownRoles } from '../src/apps/company/categories/domain/categoryGuards'
import { installedPack } from '../src/apps/company/packs/packContribution'
import { draftOutcomes, draftTextOf, draftsOfRecords, fieldsOfDrafts, madeOfDrafts, nameFieldProblem, valueOfDraftText } from '../src/apps/company/workbook/domain/recordDrafts'
import type { DraftColumn, DraftFactory, MadeDraft, RecordDraft } from '../src/apps/company/workbook/domain/recordDrafts'
import { storedOf } from '../src/shared/storage/domain/recordsRead'
import type { RecordId } from '../src/shared/storage/domain/recordId'
import type { RecordsRead, RefusedRecord } from '../src/shared/storage/domain/recordsRead'
import { storedFieldOf } from '../src/shared/storage/domain/storedFields'
import { GRANT_COLUMNS, YEAR_END_COLUMNS, assetColumns } from '../src/apps/company/packs/hr-doo/presentation/editorColumns'
import { fakeWorkbookSnapshot } from './fixtures/fakeBooks'
import { assetOfFields, readAssets } from '../src/apps/company/packs/hr-doo/domain/assets/assetsReading'
import { grantOfFields, readGrants } from '../src/apps/company/packs/hr-doo/domain/grants/grantsReading'
import { readYearEnd, yearEndLineOfFields } from '../src/apps/company/packs/hr-doo/domain/yearEnd/yearEndReading'
import { CLIENT_COLUMNS } from '../src/apps/company/invoicing/presentation/clientColumns'
import { clientOfFields } from '../src/apps/company/workbook/domain/clientsReading'
import { CORE_TABS, recordsOfRows } from '../src/apps/company/workbook/infrastructure/spreadsheetTab'
import type { CompanyBookProblem } from '../src/apps/company/workbook/domain/companyBookProblem'
import type { SpreadsheetTab } from '../src/apps/company/workbook/infrastructure/spreadsheetTab'
import { ASSETS_TAB, GRANTS_TAB, YEAR_END_TAB } from '../src/apps/company/packs/hr-doo/infrastructure/hrDooTabs'
import { sheetRowsFromValues } from '../src/apps/company/workbook/infrastructure/workbookSnapshot'
import type { SheetRow } from '../src/apps/company/workbook/infrastructure/workbookSnapshot'
import { en as companyBookWords } from '../src/apps/company/workbook/application/words'

/** accountDraftErrors with each field problem as the editor says it. */
function accountDraftErrors(...args: Parameters<typeof accountDraftErrorsFacts>) {
  return draftErrorsInWords(accountDraftErrorsFacts(...args), accountEditorWords.accountField)
}

/** categoryDraftErrors with each field problem as the editor says it. */
function categoryDraftErrors(...args: Parameters<typeof categoryDraftErrorsFacts>) {
  return draftErrorsInWords(categoryDraftErrorsFacts(...args), categoryEditorWords.categoryField)
}

function category(name: string, overrides: Partial<CategoryDraft> = {}): CategoryDraft {
  return { saved: 0, savedName: name, category: name, label: '', family: 'operating', bucket: 'operating', colour: '', roles: '', vat: '', ownerShare: '', ...overrides }
}

/** A stored record the editor opened with: the fields given, refused, as a row with other columns would be. */
function storedWith(fields: Readonly<Record<string, string>>): RefusedRecord {
  return { id: null, label: ['stored'], fields: Object.fromEntries(Object.entries(fields).map(([name, text]) => [name, storedFieldOf(text)])), reason: { kind: 'field-blank', field: 'value' } }
}

/** The records the drafts make, each refused one as its reason. */
function made<R>(drafts: readonly RecordDraft[], columns: readonly DraftColumn[], make: DraftFactory<R>): MadeDraft<R, CompanyBookProblem>[] {
  return madeOfDrafts<R, CompanyBookProblem>(drafts, fieldsOfDrafts(drafts, columns, []), [], make)
}

function account(name: string, overrides: Partial<AccountDraft> = {}): AccountDraft {
  return { saved: 0, savedName: name, account: name, label: '', iban: '', currency: '', bank: '', periods: [{ source: 'by-hand', from: '' }], ...overrides }
}

/** The roles core and the installed pack pick categories by. */
const ROLES = knownRoles(installedPack().workbook?.categoryRoles ?? [])

describe('the categories editor', () => {
  it('accepts a tab that follows the Sheet rules', () => {
    expect(categoryDraftErrors([category('software'), category('travel', { roles: 'watched' })], new Set(['software']), ROLES, true)).toEqual(new Map())
  })

  it('needs category, family and a bucket from the six, and each category once', () => {
    const errors = categoryDraftErrors([category('software'), category('Software', { saved: null, savedName: '' }), category('', { family: ' ', bucket: 'expenses' })], new Set(), ROLES, true)

    expect(errors.get(1)).toEqual({ category: 'Already used above' })
    expect(errors.get(2)).toEqual({ category: 'Required', family: 'Required', bucket: 'Not one of the six buckets' })
  })

  it('keeps the name of a category the ledger uses, but lets a later duplicate of it be renamed', () => {
    const drafts = [category('tools', { savedName: 'software' }), category('software-copy', { saved: 1, savedName: 'software' })]

    const errors = categoryDraftErrors(drafts, new Set(['software']), ROLES, true)

    expect(errors.get(0)?.category).toMatch(/keeps its name/)
    expect(errors.has(1)).toBe(false)
  })

  it('marks a role the app does not know, such as a typo, so the save waits until it is fixed', () => {
    const errors = categoryDraftErrors([category('software', { roles: 'revenu, watched' }), category('travel', { roles: 'client-refund, non-deductible' })], new Set(), ROLES, true)

    expect(errors.get(0)).toEqual({ roles: 'Not a role the app knows: revenu' })
    expect(errors.has(1)).toBe(false)
  })

  it('makes the category in lower case', () => {
    const [software] = categoriesOfDrafts([storedWith({ category: 'software', note: 'mine' })], [category(' Software ', { roles: 'Revenue,  watched ,' })])

    expect(software).toMatchObject({
      saved: 0,
      record: { slug: 'software', label: '', family: 'operating', bucket: 'operating', colour: { swatch: null, stored: '' }, roles: ['revenue', 'watched'], vat: 'none' },
    })
  })
})

describe('the categories editor and VAT', () => {
  it('writes a VAT treatment in lower case and refuses one the app does not know', () => {
    expect(categoriesOfDrafts([], [category('software', { saved: null, vat: ' Reverse-Charge ' })])[0]).toMatchObject({ record: { vat: 'reverse-charge' } })
    expect(categoryDraftErrors([category('software', { vat: 'half' })], new Set(), ROLES, true).get(0)).toEqual({ vat: 'Not a VAT treatment the app knows' })
    expect(categoryDraftErrors([category('software', { vat: '' })], new Set(), ROLES, true).size).toBe(0)
  })
})

describe('the categories editor and the owner share', () => {
  const benefit = category('benefits', { saved: 1, family: 'owner', bucket: 'owner-pay', roles: 'owner-benefit' })

  it('takes a whole number from 0 to 100 on an operating category, or blank for none, and writes it as a number', () => {
    expect(categoryDraftErrors([category('ai', { ownerShare: '50' }), category('desk', { ownerShare: '0' }), category('pens', { ownerShare: ' ' }), benefit], new Set(), ROLES, true)).toEqual(
      new Map(),
    )
    expect(categoriesOfDrafts([], [category('ai', { saved: null, ownerShare: ' 50 ' })])[0]).toMatchObject({ record: { ownerShare: 50 } })
    expect(categoriesOfDrafts([], [category('ai', { saved: null, ownerShare: '' })])[0]).toMatchObject({ record: { ownerShare: null } })
  })

  it('refuses a share that is not a whole number from 0 to 100', () => {
    const errors = categoryDraftErrors(
      [category('a', { ownerShare: '101' }), category('b', { ownerShare: '12.5' }), category('c', { ownerShare: '-5' }), category('d', { ownerShare: 'half' }), benefit],
      new Set(),
      ROLES,
      true,
    )

    expect([...errors.values()]).toEqual(Array(4).fill({ ownerShare: 'A whole number from 0 to 100' }))
  })

  it('refuses a share outside operating cost, and any share while no category carries the owner-benefit role', () => {
    expect(categoryDraftErrors([category('fees', { bucket: 'taxes', ownerShare: '10' }), benefit], new Set(), ROLES, true).get(0)).toEqual({ ownerShare: 'Only an operating category holds a share' })
    expect(categoryDraftErrors([category('ai', { ownerShare: '50' }), { ...benefit, roles: '' }], new Set(), ROLES, true).get(0)).toEqual({
      ownerShare: 'Give a category the owner-benefit role first',
    })
  })

  it('checks no share while the owner-pay module is off, since the column is not shown', () => {
    expect(categoryDraftErrors([category('fees', { bucket: 'taxes', ownerShare: 'half' })], new Set(), ROLES, false)).toEqual(new Map())
  })
})

describe('the assets, grants and year-end editors', () => {
  it('turn field text into the fields a record holds: dates as days, numbers as decimal text, a percent as a fraction, a flag as true', () => {
    expect(valueOfDraftText('2025-06-01', 'date')).toBe('2025-06-01')
    expect(valueOfDraftText('1.6.2025', 'date')).toBe('1.6.2025')
    expect(valueOfDraftText('10', 'percent')).toBe('0.1')
    expect(valueOfDraftText(' 1519.20 ', 'amount')).toBe('1519.2')
    expect(valueOfDraftText('lots', 'amount')).toBe('lots')
    expect(valueOfDraftText('TRUE', 'flag')).toBe(true)
    expect(valueOfDraftText('Whole', 'amount-or-word')).toBe('whole')
    expect(valueOfDraftText('2500', 'amount-or-word')).toBe('2500')
    expect(valueOfDraftText(' Computers ', 'word')).toBe('computers')
    expect(valueOfDraftText('   ', 'text')).toBe('')
    expect(valueOfDraftText(' gb82 west 1234 5698 7654 32,, IE29AIBK93115212345678 ', 'iban-list')).toBe('GB82WEST12345698765432, IE29AIBK93115212345678')
    expect(draftTextOf(storedFieldOf(45809), 'date')).toBe('2025-06-01')
    expect(draftTextOf(storedFieldOf(0.1), 'percent')).toBe('10')
    expect(draftTextOf(storedFieldOf(0.125), 'percent')).toBe('12.5')
    expect(draftTextOf(storedFieldOf(true), 'flag')).toBe('TRUE')
  })

  it('draft the fake workbook and make the same records back, so an unchanged tab saves nothing', () => {
    const snapshot = fakeWorkbookSnapshot('2026-10-16T08:00:00.000Z', 'browser')
    const sameBack = <R extends { readonly id: RecordId }>(tab: SpreadsheetTab<R, CompanyBookProblem>, rows: readonly SheetRow[], columns: readonly DraftColumn[], make: DraftFactory<R>) => {
      const stored = storedOf(recordsOfRows(tab, rows))
      const drafts = draftsOfRecords(stored, columns)
      expect(madeOfDrafts(drafts, fieldsOfDrafts(drafts, columns, stored), stored, make)).toEqual(stored.map((read, saved) => ({ saved, record: (read as { readonly record: R }).record })))
    }
    sameBack(ASSETS_TAB, snapshot.assets, assetColumns(['startup-grant']), assetOfFields)
    sameBack(GRANTS_TAB, snapshot.grants, GRANT_COLUMNS, grantOfFields)
    sameBack(YEAR_END_TAB, snapshot['year-end'], YEAR_END_COLUMNS, yearEndLineOfFields)
  })

  it('draft a client with two IBANs, every invoice detail and invoice lines the grid does not show, and make the same record back, so a save keeps them', () => {
    const stored = storedOf(
      recordsOfRows(
        CORE_TABS.clients,
        sheetRowsFromValues([
          ['client', 'name', 'iban', 'address', 'country', 'tax_id', 'invoice_mail', 'mail_language', 'reverse_charge', 'invoice_lines'],
          [
            'northwind',
            'Northwind',
            'GB82WEST12345698765432, IE29AIBK93115212345678',
            '1 Example Road',
            'United Kingdom',
            'GB000000000',
            'ap@northwind.example',
            'hr',
            true,
            'Software services for {month} | Monthly Fee\nCosts billed on',
          ],
        ]),
      ),
    )
    const drafts = draftsOfRecords(stored, CLIENT_COLUMNS)

    expect(madeOfDrafts(drafts, fieldsOfDrafts(drafts, CLIENT_COLUMNS, stored), stored, clientOfFields)).toEqual(
      stored.map((read, saved) => ({ saved, record: (read as { readonly record: unknown }).record })),
    )
  })

  it('give each year-end amount the field its line needs', () => {
    const snapshot = fakeWorkbookSnapshot('2026-10-16T08:00:00.000Z', 'browser')
    const drafts = draftsOfRecords(storedOf(recordsOfRows(YEAR_END_TAB, snapshot['year-end'])), YEAR_END_COLUMNS)
    const amountOf = (line: string): string | undefined => drafts.find((draft) => draft.fields.line === line)?.fields.amount

    expect(amountOf('rate')).toBe('10')
    expect(amountOf('filed-on')).toBe('2026-04-27')
    expect(amountOf('months-of-operation')).toBe('8')
    expect(amountOf('sales')).toBe('57147.33')
  })

  it('check a draft with the kind’s reader, so a record the workbook would leave out cannot be saved', () => {
    const drafts = [
      { saved: null, fields: { asset: 'Laptop', bought: '2026-01-09', cost_net: '749.50', group: 'computers' } },
      { saved: null, fields: { asset: 'Lamp', bought: '2026-01-09', cost_net: '-1', group: 'other' } },
    ]
    const columns = assetColumns([])
    const assets = made(drafts, columns, assetOfFields)
    const fields = fieldsOfDrafts(drafts, columns, [])

    expect(assets.map((draft) => ('record' in draft ? [draft.record.name, draft.record.inUse, draft.record.costNet] : companyBookWords.bookProblem(draft.refused)))).toEqual([
      ['Laptop', '2026-01-09', 74950],
      'cost_net must be more than zero',
    ])
    expect(draftOutcomes(assets, fields, (records) => readAssets(records, new Set()), companyBookWords.bookProblem)).toEqual([
      { kept: true, reasons: [] },
      { kept: false, reasons: ['cost_net must be more than zero'] },
    ])
    const grant = [{ saved: null, fields: { grant: 'Startup', received: '2026-01-09', amount: '100', release: 'fixed-then-assets' } }]
    expect(
      draftOutcomes(
        made(grant, GRANT_COLUMNS, grantOfFields),
        fieldsOfDrafts(grant, GRANT_COLUMNS, []),
        (records: RecordsRead<ReturnType<typeof grantOfFields>, CompanyBookProblem>) => readGrants(records),
        companyBookWords.bookProblem,
      ),
    ).toEqual([{ kept: false, reasons: ['a fixed-then-assets release needs fixed_part and variable_part'] }])
    const [rate] = made([{ saved: null, fields: { year: '2025', statement: 'tax', line: 'rate', amount: '10' } }], YEAR_END_COLUMNS, yearEndLineOfFields)
    expect(rate).toMatchObject({ record: { figure: { kind: 'rate', basisPoints: 1000 } } })
    expect(draftOutcomes([rate!], [{}], (records) => readYearEnd(records, new Set()), companyBookWords.bookProblem).map((outcome) => outcome.kept)).toEqual([true])
  })
})

describe('the name check the categories and accounts editors share', () => {
  it('needs a name, used once, kept while the ledger uses it, and in the slug format when new', () => {
    expect(nameFieldProblem(' ', '', new Set(), false, 'account')).toEqual({ kind: 'required' })
    expect(nameFieldProblem('Main', '', new Set(['main']), false, 'account')).toEqual({ kind: 'used-above' })
    expect(nameFieldProblem('new', 'old', new Set(), true, 'category')).toEqual({ kind: 'keeps-name', name: 'old' })
    expect(nameFieldProblem('Two words', '', new Set(), false, 'category')).toEqual({ kind: 'slug-format' })
    expect(nameFieldProblem('Two words', 'two words', new Set(), false, 'category')).toBeNull()
    expect(nameFieldProblem('main', '', new Set(), false, 'account')).toBeNull()
  })
})

describe('the accounts editor', () => {
  it('needs a name, each once, keeps a used name and checks a currency if one is given', () => {
    const errors = accountDraftErrors(
      [account('main'), account('Main', { saved: null, savedName: '' }), account('savings', { savedName: 'old' }), account('cards', { currency: 'EURO' })],
      new Set(['old']),
    )

    expect(errors.get(1)).toEqual({ account: 'Already used above' })
    expect(errors.get(2)?.account).toMatch(/keeps its name/)
    expect(errors.get(3)?.currency).toMatch(/three-letter/)
    expect(errors.has(0)).toBe(false)
  })

  it('keeps the name of the first of two accounts that share a used name, but lets the later one be renamed', () => {
    const drafts = [account('main', { savedName: 'main' }), account('main-copy', { saved: 1, savedName: 'main' })]

    const errors = accountDraftErrors(drafts, new Set(['main']))

    expect(errors.has(0)).toBe(false)
    expect(errors.has(1)).toBe(false)
    expect(accountDraftErrors([account('other', { savedName: 'main' }), drafts[1]!], new Set(['main'])).get(0)?.account).toMatch(/keeps its name/)
  })

  it('makes the account with a normalised IBAN and an upper-case currency', () => {
    expect(accountsOfDrafts([], [account('Main', { saved: null, iban: 'xx00 fake 0001', currency: 'eur' })])).toMatchObject([
      { saved: null, record: { slug: 'main', label: '', iban: 'XX00FAKE0001', currency: 'EUR' } },
    ])
  })
})

describe('the export reminder', () => {
  const now = new Date('2026-10-16T09:00:00.000Z')

  it('stays quiet while every change is exported or the oldest is under a week old', () => {
    expect(exportReminderDue(null, now)).toBe(false)
    expect(exportReminderDue('2026-10-09T09:00:01.000Z', now)).toBe(false)
  })

  it('speaks up once the oldest unexported change is seven days old', () => {
    expect(exportReminderDue('2026-10-09T09:00:00.000Z', now)).toBe(true)
  })
})
