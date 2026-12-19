import { vi } from 'vitest'
import type { Label } from '../../src/shared/categorising/domain/labels'
import { FILE_OPEN } from './browserFile'

import type { ReceiptPorts } from '../../src/apps/spending/assistant/operations/receiptOperation'
import { spendingAcceptance, spendingProposer } from '../../src/apps/spending/assistant/operations/spendingOperations'
import type { SpendingPorts } from '../../src/apps/spending/assistant/operations/spendingOperations'
import type { BankSetup } from '../../src/apps/spending/bankSync/application/bankSync'
import { proposeAccount } from '../../src/apps/spending/bankSync/domain/bankAccountSetup'
import { en as accountWords } from '../../src/apps/spending/accounts/application/words'
import type { BankTransaction, LinkedAccount } from '../../src/shared/bank-sync/domain/bankAnswer'
import { forgetLastAccount, lastAccountId, rememberLastAccount, startingAccount } from '../../src/apps/spending/entries/infrastructure/lastAccount'
import { BANK_ACCOUNTS_NOT_IN_KUNA_KEY } from '../../src/apps/spending/workbook/domain/spendingSettings'
import { settingRow } from '../../src/shared/storage/domain/settingRows'
import { codecOfSpendingKind } from '../../src/apps/spending/workbook/application/spendingCodecs'
import type { Account } from '../../src/apps/spending/workbook/domain/account'
import type { Category } from '../../src/apps/spending/workbook/domain/category'
import type { TransactionItem } from '../../src/apps/spending/workbook/domain/transactionItem'
import type { SharedCost } from '../../src/apps/spending/workbook/domain/sharedCost'
import type { Receipt } from '../../src/apps/spending/workbook/domain/receipt'
import type { SpendingBooks } from '../../src/apps/spending/workbook/domain/spendingBooks'
import {
  ACCOUNT_RECORDS,
  CATEGORY_RECORDS,
  ITEM_RECORDS,
  EVENT_RECORDS,
  LABEL_RECORDS,
  LINE_RECORDS,
  RECEIPT_RECORDS,
  RULE_RECORDS,
  SHORTCUT_PART_RECORDS,
  SHORTCUT_RECORDS,
  SETTING_RECORDS,
  SHARED_COST_RECORDS,
  TRANSACTION_RECORDS,
} from '../../src/apps/spending/workbook/domain/spendingKinds'
import { PAYEE_RECORDS, RECIPE_RECORDS } from '../../src/apps/spending/workbook/domain/spendingKinds'
import type { Payee } from '../../src/apps/spending/workbook/domain/payee'
import type { SavedRecipe } from '../../src/shared/recipes/domain/savedRecipe'
import { statementRecipeOf } from '../../src/apps/spending/statements/domain/statementRecipeDraft'
import { plainLineOf } from '../../src/apps/spending/workbook/domain/beforeItems'
import { rowItemsOf, wholeItemOf } from '../../src/apps/spending/workbook/domain/rowItems'
import type { SpendingRule } from '../../src/apps/spending/workbook/domain/spendingRule'
import type { Shortcut, ShortcutPart } from '../../src/apps/spending/workbook/domain/shortcut'
import type { RowLink } from '../../src/apps/spending/workbook/domain/rowLink'
import type { StoredRow } from '../../src/apps/spending/workbook/domain/transaction'
import type { LinkTarget } from '../../src/apps/spending/links/domain/linkTarget'
import { BLANK_CELLS, NO_BANK_FACTS, storedRowOf } from '../../src/apps/spending/workbook/domain/transaction'
import { BY_DAYS } from '../../src/apps/spending/workbook/domain/event'
import type { EventChoice, SpendingEvent } from '../../src/apps/spending/workbook/domain/event'
import { spendingDocumentOf } from '../../src/apps/spending/workbook/infrastructure/spendingDocument'
import type { ChatReads } from '../../src/shared/ai/application/chatReads'
import type { ChatAttachment } from '../../src/shared/ai/domain/chatAttachments'
import { proposeChanges } from '../../src/shared/ai/application/chatProposals'
import { chatRefs } from '../../src/shared/ai/domain/chatRefs'
import type { CheckedProposal } from '../../src/shared/app/assistantOperations'
import { parseCivilDate } from '../../src/shared/calendar/civilDate'
import { accountMoneyFromAmount } from '../../src/shared/money/accountMoney'
import { currencyCodeOf } from '../../src/shared/money/currencyCode'
import { moneyFromAmount } from '../../src/shared/money/money'
import { newPseudonyms } from '../../src/shared/privacy/domain/pseudonyms'
import type { WorkbookStore } from '../../src/shared/storage/application/createWorkbookStore'
import { recordIdOf } from '../../src/shared/storage/domain/recordId'
import type { RecordKind } from '../../src/shared/storage/domain/recordKind'
import type { WorkbookDocument } from '../../src/shared/storage/infrastructure/documentFormat'
import { SPENDING, browserHarness } from './writeBack'

