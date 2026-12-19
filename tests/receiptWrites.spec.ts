import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'

import { accountBalance } from '../src/apps/spending/accounts/domain/accountBalance'
import { spendingFigures } from '../src/apps/spending/analytics/domain/spendingFigures'
import { deleteInto } from '../src/apps/spending/categories/application/categoryWrites'
import { removeEntry, removeSplitOf, writeEntrySplit } from '../src/apps/spending/entries/application/entryWrites'
import { writeRows } from '../src/apps/spending/entries/application/rowRecords'
import { entrySplit } from '../src/apps/spending/entries/domain/entrySplit'
import type { PartChoices } from '../src/apps/spending/entries/domain/entrySplit'
import { newLabel } from '../src/apps/spending/labels/domain/labels'
import { addLabel, labelRows } from '../src/apps/spending/labels/application/labelWrites'
import { RECEIPT_WRITES } from '../src/apps/spending/receipts/application/receiptRecords'
import { writeReceiptSplit } from '../src/apps/spending/receipts/application/receiptWrites'
import { openingLineChoices, receiptSplit, repickedLineChoices, rowPlace } from '../src/apps/spending/receipts/domain/receiptSplit'
import type { ReceiptDraft } from '../src/apps/spending/receipts/domain/receiptSplit'
import { joinWithTyped, writeDryRun } from '../src/apps/spending/statements/application/statementWrites'
import { withRuleLabels } from '../src/apps/spending/statements/domain/spendingCategorisation'
import { reviewCount, reviewQueue } from '../src/apps/spending/statements/domain/reviewQueue'
import { statementDryRun } from '../src/apps/spending/statements/domain/statementDryRun'
import { SETTING_WRITES } from '../src/apps/spending/workbook/application/settingWrites'
import { setSetting } from '../src/shared/storage/application/settingWrites'
import { codecOfSpendingKind } from '../src/apps/spending/workbook/application/spendingCodecs'
import type { SpendingBooks } from '../src/apps/spending/workbook/domain/spendingBooks'
import { ACCOUNT_RECORDS, CATEGORY_RECORDS, SETTING_RECORDS } from '../src/apps/spending/workbook/domain/spendingKinds'
import { settingRow } from '../src/shared/storage/domain/settingRows'
import { storedRowOf } from '../src/apps/spending/workbook/domain/transaction'
import type { StoredRow, Transaction } from '../src/apps/spending/workbook/domain/transaction'
import { plainLineOf } from '../src/apps/spending/workbook/domain/beforeItems'
import { BANK_SYNC_APPLICATION_KEY } from '../src/apps/spending/workbook/domain/spendingSettings'
import { readSpendingBook } from '../src/apps/spending/workbook/domain/readSpendingBook'
import { BY_DAYS, OUT_OF_EVENTS } from '../src/apps/spending/workbook/domain/event'
import { spendingDocumentOf } from '../src/apps/spending/workbook/infrastructure/spendingDocument'
import { NO_RATES } from '../src/shared/money/rateBook'
import type { WorkbookStore } from '../src/shared/storage/application/createWorkbookStore'
import type { RecordKind } from '../src/shared/storage/domain/recordKind'
import { recordIdOf } from '../src/shared/storage/domain/recordId'
import type { RecordId } from '../src/shared/storage/domain/recordId'
import { recordsOf } from '../src/shared/storage/domain/recordsRead'
import type { TransactionItem } from '../src/apps/spending/workbook/domain/transactionItem'
import { accountMoneyFromAmount } from '../src/shared/money/accountMoney'
import { moneyFromAmount } from '../src/shared/money/money'
import { en as receiptWords } from '../src/apps/spending/receipts/application/words'
import { civil, month } from './fixtures/ledger'
import { ACCOUNTS, ACCOUNTS_BY_HAND, CASH, CATEGORIES, addEntries, category, filedRows, row, wholeItems, wholeReceiptLines } from './fixtures/spending'
import { SPENDING, browserHarness, forgetCaches } from './fixtures/writeBack'

/** The fixture's accounts kept by hand, since these checks type rows, which an account the bank fills refuses. */
const [OTP] = ACCOUNTS_BY_HAND

const used = new Set<string>()

afterEach(async () => {
  await forgetCaches(used)
})

