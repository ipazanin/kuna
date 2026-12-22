import { describe, expect, it } from 'vitest'

import { codecOfSpendingKind } from '../src/apps/spending/workbook/application/spendingCodecs'
import { en, hr } from '../src/apps/spending/workbook/application/words'
import { labelInWords } from '../src/shared/storage/application/words'
import { ACCOUNT_RECORDS, BUDGET_RECORDS, CATEGORY_RECORDS, DROPPED_ROW_RECORDS, RULE_RECORDS, TRANSACTION_RECORDS } from '../src/apps/spending/workbook/domain/spendingKinds'
import { SPENDING_APP } from '../src/apps/spending/workbook/domain/spendingBooks'
import { SPENDING_DOCUMENT } from '../src/apps/spending/workbook/infrastructure/spendingDocument'
import type { DocumentRecord } from '../src/shared/storage/infrastructure/documentFormat'
import { newDocument } from '../src/shared/storage/infrastructure/documentRecordStorage'
import { recordIdOf } from '../src/shared/storage/domain/recordId'
import type { RecordKind } from '../src/shared/storage/domain/recordKind'
import type { RecordFields } from '../src/shared/storage/domain/recordFields'
import { storedFieldsOfValues } from '../src/shared/storage/domain/storedFields'
import { euros } from './fixtures/ledger'

const uuid = (place: number): string => `5e000000-0000-4000-8000-${String(place).padStart(12, '0')}`

const [OTP, REVOLUT_EUR, REVOLUT_USD, CASH] = [uuid(1), uuid(2), uuid(3), uuid(4)]
const [FOOD, GROCERIES, RESTAURANTS, INCOME, SALARY, BETWEEN, SAVED, COMPANY] = [uuid(11), uuid(12), uuid(13), uuid(14), uuid(15), uuid(16), uuid(17), uuid(18)]

const ACCOUNTS: readonly RecordFields[] = [
  { id: OTP, name: 'OTP current', kind: 'bank', bank: 'OTP banka', currency: 'EUR', opening: '1000.00', opened_on: '2026-09-01', iban: 'HR0000000000000000001' },
  { id: REVOLUT_EUR, name: 'Revolut EUR', kind: 'bank', bank: 'Revolut', currency: 'EUR', opened_on: '2026-09-01', iban: 'LT000000000000000001' },
  { id: REVOLUT_USD, name: 'Revolut USD', kind: 'bank', bank: 'Revolut', currency: 'USD', opened_on: '2026-09-01', iban: 'LT000000000000000001' },
  { id: CASH, name: 'Cash', kind: 'cash', currency: 'EUR', opening: '64.00', opened_on: '2026-09-01' },
]

const CATEGORIES: readonly RecordFields[] = [
  { id: FOOD, name: 'Food', kind: 'spending', order: '1' },
  { id: GROCERIES, name: 'Groceries', kind: 'spending', parent: FOOD, order: '1' },
  { id: RESTAURANTS, name: 'Restaurants', kind: 'spending', parent: FOOD, order: '2' },
  { id: INCOME, name: 'Income', kind: 'income', order: '12' },
  { id: SALARY, name: 'Salary', kind: 'income', parent: INCOME, order: '1' },
  { id: BETWEEN, name: 'Between my accounts', kind: 'transfer', order: '13' },
  { id: SAVED, name: 'Saved to investments', kind: 'saving', order: '14' },
  { id: COMPANY, name: 'For the company', kind: 'company', order: '15' },
]

/** A movement on an informal loan, as an item's link names it. */
const MOVEMENT = `loans/movement/${uuid(401)}`

type Records = Partial<Record<'account' | 'category' | 'transaction' | 'item' | 'receipt' | 'budget' | 'rule', readonly DocumentRecord[]>>

function bookOf(records: Records) {
  const document = newDocument(SPENDING_APP, { spending: 1 }, records, '2026-11-04T09:00:00.000Z')
  return SPENDING_DOCUMENT.read({
    meta: { id: 'local', source: 'browser', title: 'kuna-spending.json', syncedAt: '2026-11-04T09:00:00.000Z', lastExportedAt: null, unexportedSince: null },
    revision: '1',
    document,
  }).workbook
}