const on = (date: string) => parseCivilDate(date)!
const EUR = currencyCodeOf('EUR')!

function account(key: string, name: string, fields: Partial<Account> = {}): Account {
  return {
    id: recordIdOf(ACCOUNT_RECORDS, key),
    name,
    kind: 'bank',
    bank: 'OTP banka',
    currency: EUR,
    opening: accountMoneyFromAmount(1000),
    openedOn: on('2026-01-01'),
    sources: [{ source: 'by-hand', from: null }],
    iban: '',
    cards: [],
    closed: false,
    ...fields,
  }
}

function category(key: string, name: string, kind: Category['kind'], parent: Category | null, order: number): Category {
  return { id: recordIdOf(CATEGORY_RECORDS, key), name, kind, parent: parent?.id ?? null, order, colour: '', hidden: false, role: null }
}

const CURRENT = account('account-current', 'Current', { iban: 'HR6523400091110000001' })
const SAVINGS = account('account-savings', 'Savings', { kind: 'savings', bank: null })
const DOLLARS = account('account-dollars', 'Dollars', { bank: null, currency: currencyCodeOf('USD')! })
const WALLET = account('account-wallet', 'Old wallet', { kind: 'cash', bank: null })
const REVOLUT = account('account-revolut', 'Revolut', { bank: 'Revolut', opening: accountMoneyFromAmount(500) })

const FOOD = category('category-food', 'Food', 'spending', null, 1)
const GROCERIES = category('category-groceries', 'Groceries', 'spending', FOOD, 1)
const RESTAURANTS = category('category-restaurants', 'Restaurants', 'spending', FOOD, 2)
const RENT = category('category-rent', 'Rent', 'spending', null, 2)
const SALARY = category('category-salary', 'Salary', 'income', null, 1)
const TRANSFER = category('category-transfer', 'Between my accounts', 'transfer', null, 1)
const FOR_COMPANY = category('category-company', 'For the company', 'company', null, 1)
const IN_SHARED_COST = category('category-shared-cost', 'In a shared cost', 'shared-cost', null, 1)

const HOUSING_LOAN_KEY = 'made-up-housing-loan'
const HOUSING_LOAN_OCTOBER: RowLink = { app: 'loans', kind: 'bank-loan', key: HOUSING_LOAN_KEY, due: on('2026-10-15') }

/** What the desk's Loans lists: the October and November instalments of a made-up housing loan, and an informal loan. */
export const DESK_LOAN_TARGETS: readonly LinkTarget[] = [
  ...['2026-10-15', '2026-11-15'].map((due, place): LinkTarget => ({
    kind: 'instalment',
    interim: false,
    link: { app: 'loans', kind: 'bank-loan', key: HOUSING_LOAN_KEY, due: on(due) },
    loanName: 'Housing loan',
    lender: 'Made-up Bank',
    number: 14 + place,
    count: 300,
    due: on(due),
    youPay: moneyFromAmount(650),
    interest: moneyFromAmount(250),
    principal: moneyFromAmount(400),
  })),
  { kind: 'informal-loan', link: { app: 'loans', kind: 'informal-loan', key: 'made-up-informal-loan', due: null }, name: 'From Marko', counterparty: 'Marko', direction: 'you-owe' },
  {
    kind: 'movement',
    link: { app: 'loans', kind: 'movement', key: 'made-up-movement', due: null },
    loan: { app: 'loans', kind: 'informal-loan', key: 'made-up-informal-loan', due: null },
    loanName: 'From Marko',
    counterparty: 'Marko',
    direction: 'you-owe',
    day: on('2026-10-12'),
    movement: 'repaid',
    amount: moneyFromAmount(45.3),
  },
]

