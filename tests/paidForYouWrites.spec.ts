import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { newEntry } from '../src/apps/spending/entries/application/entryWrites'
import type { EntryDraft } from '../src/apps/spending/entries/application/entryWrites'
import { addPaidForYou, changePaidForYou, deletePaidForYou, paidForYouInstead, paidFromAccount } from '../src/apps/spending/entries/application/paidForYouWrites'
import type { PaidBy } from '../src/apps/spending/entries/application/paidForYouWrites'
import type { ShownTarget } from '../src/apps/spending/links/application/linkTargets'
import type { MovementTarget } from '../src/apps/spending/links/domain/linkTarget'
import { codecOfSpendingKind } from '../src/apps/spending/workbook/application/spendingCodecs'
import type { ItemizedRow } from '../src/apps/spending/workbook/domain/rowItems'
import { ACCOUNT_RECORDS, CATEGORY_RECORDS, ITEM_RECORDS, TRANSACTION_RECORDS } from '../src/apps/spending/workbook/domain/spendingKinds'
import type { SpendingBooks } from '../src/apps/spending/workbook/domain/spendingBooks'
import { BLANK_CELLS, storedRowOf } from '../src/apps/spending/workbook/domain/transaction'
import type { StoredRow } from '../src/apps/spending/workbook/domain/transaction'
import { spendingDocumentOf } from '../src/apps/spending/workbook/infrastructure/spendingDocument'
import { parseCivilDate } from '../src/shared/calendar/civilDate'
import { accountMoneyFromAmount } from '../src/shared/money/accountMoney'
import { moneyFromAmount } from '../src/shared/money/money'
import type { WorkbookStore } from '../src/shared/storage/application/createWorkbookStore'
import type { RecordKind } from '../src/shared/storage/domain/recordKind'
import { ACCOUNTS, CASH, CATEGORIES, MOVEMENT_LINK, OTP, category, paidForYouRow, row, wholeItems } from './fixtures/spending'
import { SPENDING, browserHarness, forgetCaches } from './fixtures/writeBack'

/** What Loans was asked, in order, each with the payees the Spending file on screen held at that moment. */
const loans = vi.hoisted(() => ({
  log: [] as string[],
  asked: [] as unknown[],
  refuse: null as string | null,
  refuseUndo: null as string | null,
  spendingPayees: (): readonly string[] => [],
}))
vi.mock('../src/apps/loans/facts', async (original) => {
  const step = (name: string, asked: unknown) => {
    if (loans.refuse !== null) throw new Error(loans.refuse)
    loans.log.push(`loans ${name} [${loans.spendingPayees().join(', ')}]`)
    loans.asked.push(asked)
    return {
      undo: async () => {
        if (loans.refuseUndo !== null) throw new Error(loans.refuseUndo)
        loans.log.push(`loans undo ${name} [${loans.spendingPayees().join(', ')}]`)
      },
    }
  }
  return {
    ...(await original<typeof import('../src/apps/loans/facts')>()),
    addMovement: async (movement: unknown) => ({
      ...step('add', movement),
      link: { app: 'loans', kind: 'movement', key: 'movement-1', due: null },
      to: { path: '/loans/informal-loan/movement', query: { movement: 'movement-1' } },
    }),
    changeMovement: async (link: unknown, change: unknown) => step('change', { link, change }),
    deleteMovement: async (link: unknown) => step('delete', { link }),
  }
})

const on = (date: string) => parseCivilDate(date)!
const GROCERIES = category('Food/Groceries').id
const TITLES = { loans: 'Movement written from Spending', spending: 'Entry saved' }
const NOTES = { interest: 'Interest', difference: 'Difference' }

const PETRA: PaidBy = {
  kind: 'informal-loan',
  link: { app: 'loans', kind: 'informal-loan', key: 'loan-petra', due: null },
  name: 'To Petra',
  counterparty: 'Petra',
  direction: 'owed-to-you',
  to: { path: '/loans' },
}
const MARKO: PaidBy = { ...PETRA, link: { ...PETRA.link, key: 'loan-marko' }, name: 'From Marko', counterparty: 'Marko', direction: 'you-owe' }

