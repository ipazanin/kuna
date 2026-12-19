import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'

import { readBanks } from '../src/apps/spending/bankSync/application/bankRead'
import { revolutIban } from '../src/apps/spending/accounts/domain/accountDraft'
import { addBankAccounts, bringBackBankDetails, fixOpening, keepMine, keepOutOfKuna, takeBankDetails } from '../src/apps/spending/bankSync/application/bankSetupWrites'
import {
  bankAccountKey,
  canStartOn,
  draftAccount,
  kindOfBankAccount,
  proposeAccount,
  setupActions,
  setupLines,
  startDays,
  startedAccount,
  withOlderHistory,
} from '../src/apps/spending/bankSync/domain/bankAccountSetup'
import type { AccountProposal, LinkedOfBank } from '../src/apps/spending/bankSync/domain/bankAccountSetup'
import type { BankTransaction, LinkedAccount } from '../src/shared/bank-sync/domain/bankAnswer'
import { fakeBankSync } from '../src/shared/bank-sync/infrastructure/fake/fakeBankSync'
import { writeDryRun } from '../src/apps/spending/statements/application/statementWrites'
import { statementDryRun } from '../src/apps/spending/statements/domain/statementDryRun'
import { codecOfSpendingKind } from '../src/apps/spending/workbook/application/spendingCodecs'
import type { SpendingBooks } from '../src/apps/spending/workbook/domain/spendingBooks'
import { ACCOUNT_RECORDS, CATEGORY_RECORDS } from '../src/apps/spending/workbook/domain/spendingKinds'
import type { Transaction } from '../src/apps/spending/workbook/domain/transaction'
import { spendingDocumentOf } from '../src/apps/spending/workbook/infrastructure/spendingDocument'
import type { WorkbookStore } from '../src/shared/storage/application/createWorkbookStore'
import type { RecordKind } from '../src/shared/storage/domain/recordKind'
import { recordIdOf } from '../src/shared/storage/domain/recordId'
import { accountMoneyFromAmount } from '../src/shared/money/accountMoney'
import { SETTING_RECORDS } from '../src/apps/spending/workbook/domain/spendingKinds'
import { BANK_ACCOUNTS_NOT_IN_KUNA_KEY, spendingSettingsOf } from '../src/apps/spending/workbook/domain/spendingSettings'
import { SPENDING_SETTING_CHECKS } from '../src/apps/spending/workbook/domain/readSpendingBook'
import { settingRow } from '../src/shared/storage/domain/settingRows'
import { civil } from './fixtures/ledger'
import { ACCOUNTS, CATEGORIES, OTP, REVOLUT_EUR, REVOLUT_USD, USD, category, filedRows } from './fixtures/spending'
import { SPENDING, browserHarness, forgetCaches } from './fixtures/writeBack'
import { en as spendingBookWords } from '../src/apps/spending/workbook/application/words'
import { en as accountWords } from '../src/apps/spending/accounts/application/words'
import { en as receiptWords } from '../src/apps/spending/receipts/application/words'

const DAY = civil('2026-10-30')

function linked(uid: string, iban: string, currency: string, described: Partial<LinkedAccount> = {}): LinkedAccount {
  return { uid, iban, currency, product: null, details: null, cashAccountType: null, usage: null, identificationHash: null, ...described }
}

const revolut = (account: LinkedAccount): LinkedOfBank => ({ bank: 'Revolut', account })
const fromEarliest = (proposals: readonly AccountProposal[]) => proposals.map((proposal) => ({ proposal, startsOn: startDays(proposal).earliest }))
const book = (accounts = ACCOUNTS, transactions: readonly Pick<Transaction, 'account' | 'date'>[] = [], marks: { notInKuna?: readonly string[]; keepMine?: readonly string[] } = {}) => ({
  accounts,
  transactions,
  settings: { bankAccountsNotInKuna: marks.notInKuna ?? [], bankAccountsKeepMine: marks.keepMine ?? [] },
})