function row(key: string, date: string, amount: number, payee: string, fields: Partial<StoredRow> = {}): StoredRow {
  return {
    ...NO_BANK_FACTS,
    id: recordIdOf(TRANSACTION_RECORDS, key),
    account: CURRENT.id,
    date: on(date),
    amount: accountMoneyFromAmount(amount),
    payee,
    category: null,
    note: '',
    source: 'statement',
    pair: null,
    link: null,
    categorisedBy: null,
    ...fields,
  }
}

/** All made up: a typed row, a bank row with a receipt, a bank row near a typed one, two rows that may be one transfer, a transfer a statement paired, a typed row split by hand, cash taken out with no cash leg yet, a Revolut payment a waiting receipt may be, and a gift a shared cost holds. */
const ROWS: readonly StoredRow[] = [
  row('transaction-typed', '2026-10-12', -45.3, 'Corner market', { source: 'typed', category: GROCERIES.id, categorisedBy: 'person' }),
  row('transaction-receipt', '2026-10-14', -20, 'Bakery', { category: GROCERIES.id, categorisedBy: 'person', importKey: 'made-up-2' }),
  row('transaction-pharmacy-typed', '2026-10-20', -30, 'Pharmacy', { source: 'typed', category: RENT.id, categorisedBy: 'person', link: HOUSING_LOAN_OCTOBER }),
  row('transaction-pharmacy-bank', '2026-10-21', -31, 'PHARMACY 22', { importKey: 'made-up-4' }),
  row('transaction-out', '2026-10-25', -200, '', { importKey: 'made-up-5' }),
  row('transaction-in', '2026-10-25', 200, '', { account: SAVINGS.id, importKey: 'made-up-6' }),
  row('transaction-paired-out', '2026-10-28', -100, '', { importKey: 'made-up-7', category: TRANSFER.id, pair: recordIdOf(TRANSACTION_RECORDS, 'transaction-paired-in') }),
  row('transaction-paired-in', '2026-10-28', 100, '', { account: SAVINGS.id, importKey: 'made-up-8', category: TRANSFER.id, pair: recordIdOf(TRANSACTION_RECORDS, 'transaction-paired-out') }),
  row('transaction-split', '2026-10-30', -60, 'Hardware store', { source: 'typed', category: RENT.id, categorisedBy: 'person' }),
  row('transaction-withdrawal', '2026-10-29', -50, 'Cash at Ilica ATM', { account: REVOLUT.id, importKey: 'made-up-9', category: TRANSFER.id, cashWithdrawal: true }),
  row('transaction-waiting-match', '2026-10-27', -18, 'KIOSK TISAK', { account: REVOLUT.id, importKey: 'made-up-10', category: GROCERIES.id, categorisedBy: 'rule' }),
  row('transaction-gift', '2026-10-22', -15, 'Toy shop', { account: SAVINGS.id, source: 'typed', category: IN_SHARED_COST.id, categorisedBy: 'person' }),
]

/** The bakery's details, kept under two spellings and one made-up IBAN, which the payee operations change. */
const BAKERY: Payee = {
  id: recordIdOf(PAYEE_RECORDS, 'payee-bakery'),
  names: ['Bakery', 'BAKERY D.O.O.'],
  ibans: ['HR3512345670000000002'],
  party: 'business',
  taxId: '',
  website: 'example.com',
  note: '',
}

/** A label the hand split's rent part carries. */
const RENOVATION: Label = { id: recordIdOf(LABEL_RECORDS, 'label-renovation'), name: 'Renovation' }

/** A trip over the last days of October, which the hand split's groceries part was put in by hand. */
const TRIP: SpendingEvent = { id: recordIdOf(EVENT_RECORDS, 'event-trip'), name: 'Trip', days: { from: on('2026-10-24'), to: on('2026-10-31') } }

function handPart(key: string, amount: number, category: Category, labels: readonly Label[] = [], event: EventChoice = BY_DAYS): TransactionItem {
  return {
    id: recordIdOf(ITEM_RECORDS, key),
    transaction: recordIdOf(TRANSACTION_RECORDS, 'transaction-split'),
    receipt: null,
    printed: '',
    note: '',
    amount: accountMoneyFromAmount(amount),
    category: category.id,
    payee: '',
    link: null,
    labels: labels.map((label) => label.id),
    ruleLabels: [],
    event,
    sharedCost: null,
    splitByLink: false,
  }
}