function stored<R>(kind: RecordKind<R>, records: readonly R[]) {
  const codec = codecOfSpendingKind(kind)
  return { [kind.name]: records.map((record) => codec.fieldsOf(record)) }
}

async function spendingStore(): Promise<WorkbookStore<SpendingBooks>> {
  const document = spendingDocumentOf('2026-11-04T09:00:00.000Z', { ...stored(ACCOUNT_RECORDS, ACCOUNTS_BY_HAND), ...stored(CATEGORY_RECORDS, CATEGORIES) })
  const { store } = await browserHarness(used, document, SPENDING)
  return store
}

const DRAFT: ReceiptDraft = {
  merchant: ' Corner market ',
  merchantOib: '',
  buyerOib: '',
  issuedOn: civil('2026-11-03'),
  issuedTime: '18:42',
  total: moneyFromAmount(23.49),
  jir: '1a2b3c4d-0000-4000-8000-1234567890ab',
  zki: '',
  readBy: '',
  photo: '',
  latitude: '',
  longitude: '',
}
const GROCERIES = category('Food/Groceries')
const WHOLE = wholeReceiptLines(moneyFromAmount(23.49), GROCERIES.id)

async function withRow(store: WorkbookStore<SpendingBooks>, added: StoredRow): Promise<Transaction> {
  await store.write('Added', (unit) => addEntries(unit, store.state.records!, [added]))
  return store.state.workbook!.transactions.find((held) => held.id === added.id)!
}

function bookSums(store: WorkbookStore<SpendingBooks>) {
  const book = store.state.workbook!
  return book.accounts.map((account) => accountBalance(account, book.transactions, civil('2026-11-30')))
}