function bankRow(fields: Partial<BankTransaction>): BankTransaction {
  return {
    reference: 'r',
    amount: '10.00',
    currency: 'USD',
    direction: 'CRDT',
    status: 'BOOK',
    bookedOn: '2026-10-20',
    valueOn: null,
    madeOn: null,
    creditorName: null,
    creditorIban: null,
    debtorName: 'Someone',
    debtorIban: null,
    remittance: [],
    exchangeRate: null,
    ...fields,
  }
}

describe('the setup list', () => {
  it('keeps each currency of one IBAN on its own account, Revolut as two accounts', () => {
    const lines = setupLines([revolut(linked('eur', REVOLUT_EUR.iban, 'EUR')), revolut(linked('usd', REVOLUT_USD.iban, 'USD'))], [], book())
    expect(lines.map((line) => [line.kind, 'account' in line ? line.account.name : null])).toEqual([
      ['kept', 'Revolut EUR'],
      ['kept', 'Revolut USD'],
    ])
  })

  it('offers a dollar account Kuna does not keep, even though the euro account has its IBAN', () => {
    const lines = setupLines([revolut(linked('eur', REVOLUT_EUR.iban, 'EUR')), revolut(linked('usd', REVOLUT_EUR.iban, 'USD'))], [], book([OTP, REVOLUT_EUR]))
    expect(lines.map((line) => line.kind)).toEqual(['kept', 'missing'])
  })

  it('keeps an account typed with a blank bank, and offers the bank as an update', () => {
    const typed = { ...REVOLUT_EUR, bank: null }
    const [line] = setupLines([revolut(linked('eur', REVOLUT_EUR.iban, 'EUR'))], [], book([typed]))
    expect(line).toMatchObject({ kind: 'kept', account: typed, update: { ...typed, bank: 'Revolut' } })
  })

  it('offers an account of the bank and currency typed without an IBAN the bank details, rather than a second account', () => {
    const typed = { ...REVOLUT_USD, iban: '', sources: [{ source: 'by-hand' as const, from: null }] }
    const [line] = setupLines([revolut(linked('usd', REVOLUT_EUR.iban, 'USD'))], [], book([OTP, REVOLUT_EUR, typed]))
    expect(line).toMatchObject({ kind: 'fits', account: typed, update: { ...typed, iban: REVOLUT_EUR.iban, sources: [{ source: 'bank-link', from: null }] } })
  })

  it('offers to have the bank bring the rows of an account kept by hand, and stops once you keep it by hand', () => {
    const byHand = { ...REVOLUT_USD, sources: [{ source: 'by-hand' as const, from: null }] }
    const usd = revolut(linked('usd', REVOLUT_USD.iban, 'USD'))
    const [line] = setupLines([usd], [], book([OTP, REVOLUT_EUR, byHand]))
    expect(line).toMatchObject({ kind: 'kept', account: byHand, update: { ...byHand, sources: [{ source: 'bank-link', from: null }] }, keptMine: false })
    expect(line === undefined ? [] : setupActions(line)).toEqual(['update', 'keep-mine'])
    expect(setupLines([usd], [], book([OTP, REVOLUT_EUR, byHand], [], { keepMine: [`${REVOLUT_USD.iban} USD`] }))[0]).toMatchObject({ kind: 'kept', update: null, keptMine: true })
  })

  it("offers an unclaimed account with the IBAN the bank's currency only while it has no entries", () => {
    const lone = { ...REVOLUT_EUR, name: 'Revolut' }
    const linkedUsd = [revolut(linked('usd', REVOLUT_EUR.iban, 'USD'))]
    expect(setupLines(linkedUsd, [], book([lone]))[0]).toMatchObject({ kind: 'fits', update: { currency: 'USD' } })
    expect(setupLines(linkedUsd, [], book([lone], [{ account: lone.id, date: lone.openedOn }]))[0]?.kind).toBe('missing')
  })

  it('never offers a closed account or cash', () => {
    const closed = { ...REVOLUT_USD, iban: '', closed: true }
    const cash = ACCOUNTS.find((account) => account.kind === 'cash')!
    const lines = setupLines([revolut(linked('eur', REVOLUT_EUR.iban, 'EUR')), revolut(linked('usd', REVOLUT_EUR.iban, 'USD'))], [], book([REVOLUT_EUR, closed, { ...cash, currency: USD }]))
    expect(lines.map((line) => line.kind)).toEqual(['kept', 'missing'])
  })

  it('lists one you said is not in Kuna apart, by IBAN or by the bank hash when there is none', () => {
    const byIban = linked('usd', 'LT00 0000 0000 0000 0003', 'USD')
    const byHash = linked('card', '', 'EUR', { identificationHash: 'hash-1' })
    expect([bankAccountKey(byIban), bankAccountKey(byHash)]).toEqual(['LT000000000000000003 USD', 'hash-1 EUR'])
    const lines = setupLines([revolut(byIban), revolut(byHash)], [], book(ACCOUNTS, [], { notInKuna: ['LT000000000000000003 USD', 'hash-1 EUR'] }))
    expect(lines.map((line) => line.kind)).toEqual(['not-in-kuna', 'not-in-kuna'])
  })

  it('keeps an account you added under the IBAN of one you had said is not in Kuna', () => {
    const lines = setupLines([revolut(linked('usd', REVOLUT_USD.iban, 'USD'))], [], book(ACCOUNTS, [], { notInKuna: [`${REVOLUT_USD.iban} USD`] }))
    expect(lines.map((line) => line.kind)).toEqual(['kept'])
  })

  it('stops offering the bank details for an account you said keeps its own', () => {
    const usd = revolut(linked('usd', REVOLUT_USD.iban, 'USD', { cashAccountType: 'SVGS' }))
    expect(setupLines([usd], [], book())[0]).toMatchObject({ kind: 'kept', update: { kind: 'savings' } })
    expect(setupLines([usd], [], book(ACCOUNTS, [], { keepMine: [`${REVOLUT_USD.iban} USD`] }))[0]).toMatchObject({ kind: 'kept', update: null, keptMine: true })
  })

  it('names no account with neither an IBAN nor a bank hash, since the bank names it anew on every link', () => {
    expect(bankAccountKey(linked('pocket', '', 'EUR'))).toBeNull()
  })

  it('drafts one account per currency of a multi-currency account, keeping the currencies Kuna has', () => {
    const xxx = linked('all', REVOLUT_EUR.iban, 'XXX')
    const answer = [bankRow({}), bankRow({ currency: 'GBP' })]
    const gbp = proposeAccount(xxx, 'Revolut', 'GBP' as never, answer, [], recordIdOf(ACCOUNT_RECORDS, 'gbp'), DAY, ACCOUNTS, accountWords.draftName)
    const lines = setupLines([revolut(xxx)], [gbp], book([REVOLUT_EUR, REVOLUT_USD]))
    expect(lines.map((line) => [line.kind, line.kind === 'missing' ? line.currency : line.kind === 'kept' ? line.account.currency : null])).toEqual([
      ['kept', 'EUR'],
      ['kept', 'USD'],
      ['missing', 'GBP'],
    ])
  })
})