/** A gift for a friend paid in a toy shop, whose one part the shared cost holds. */
const GIFT: SharedCost = {
  id: recordIdOf(SHARED_COST_RECORDS, 'shared-cost-gift'),
  day: on('2026-10-22'),
  payee: 'Ana',
  category: RESTAURANTS.id,
  labels: [],
  event: BY_DAYS,
  note: '',
  settled: false,
}

const GIFT_PART: TransactionItem = { ...handPart('line-gift', -15, IN_SHARED_COST), transaction: recordIdOf(TRANSACTION_RECORDS, 'transaction-gift'), sharedCost: GIFT.id }

const HAND_PARTS: readonly TransactionItem[] = [handPart('line-hardware-rent', -40, RENT, [RENOVATION]), handPart('line-hardware-groceries', -20, GROCERIES, [], TRIP.id)]

/** The bakery receipt's one line, which holds all of its row's money. */
const RECEIPT_LINE: TransactionItem = {
  id: recordIdOf(ITEM_RECORDS, 'line-bakery-bread'),
  transaction: recordIdOf(TRANSACTION_RECORDS, 'transaction-receipt'),
  receipt: recordIdOf(RECEIPT_RECORDS, 'receipt-bakery'),
  printed: 'KRUH',
  note: '',
  amount: accountMoneyFromAmount(-20),
  category: GROCERIES.id,
  payee: '',
  link: null,
  labels: [],
  ruleLabels: [],
  event: BY_DAYS,
  sharedCost: null,
  splitByLink: false,
}

const RECEIPT: Receipt = {
  id: recordIdOf(RECEIPT_RECORDS, 'receipt-bakery'),
  transaction: recordIdOf(TRANSACTION_RECORDS, 'transaction-receipt'),
  account: null,
  merchant: 'Bakery d.o.o.',
  merchantOib: '12345678903',
  buyerOib: '',
  issuedOn: on('2026-10-14'),
  issuedTime: '08:10',
  total: moneyFromAmount(20),
  jir: 'made-up-jir',
  zki: 'made-up-zki',
  readBy: '',
  photo: '',
  latitude: '',
  longitude: '',
}

/** A receipt for a card payment on Revolut that waits for the bank's row, with its one line. */
export const WAITING_RECEIPT: Receipt = {
  ...RECEIPT,
  id: recordIdOf(RECEIPT_RECORDS, 'receipt-waiting'),
  transaction: null,
  account: REVOLUT.id,
  merchant: 'Kiosk',
  merchantOib: '',
  issuedOn: on('2026-10-26'),
  total: moneyFromAmount(18),
  jir: '',
  zki: '',
}

/** The waiting receipt's one line, which joins events and carries labels as a row's part does. */
export const WAITING_LINE: TransactionItem = {
  id: recordIdOf(ITEM_RECORDS, 'line-kiosk'),
  transaction: null,
  receipt: WAITING_RECEIPT.id,
  printed: 'NOVINE',
  note: 'novine',
  amount: accountMoneyFromAmount(-18),
  category: GROCERIES.id,
  payee: '',
  link: null,
  labels: [],
  ruleLabels: [],
  event: BY_DAYS,
  sharedCost: null,
  splitByLink: false,
}

const RULE: SpendingRule = {
  id: recordIdOf(RULE_RECORDS, 'rule-corner'),
  order: 1,
  conditions: [{ test: 'payee_contains', values: ['Corner'], not: false }],
  labels: [],
  stop: false,
  category: GROCERIES.id,
  withdrawal: null,
  link: null,
}

/** A rule tried after the corner shop's, so a rule can move both ways. */
const LATER_RULE: SpendingRule = { ...RULE, id: recordIdOf(RULE_RECORDS, 'rule-night-market'), order: 2, conditions: [{ test: 'payee_contains', values: ['Night market'], not: false }] }

const SHORTCUT: Shortcut = { id: recordIdOf(SHORTCUT_RECORDS, 'shortcut-coffee'), order: 1, name: 'Coffee', account: SAVINGS.id, payee: 'Corner café' }

const SHORTCUT_PART: ShortcutPart = {
  id: recordIdOf(SHORTCUT_PART_RECORDS, 'shortcut-part-coffee'),
  shortcut: SHORTCUT.id,
  amount: accountMoneyFromAmount(-1.8),
  category: RESTAURANTS.id,
  note: '',
  labels: [],
}