describe('a confirmed receipt', () => {
  it('writes the receipt, its line and the matched row in one write, and one Undo takes it all back', async () => {
    const store = await spendingStore()
    const card = await withRow(store, row(OTP, '2026-11-04', -23.49, null, { source: 'statement', importKey: 'key-1', categorisedBy: null }))
    const before = store.state.workbook!.transactions

    const written = await store.write('Saved', (unit) =>
      writeReceiptSplit(unit, store.state.records!, receiptSplit(DRAFT, rowPlace(card, store.state.workbook?.items ?? []), WHOLE, receiptWords.difference)),
    )

    const book = store.state.workbook!
    expect(book.problems).toEqual([])
    expect(filedRows(book)).toMatchObject([{ id: card.id, category: GROCERIES.id, categorisedBy: 'person', payee: 'Corner market', source: 'statement', importKey: 'key-1' }])
    expect(book.receipts).toMatchObject([{ transaction: card.id, merchant: 'Corner market', issuedOn: civil('2026-11-03'), issuedTime: '18:42', total: moneyFromAmount(23.49), readBy: '', photo: '' }])
    expect(book.items).toMatchObject([{ transaction: card.id, amount: accountMoneyFromAmount(-23.49), category: GROCERIES.id, note: '' }])
    expect(reviewCount(book)).toBe(0)

    await store.undo(store.state.writes.find((write) => write.receipt === written)!)

    expect(store.state.workbook!.transactions).toEqual(before)
    expect(store.state.workbook!.receipts).toEqual([])
    expect(store.state.workbook!.items).toMatchObject([{ transaction: card.id, receipt: null, category: null }])
  })

  it("takes the merchant from the row when you typed none, and keeps the row's own payee when you did", async () => {
    const card = row(OTP, '2026-11-04', -23.49, null, { payee: 'POS 0412' })

    expect(receiptSplit({ ...DRAFT, merchant: '' }, rowPlace(card, []), WHOLE, receiptWords.difference).receipt.merchant).toBe('POS 0412')
    expect(receiptSplit(DRAFT, rowPlace(card, []), WHOLE, receiptWords.difference).row!.payee).toBe('POS 0412')
  })

  it('adds one Difference line for a near match, so the lines add up to the row and its spending is what left the account', async () => {
    const store = await spendingStore()
    const card = await withRow(store, row(OTP, '2026-11-04', -25, null))
    await store.write('Saved', (unit) => writeReceiptSplit(unit, store.state.records!, receiptSplit(DRAFT, rowPlace(card, store.state.workbook?.items ?? []), WHOLE, receiptWords.difference)))

    const book = store.state.workbook!
    expect(book.problems).toEqual([])
    expect(book.items).toMatchObject([
      { amount: accountMoneyFromAmount(-23.49), category: GROCERIES.id },
      { amount: accountMoneyFromAmount(-1.51), category: GROCERIES.id, note: 'Difference' },
    ])
    expect(spendingFigures(book, NO_RATES).totalsOf(month('2026-11')).byCategory.get(GROCERIES.id)).toEqual(moneyFromAmount(25))
  })

  it('makes a row of source receipt when none matched, on the account picked, which a later import fills and keeps split', async () => {
    const store = await spendingStore()
    await store.write('Saved', (unit) => writeReceiptSplit(unit, store.state.records!, receiptSplit(DRAFT, { account: OTP }, WHOLE, receiptWords.difference)))
    const [made] = filedRows(store.state.workbook!)
    expect(made).toMatchObject({
      account: OTP.id,
      date: civil('2026-11-03'),
      amount: accountMoneyFromAmount(-23.49),
      payee: 'Corner market',
      source: 'receipt',
      categorisedBy: 'person',
      category: GROCERIES.id,
    })

    const statement = {
      label: 'export.csv',
      rows: [
        {
          account: OTP.id,
          date: civil('2026-11-05'),
          amount: accountMoneyFromAmount(-23.49),
          payee: 'POS 0412',
          category: null,
          description: 'POS 0412',
          counterpartyIban: '',
          importKey: 'key-1',
          movedAt: '',
          pocket: false,
          cashWithdrawal: false,
          pending: false,
        },
      ],
      fileNotes: [],
    }
    const run = statementDryRun(store.state.workbook!, statement, civil('2026-11-06'), receiptWords.difference)
    expect([run.newRows, run.filled]).toEqual([0, 1])
    await store.write('Imported', (unit) => writeDryRun(unit, store.state.records!, run))

    const book = store.state.workbook!
    expect(book.problems).toEqual([])
    expect(filedRows(book)).toMatchObject([{ id: made!.id, date: civil('2026-11-05'), payee: 'Corner market', source: 'receipt', importKey: 'key-1' }])
    expect(book.items).toHaveLength(1)
  })

  it('makes a typed row on a cash account, since no statement ever fills it, and a receipt row on a bank account kept by hand for the statement to fill', async () => {
    const onCash = receiptSplit(DRAFT, { account: CASH }, WHOLE, receiptWords.difference)
    const onBank = receiptSplit(DRAFT, { account: OTP }, WHOLE, receiptWords.difference)

    expect([onCash.row!.account, onCash.row!.source]).toEqual([CASH.id, 'typed'])
    expect([onBank.row!.account, onBank.row!.source]).toEqual([OTP.id, 'receipt'])
  })

  it('stays out of the balance: the row moves it once, whichever lines it has', async () => {
    const store = await spendingStore()
    const balances = bookSums(store)
    await store.write('Saved', (unit) => writeReceiptSplit(unit, store.state.records!, receiptSplit(DRAFT, { account: CASH }, WHOLE, receiptWords.difference)))

    const after = bookSums(store)
    expect(after[3]! - balances[3]!).toBe(accountMoneyFromAmount(-23.49))
  })
})