describe('a draft held from an earlier fetch', () => {
  const usd = linked('usd', 'LT000000000000000003', 'USD')
  const draftFrom = (answer: readonly BankTransaction[], uid = 'held') =>
    proposeAccount({ ...usd, uid }, 'revolut', USD, answer, [{ amount: '10.00', currency: 'USD', type: 'ITAV' }], recordIdOf(ACCOUNT_RECORDS, uid), DAY, [], accountWords.draftName)

  it('stays when a later sync brings fewer of the older rows', () => {
    const long = draftFrom([bankRow({ bookedOn: '2025-01-10' })])
    const short = draftFrom([], 'later')
    expect(withOlderHistory([short], [long])).toEqual([long])
    expect(withOlderHistory([long], [short])).toEqual([long])
  })

  it('works its opening from a booked balance and the booked rows, so a pending row comes in on top', () => {
    const balances = [{ amount: '10.00', currency: 'USD', type: 'ITBD' }]
    const proposal = proposeAccount(
      { ...usd, uid: 'held' },
      'Revolut',
      USD,
      [bankRow({}), bankRow({ reference: 'p', status: 'PDNG', amount: '3.00', direction: 'DBIT' })],
      balances,
      recordIdOf(ACCOUNT_RECORDS, 'held'),
      DAY,
      [],
      accountWords.draftName,
    )
    expect(startedAccount({ proposal, startsOn: startDays(proposal).earliest }).opening).toMatchObject({ source: 'start', opening: 0 })
  })
})