/** Each problem as its kind, the record's label and the reason. */
function problemsOf(records: Records): [string, string, string][] {
  return bookOf(records).problems.map((problem) => [problem.kind, labelInWords(problem.label), en.bookProblem(problem.reason)])
}

function roundTrip<R>(kind: RecordKind<R>, fields: RecordFields): RecordFields {
  const codec = codecOfSpendingKind(kind)
  return codec.fieldsOf(codec.make(storedFieldsOfValues(fields), recordIdOf(kind, String(fields.id))))
}

function entry(id: number, fields: RecordFields): RecordFields {
  return { id: uuid(id), account: OTP, date: '2026-10-12', amount: '-45.30', payee: 'Corner market', category: GROCERIES, source: 'typed', ...fields }
}

/** The entry with its category left blank, as a row waiting on review. */
function unreviewed(id: number, fields: RecordFields): RecordFields {
  return Object.fromEntries(Object.entries(entry(id, fields)).filter(([field]) => field !== 'category'))
}

describe('the Spending file', () => {
  it('writes every kind back field for field as it read it', () => {
    const kinds: [RecordKind<unknown>, RecordFields][] = [
      [ACCOUNT_RECORDS, { ...ACCOUNTS[0]!, sources: 'provider-file, bank-link 2026-10-01', closed: true }],
      [ACCOUNT_RECORDS, { ...ACCOUNTS[3]!, sources: 'by-hand' }],
      [CATEGORY_RECORDS, { ...CATEGORIES[1]!, colour: '#d4e8ff', hidden: true }],
      [CATEGORY_RECORDS, CATEGORIES[5]!],
      [TRANSACTION_RECORDS, entry(101, { note: 'Weekly shop' })],
      [TRANSACTION_RECORDS, entry(102, { amount: '200.00', payee: 'Top-up', category: BETWEEN, source: 'statement', pair: uuid(103) })],
      [TRANSACTION_RECORDS, unreviewed(104, { source: 'receipt' })],
      [BUDGET_RECORDS, { id: uuid(201), category: FOOD, from: '2026-09', amount: '400.00' }],
      [BUDGET_RECORDS, { id: uuid(202), category: FOOD, from: '2026-12', amount: '0.00' }],
    ]

    for (const [kind, fields] of kinds) {
      expect(roundTrip(kind, fields)).toEqual(fields)
    }
  })

  it('reads accounts, categories, entries oldest first and limits, with the IBAN in capitals without spaces', () => {
    const book = bookOf({
      account: [{ ...ACCOUNTS[0]!, iban: 'hr00 0000 0000 0000 0000 1' }],
      category: [...CATEGORIES],
      transaction: [entry(102, { date: '2026-10-20' }), entry(101, { date: '2026-10-05', amount: '2400.00', payee: 'Example Studio d.o.o.', category: SALARY })],
      budget: [{ id: uuid(201), category: FOOD, from: '2026-09', amount: '400.00' }],
    })

    expect(book.problems).toEqual([])
    expect(book.accounts).toMatchObject([
      { id: recordIdOf(ACCOUNT_RECORDS, OTP), kind: 'bank', bank: 'OTP banka', currency: 'EUR', opening: euros(1_000), openedOn: '2026-09-01', iban: 'HR0000000000000000001', closed: false },
    ])
    expect(book.categories.map((category) => [category.name, category.kind, category.parent])).toEqual([
      ['Food', 'spending', null],
      ['Groceries', 'spending', recordIdOf(CATEGORY_RECORDS, FOOD)],
      ['Restaurants', 'spending', recordIdOf(CATEGORY_RECORDS, FOOD)],
      ['Income', 'income', null],
      ['Salary', 'income', recordIdOf(CATEGORY_RECORDS, INCOME)],
      ['Between my accounts', 'transfer', null],
      ['Saved to investments', 'saving', null],
      ['For the company', 'company', null],
    ])
    expect(book.transactions.map((transaction) => [transaction.date, transaction.amount])).toEqual([
      ['2026-10-05', euros(2_400)],
      ['2026-10-20', euros(-45.3)],
    ])
    expect(book.budgets).toMatchObject([{ category: recordIdOf(CATEGORY_RECORDS, FOOD), from: '2026-09', amount: euros(400) }])
  })

  it('reads a cash account with no bank and no IBAN, and an opening left blank as zero', () => {
    const book = bookOf({ account: [{ id: CASH, name: 'Cash', kind: 'cash', currency: 'eur', opened_on: '2026-09-01' }] })

    expect(book.problems).toEqual([])
    expect(book.accounts).toMatchObject([{ bank: null, currency: 'EUR', opening: euros(0), iban: '' }])
  })
})