describe('a receipt read into lines', () => {
  const HOUSEHOLD = category('Home/Furniture and household goods')
  const PARTS = [
    { printed: 'MLIJEKO', note: 'mlijeko', amount: accountMoneyFromAmount(-15), category: GROCERIES.id },
    { printed: 'DET.TEK.', note: 'deterdžent', amount: accountMoneyFromAmount(-8.49), category: HOUSEHOLD.id },
  ]

  it('files the row under the category most of the money is under, with a line each', async () => {
    const store = await spendingStore()
    const card = await withRow(store, row(OTP, '2026-11-04', -23.49, null))
    await store.write('Saved', (unit) => writeReceiptSplit(unit, store.state.records!, receiptSplit(DRAFT, rowPlace(card, store.state.workbook?.items ?? []), PARTS, receiptWords.difference)))

    const book = store.state.workbook!
    expect(book.problems).toEqual([])
    expect(filedRows(book)[0]!.category).toBe(GROCERIES.id)
    expect(book.items.map((line) => [line.printed, line.amount, line.category])).toEqual([
      ['MLIJEKO', accountMoneyFromAmount(-15), GROCERIES.id],
      ['DET.TEK.', accountMoneyFromAmount(-8.49), HOUSEHOLD.id],
    ])
    const totals = spendingFigures(book, NO_RATES).totalsOf(month('2026-11'))
    expect([totals.byCategory.get(GROCERIES.id), totals.byCategory.get(HOUSEHOLD.id), totals.spent]).toEqual([moneyFromAmount(15), moneyFromAmount(8.49), moneyFromAmount(23.49)])
  })

  it('keeps the lines as confirmed when they do not add up, and shows what is left as one Difference line', () => {
    const { lines } = receiptSplit(DRAFT, { account: OTP }, [{ ...PARTS[0]!, amount: accountMoneyFromAmount(-14.5) }, PARTS[1]!], receiptWords.difference)

    expect(lines.map((line) => [line.amount, line.note === 'Difference'])).toEqual([
      [accountMoneyFromAmount(-14.5), false],
      [accountMoneyFromAmount(-8.49), false],
      [accountMoneyFromAmount(-0.5), true],
    ])
  })

  it('counts nothing as spending for an R1 receipt, whose lines are all For the company', async () => {
    const store = await spendingStore()
    const company = category('For the company').id
    const card = await withRow(store, row(OTP, '2026-11-04', -23.49, null))
    await store.write('Saved', (unit) =>
      writeReceiptSplit(
        unit,
        store.state.records!,
        receiptSplit(
          { ...DRAFT, buyerOib: '11111111119' },
          rowPlace(card, store.state.workbook?.items ?? []),
          PARTS.map((part) => ({ ...part, category: company })),
          receiptWords.difference,
        ),
      ),
    )

    const book = store.state.workbook!
    expect(filedRows(book)[0]!.category).toBe(company)
    expect(book.receipts[0]!.buyerOib).toBe('11111111119')
    expect(spendingFigures(book, NO_RATES).totalsOf(month('2026-11')).spent).toEqual(moneyFromAmount(0))
  })

  it('keeps the company OIB an older Spending file holds through a save, and reads nothing from it', async () => {
    const older = settingRow(SETTING_RECORDS, 'company_oib', '11111111119')
    const document = spendingDocumentOf('2026-11-04T09:00:00.000Z', { ...stored(ACCOUNT_RECORDS, ACCOUNTS_BY_HAND), ...stored(CATEGORY_RECORDS, CATEGORIES), ...stored(SETTING_RECORDS, [older]) })
    const { store } = await browserHarness(used, document, SPENDING)
    await store.write('Saved', (unit) => setSetting(unit, SETTING_WRITES, recordsOf(store.state.records!.settings), BANK_SYNC_APPLICATION_KEY, 'made-up-application'))

    expect(recordsOf(store.state.records!.settings)).toContainEqual(older)
    expect(store.state.workbook!.settings).not.toHaveProperty('companyOib')
    expect(store.state.workbook!.problems).toEqual([])
  })
})