describe('the day a drafted account starts on', () => {
  const usd = linked('usd', 'LT000000000000000003', 'USD')
  // 100.00 in on 1 October, 30.00 out on 15 October, and the bank says 250.00 at the fetch.
  const answer = [bankRow({ reference: 'in', amount: '100.00', bookedOn: '2026-10-01' }), bankRow({ reference: 'out', amount: '30.00', direction: 'DBIT', bookedOn: '2026-10-15' })]
  const proposal = proposeAccount(usd, 'Revolut', USD, answer, [{ amount: '250.00', currency: 'USD', type: 'ITAV' }], recordIdOf(ACCOUNT_RECORDS, 'usd'), DAY, [], accountWords.draftName)

  it("is the day of the fetch unless the person picks one, opening at the bank's balance with no row before it", () => {
    expect(proposal.account).toMatchObject({ openedOn: DAY, opening: accountMoneyFromAmount(250) })
    expect(startedAccount({ proposal, startsOn: DAY }).opening).toEqual({ openedOn: DAY, opening: accountMoneyFromAmount(250), source: 'worked', rows: 0 })
  })

  it("works the opening back from the bank's balance less the rows from that day on", () => {
    // 250.00 less the 30.00 out on 15 October.
    expect(startedAccount({ proposal, startsOn: civil('2026-10-10') }).opening).toEqual({ openedOn: civil('2026-10-10'), opening: accountMoneyFromAmount(280), source: 'worked', rows: 1 })
    // 250.00 less 100.00 in and 30.00 out.
    expect(startedAccount({ proposal, startsOn: civil('2026-10-01') }).account).toMatchObject({ openedOn: civil('2026-10-01'), opening: accountMoneyFromAmount(180) })
  })

  it('runs from the first row the bank gave to the day of the fetch', () => {
    expect(startDays(proposal)).toEqual({ earliest: civil('2026-10-01'), latest: DAY })
    expect([civil('2026-09-30'), civil('2026-10-01'), DAY, civil('2026-10-31')].map((day) => canStartOn(proposal, day))).toEqual([false, true, true, false])
  })

  it('can start the day before the first row when the rows reach back to an empty account', () => {
    const empty = proposeAccount(usd, 'Revolut', USD, answer, [{ amount: '70.00', currency: 'USD', type: 'ITAV' }], recordIdOf(ACCOUNT_RECORDS, 'usd'), DAY, [], accountWords.draftName)
    expect(startDays(empty).earliest).toBe(civil('2026-09-30'))
    expect(startedAccount({ proposal: empty, startsOn: civil('2026-09-30') }).opening).toMatchObject({ opening: 0, source: 'start', rows: 2 })
  })

  it('only starts on the day of the fetch when the bank gave no rows', () => {
    const bare = proposeAccount(usd, 'Revolut', USD, [], [{ amount: '15.00', currency: 'USD', type: 'ITAV' }], recordIdOf(ACCOUNT_RECORDS, 'usd'), DAY, [], accountWords.draftName)
    expect(startDays(bare)).toEqual({ earliest: DAY, latest: DAY })
  })
})