describe("a Spending account's bank", () => {
  it('reads any name, trimmed, and the keys a file stored before a bank took any name as the names Enable Banking gives', () => {
    const book = bookOf({
      account: [
        { ...ACCOUNTS[0]!, bank: 'otp' },
        { ...ACCOUNTS[1]!, bank: 'revolut' },
        { ...ACCOUNTS[2]!, bank: 'other' },
        { ...ACCOUNTS[0]!, id: uuid(5), name: 'Typed', bank: '  Privredna banka Zagreb ', iban: 'HR0000000000000000005' },
      ],
    })

    expect(book.problems).toEqual([])
    expect(book.accounts.map((account) => account.bank)).toEqual(['OTP banka', 'Revolut', null, 'Privredna banka Zagreb'])
  })
})

describe("where a Spending account's rows come from", () => {
  it('reads an account that does not say by its IBAN: from the bank with one, by hand without, and cash always by hand', () => {
    const book = bookOf({
      account: [
        ...ACCOUNTS,
        { ...ACCOUNTS[0]!, id: uuid(5), name: 'Other bank', bank: 'other', iban: 'HR0000000000000000005' },
        { id: uuid(6), name: 'No bank', kind: 'bank', currency: 'EUR', opened_on: '2026-09-01', iban: 'HR0000000000000000006' },
        { ...ACCOUNTS[0]!, id: uuid(7), name: 'Typed without IBAN', iban: '' },
      ],
    })

    expect(book.problems).toEqual([])
    expect(book.accounts.map((account) => [account.name, account.sources[0]?.source])).toEqual([
      ['OTP current', 'bank-link'],
      ['Revolut EUR', 'bank-link'],
      ['Revolut USD', 'bank-link'],
      ['Cash', 'by-hand'],
      ['Other bank', 'bank-link'],
      ['No bank', 'bank-link'],
      ['Typed without IBAN', 'by-hand'],
    ])
  })

  it("reads an account's cards, writes them back as they read, and refuses one that is not four digits or a card on cash", () => {
    expect(bookOf({ account: [{ ...ACCOUNTS[0]!, cards: '3670, 1234' }] }).accounts[0]?.cards).toEqual(['3670', '1234'])
    expect(roundTrip(ACCOUNT_RECORDS, { ...ACCOUNTS[0]!, cards: '3670,1234' })).toMatchObject({ cards: '3670, 1234' })
    expect(roundTrip(ACCOUNT_RECORDS, ACCOUNTS[0]!)).not.toHaveProperty('cards')
    expect(
      problemsOf({
        account: [
          { ...ACCOUNTS[0]!, cards: '*3670' },
          { ...ACCOUNTS[3]!, cards: '3670' },
        ],
      }),
    ).toEqual([
      ['account', 'OTP current', 'cards "*3670" is not a list of four digits each, such as 3670, 1234'],
      ['account', 'Cash', 'cards is for a bank or savings account, not cash'],
    ])
  })

  it('reads what an account says over what its IBAN would give', () => {
    const book = bookOf({
      account: [
        { ...ACCOUNTS[0]!, rows_from: 'by-hand' },
        { ...ACCOUNTS[1]!, rows_from: 'bank-link' },
      ],
    })

    expect(book.accounts.map((account) => account.sources)).toEqual([[{ source: 'by-hand', from: null }], [{ source: 'bank-link', from: null }]])
  })

  it('refuses a bank link on cash or a way it does not know, and doubts a bank link with no IBAN, which the sync cannot find', () => {
    expect(
      problemsOf({
        account: [
          { ...ACCOUNTS[3]!, rows_from: 'bank-link' },
          { ...ACCOUNTS[0]!, id: uuid(5), name: 'By mail', rows_from: 'mail' },
          { ...ACCOUNTS[0]!, id: uuid(6), name: 'Lost IBAN', iban: '', rows_from: 'bank-link' },
        ],
      }),
    ).toEqual([
      ['account', 'Cash', 'sources on cash is by-hand, since cash comes in by hand'],
      ['account', 'By mail', '"mail" is not a way its rows come in. Use bank-link, by-hand'],
      ['account', 'Lost IBAN', 'takes its rows from a bank link but has no IBAN, so the bank sync cannot find it'],
    ])
  })
})