describe('a row a receipt split', () => {
  async function splitStore() {
    const store = await spendingStore()
    const card = await withRow(store, row(OTP, '2026-11-04', -23.49, null))
    await store.write('Saved', (unit) => writeReceiptSplit(unit, store.state.records!, receiptSplit(DRAFT, rowPlace(card, store.state.workbook?.items ?? []), WHOLE, receiptWords.difference)))
    return { store, split: store.state.workbook!.transactions[0]! }
  }

  it('refuses a new amount, since its lines would not add up', async () => {
    const { store, split } = await splitStore()

    await expect(store.write('Changed', (unit) => writeRows(unit, store.state.records!, [{ before: split, after: { ...split, amount: accountMoneyFromAmount(-30) } }]))).rejects.toThrow(/add up/)
  })

  it('refuses a line that breaks the sum', async () => {
    const { store } = await splitStore()
    const [line] = store.state.workbook!.items

    const split = store.state.workbook!.transactions[0]!
    await expect(
      store.write('Changed', (unit) => writeRows(unit, store.state.records!, [{ before: split, after: split, items: [{ ...line!, amount: accountMoneyFromAmount(-20) }] }])),
    ).rejects.toThrow(/add up/)
  })

  it('refuses to delete the row and leave its receipt and lines behind', async () => {
    const { store, split } = await splitStore()

    await expect(store.write('Deleted', (unit) => writeRows(unit, store.state.records!, [{ before: split, after: null }]))).rejects.toThrow()
  })

  it('refuses to delete a receipt and leave its lines behind', async () => {
    const { store } = await splitStore()

    await expect(store.write('Deleted', (unit) => unit.of(RECEIPT_WRITES).remove(store.state.workbook!.receipts[0]!))).rejects.toThrow()
  })

  it('takes its receipt and lines with it when deleted, and one Undo puts them all back', async () => {
    const { store, split } = await splitStore()
    const records = store.state.records!

    const written = await store.write('Deleted', (unit) => removeEntry(unit, records, split))

    expect([store.state.workbook!.transactions, store.state.workbook!.receipts, store.state.workbook!.items]).toEqual([[], [], []])
    await store.undo(store.state.writes.find((write) => write.receipt === written)!)
    expect(store.state.workbook!.problems).toEqual([])
    expect([store.state.workbook!.transactions.length, store.state.workbook!.receipts.length, store.state.workbook!.items.length]).toEqual([1, 1, 1])
  })

  it('stays under its category when its receipt is removed', async () => {
    const { store, split } = await splitStore()
    const records = store.state.records!

    await store.write('Removed', (unit) => removeSplitOf(unit, records, split))

    expect(filedRows(store.state.workbook!)).toMatchObject([{ id: split.id, amount: accountMoneyFromAmount(-23.49), category: GROCERIES.id }])
    expect(store.state.workbook!.receipts).toEqual([])
    expect(store.state.workbook!.items).toMatchObject([{ transaction: split.id, receipt: null, amount: accountMoneyFromAmount(-23.49), category: GROCERIES.id }])
    expect(spendingFigures(store.state.workbook!, NO_RATES).totalsOf(month('2026-11')).byCategory.get(GROCERIES.id)).toEqual(moneyFromAmount(23.49))
  })

  it('moves its lines with a category deleted into another, in one write', async () => {
    const { store } = await splitStore()
    const target = store.state.workbook!.categories.find((candidate) => candidate.id === category('Food/Eating out').id)!
    const records = store.state.records!
    const groceries = recordsOf(records.categories).find((candidate) => candidate.id === GROCERIES.id)!

    await store.write('Deleted', (unit) => deleteInto(unit, records, groceries, target))

    expect(store.state.workbook!.problems).toEqual([])
    expect(store.state.workbook!.items).toMatchObject([{ category: target.id }])
    expect(filedRows(store.state.workbook!)).toMatchObject([{ category: target.id }])
  })

  it('takes a Difference line when a near bank row joins it, so its lines keep adding up', async () => {
    const store = await spendingStore()
    await store.write('Saved', (unit) => writeReceiptSplit(unit, store.state.records!, receiptSplit(DRAFT, { account: OTP }, WHOLE, receiptWords.difference)))
    const statement = {
      label: 'export.csv',
      rows: [
        {
          account: OTP.id,
          date: civil('2026-11-05'),
          amount: accountMoneyFromAmount(-25),
          payee: 'POS 0412',
          category: null,
          description: 'POS 0412',
          counterpartyIban: '',
          importKey: 'key-1',
          movedAt: '',
          pocket: false,
          cashWithdrawal: false,
          pending: false,
        },
      ],
      fileNotes: [],
    }
    await store.write('Imported', (unit) => writeDryRun(unit, store.state.records!, statementDryRun(store.state.workbook!, statement, civil('2026-11-06'), receiptWords.difference)))
    const near = reviewQueue(store.state.workbook!, civil('2026-11-06')).waiting[0]!.maybeTyped!

    await store.write('Joined', (unit) => joinWithTyped(unit, store.state.records!, near.typed, near.bank))

    const book = store.state.workbook!
    expect(book.problems).toEqual([])
    expect(filedRows(book)).toMatchObject([{ amount: accountMoneyFromAmount(-25), source: 'receipt', importKey: 'key-1' }])
    expect(book.items).toMatchObject([{ amount: accountMoneyFromAmount(-23.49) }, { amount: accountMoneyFromAmount(-1.51), note: 'Difference', category: GROCERIES.id }])
  })
})