describe('a drafted account', () => {
  it('shares the IBAN of the Revolut accounts of its kind, and has none while they hold none or more than one', () => {
    const revolut = (kind: 'bank' | 'savings', iban: string) => ({ bank: 'revolut' as const, kind, iban })
    expect(revolutIban('bank', [revolut('bank', 'LT01'), revolut('bank', 'LT01'), revolut('savings', 'LT02'), { bank: 'otp', kind: 'bank', iban: 'HR03' }])).toBe('LT01')
    expect(revolutIban('savings', [revolut('bank', 'LT01')])).toBe('')
    expect(revolutIban('bank', [revolut('bank', 'LT01'), revolut('bank', 'LT04')])).toBe('')
  })

  it("takes the IBAN's last four characters when another account has its name", () => {
    const id = recordIdOf(ACCOUNT_RECORDS, 'x')
    expect(draftAccount(linked('u', 'LT000000000000000003', 'USD'), 'Revolut', USD, id, DAY, ACCOUNTS, accountWords.draftName).name).toBe('Revolut USD 0003')
  })

  it("is savings by the bank's type or its product's name, a current account by any other stated type, and unknown when the bank states none", () => {
    expect([
      kindOfBankAccount({ cashAccountType: 'SVGS', product: null }),
      kindOfBankAccount({ cashAccountType: null, product: 'Savings vault' }),
      kindOfBankAccount({ cashAccountType: 'CACC', product: 'Standard' }),
      kindOfBankAccount({ cashAccountType: null, product: null }),
    ]).toEqual(['savings', 'savings', 'bank', null])
  })

  it('is named from the bank and the currency, never the holder', () => {
    const id = recordIdOf(ACCOUNT_RECORDS, 'x')
    expect(draftAccount(linked('u', 'lt00 1', 'USD', { cashAccountType: 'SVGS', details: 'Ana Horvat' }), 'Revolut', USD, id, DAY, [], accountWords.draftName)).toEqual({
      id,
      name: 'Revolut USD savings',
      kind: 'savings',
      bank: 'Revolut',
      currency: USD,
      opening: 0,
      openedOn: DAY,
      sources: [{ source: 'bank-link', from: null }],
      iban: 'LT001',
      cards: [],
      closed: false,
    })
  })
})

const used = new Set<string>()

afterEach(async () => {
  await forgetCaches(used)
})

function stored<R>(kind: RecordKind<R>, records: readonly R[]) {
  const codec = codecOfSpendingKind(kind)
  return { [kind.name]: records.map((record) => codec.fieldsOf(record)) }
}

async function spendingStore(accounts = ACCOUNTS): Promise<WorkbookStore<SpendingBooks>> {
  const document = spendingDocumentOf('2026-10-30T09:00:00.000Z', { ...stored(ACCOUNT_RECORDS, accounts), ...stored(CATEGORY_RECORDS, CATEGORIES) })
  const { store } = await browserHarness(used, document, SPENDING)
  return store
}