describe('problems in the Spending file, listed by kind', () => {
  it('refuses an account without a name, a kind, a known currency or the day it opened, and a bank or an IBAN on cash', () => {
    expect(
      problemsOf({
        account: [
          { ...ACCOUNTS[0]!, id: uuid(5), name: '' },
          { ...ACCOUNTS[0]!, id: uuid(6), name: 'Piggy bank', kind: 'jar' },
          { ...ACCOUNTS[0]!, id: uuid(7), name: 'No currency', currency: '' },
          { ...ACCOUNTS[0]!, id: uuid(8), name: 'Play money', currency: 'XYZ' },
          { ...ACCOUNTS[0]!, id: uuid(9), name: 'Undated', opened_on: '' },
          { ...ACCOUNTS[3]!, id: uuid(10), name: 'Wallet', iban: 'HR0000000000000000009' },
          { ...ACCOUNTS[3]!, id: uuid(19), name: 'Purse', bank: 'otp' },
        ],
      }),
    ).toEqual([
      ['account', 'unnamed', 'no name'],
      ['account', 'Piggy bank', '"jar" is not a kind of account. Use bank, cash, savings'],
      ['account', 'No currency', 'no currency'],
      ['account', 'Play money', 'currency "XYZ" is not a currency code such as EUR or USD'],
      ['account', 'Undated', 'no opened_on date'],
      ['account', 'Wallet', 'iban is for a bank or savings account, not cash'],
      ['account', 'Purse', 'bank is for a bank or savings account, not cash'],
    ])
  })

  it('counts two accounts with one IBAN and currency but doubts both, while one IBAN in two currencies is a card that holds both', () => {
    const book = bookOf({ account: [...ACCOUNTS, { ...ACCOUNTS[1]!, id: uuid(5), name: 'Revolut EUR again', iban: 'lt00 0000 0000 0000 0001' }] })

    expect(book.accounts.map((account) => account.name)).toEqual(['OTP current', 'Revolut EUR', 'Revolut USD', 'Cash', 'Revolut EUR again'])
    expect(book.problems.map((problem) => [problem.kind, labelInWords(problem.label), en.bookProblem(problem.reason)])).toEqual([
      [
        'account',
        'Revolut EUR',
        'your account Revolut EUR again already has the IBAN LT000000000000000001 in EUR. A bank such as Revolut gives each currency its own account under one IBAN, so give this one the currency it holds',
      ],
      [
        'account',
        'Revolut EUR again',
        'your account Revolut EUR already has the IBAN LT000000000000000001 in EUR. A bank such as Revolut gives each currency its own account under one IBAN, so give this one the currency it holds',
      ],
    ])
  })

  it('leaves out a child under a child, a child of a group of another kind or of a group not in the file, and refuses a fixed category with a parent', () => {
    expect(
      problemsOf({
        category: [
          ...CATEGORIES,
          { id: uuid(20), name: 'Organic', kind: 'spending', parent: GROCERIES },
          { id: uuid(21), name: 'Bonus', kind: 'income', parent: FOOD },
          { id: uuid(22), name: 'Orphan', kind: 'spending', parent: uuid(99) },
          { id: uuid(23), name: 'Broker', kind: 'saving', parent: FOOD },
        ],
      }),
    ).toEqual([
      ['category', 'Broker', 'a fixed category has no parent'],
      ['category', 'Organic', 'names a parent that is itself a child. Categories go two levels deep'],
      ['category', 'Bonus', 'names a parent of another kind'],
      ['category', 'Orphan', 'names a parent that is not in the file'],
    ])
  })

  it('counts a second category of a fixed kind but doubts both, since each fixed kind is one category', () => {
    const book = bookOf({ category: [...CATEGORIES, { id: uuid(20), name: 'Broker transfers', kind: 'saving' }] })

    expect(book.categories.filter((category) => category.kind === 'saving').map((category) => category.name)).toEqual(['Saved to investments', 'Broker transfers'])
    expect(book.problems.map((problem) => [labelInWords(problem.label), en.bookProblem(problem.reason)])).toEqual([
      ['Saved to investments', 'another category is of kind saving too. Each of transfer, saving, company, repayment, informal-loan, asset and shared-cost is one category'],
      ['Broker transfers', 'another category is of kind saving too. Each of transfer, saving, company, repayment, informal-loan, asset and shared-cost is one category'],
    ])
  })

  it('refuses an entry of zero, and leaves out one naming no account or category that counts, while a blank category waits on review and counts', () => {
    const book = bookOf({
      account: [...ACCOUNTS, { ...ACCOUNTS[3]!, id: uuid(5), name: 'Wallet', iban: 'HR0000000000000000009' }],
      category: [...CATEGORIES, { id: uuid(20), name: 'Organic', kind: 'spending', parent: GROCERIES }],
      transaction: [
        entry(101, { amount: '0.00', payee: 'Nothing' }),
        entry(102, { account: uuid(98), payee: 'Lost account' }),
        entry(103, { account: uuid(5), payee: 'Refused account' }),
        entry(104, { category: uuid(99), payee: 'Lost category' }),
        entry(105, { category: uuid(20), payee: 'Too deep' }),
        unreviewed(106, { payee: 'Waits on review' }),
      ],
    })

    expect(book.problems.filter((problem) => problem.kind === 'transaction').map((problem) => [labelInWords(problem.label), en.bookProblem(problem.reason)])).toEqual([
      ['12 Oct 2026, 0.00, Nothing', 'amount is zero'],
      ['12 Oct 2026, −45.30, Lost account', 'names no account in the file'],
      ['12 Oct 2026, −45.30, Refused account', 'names no account in the file'],
      ['12 Oct 2026, −45.30, Lost category', 'names no category in the file'],
      ['12 Oct 2026, −45.30, Too deep', 'names no category in the file'],
    ])
    expect(book.transactions.map((transaction) => transaction.payee)).toEqual(['Waits on review'])
    expect(book.items.map((item) => [item.transaction, item.category])).toEqual([[book.transactions[0]!.id, null]])
  })

  it('reads a transfer whose legs name each other from two accounts, and leaves out a leg not named back or on the same account', () => {
    const transfer = (out: number, into: number, intoAccount: string, payee: string): RecordFields[] => [
      entry(out, { amount: '-200.00', payee, category: BETWEEN, pair: uuid(into) }),
      entry(into, { account: intoAccount, amount: '200.00', payee, category: BETWEEN, pair: uuid(out) }),
    ]
    const book = bookOf({
      account: [...ACCOUNTS],
      category: [...CATEGORIES],
      transaction: [
        ...transfer(101, 102, REVOLUT_EUR, 'Top-up'),
        ...transfer(103, 104, OTP, 'Same account'),
        entry(105, { amount: '-50.00', payee: 'Not named back', category: BETWEEN, pair: uuid(101) }),
        entry(106, { amount: '-50.00', payee: 'Missing leg', category: BETWEEN, pair: uuid(99) }),
      ],
    })

    expect(book.transactions.map((transaction) => transaction.payee)).toEqual(['Top-up', 'Top-up'])
    expect(book.problems.map((problem) => [labelInWords(problem.label), en.bookProblem(problem.reason)])).toEqual([
      ['12 Oct 2026, −200.00, Same account', 'names as its other leg a row on the same account'],
      ['12 Oct 2026, 200.00, Same account', 'names as its other leg a row on the same account'],
      ['12 Oct 2026, −50.00, Not named back', 'names as its other leg a row that does not name it back'],
      ['12 Oct 2026, −50.00, Missing leg', 'names as its other leg a row that does not name it back'],
    ])
  })

  it.each([
    ['money out with every part linked', {}, [{ link: MOVEMENT }], null],
    [
      'money out split in two linked parts',
      {},
      [
        { amount: '-30.30', link: MOVEMENT },
        { amount: '-15.00', link: MOVEMENT },
      ],
      null,
    ],
    ['a part not linked', {}, [{ amount: '-30.30', link: MOVEMENT }, { amount: '-15.00' }], 'not-linked'],
    ['no link at all', {}, [{}], 'not-linked'],
    ['money in', { amount: '45.30' }, [{ amount: '45.30', link: MOVEMENT }], 'money-in'],
    ['a statement row', { source: 'statement' }, [{ link: MOVEMENT }], 'not-typed'],
    ['an import key', { import_key: 'otp-1' }, [{ link: MOVEMENT }], 'import-key'],
    [
      'parts linked to two movements',
      {},
      [
        { amount: '-30.30', link: MOVEMENT },
        { amount: '-15.00', link: `loans/movement/${uuid(402)}` },
      ],
      'links-apart',
    ],
  ] as const)('reads an entry with a blank account as paid for you only when it is typed money out with every part linked: %s', (_case, fields, parts, problem) => {
    const book = bookOf({
      account: [...ACCOUNTS],
      category: [...CATEGORIES],
      transaction: [Object.fromEntries(Object.entries(entry(101, { payee: 'Konzum', ...fields })).filter(([field]) => field !== 'account' && field !== 'category'))],
      item: parts.map((part, place) => ({ id: uuid(301 + place), transaction: uuid(101), amount: '-45.30', category: GROCERIES, ...part })),
    })

    expect(book.problems.filter((one) => one.kind === 'transaction').map((one) => one.reason)).toEqual(problem === null ? [] : [{ kind: 'paid-for-you', problem }])
    expect(book.transactions.map((transaction) => [transaction.payee, transaction.account])).toEqual(problem === null ? [['Konzum', null]] : [])
  })

  it('reads an entry paid for you that a receipt split, its lines the parts linked to the movement', () => {
    const book = bookOf({
      account: [...ACCOUNTS],
      category: [...CATEGORIES],
      transaction: [Object.fromEntries(Object.entries(entry(101, { payee: 'Konzum' })).filter(([field]) => field !== 'account' && field !== 'category'))],
      item: [
        { id: uuid(301), transaction: uuid(101), receipt: uuid(501), printed: 'MLIJEKO', amount: '-30.30', category: GROCERIES, link: MOVEMENT },
        { id: uuid(302), transaction: uuid(101), receipt: uuid(501), printed: 'KRUH', amount: '-15.00', category: GROCERIES, link: MOVEMENT },
      ],
      receipt: [{ id: uuid(501), transaction: uuid(101), merchant: 'Konzum', issued_at: '2026-10-05', total: '45.30' }],
    })

    expect(book.problems).toEqual([])
    expect(book.transactions.map((transaction) => [transaction.payee, transaction.account])).toEqual([['Konzum', null]])
    expect(book.items.map((item) => [item.printed, item.link?.key])).toEqual([
      ['MLIJEKO', uuid(401)],
      ['KRUH', uuid(401)],
    ])
  })

  it('says why an entry paid for you does not count in both languages', () => {
    const book = bookOf({
      account: [...ACCOUNTS],
      category: [...CATEGORIES],
      transaction: [Object.fromEntries(Object.entries(entry(101, { payee: 'Konzum' })).filter(([field]) => field !== 'account' && field !== 'category'))],
      item: [{ id: uuid(301), transaction: uuid(101), amount: '-45.30', category: GROCERIES }],
    })

    expect(book.problems.map((problem) => en.bookProblem(problem.reason))).toEqual([
      'has no account, as money someone else paid for you, yet a part of it is not linked to a movement on the informal loan with that person',
      'names no entry in the file',
    ])
    expect(book.problems.map((problem) => hr.bookProblem(problem.reason))[0]).toBe(
      'nema račun, kao novac koji je netko drugi platio za vas, a ipak jedan njegov dio nije povezan s promjenom na pozajmici s tom osobom',
    )
  })

  it('leaves out a limit on an income category or on none, refuses one below zero or without a month, and two limits of one category in one month', () => {
    expect(
      problemsOf({
        category: [...CATEGORIES],
        budget: [
          { id: uuid(201), category: SALARY, from: '2026-09', amount: '100.00' },
          { id: uuid(202), category: uuid(99), from: '2026-09', amount: '100.00' },
          { id: uuid(203), category: FOOD, from: '2026-09', amount: '-1.00' },
          { id: uuid(204), category: FOOD, from: 'September', amount: '400.00' },
          { id: uuid(205), category: RESTAURANTS, from: '2026-10', amount: '150.00' },
          { id: uuid(206), category: RESTAURANTS, from: '2026-10', amount: '120.00' },
        ],
      }),
    ).toEqual([
      ['budget', '2026-09, -1', 'amount is below zero'],
      ['budget', 'September, 400', 'from "September" is not a month such as 2026-11'],
      ['budget', '2026-09, 100', 'is on a category that is not spending, which no limit counts'],
      ['budget', '2026-09, 100', 'names no category in the file'],
      ['budget', '2026-10, 150', 'another limit of the category starts in 2026-10 too'],
      ['budget', '2026-10, 120', 'another limit of the category starts in 2026-10 too'],
    ])
  })

  it('leaves out a limit on a group and on its child in the same months', () => {
    expect(
      problemsOf({
        category: [...CATEGORIES],
        budget: [
          { id: uuid(201), category: FOOD, from: '2026-09', amount: '400.00' },
          { id: uuid(202), category: GROCERIES, from: '2027-01', amount: '250.00' },
        ],
      }),
    ).toEqual([
      ['budget', '2026-09, 400', 'is on a group and on one of its children in the same months, so no euro counts against two limits'],
      ['budget', '2027-01, 250', 'is on a group and on one of its children in the same months, so no euro counts against two limits'],
    ])
  })

  it("reads a limit on a group, then one on its child from the month a budget of zero ended the group's", () => {
    const book = bookOf({
      category: [...CATEGORIES],
      budget: [
        { id: uuid(201), category: FOOD, from: '2026-09', amount: '400.00' },
        { id: uuid(202), category: FOOD, from: '2026-11', amount: '0.00' },
        { id: uuid(203), category: GROCERIES, from: '2026-11', amount: '250.00' },
      ],
    })

    expect(book.problems).toEqual([])
    expect(book.budgets).toHaveLength(3)
  })

  it('reads and writes back the bank fields of an entry, with a blank field stored as nothing', () => {
    const fields = entry(40, {
      description: 'CAFE 12',
      counterparty_iban: 'HR2200000000000000022',
      import_key: 'abc-1',
      statement: 'export.csv',
      categorised_by: 'rule',
      moved_at: '2026-10-12 09:00:00',
      pocket: true,
    })

    expect(roundTrip(TRANSACTION_RECORDS, fields)).toMatchObject(fields)
    expect(Object.keys(roundTrip(TRANSACTION_RECORDS, entry(41, {})))).not.toContain('categorised_by')
  })

  it('reads and writes back a payment the bank dropped with how it was filed', () => {
    const dropped = { id: uuid(45), account: OTP, date: '2026-10-12', amount: '-64.20', payee: 'Hotel', filing: 'Groceries, Vienna, two nights' }

    expect(roundTrip(DROPPED_ROW_RECORDS, dropped)).toMatchObject(dropped)
  })

  it('reads and writes back an entry the bank has not booked yet, and reads one of a file from before the mark as booked', () => {
    const waiting = entry(42, { import_key: 'bank-pending abc', pending: true })

    expect(roundTrip(TRANSACTION_RECORDS, waiting)).toMatchObject(waiting)
    expect(Object.keys(roundTrip(TRANSACTION_RECORDS, entry(43, {})))).not.toContain('pending')
    const book = bookOf({ account: ACCOUNTS, category: CATEGORIES, transaction: [entry(44, {}), { ...waiting, date: '2026-10-13' }] })
    expect(book.transactions.map((row) => row.pending)).toEqual([false, true])
  })

  it('refuses a categorised_by it does not know, and two entries of one account with one import key, while the key may repeat on another account', () => {
    const problems = problemsOf({
      account: ACCOUNTS,
      category: CATEGORIES,
      transaction: [
        entry(42, { categorised_by: 'magic' }),
        entry(43, { import_key: 'same' }),
        entry(44, { import_key: 'same' }),
        entry(45, { import_key: 'other', account: REVOLUT_EUR }),
        entry(46, { import_key: 'other' }),
      ],
    })

    expect(problems.map(([, , reason]) => reason)).toEqual([expect.stringContaining('categorised_by'), expect.stringContaining('import key same'), expect.stringContaining('import key same')])
  })

  it('reads a rule of a file from before conditions, in its order, as payee contains or IBAN is, and writes it in the new shape', () => {
    const rules = [
      { id: uuid(51), order: '2', counterparty_contains: 'Corner market', category: GROCERIES },
      { id: uuid(52), order: '1', counterparty_iban: 'HR22 0000 0000 0000 0002 2', category: RESTAURANTS },
    ]
    const book = bookOf({ category: CATEGORIES, rule: rules })

    expect(book.problems).toEqual([])
    expect(book.rules.map((rule) => rule.conditions)).toEqual([
      [{ test: 'iban_is', values: ['HR2200000000000000022'], not: false }],
      [{ test: 'payee_contains', values: ['Corner market'], not: false }],
    ])
    expect(roundTrip(RULE_RECORDS, rules[0]!)).toEqual({ id: uuid(51), order: '2', payee_contains: 'Corner market', category: GROCERIES })
  })

  it('refuses a rule with no condition, with one Spending does not read, or naming no category that counts, and reads both older fields as two conditions', () => {
    const problems = problemsOf({
      category: CATEGORIES,
      rule: [
        { id: uuid(53), order: '1', category: GROCERIES },
        { id: uuid(54), order: '2', counterparty_contains: 'Shop', counterparty_iban: 'HR1', category: GROCERIES },
        { id: uuid(55), order: '3', counterparty_contains: 'Shop', is_card: 'TRUE', category: GROCERIES },
        { id: uuid(56), order: '4', counterparty_contains: 'Shop', category: uuid(99) },
      ],
    })

    expect(problems.map(([kind, , reason]) => [kind, reason])).toEqual([
      ['rule', expect.stringContaining('tests at least one thing')],
      ['rule', expect.stringContaining('is_card')],
      ['rule', 'names no category in the file'],
    ])
  })

  it('lists the problems of every kind in the order of the kinds', () => {
    const problems = problemsOf({
      budget: [{ id: uuid(201), category: FOOD, from: '2026-09', amount: '400.00' }],
      transaction: [entry(101, {})],
      category: [{ id: uuid(20), name: 'Orphan', kind: 'spending', parent: uuid(99) }],
      account: [{ ...ACCOUNTS[0]!, name: '' }],
    })

    expect(problems.map(([kind]) => kind)).toEqual(['account', 'category', 'transaction', 'budget'])
  })
})