describe('the lines of a receipt in place of what a row held', () => {
  const RESTAURANTS = category('Food/Eating out')
  const LINES = [
    { printed: 'PIZZA', note: 'Pizza', amount: accountMoneyFromAmount(-15), category: RESTAURANTS.id },
    { printed: 'VINO', note: 'Wine', amount: accountMoneyFromAmount(-8.49), category: GROCERIES.id },
  ]

  async function labelled(store: Awaited<ReturnType<typeof spendingStore>>, rows: readonly Transaction[], name: string): Promise<RecordId> {
    const label = newLabel(name)
    await store.write('Labelled', (unit) => {
      addLabel(unit, label)
      labelRows(unit, store.state.records!, rows, label.id, true)
    })
    return label.id
  }

  it('gives every line the labels of the one part a row not split stands for', async () => {
    const store = await spendingStore()
    const card = await withRow(store, row(OTP, '2026-11-04', -23.49, 'Food/Groceries'))
    const trip = await labelled(store, [card], 'Prague')

    await store.write('Saved', (unit) => writeReceiptSplit(unit, store.state.records!, receiptSplit(DRAFT, rowPlace(card, store.state.workbook!.items), LINES, receiptWords.difference)))

    expect(store.state.workbook!.items.map((line) => [line.receipt !== null, line.labels])).toEqual([
      [true, [trip]],
      [true, [trip]],
    ])
  })

  it('starts every line, the Difference line too, with the labels every part of a split by hand carries and the event choice of the largest, since no line says which part it was', async () => {
    const store = await spendingStore()
    const card = await withRow(store, row(OTP, '2026-11-04', -23.49, 'Food/Groceries'))
    const hand = entrySplit(store.state.workbook!, card, [
      { id: null, amount: accountMoneyFromAmount(-10), category: RESTAURANTS.id, note: '' },
      { id: null, amount: 'rest', category: GROCERIES.id, note: '' },
    ])
    if ('refused' in hand) throw new Error(hand.refused)
    await store.write('Split', (unit) => writeEntrySplit(unit, store.state.records!, hand))
    const split = store.state.workbook!.transactions[0]!
    const trip = await labelled(store, [split], 'Prague')
    const [first, second] = store.state.workbook!.items
    const flat = newLabel('New flat')
    await store.write('Relabelled', (unit) => {
      addLabel(unit, flat)
      writeRows(unit, store.state.records!, [
        {
          before: split,
          after: split,
          items: [
            { ...first!, event: BY_DAYS },
            { ...second!, labels: [trip, flat.id], event: OUT_OF_EVENTS },
          ],
        },
      ])
    })
    const handParts = store.state.workbook!.items.map((part) => part.id)

    const short = [LINES[0]!, { ...LINES[1]!, amount: accountMoneyFromAmount(-8) }]

    await store.write('Saved', (unit) => writeReceiptSplit(unit, store.state.records!, receiptSplit(DRAFT, rowPlace(split, store.state.workbook!.items), short, receiptWords.difference)))

    const lines = store.state.workbook!.items
    expect(lines.some((line) => handParts.includes(line.id))).toBe(false)
    expect(lines.map((line) => [line.note, line.labels, line.event])).toEqual([
      ['Pizza', [trip], OUT_OF_EVENTS],
      ['Wine', [trip], OUT_OF_EVENTS],
      ['Difference', [trip], OUT_OF_EVENTS],
    ])
  })

  it('keeps the labels and event choice you set on a line, and gives the others the labels of the row', async () => {
    const store = await spendingStore()
    const card = await withRow(store, row(OTP, '2026-11-04', -23.49, 'Food/Groceries'))
    const trip = await labelled(store, [card], 'Prague')
    const flat = newLabel('New flat')

    await store.write('Saved', (unit) => {
      addLabel(unit, flat)
      writeReceiptSplit(
        unit,
        store.state.records!,
        receiptSplit(DRAFT, rowPlace(card, store.state.workbook!.items), [{ ...LINES[0]!, choices: { labels: [flat.id], event: OUT_OF_EVENTS } }, LINES[1]!], receiptWords.difference),
      )
    })

    expect(store.state.workbook!.items.map((line) => [line.labels, line.event])).toEqual([
      [[flat.id], OUT_OF_EVENTS],
      [[trip], BY_DAYS],
    ])
  })

  it("keeps a label a rule put on the part it replaces a rule's on every line, the Difference line too, so the rule gone takes it off them", () => {
    const card = row(OTP, '2026-11-04', -23.49, 'Food/Groceries')
    const [trip, gift] = [newLabel('Prague').id, newLabel('Gift').id]
    const held = wholeItems([card]).map((part) => ({ ...part, labels: [trip, gift], ruleLabels: [trip] }))
    const short = [LINES[0]!, { ...LINES[1]!, amount: accountMoneyFromAmount(-8) }]

    const { lines } = receiptSplit(DRAFT, { row: card, held }, short, receiptWords.difference)

    expect(lines.map((line) => line.ruleLabels)).toEqual([[trip], [trip], [trip]])
    expect(lines.map((line) => withRuleLabels(line, []).labels)).toEqual([[gift], [gift], [gift]])
  })

  it('makes a new row whose lines carry no label', async () => {
    const store = await spendingStore()
    await store.write('Saved', (unit) => writeReceiptSplit(unit, store.state.records!, receiptSplit(DRAFT, { account: OTP }, LINES, receiptWords.difference)))
    expect(store.state.workbook!.items.map((line) => line.labels)).toEqual([[], []])
  })
})