describe('the setup writes', () => {
  it('adds the drafted accounts with their held rows in one write, which one Undo takes back', async () => {
    const store = await spendingStore()
    let place = 0
    const read = await readBanks(fakeBankSync('new-accounts', DAY), store.state.workbook!, DAY, [], () => recordIdOf(ACCOUNT_RECORDS, `5e000000-0000-4000-8000-00000000900${(place += 1)}`))

    const receipt = await store.write('Accounts added', (unit) => addBankAccounts(unit, store.state.workbook!, fromEarliest(read.proposals), DAY))

    expect(store.state.workbook!.problems).toEqual([])
    expect(store.state.workbook!.accounts.map((account) => account.name).slice(-2)).toEqual(['Revolut USD 0003', 'Revolut EUR savings'])
    expect(store.state.workbook!.transactions.map((each) => each.payee)).toEqual(['Top-up', 'Savings deposit', 'Bookshop in Boston'])
    await store.undo(store.state.writes.find((write) => write.receipt === receipt)!)
    expect(store.state.workbook!.accounts).toEqual(ACCOUNTS)
    expect(store.state.workbook!.transactions).toEqual([])
  })

  it("writes no held row before the day each account starts on, and opens it at the bank's balance less the rows from then", async () => {
    const store = await spendingStore()
    let place = 0
    const read = await readBanks(fakeBankSync('new-accounts', DAY), store.state.workbook!, DAY, [], () => recordIdOf(ACCOUNT_RECORDS, `5e000000-0000-4000-8000-00000000900${(place += 1)}`))
    const [usd, savings] = read.proposals

    await store.write('Accounts added', (unit) =>
      addBankAccounts(
        unit,
        store.state.workbook!,
        [
          { proposal: usd!, startsOn: civil('2026-08-01') },
          { proposal: savings!, startsOn: DAY },
        ],
        DAY,
      ),
    )

    expect(store.state.workbook!.accounts.slice(-2).map((account) => [account.name, account.openedOn, account.opening])).toEqual([
      // 27.50 at the fetch less the 12.50 out in October, since the 40.00 top-up in July is before the day.
      ['Revolut USD 0003', civil('2026-08-01'), accountMoneyFromAmount(40)],
      ['Revolut EUR savings', DAY, accountMoneyFromAmount(350)],
    ])
    expect(store.state.workbook!.transactions.map((each) => each.payee)).toEqual(['Bookshop in Boston'])
  })

  it('pairs a held exchange leg with the other leg already on the file, under Between my accounts', async () => {
    const store = await spendingStore([OTP, REVOLUT_EUR])
    const outLeg = { ...bankRow({ reference: 'x-1', amount: '50.00', currency: 'EUR', direction: 'DBIT', creditorName: 'Exchanged to USD', debtorName: null }), exchangeRate: '1.0850' }
    const inLeg = bankRow({ reference: 'x-2', amount: '54.25', currency: 'USD', debtorName: 'Exchanged from EUR' })
    const port = fakeBankSync('linked', DAY)
    const sessions = async () => [{ bank: 'Revolut', usage: 'personal' as const, status: 'AUTHORIZED', accounts: [linked('eur', REVOLUT_EUR.iban, 'EUR'), linked('usd', REVOLUT_EUR.iban, 'USD')] }]
    const read = await readBanks({ ...port, sessions, transactions: async (uid) => (uid === 'eur' ? [outLeg] : [inLeg]), balances: async () => [] }, store.state.workbook!, DAY)
    await store.write('Imported', (unit) => writeDryRun(unit, store.state.records!, statementDryRun(store.state.workbook!, read.statement, DAY, receiptWords.difference)))

    await store.write('Account added', (unit) => addBankAccounts(unit, store.state.workbook!, fromEarliest(read.proposals), DAY))

    const between = category('Between my accounts').id
    expect(filedRows(store.state.workbook!).map((each) => [each.payee, each.category === between, each.pair !== null])).toEqual([
      ['Exchanged to USD', true, true],
      ['Exchanged from EUR', true, true],
    ])
  })

  it("gives an account the bank's details and its held rows in one write, keeping its name and opening, and from then on the bank brings its rows", async () => {
    const typed = { ...REVOLUT_USD, iban: '', sources: [{ source: 'by-hand' as const, from: null }] }
    const store = await spendingStore([OTP, REVOLUT_EUR, typed])
    const usd = linked('usd', REVOLUT_EUR.iban, 'USD')
    const proposal = proposeAccount(usd, 'Revolut', USD, [bankRow({})], [], recordIdOf(ACCOUNT_RECORDS, 'never-written'), DAY, [], accountWords.draftName)
    const [line] = setupLines([revolut(usd)], [proposal], store.state.workbook!)
    if (line?.kind !== 'fits') throw new Error('expected a fitting account')

    await store.write('Account updated', (unit) => takeBankDetails(unit, store.state.workbook!, line.account, line.update, line.proposal, DAY))

    expect(store.state.workbook!.accounts.find((account) => account.id === typed.id)).toEqual({ ...typed, iban: REVOLUT_EUR.iban, sources: [{ source: 'bank-link', from: null }] })
    expect(store.state.workbook!.transactions.map((each) => [each.account, each.amount])).toEqual([[typed.id, accountMoneyFromAmount(10)]])
  })

  it('marks an account not in Kuna and brings it back with one setting', async () => {
    const store = await spendingStore()
    const usd = linked('usd', 'LT000000000000000003', 'USD')
    await store.write('Left out', (unit) => keepOutOfKuna(unit, store.state.workbook!, usd, true))
    expect(store.state.workbook!.settings.bankAccountsNotInKuna).toEqual(['LT000000000000000003 USD'])
    await store.write('Brought back', (unit) => keepOutOfKuna(unit, store.state.workbook!, usd, false))
    expect(store.state.workbook!.settings.bankAccountsNotInKuna).toEqual([])
  })

  it("keeps an account's own details with one setting and brings the bank's back with the same", async () => {
    const store = await spendingStore()
    const usd = linked('usd', REVOLUT_USD.iban, 'USD')
    await store.write('Kept yours', (unit) => keepMine(unit, store.state.workbook!, usd))
    expect(store.state.workbook!.settings.bankAccountsKeepMine).toEqual([`${REVOLUT_USD.iban} USD`])
    await store.write('Brought back', (unit) => bringBackBankDetails(unit, store.state.workbook!, usd))
    expect(store.state.workbook!.settings.bankAccountsKeepMine).toEqual([])
  })

  it('neither fetches nor drafts a linked account whose account in Kuna is kept by hand, and reads the rest', async () => {
    const byHand = { ...REVOLUT_USD, sources: [{ source: 'by-hand' as const, from: null }] }
    const asked: string[] = []
    const port = fakeBankSync('linked', DAY)
    const read = await readBanks(
      { ...port, transactions: async (uid, from, longest) => (asked.push(uid), port.transactions(uid, from, longest)) },
      { accounts: [OTP, REVOLUT_EUR, byHand], transactions: [], settings: spendingSettingsOf([]), bankLinks: [] },
      DAY,
    )

    expect(asked).not.toContain('fake-revolut-usd-account')
    expect(asked.length).toBeGreaterThan(0)
    expect(read.proposals).toEqual([])
    expect(new Set(read.statement.rows.map((row) => row.account))).not.toContain(byHand.id)
  })

  it('sets the opening alone, leaving its day and every row where they were', async () => {
    const store = await spendingStore()
    await store.write('Opening set', (unit) => fixOpening(unit, OTP, accountMoneyFromAmount(12)))
    expect(store.state.workbook!.accounts.find((account) => account.id === OTP.id)).toEqual({ ...OTP, opening: accountMoneyFromAmount(12) })
  })
})

describe("Spending's bank_sync_not_in_kuna setting", () => {
  const check = SPENDING_SETTING_CHECKS.get(BANK_ACCOUNTS_NOT_IN_KUNA_KEY)!

  it('reads one account per line with blank lines dropped, and none by default', () => {
    const rows = [settingRow(SETTING_RECORDS, BANK_ACCOUNTS_NOT_IN_KUNA_KEY, 'LT000000000000000003 USD\n\nhash-1 EUR\n')]
    expect(check(rows[0]!.value)).toEqual([])
    expect(spendingSettingsOf(rows).bankAccountsNotInKuna).toEqual(['LT000000000000000003 USD', 'hash-1 EUR'])
    expect(spendingSettingsOf([]).bankAccountsNotInKuna).toEqual([])
  })

  it('refuses a line that is not an IBAN and a currency', () => {
    expect(check('LT000000000000000003 USD\nRevolut dollars').map(spendingBookWords.bookProblem)).toEqual([
      'bank_sync_not_in_kuna line "Revolut dollars" is not an IBAN and a currency such as LT000000000000000001 USD',
    ])
  })
})