const SHORTCUT_BREAD: Shortcut = { id: recordIdOf(SHORTCUT_RECORDS, 'shortcut-bread'), order: 2, name: '', account: SAVINGS.id, payee: 'Bakery' }

const SHORTCUT_BREAD_PART: ShortcutPart = {
  id: recordIdOf(SHORTCUT_PART_RECORDS, 'shortcut-part-bread'),
  shortcut: SHORTCUT_BREAD.id,
  amount: accountMoneyFromAmount(-2.5),
  category: GROCERIES.id,
  note: '',
  labels: [],
}

function linkedAccount(uid: string, iban: string, currency: string, described: Partial<LinkedAccount> = {}): LinkedAccount {
  return { uid, iban, currency, product: null, details: null, cashAccountType: null, usage: null, identificationHash: null, ...described }
}

const LEFT_OUT_IBAN = 'LT000000000000000007'

function poundRow(reference: string, bookedOn: string, amount: string, direction: BankTransaction['direction']): BankTransaction {
  const party = direction === 'CRDT' ? { debtorName: 'Pay from abroad', creditorName: null } : { debtorName: null, creditorName: 'Bookshop in London' }
  return { reference, amount, currency: 'GBP', direction, status: 'BOOK', bookedOn, valueOn: null, madeOn: null, creditorIban: null, debtorIban: null, remittance: [], exchangeRate: null, ...party }
}

/**
 * What the page holds after a made-up bank sync: a Revolut pound account Kuna does not keep, drafted with a row in September and one in October, the OTP
 * account Current kept by its IBAN that the bank calls savings, a Revolut account left out of Kuna, and a balance on Current
 * that the opening would fix.
 */
export function deskBankSetup(): BankSetup {
  const pounds = linkedAccount('uid-pounds', 'LT000000000000000009', 'GBP')
  return {
    linked: [
      { bank: 'revolut', account: pounds },
      { bank: 'otp', account: linkedAccount('uid-current', CURRENT.iban, 'EUR', { cashAccountType: 'SVGS' }) },
      { bank: 'revolut', account: linkedAccount('uid-left-out', LEFT_OUT_IBAN, 'EUR') },
    ],
    proposals: [
      proposeAccount(
        pounds,
        'revolut',
        currencyCodeOf('GBP')!,
        [poundRow('gbp-in', '2026-09-20', '100.00', 'CRDT'), poundRow('gbp-out', '2026-10-20', '25.00', 'DBIT')],
        [{ amount: '200.00', currency: 'GBP', type: 'ITAV' }],
        recordIdOf(ACCOUNT_RECORDS, 'account-pounds'),
        on('2026-11-07'),
        [],
        accountWords.draftName,
      ),
    ],
    differences: [{ account: CURRENT, stated: accountMoneyFromAmount(900), worked: accountMoneyFromAmount(1000), fixedOpening: accountMoneyFromAmount(900) }],
    stated: [],
    olderRows: [],
  }
}

/** The record each operation's example names, by the name it gives it. */
/** A recipe of the current account's bank, of a day, an amount with a decimal comma and a payee, every row booked. */
function deskRecipe(): SavedRecipe {
  const draft = {
    name: 'OTP current account',
    date: { column: 'Datum valute', format: 'dd.MM.yyyy' },
    amount: { column: 'Iznos' },
    mark: 'comma' as const,
    columns: { description: 'Opis' },
    kinds: [{ kind: 'payment', test: null }],
  }
  const made = statementRecipeOf(recordIdOf(RECIPE_RECORDS, 'otp-current'), draft, 'OTP banka', EUR)
  if ('problems' in made) throw new Error(made.problems.map((problem) => problem.kind).join(', '))
  return made.saved
}

export const DESK_RECIPE = deskRecipe()

/** A csv of the current account's bank attached to the chat, as the recipe operations' examples read it. */
export function attachedStatement(id = 'a1'): ChatAttachment {
  const bytes = new TextEncoder().encode('Datum;Opis;Iznos\n02.11.2026;Corner market;-12,50\n')
  return { id, kind: 'csv', name: 'promet.csv', bytes, original: new Blob([bytes], { type: 'text/csv' }), pages: 1, sent: null, reading: { kind: 'cells', sheets: [], characters: 0, reads: 1 } }
}

