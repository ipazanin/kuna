import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'

import { writeAccount } from '../src/apps/company/accounts/application/accountWrites'
import { accountDraftsOf, accountsOfDrafts, storedAccountAt, unreadAccounts } from '../src/apps/company/accounts/domain/accountDrafts'
import type { AccountDraft } from '../src/apps/company/accounts/domain/accountDrafts'
import { accountOfFields } from '../src/apps/company/workbook/domain/accountsReading'
import type { AccountRecord } from '../src/apps/company/workbook/domain/accountsReading'
import type { CompanyBookProblem } from '../src/apps/company/workbook/domain/companyBookProblem'
import { ACCOUNT_RECORDS } from '../src/apps/company/workbook/domain/coreKinds'
import { companyBooksOf } from '../src/apps/company/workbook/domain/readWorkbook'
import { BY_HAND_SOURCES } from '../src/apps/company/workbook/domain/workbook'
import type { CompanyBooks } from '../src/apps/company/workbook/domain/readWorkbook'
import { WorkbookWriteRefused } from '../src/shared/storage/application/workbookWriteRefused'
import { recordIdOf } from '../src/shared/storage/domain/recordId'
import { NO_RECORDS, storedOf } from '../src/shared/storage/domain/recordsRead'
import type { ReadRecord, RecordsRead } from '../src/shared/storage/domain/recordsRead'
import { storedFieldOfValue } from '../src/shared/storage/domain/storedFields'
import { browserHarness, forgetCaches } from './fixtures/writeBack'
import type { WriteBackHarness } from './fixtures/writeBack'

const used = new Set<string>()
afterEach(async () => forgetCaches(used))

type Store = WriteBackHarness<CompanyBooks>['store']

function spare(slug: string): AccountRecord {
  return { slug, label: '', iban: '', currency: '', bank: '', sources: BY_HAND_SOURCES, id: recordIdOf(ACCOUNT_RECORDS, slug) }
}

function storedAccounts(store: Store) {
  return storedOf(store.state.records?.accounts ?? NO_RECORDS)
}

function slugs(store: Store): string[] {
  return storedAccounts(store).map(({ fields }) => fields.account?.text ?? '')
}

/** Books with three accounts no ledger row names, so each can be renamed or deleted. */
async function booksWithSpares(): Promise<Store> {
  const { store } = await browserHarness(used)
  await store.write('Spares', (unit) => {
    for (const slug of ['spare-one', 'spare-two', 'spare-three']) writeAccount(unit, companyBooksOf(store.state)!, null, spare(slug))
  })
  return store
}

/** The edit page of an account as it fills: the stored rows it read and the draft of the account it opens. */
function fill(store: Store, slug: string): { readonly rows: ReturnType<typeof storedAccounts>; readonly draft: AccountDraft } {
  const rows = storedAccounts(store)
  const drafts = accountDraftsOf(rows, store.state.workbook!.accounts)
  return { rows, draft: drafts[storedAccountAt(rows, slug, 1)!]! }
}

/** Another device takes an account out, and the sync brings the books back without it. */
async function removedElsewhere(store: Store, slug: string): Promise<void> {
  const row = storedAccounts(store).find(({ fields }) => fields.account?.text === slug)!
  await store.write('Elsewhere', (unit) => writeAccount(unit, companyBooksOf(store.state)!, row, null))
}

describe("an account's edit page left open while a sync takes out an earlier account", () => {
  it('deletes the account it filled from, not the one that moved into its place', async () => {
    const store = await booksWithSpares()
    const page = fill(store, 'spare-two')

    await removedElsewhere(store, 'spare-one')
    await store.write('Delete', (unit) => writeAccount(unit, companyBooksOf(store.state)!, page.rows[page.draft.saved!]!, null))

    expect(slugs(store)).toContain('spare-three')
    expect(slugs(store)).not.toContain('spare-two')
  })

  it('saves over the account it filled from, and leaves the one that moved into its place as it was', async () => {
    const store = await booksWithSpares()
    const page = fill(store, 'spare-two')

    await removedElsewhere(store, 'spare-one')
    const [made] = accountsOfDrafts(page.rows, [{ ...page.draft, account: 'spare-renamed' }])
    await store.write('Save', (unit) => writeAccount(unit, companyBooksOf(store.state)!, page.rows[page.draft.saved!]!, 'record' in made! ? made.record : null))

    expect(slugs(store)).toEqual(expect.arrayContaining(['spare-three', 'spare-renamed']))
    expect(slugs(store)).not.toContain('spare-two')
  })

  it('refuses to save once the account it filled from is gone', async () => {
    const store = await booksWithSpares()
    const page = fill(store, 'spare-two')

    await removedElsewhere(store, 'spare-two')
    const [made] = accountsOfDrafts(page.rows, [{ ...page.draft, label: 'Spare' }])

    await expect(store.write('Save', (unit) => writeAccount(unit, companyBooksOf(store.state)!, page.rows[page.draft.saved!]!, 'record' in made! ? made.record : null))).rejects.toThrow(
      WorkbookWriteRefused,
    )
    expect(slugs(store)).toEqual(expect.arrayContaining(['spare-three']))
  })
})

describe('accounts that share a short name', () => {
  const row = (name: string, iban: string, more: Readonly<Record<string, string>> = {}): ReadRecord<AccountRecord> => {
    const fields = { account: storedFieldOfValue(name), iban: storedFieldOfValue(iban), ...Object.fromEntries(Object.entries(more).map(([field, text]) => [field, storedFieldOfValue(text)])) }
    return { record: accountOfFields(fields), id: recordIdOf(ACCOUNT_RECORDS, name.toLowerCase()), label: [name], fields }
  }
  const read: RecordsRead<AccountRecord, CompanyBookProblem> = {
    records: [row('main', 'XX00FAKE0001'), row('savings', ''), row('Main', 'XX00FAKE0002', { label: 'Spare', currency: 'eur', bank: ' Primjer banka ' })],
    refused: [],
  }

  it('are each listed as unread, told apart by which of them each is and what its row says of it, so the later one has a page of its own', () => {
    expect(unreadAccounts(read)).toEqual([
      { slug: 'main', copy: 1, label: '', iban: 'XX00FAKE0001', currency: '', bank: '', problem: { kind: 'account-named-twice', account: 'main' } },
      { slug: 'main', copy: 2, label: 'Spare', iban: 'XX00FAKE0002', currency: 'EUR', bank: 'Primjer banka', problem: { kind: 'account-named-twice', account: 'main' } },
    ])
    const stored = storedOf(read)
    expect(storedAccountAt(stored, 'main', 1)).toBe(0)
    expect(storedAccountAt(stored, 'main', 2)).toBe(2)
    expect(storedAccountAt(stored, 'main', 3)).toBeNull()
  })
})