describe("a receipt line's labels and event as you pick its payment", () => {
  const TRIP = newLabel('Prague').id
  const FLAT = newLabel('New flat').id
  const parts: readonly Pick<TransactionItem, 'amount' | 'labels' | 'event'>[] = [
    { amount: accountMoneyFromAmount(-10), labels: [TRIP], event: BY_DAYS },
    { amount: accountMoneyFromAmount(-13.49), labels: [TRIP, FLAT], event: OUT_OF_EVENTS },
  ]
  const onSplit = openingLineChoices(parts)
  const onNewEntry = openingLineChoices([])

  it('starts with the labels every item it replaces carries and the event choice of the largest, and none on a new entry', () => {
    expect(onSplit).toEqual({ labels: [TRIP], event: OUT_OF_EVENTS })
    expect(onNewEntry).toEqual({ labels: [], event: BY_DAYS })
  })

  it('moves a line not yet changed to what the payment picked now opens it with', () => {
    expect(repickedLineChoices(onNewEntry, onNewEntry, onSplit)).toEqual(onSplit)
    expect(repickedLineChoices({ labels: [TRIP], event: OUT_OF_EVENTS }, onSplit, onNewEntry)).toEqual(onNewEntry)
  })

  it('keeps a line whose labels or event you changed', () => {
    const labelled: PartChoices = { labels: [FLAT], event: BY_DAYS }
    const outOfEvents: PartChoices = { labels: [], event: OUT_OF_EVENTS }
    expect(repickedLineChoices(labelled, onNewEntry, onSplit)).toBe(labelled)
    expect(repickedLineChoices(outOfEvents, onNewEntry, onSplit)).toBe(outOfEvents)
  })
})

describe("a receipt's place", () => {
  it('is stored as text with the receipt, whether or not the photo is kept, and read back', async () => {
    const store = await spendingStore()
    await store.write('Saved', (unit) =>
      writeReceiptSplit(unit, store.state.records!, receiptSplit({ ...DRAFT, latitude: '43.508100', longitude: '16.440200', photo: '' }, { account: OTP }, WHOLE, receiptWords.difference)),
    )

    expect(store.state.workbook!.problems).toEqual([])
    expect(store.state.workbook!.receipts[0]).toMatchObject({ latitude: '43.508100', longitude: '16.440200', photo: '' })
  })
})