export const EXAMPLE_RECORDS: Readonly<Record<string, string>> = {
  category: RENT.id,
  'category-other': GROCERIES.id,
  'category-child': RESTAURANTS.id,
  transaction: recordIdOf(TRANSACTION_RECORDS, 'transaction-typed'),
  'transaction-receipt': recordIdOf(TRANSACTION_RECORDS, 'transaction-receipt'),
  'transaction-split': recordIdOf(TRANSACTION_RECORDS, 'transaction-split'),
  'transaction-joinable': recordIdOf(TRANSACTION_RECORDS, 'transaction-pharmacy-bank'),
  'transaction-pairable': recordIdOf(TRANSACTION_RECORDS, 'transaction-out'),
  'transaction-paired': recordIdOf(TRANSACTION_RECORDS, 'transaction-paired-out'),
  'transaction-withdrawal': recordIdOf(TRANSACTION_RECORDS, 'transaction-withdrawal'),
  'transaction-waiting-match': recordIdOf(TRANSACTION_RECORDS, 'transaction-waiting-match'),
  'transaction-linked': recordIdOf(TRANSACTION_RECORDS, 'transaction-pharmacy-typed'),
  'item-receipt-line': RECEIPT_LINE.id,
  'receipt-waiting': WAITING_RECEIPT.id,
  account: CURRENT.id,
  'account-other': SAVINGS.id,
  'account-empty': WALLET.id,
  rule: RULE.id,
  recipe: DESK_RECIPE.id,
  shortcut: SHORTCUT.id,
  label: RENOVATION.id,
  event: TRIP.id,
  payee: 'BAKERY',
  'payee-other': 'CORNER MARKET',
  'shared-cost': GIFT.id,
  'transaction-shared': recordIdOf(TRANSACTION_RECORDS, 'transaction-gift'),
  'bank-account-missing': 'uid-pounds GBP',
  'bank-account-update': 'uid-current EUR',
  'bank-account-left-out': 'uid-left-out EUR',
}

export const DESK_ACCOUNTS = { CURRENT, SAVINGS, DOLLARS, WALLET, REVOLUT }

function stored<R>(kind: RecordKind<R>, records: readonly R[]): WorkbookDocument['records'] {
  return { [kind.name]: records.map((record) => codecOfSpendingKind(kind).fieldsOf(record)) }
}

/** Receipt ports that read no QR code, keep a photo on a made-up Drive at once, and name a made-up model. */
export function receiptPorts(fields: Partial<ReceiptPorts> = {}): ReceiptPorts {
  return {
    qrTextOn: async () => null,
    keepsOnDrive: () => true,
    mayKeepNow: () => true,
    photos: async () => ({ keep: async () => 'made-up-drive-photo' }),
    reader: () => 'made-up-model',
    companyOib: () => '',
    ...fields,
  }
}

/** The ports `app.ts` hands the operations, with the desk's bank set-up list and this browser's starting account kept in a made-up storage. */
export function deskPorts(receipts: ReceiptPorts = receiptPorts(), bankSetup: BankSetup | null = deskBankSetup()): SpendingPorts {
  const stored = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, text: string) => stored.set(key, text),
    removeItem: (key: string) => stored.delete(key),
  })
  return {
    receipts,
    device: { bankSetup: () => bankSetup, lastAccountId, startingAccount, rememberLastAccount, forgetLastAccount },
    linkTargets: () => DESK_LOAN_TARGETS,
    linkSource: () => 'loans',
    loanTargets: () => DESK_LOAN_TARGETS,
    companyPayments: () => [],
    cashMovements: () => [],
    assets: () => ({ apps: [], targets: [] }),
  }
}

/** A photo attached to the chat, of a few made-up bytes with no QR code and no place in them. */
export function attachedPhoto(id = 'a1'): ChatAttachment {
  const bytes = new Uint8Array([0xff, 0xd8, 0xff, 0xd9])
  return { id, kind: 'photo', name: 'receipt.jpg', bytes, original: new Blob([bytes], { type: 'image/jpeg' }), pages: 1, sent: { width: 1, height: 1 }, reading: { kind: 'whole' } }
}

/** A Spending file where every operation's example has what it needs, with the chat's refs and the cards it was shown. */
export interface SpendingDesk {
  readonly store: WorkbookStore<SpendingBooks>
  readonly reads: ChatReads
  readonly cards: CheckedProposal[]
  ref(kind: string, id: string): string
  propose(steps: readonly { readonly op: string; readonly input: unknown; readonly as?: string }[], attachments?: readonly ChatAttachment[]): ReturnType<typeof proposeChanges>
  /** Accepts a card as its Accept does, or as its narrower way does. */
  accept(at?: number, narrower?: boolean): ReturnType<ReturnType<typeof spendingAcceptance>['accept']>
}