/** Petra paid €50 at Konzum for you on 5 Oct, linked to her repaid-in-kind movement. */
const PAID = paidForYouRow('2026-10-05', -50, 'Food/Groceries', { payee: 'Konzum' })
const PAID_MOVEMENT: ShownTarget & MovementTarget = {
  kind: 'movement',
  link: MOVEMENT_LINK,
  loan: PETRA.link,
  loanName: PETRA.name,
  counterparty: PETRA.counterparty,
  direction: PETRA.direction,
  day: on('2026-10-05'),
  movement: 'repaid-in-kind',
  amount: moneyFromAmount(50),
  to: { path: '/loans/informal-loan/movement' },
}
const TYPED_IN_CASH = row(CASH, '2026-10-06', -30, 'Food/Groceries', { payee: 'Pekara' })

/** An entry as typed, needing nothing added before it. */
const drafted = (entry: ItemizedRow): EntryDraft => ({ entry, prepare: () => undefined })

describe('money someone else paid for you, written to Loans and Spending', () => {
  const used = new Set<string>()
  afterEach(async () => {
    Object.assign(loans, { log: [], asked: [], refuse: null, refuseUndo: null, spendingPayees: () => [] })
    await forgetCaches(used)
  })

  function stored<R>(kind: RecordKind<R>, records: readonly R[]) {
    const codec = codecOfSpendingKind(kind)
    return { [kind.name]: records.map((record) => codec.fieldsOf(record)) }
  }

  async function fileOf(rows: readonly StoredRow[]) {
    const document = spendingDocumentOf('2026-10-07T09:00:00.000Z', {
      ...stored(ACCOUNT_RECORDS, ACCOUNTS),
      ...stored(CATEGORY_RECORDS, CATEGORIES),
      ...stored(
        TRANSACTION_RECORDS,
        rows.map((held) => storedRowOf(held, BLANK_CELLS)),
      ),
      ...stored(ITEM_RECORDS, wholeItems(rows)),
    })
    const { store } = await browserHarness<SpendingBooks>(used, document, SPENDING)
    loans.spendingPayees = () => (store.state.workbook?.transactions ?? []).map((held) => held.payee)
    const place = { currency: OTP.currency, categories: store.state.workbook!.categories, language: 'en' as const, notes: NOTES }
    return { store, place }
  }

  function entryIn(store: WorkbookStore<SpendingBooks>, payee: string): ItemizedRow {
    const held = store.state.workbook!.transactions.find((transaction) => transaction.payee === payee)!
    return { row: held, items: store.state.workbook!.items.filter((item) => item.transaction === held.id) }
  }

  const filed = (store: WorkbookStore<SpendingBooks>) =>
    store.state.workbook!.transactions.map((held) => [held.payee, held.account, store.state.workbook!.items.filter((item) => item.transaction === held.id).map((item) => [item.category, item.link])])

  it('adds the movement in Loans first, then the entry with no account under its category linked to it, and one Undo takes back the entry and then the movement', async () => {
    const { store, place } = await fileOf([TYPED_IN_CASH])
    const typed = newEntry({ account: null, date: on('2026-10-05'), amount: accountMoneyFromAmount(-50), payee: 'Konzum', category: GROCERIES, note: '', labels: [] })

    const result = await addPaidForYou(store, drafted(typed), PETRA, place, TITLES)

    expect(loans.asked).toEqual([{ loan: 'loan-petra', day: on('2026-10-05'), kind: 'repaid-in-kind', amount: moneyFromAmount(50), note: 'Konzum' }])
    expect(filed(store)).toEqual([
      ['Konzum', null, [[GROCERIES, MOVEMENT_LINK]]],
      ['Pekara', CASH.id, [[GROCERIES, null]]],
    ])
    if (result.outcome !== 'linked') throw new Error(result.outcome)
    expect(await result.undo()).toEqual({ kept: false })
    expect(loans.log).toEqual(['loans add [Pekara]', 'loans undo add [Pekara]'])
  })

  it('adds borrowed in kind on a loan you owe, and writes nothing when Loans refuses it', async () => {
    const { store, place } = await fileOf([])
    const typed = newEntry({ account: null, date: on('2026-10-05'), amount: accountMoneyFromAmount(-50), payee: 'Konzum', category: GROCERIES, note: '', labels: [] })
    loans.refuse = 'Loans is not open.'

    expect(await addPaidForYou(store, drafted(typed), MARKO, place, TITLES)).toMatchObject({ outcome: 'not-added' })
    expect(store.state.writes).toEqual([])

    loans.refuse = null
    await addPaidForYou(store, drafted(typed), MARKO, place, TITLES)
    expect(loans.asked).toEqual([expect.objectContaining({ loan: 'loan-marko', kind: 'borrowed-in-kind' })])
  })

  it('turns typed money out on an account into money someone else paid for you, Loans first, keeping its category, and one Undo takes back both', async () => {
    const { store, place } = await fileOf([TYPED_IN_CASH])
    const before = entryIn(store, 'Pekara')
    const typed = { row: { ...before.row, account: null }, items: before.items }

    const result = await paidForYouInstead(store, before, drafted(typed), PETRA, place, TITLES)

    expect(loans.log).toEqual(['loans add [Pekara]'])
    expect(loans.asked).toEqual([{ loan: 'loan-petra', day: on('2026-10-06'), kind: 'repaid-in-kind', amount: moneyFromAmount(30), note: 'Pekara' }])
    expect(filed(store)).toEqual([['Pekara', null, [[GROCERIES, MOVEMENT_LINK]]]])
    if (result.outcome !== 'linked') throw new Error(result.outcome)
    await result.undo()
    expect(filed(store)).toEqual([['Pekara', CASH.id, [[GROCERIES, null]]]])
  })

  it('never turns a row a statement brought into money someone else paid for you, and asks Loans nothing', async () => {
    const fromBank = row(OTP, '2026-10-06', -30, 'Food/Groceries', { payee: 'Pekara', source: 'statement', importKey: 'otp-1' })
    const { store, place } = await fileOf([fromBank])
    const before = entryIn(store, 'Pekara')

    expect(await paidForYouInstead(store, before, drafted({ row: { ...before.row, account: null }, items: before.items }), PETRA, place, TITLES)).toMatchObject({ outcome: 'not-added' })
    expect(loans.log).toEqual([])
  })

  it('changes the movement in Loans first when the amount or the loan moves, its kind following the loan, and one Undo takes back the entry and then the movement', async () => {
    const { store } = await fileOf([PAID])
    const before = entryIn(store, 'Konzum')
    const typed = { row: { ...before.row, amount: accountMoneyFromAmount(-45) }, items: before.items.map((item) => ({ ...item, amount: accountMoneyFromAmount(-45) })) }

    const result = await changePaidForYou(store, before, drafted(typed), PAID_MOVEMENT, MARKO, TITLES)

    expect(loans.asked).toEqual([{ link: MOVEMENT_LINK, change: { loan: 'loan-marko', day: on('2026-10-05'), kind: 'borrowed-in-kind', amount: moneyFromAmount(45) } }])
    expect(store.state.workbook!.transactions.map((held) => held.amount)).toEqual([accountMoneyFromAmount(-45)])
    if (result.outcome !== 'written') throw new Error(result.outcome)
    expect(await result.undo()).toEqual({ kept: false })
    expect(store.state.workbook!.transactions.map((held) => held.amount)).toEqual([PAID.amount])
    expect(loans.log).toEqual(['loans change [Konzum]', 'loans undo change [Konzum]'])
  })

  it('saves a new payee alone in Spending, since the movement stays as it is', async () => {
    const { store } = await fileOf([PAID])
    const before = entryIn(store, 'Konzum')

    const result = await changePaidForYou(store, before, drafted({ ...before, row: { ...before.row, payee: 'Konzum Savska' } }), PAID_MOVEMENT, PETRA, TITLES)

    expect(result.outcome).toBe('written')
    expect(loans.log).toEqual([])
    expect(filed(store)).toEqual([['Konzum Savska', null, [[GROCERIES, MOVEMENT_LINK]]]])
  })

  it('writes nothing when Loans refuses the change, and offers Undo of the change alone when Spending then fails', async () => {
    const { store } = await fileOf([PAID])
    const before = entryIn(store, 'Konzum')
    const typed = { row: { ...before.row, amount: accountMoneyFromAmount(-45) }, items: before.items.map((item) => ({ ...item, amount: accountMoneyFromAmount(-45) })) }
    loans.refuse = 'The movement was changed in Loans.'

    expect(await changePaidForYou(store, before, drafted(typed), PAID_MOVEMENT, PETRA, TITLES)).toMatchObject({ outcome: 'not-written' })
    expect(store.state.writes).toEqual([])

    loans.refuse = null
    const gone = { row: { ...before.row, id: row(OTP, '2026-10-09', -1, null).id }, items: before.items }
    const half = await changePaidForYou(store, gone, drafted({ ...typed, row: { ...typed.row, id: gone.row.id } }), PAID_MOVEMENT, PETRA, TITLES)
    if (half.outcome !== 'half-written') throw new Error(half.outcome)
    expect(half.first).toBe('loans')
    await half.undoFirst()
    expect(loans.log).toEqual(['loans change [Konzum]', 'loans undo change [Konzum]'])
  })

  it('deletes the entry first and the movement after, and one Undo puts the movement back and then the entry', async () => {
    const { store } = await fileOf([PAID, TYPED_IN_CASH])

    const result = await deletePaidForYou(store, PAID, TITLES)

    expect(loans.asked).toEqual([{ link: MOVEMENT_LINK }])
    if (result.outcome !== 'written') throw new Error(result.outcome)
    expect(await result.undo()).toEqual({ kept: false })
    expect(loans.log).toEqual(['loans delete [Pekara]', 'loans undo delete [Pekara]'])
    expect(filed(store)).toEqual([
      ['Konzum', null, [[GROCERIES, MOVEMENT_LINK]]],
      ['Pekara', CASH.id, [[GROCERIES, null]]],
    ])
  })

  it('keeps the entry deleted when Loans refuses to put the movement back, so no link names a movement that is gone', async () => {
    const { store } = await fileOf([PAID])
    const result = await deletePaidForYou(store, PAID, TITLES)
    if (result.outcome !== 'written') throw new Error(result.outcome)
    loans.refuseUndo = 'The loan was deleted in Loans.'

    expect(await result.undo()).toMatchObject({ kept: true })
    expect(store.state.workbook!.transactions).toEqual([])
  })

  it('offers Undo of the deleted entry alone when Loans refuses to delete the movement', async () => {
    const { store } = await fileOf([PAID])
    loans.refuse = 'Loans is not open.'

    const result = await deletePaidForYou(store, PAID, TITLES)

    if (result.outcome !== 'half-written') throw new Error(result.outcome)
    expect(result.first).toBe('spending')
    expect(store.state.workbook!.transactions).toEqual([])
    await result.undoFirst()
    expect(filed(store)).toEqual([['Konzum', null, [[GROCERIES, MOVEMENT_LINK]]]])
  })

  it('puts the entry on an account first, its link off and its category kept, then deletes the movement, and one Undo takes back both', async () => {
    const { store } = await fileOf([PAID])
    const before = entryIn(store, 'Konzum')

    const result = await paidFromAccount(store, before, drafted({ ...before, row: { ...before.row, account: CASH.id } }), TITLES)

    expect(loans.log).toEqual(['loans delete [Konzum]'])
    expect(filed(store)).toEqual([['Konzum', CASH.id, [[GROCERIES, null]]]])
    if (result.outcome !== 'written') throw new Error(result.outcome)
    await result.undo()
    expect(filed(store)).toEqual([['Konzum', null, [[GROCERIES, MOVEMENT_LINK]]]])
  })
})