describe('reading receipts and lines', () => {
  it('refuses the same fiscal receipt a second time, on another row, so it cannot count twice', async () => {
    const store = await spendingStore()
    await store.write('Saved', (unit) => writeReceiptSplit(unit, store.state.records!, receiptSplit(DRAFT, { account: OTP }, WHOLE, receiptWords.difference)))

    await expect(store.write('Saved', (unit) => writeReceiptSplit(unit, store.state.records!, receiptSplit(DRAFT, { account: OTP }, WHOLE, receiptWords.difference)))).rejects.toThrow(/JIR/)
    expect(store.state.workbook!.transactions).toHaveLength(1)
  })

  it('lets two receipts with no code stand side by side', async () => {
    const store = await spendingStore()
    const typed = { ...DRAFT, jir: '' }
    await store.write('Saved', (unit) => writeReceiptSplit(unit, store.state.records!, receiptSplit(typed, { account: OTP }, WHOLE, receiptWords.difference)))
    await store.write('Saved', (unit) => writeReceiptSplit(unit, store.state.records!, receiptSplit(typed, { account: CASH }, WHOLE, receiptWords.difference)))

    expect(store.state.workbook!.problems).toEqual([])
    expect(store.state.workbook!.receipts).toHaveLength(2)
  })

  it("leaves all of a row's lines out of a file from before items when one is refused, so the row counts whole under its own category", () => {
    const split = row(OTP, '2026-11-04', -30, 'Food/Eating out')
    const one = receiptSplit(
      { ...DRAFT, total: moneyFromAmount(30) },
      rowPlace(split, []),
      [
        { printed: '', note: '', amount: accountMoneyFromAmount(-10), category: GROCERIES.id },
        { printed: '', note: '', amount: accountMoneyFromAmount(-20), category: GROCERIES.id },
      ],
      receiptWords.difference,
    )
    const lines = [{ ...one.lines[0]!, category: recordIdOf(CATEGORY_RECORDS, '5e000000-0000-4000-8000-000000009999') }, one.lines[1]!]
    const read = <R>(records: readonly R[]) => ({ records: records.map((record) => ({ record, id: (record as { id: RecordId }).id, label: [], fields: {} })), refused: [] })
    const book = readSpendingBook({
      accounts: read(ACCOUNTS),
      categories: read(CATEGORIES),
      labels: read([]),
      events: read([]),
      transactions: read([storedRowOf(one.row!, { category: GROCERIES.id, note: '', link: null })]),
      budgets: read([]),
      rules: read([]),
      shortcuts: read([]),
      shortcutParts: read([]),
      receipts: read([one.receipt]),
      lines: read(lines.map(plainLineOf)),
      items: read([]),
      held: read([]),
      dropped: read([]),
      recipes: read([]),
      payees: read([]),
      bankLinks: read([]),
      sharedCosts: read([]),
      settings: read([]),
    })

    expect(book.items).toMatchObject([{ transaction: one.row!.id, receipt: null, amount: accountMoneyFromAmount(-30), category: GROCERIES.id }])
    expect(spendingFigures(book, NO_RATES).totalsOf(month('2026-11')).spent).toEqual(accountMoneyFromAmount(30))
  })

  it('refuses lines that do not add up and counts the row under its own category instead', async () => {
    const store = await spendingStore()
    const card = await withRow(store, row(OTP, '2026-11-04', -23.49, 'Food/Eating out'))
    const split = receiptSplit(DRAFT, rowPlace(card, store.state.workbook?.items ?? []), WHOLE, receiptWords.difference)
    const broken = { ...split.lines[0]!, amount: accountMoneyFromAmount(-20) }

    await expect(store.write('Saved', (unit) => writeReceiptSplit(unit, store.state.records!, { ...split, lines: [broken] }))).rejects.toThrow(/add up/)
    expect(store.state.workbook!.items).toMatchObject([{ receipt: null, category: category('Food/Eating out').id }])
  })

  it('refuses a second receipt on a row', async () => {
    const store = await spendingStore()
    const card = await withRow(store, row(OTP, '2026-11-04', -23.49, null))
    await store.write('Saved', (unit) => writeReceiptSplit(unit, store.state.records!, receiptSplit(DRAFT, rowPlace(card, store.state.workbook?.items ?? []), WHOLE, receiptWords.difference)))
    const held = store.state.workbook!.transactions[0]!

    await expect(
      store.write('Saved', (unit) => writeReceiptSplit(unit, store.state.records!, receiptSplit(DRAFT, rowPlace(held, store.state.workbook?.items ?? []), WHOLE, receiptWords.difference))),
    ).rejects.toThrow()
  })
})