/** The shape the desk's file is stored in: with an item record for every row, or as a file from before items keeps its rows. */
export type DeskShape = 'items' | 'before-items'

/** The desk's rows and their parts as a file of the shape stores them. */
function storedEntries(shape: DeskShape): WorkbookDocument['records'] {
  // A file from before items keeps no shared cost, so it holds no gift row.
  if (shape === 'before-items')
    return {
      ...stored(
        TRANSACTION_RECORDS,
        ROWS.filter((held) => held.id !== GIFT_PART.transaction),
      ),
      ...stored(LINE_RECORDS, [...HAND_PARTS, RECEIPT_LINE, WAITING_LINE].map(plainLineOf)),
    }
  const partsOf = rowItemsOf({ items: [...HAND_PARTS, RECEIPT_LINE, GIFT_PART] })
  const items = [...ROWS.flatMap((stored) => (partsOf(stored).length > 0 ? partsOf(stored) : [wholeItemOf(stored, { ...stored, labels: [] })])), WAITING_LINE]
  return {
    ...stored(
      TRANSACTION_RECORDS,
      ROWS.map((stored) => storedRowOf(stored, BLANK_CELLS)),
    ),
    ...stored(ITEM_RECORDS, items),
  }
}

export async function spendingDesk(used: Set<string>, ports: SpendingPorts = deskPorts(), shape: DeskShape = 'items'): Promise<SpendingDesk> {
  const document = spendingDocumentOf('2026-11-07T09:00:00.000Z', {
    ...stored(ACCOUNT_RECORDS, [CURRENT, SAVINGS, DOLLARS, WALLET, REVOLUT]),
    ...stored(CATEGORY_RECORDS, [FOOD, GROCERIES, RESTAURANTS, RENT, SALARY, TRANSFER, FOR_COMPANY, IN_SHARED_COST]),
    ...stored(SHARED_COST_RECORDS, [GIFT]),
    ...storedEntries(shape),
    ...stored(RULE_RECORDS, [RULE, LATER_RULE]),
    ...stored(SHORTCUT_RECORDS, [SHORTCUT, SHORTCUT_BREAD]),
    ...stored(SHORTCUT_PART_RECORDS, [SHORTCUT_PART, SHORTCUT_BREAD_PART]),
    ...stored(LABEL_RECORDS, [RENOVATION]),
    ...stored(EVENT_RECORDS, [TRIP]),
    ...stored(PAYEE_RECORDS, [BAKERY]),
    ...stored(RECEIPT_RECORDS, [RECEIPT, WAITING_RECEIPT]),
    ...stored(RECIPE_RECORDS, [DESK_RECIPE]),
    ...stored(SETTING_RECORDS, [settingRow(SETTING_RECORDS, BANK_ACCOUNTS_NOT_IN_KUNA_KEY, `${LEFT_OUT_IBAN} EUR`)]),
  })
  const { store } = await browserHarness(used, document, SPENDING)
  const typed = store as unknown as WorkbookStore<SpendingBooks>
  const reads: ChatReads = { readers: new Map(), pseudonyms: newPseudonyms(), refs: chatRefs(), anonymising: () => true, persons: () => [], mayRead: () => true }
  const cards: CheckedProposal[] = []
  const proposers = new Map([['spending', spendingProposer(typed, ports, FILE_OPEN)]])
  const acceptance = spendingAcceptance(typed, ports, FILE_OPEN)
  return {
    store: typed,
    reads,
    cards,
    ref: (kind, id) => reads.refs.recordRef({ app: 'spending', kind, id }),
    propose: (steps, attachments = []) =>
      proposeChanges(
        { app: 'spending', title: 'A title', steps: steps.map((step) => ({ op: step.op, input: JSON.stringify(step.input), as: step.as ?? null })), next: false },
        proposers,
        reads,
        attachments,
        [],
        (_app, card) => cards.push(card),
      ),
    accept: (at = cards.length - 1, narrower = false) => {
      const card = cards[at]!
      return acceptance.accept(narrower && card.narrower !== undefined ? card.narrower.proposal : card)
    },
  }
}
