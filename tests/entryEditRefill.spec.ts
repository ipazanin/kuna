// @vitest-environment jsdom
import { nextTick, shallowReactive } from 'vue'
import { describe, expect, it } from 'vitest'

import { comparedEntryForm, entryFormFromBooks } from '../src/apps/spending/entries/presentation/useEntryFields'
import type { StoredRow } from '../src/apps/spending/workbook/domain/transaction'
import type { TransactionItem } from '../src/apps/spending/workbook/domain/transactionItem'
import { accountMoneyFromAmount } from '../src/shared/money/accountMoney'
import type { RecordId } from '../src/shared/storage/domain/recordId'
import { useEditPageForm } from '../src/shared/ui/useEditPageForm'
import { ACCOUNTS, CASH, row, wholeItems } from './fixtures/spending'

/** The books an entry's page reads: the rows, their items and receipts, and the accounts. */
interface Books {
  workbook: { rows: readonly StoredRow[]; items: readonly TransactionItem[]; receipts: []; accounts: typeof ACCOUNTS } | null
  status: string
}

const bakery = row(CASH, '2026-10-12', -12, 'Food/Eating out', { payee: 'Bakery' })

const booksOf = (rows: readonly StoredRow[], items: readonly TransactionItem[]): Books['workbook'] => ({ rows, items, receipts: [], accounts: ACCOUNTS })

/** Two parts typed by hand on the entry, which open in the parts editor. */
function halves(entry: StoredRow): TransactionItem[] {
  const [whole] = wholeItems([entry])
  return [
    { ...whole!, id: 'part-one' as RecordId, amount: accountMoneyFromAmount(-6) },
    { ...whole!, id: 'part-two' as RecordId, amount: accountMoneyFromAmount(-6) },
  ]
}

/** An entry's edit page on books a test can sync, filled as the page fills it. */
function entryPageOn(workbook: Books['workbook']) {
  const state = shallowReactive<Books>({ workbook, status: 'ready' })
  const page = useEditPageForm({
    books: state,
    address: [],
    adding: () => false,
    named: () => state.workbook?.rows.find((entry) => entry.id === bakery.id) ?? null,
    fill: (shown) => {
      const books = state.workbook!
      const transactions = { records: books.rows.map((held) => ({ record: held, id: held.id, label: [], fields: {} })), refused: [] }
      return entryFormFromBooks(books, { transactions }, shown)
    },
    compared: comparedEntryForm,
  })
  return { state, page }
}

describe("an entry's edit page", () => {
  it('fills again from the synced entry when nothing was typed, so a save never writes the old payee back over it', async () => {
    const { state, page } = entryPageOn(booksOf([bakery], wholeItems([bakery])))

    const synced = { ...bakery, payee: 'Corner bakery' }
    state.workbook = booksOf([synced], wholeItems([synced]))
    await nextTick()

    expect(page.form.value?.payee).toBe('Corner bakery')
    expect(page.changed.value).toBe(false)
  })

  it('keeps what was typed through a sync that changes the entry', async () => {
    const { state, page } = entryPageOn(booksOf([bakery], wholeItems([bakery])))

    page.form.value!.note = 'Birthday cake'
    const synced = { ...bakery, payee: 'Corner bakery' }
    state.workbook = booksOf([synced], wholeItems([synced]))
    await nextTick()

    expect(page.form.value?.payee).toBe('Bakery')
    expect(page.form.value?.note).toBe('Birthday cake')
    expect(page.changed.value).toBe(true)
  })

  it('opens an entry split by hand in its parts, and keeps them as they were when a sync brings it back the same, though a fill numbers them afresh', async () => {
    const { state, page } = entryPageOn(booksOf([bakery], halves(bakery)))
    const filled = page.form.value

    state.workbook = booksOf([bakery], halves(bakery))
    await nextTick()

    expect(filled?.split?.parts.map((part) => part.held)).toEqual(['part-one', 'part-two'])
    expect(page.form.value).toBe(filled)
    expect(page.changed.value).toBe(false)
  })
})
