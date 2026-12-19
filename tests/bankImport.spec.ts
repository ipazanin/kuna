import { afterEach, describe, expect, it, vi } from 'vitest'

import type { BankRead } from '../src/apps/spending/bankSync/application/bankRead'
import { proposeAccount } from '../src/apps/spending/bankSync/domain/bankAccountSetup'
import { en as accountWords } from '../src/apps/spending/accounts/application/words'
import type { BankSecretStore } from '../src/shared/bank-sync/application/bankSecrets'
import { bankImporter, writeBankLink } from '../src/apps/spending/bankSync/application/bankSync'
import type { BankImportPorts } from '../src/apps/spending/bankSync/application/bankSync'
import { finishBankLink } from '../src/shared/bank-sync/application/bankLinkFinish'
import type { BankLinkPorts, PendingLinks } from '../src/shared/bank-sync/application/bankLinkFinish'
import { BankScriptFailure } from '../src/shared/bank-sync/application/bankSyncPort'
import type { BankSyncPort } from '../src/shared/bank-sync/application/bankSyncPort'
import type { BankTransaction, LinkedAccount } from '../src/shared/bank-sync/domain/bankAnswer'
import type { PendingLink } from '../src/shared/bank-sync/domain/bankReturn'
import { bankHeldResult, bankStepResult } from '../src/apps/spending/bankSync/presentation/bankStepResult'
import { hr } from '../src/apps/spending/bankSync/presentation/words'
import { SETTING_RECORDS } from '../src/apps/spending/workbook/domain/spendingKinds'
import type { SpendingWorkbook } from '../src/apps/spending/workbook/domain/spendingBooks'
import { BANK_SYNC_APPLICATION_KEY } from '../src/apps/spending/workbook/domain/spendingSettings'
import { bankLinkId, oldLinkEndKey, oldLinkFetchedKey } from '../src/apps/spending/workbook/domain/bankLinkReading'
import type { BankLink } from '../src/shared/bank-sync/domain/bankLink'
import type { BankSession } from '../src/shared/bank-sync/domain/bankAnswer'
import type { WriteRules } from '../src/shared/storage/domain/writeRules'
import type { Transaction } from '../src/apps/spending/workbook/domain/transaction'
import { accountMoneyFromCents } from '../src/shared/money/accountMoney'
import type { UnitOfWork } from '../src/shared/storage/application/repository'
import { settingRow } from '../src/shared/storage/domain/settingRows'
import { ACCOUNTS, OTP, REVOLUT_USD, row, spendingBook } from './fixtures/spending'
import { civil } from './fixtures/ledger'

const DAY = civil('2026-10-30')

const BANK: BankTransaction = {
  reference: 'ref-1',
  amount: '6.50',
  currency: 'EUR',
  direction: 'DBIT',
  status: 'BOOK',
  bookedOn: '2026-10-28',
  valueOn: null,
  madeOn: null,
  creditorName: 'Corner bakery',
  creditorIban: null,
  debtorName: null,
  debtorIban: null,
  remittance: [],
  exchangeRate: null,
}

const NOW = Date.parse('2026-10-30T12:00:00.000Z')
const HOUR = 3_600_000

function linkOf(bank: string, endsOn: string, fetchedAt: number | null = null): BankLink {
  return { id: bankLinkId({ bank, usage: 'personal' }), bank, usage: 'personal', endsOn: civil(endsOn), fetchedAt }
}

function bookOf(transactions: readonly Transaction[], otpLink: string | null = '2027-01-01', otpFetchedAt: number | null = null): SpendingWorkbook {
  const settingRows = [settingRow(SETTING_RECORDS, BANK_SYNC_APPLICATION_KEY, 'made-up-application')]
  return { ...spendingBook(transactions, { settingRows, bankLinks: otpLink === null ? [] : [linkOf('OTP banka', otpLink, otpFetchedAt)] }), title: 'made-up' }
}

/** A book from before bank-link records, whose settings hold OTP's link. */
function oldBookOf(): SpendingWorkbook {
  const settingRows = [
    settingRow(SETTING_RECORDS, BANK_SYNC_APPLICATION_KEY, 'made-up-application'),
    settingRow(SETTING_RECORDS, oldLinkEndKey('otp'), '2027-01-01'),
    settingRow(SETTING_RECORDS, oldLinkFetchedKey('otp'), '2026-10-29T08:00:00.000Z'),
  ]
  return { ...spendingBook([], { settingRows }), title: 'made-up' }
}

/** A store over the book given, whose writes run their work against a unit that records what was added and set, the links each as written and the settings removed by key. */
function storeOver(first: SpendingWorkbook) {
  const state: { workbook: SpendingWorkbook | null; writes: never[] } = { workbook: first, writes: [] }
  const added: Transaction[] = []
  const settings: { key: string; value: string }[] = []
  const links: BankLink[] = []
  const removedSettings: string[] = []
  const titles: string[] = []
  const unit = {
    of: (writes: WriteRules<unknown>) => {
      const kind = writes.kind.name
      return {
        add: (record: never) => (kind === 'bank-link' ? links.push(record) : kind === 'setting' ? settings.push(record) : added.push(record)),
        change: (_before: unknown, after: never) => (kind === 'bank-link' ? links.push(after) : kind === 'setting' ? settings.push(after) : undefined),
        remove: (record: { key?: string }) => (kind === 'setting' && record.key !== undefined ? removedSettings.push(record.key) : undefined),
      }
    },
  } as unknown as UnitOfWork
  return {
    added,
    settings,
    links,
    removedSettings,
    titles,
    store: {
      state,
      write: vi.fn(async (title: string, work: (unit: UnitOfWork) => void) => {
        titles.push(title)
        work(unit)
        return { title } as never
      }),
      settled: async () => {},
    } as unknown as BankImportPorts['store'],
    state,
  }
}

function linked(uid: string, iban: string, currency: string): LinkedAccount {
  return { uid, iban, currency, product: null, details: null, cashAccountType: null, usage: null, identificationHash: null }
}

const OTP_SESSION: BankSession = { bank: 'OTP banka', usage: 'personal', status: 'AUTHORIZED', accounts: [linked('otp', OTP.iban, 'EUR')] }

function portOf(fields: Partial<BankSyncPort> = {}): BankSyncPort {
  return {
    application: async () => ({ name: 'Kuna', environment: 'PRODUCTION', redirectUrls: [], active: true }),
    banks: async () => [],
    startLink: async () => '',
    finishLink: async () => ({ sessionId: 'made-up-session', bank: 'Revolut', usage: 'personal', validUntil: '2027-05-03T12:00:00+00:00' }),
    closeSession: async () => undefined,
    sessions: async () => [OTP_SESSION],
    transactions: async () => [BANK],
    balances: async () => [],
    bankFields: async () => [],
    ...fields,
  }
}

function importerOver(port: BankSyncPort, store: BankImportPorts['store'], asked: (read: BankRead) => void = () => undefined) {
  return bankImporter({ script: async () => port, store, asked, day: () => DAY, links: () => null, now: () => NOW })
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('a fetch', () => {
  it('reads the file as it stands once the banks answered, so a row saved meanwhile is not doubled', async () => {
    const fake = storeOver(bookOf([]))
    const fileRow = row(OTP, '2026-10-28', -6.5, null, { payee: 'Corner bakery', source: 'statement', importKey: '0123456789abcdef-1' })
    const port = portOf({
      transactions: async () => {
        fake.state.workbook = bookOf([fileRow])
        return [BANK]
      },
    })

    const { dryRun, receipt } = await importerOver(port, fake.store).run(false)

    expect(dryRun.added).toEqual([])
    expect(dryRun.lines.map((line) => line.outcome)).toEqual(['already-in'])
    expect(receipt).toBeNull()
  })

  it('tells the script a person is there only when a tap started the fetch', async () => {
    const fake = storeOver(bookOf([]))
    const script = vi.fn(async () => portOf())
    const importer = bankImporter({ script, store: fake.store, asked: () => undefined, day: () => DAY, links: () => null, now: () => NOW })

    await importer.run(true)
    await importer.run(false)

    expect(script.mock.calls.map((call) => (call as unknown as [string, boolean])[1])).toEqual([true, false])
  })

  describe('the balance check', () => {
    const stated =
      (amount: string, type = 'ITBD') =>
      async () => [{ amount, currency: 'EUR', type }]
    // The account's opening less the one €6.50 row the fetch brings.
    const afterImport = ((OTP.opening - 650) / 100).toFixed(2)

    it('says nothing when the bank agrees with the file once the rows are in', async () => {
      const { differences } = await importerOver(portOf({ balances: stated(afterImport) }), storeOver(bookOf([])).store).run(false)
      expect(differences).toEqual([])
    })

    it('offers the opening that makes a differing balance agree, and still imports', async () => {
      const fake = storeOver(bookOf([]))
      const outcome = await importerOver(portOf({ balances: stated('1.00') }), fake.store).run(false)
      // The bank says 1.00 where Kuna works out the opening less 6.50, so the opening moves by 1.00 − (opening − 6.50).
      expect(outcome.differences).toEqual([{ account: OTP, stated: 100, worked: OTP.opening - 650, fixedOpening: 750 }])
      expect(fake.added.filter((record) => 'importKey' in record)).toHaveLength(1)
      const line = bankStepResult(outcome, null, null, 0)
      expect('line' in line && line.line).toMatch(/OTP current: the bank says .*1\.00 and Kuna works out .*, so a row may be missing or the opening balance may be wrong\./)
    })

    it('brings a pending row in marked as pending, and reads an available balance against every row', async () => {
      const pending: BankTransaction = { ...BANK, reference: 'ref-2', status: 'PDNG' }
      // The available balance counts the pending 6.50 on top of the opening less the booked 6.50.
      const available = ((OTP.opening - 1300) / 100).toFixed(2)
      const fake = storeOver(bookOf([]))
      const { differences, dryRun } = await importerOver(portOf({ balances: stated(available, 'ITAV'), transactions: async () => [BANK, pending] }), fake.store).run(false)
      expect(differences).toEqual([])
      expect(dryRun.added.map((entry) => entry.pending)).toEqual([false, true])
      expect(dryRun.notes).toEqual([])
    })

    it('reads a booked balance against the booked rows alone, so a pending row makes no difference', async () => {
      const pending: BankTransaction = { ...BANK, reference: 'ref-2', status: 'PDNG' }
      const { differences } = await importerOver(portOf({ balances: stated(afterImport), transactions: async () => [BANK, pending] }), storeOver(bookOf([])).store).run(false)
      expect(differences).toEqual([])
    })

    describe('with money the bank holds and does not list', () => {
      // OTP's available balance counts a transfer out of 45.00 it has not booked, and its booked balance does not, while no row shows it.
      const both = async () => [
        { amount: ((OTP.opening - 650 - 4500) / 100).toFixed(2), currency: 'EUR', type: 'ITAV' },
        { amount: afterImport, currency: 'EUR', type: 'CLBD' },
      ]

      it('says the bank holds it as not booked and does not list it, and the step stays done', async () => {
        const outcome = await importerOver(portOf({ balances: both }), storeOver(bookOf([])).store).run(false)
        expect(outcome.differences).toEqual([])
        expect(outcome.stated.map((balance) => [balance.kind, balance.unlisted])).toEqual([['booked', -4500]])
        const result = bankStepResult(outcome, null, null, 0)
        expect(result.kind).toBe('done')
        expect('line' in result && result.line).toContain('OTP current: the bank holds €45.00 as not booked yet and does not list it. It comes once it books.')
      })

      it('counts the pending rows the bank listed toward it', async () => {
        const card: BankTransaction = { ...BANK, reference: null, amount: '45.00', status: 'PDNG' }
        const outcome = await importerOver(portOf({ balances: both, transactions: async () => [BANK, card] }), storeOver(bookOf([])).store).run(false)
        expect(outcome.stated.map((balance) => balance.unlisted)).toEqual([null])
      })

      it('says the same in Croatian', () => {
        expect(hr.unlistedPending('OTP tekući', '45,00 €')).toBe('OTP tekući: banka drži 45,00 € kao još neproknjiženo i ne navodi to kao transakciju. Stiže kad se proknjiži.')
      })
    })

    it('reads a booked balance before an available one', async () => {
      const balances = async () => [
        { amount: '1.00', currency: 'EUR', type: 'ITAV' },
        { amount: afterImport, currency: 'EUR', type: 'CLBD' },
      ]
      const { differences } = await importerOver(portOf({ balances }), storeOver(bookOf([])).store).run(false)
      expect(differences).toEqual([])
    })

    it('counts a row the fetch filled in, not twice', async () => {
      const typed = row(OTP, '2026-10-27', -6.5, 'Food/Eating out', { payee: 'Bakery' })
      const { dryRun, differences } = await importerOver(portOf({ balances: stated(afterImport) }), storeOver(bookOf([typed])).store).run(false)
      expect(dryRun.filled).toBe(1)
      expect(differences).toEqual([])
    })

    it('says the balance was not checked when the bank refuses it, and keeps the rows', async () => {
      const fake = storeOver(bookOf([]))
      const balances = async () => {
        throw new BankScriptFailure('Enable Banking answered 429: ASPSP_RATE_LIMIT_EXCEEDED')
      }
      const { dryRun } = await importerOver(portOf({ balances }), fake.store).run(false)
      expect(dryRun.fileNotes).toEqual([{ kind: 'balance-not-read', accounts: 'OTP current', reason: 'Enable Banking answered 429: ASPSP_RATE_LIMIT_EXCEEDED' }])
      expect(fake.added.filter((record) => 'importKey' in record)).toHaveLength(1)
    })
  })

  it('shares one fetch between two callers, and the next call makes its own', async () => {
    const fake = storeOver(bookOf([]))
    const sessions = vi.fn(async (): Promise<readonly BankSession[]> => [OTP_SESSION])
    const importer = importerOver(portOf({ sessions }), fake.store)

    const [one, other] = await Promise.all([importer.run(false), importer.run(false)])

    expect(one).toBe(other)
    expect(sessions).toHaveBeenCalledTimes(1)
    expect(fake.added.filter((record) => 'importKey' in record)).toHaveLength(1)
    await importer.run(false)
    expect(sessions).toHaveBeenCalledTimes(2)
  })

  it('works out what is new only once nothing of the file is queued, since a waiting save may change it', async () => {
    const fake = storeOver(bookOf([]))
    const steps: string[] = []
    fake.store.settled = async () => {
      await Promise.resolve()
      steps.push('settled')
    }
    vi.mocked(fake.store.write).mockImplementationOnce(async () => {
      steps.push('write')
      return null
    })
    await importerOver(portOf(), fake.store).run(false)
    expect(steps).toEqual(['settled', 'write'])
  })

  it('holds the next one back only once the banks answered', async () => {
    const fake = storeOver(bookOf([]))
    const asked = vi.fn()
    const down: BankSyncPort = portOf({
      sessions: async () => {
        throw new Error('The bank sync script did not answer: 404')
      },
    })
    await expect(importerOver(down, fake.store, asked).run(false)).rejects.toThrow('404')
    expect(asked).not.toHaveBeenCalled()
    await importerOver(portOf(), fake.store, asked).run(false)
    expect(asked).toHaveBeenCalledOnce()
  })

  it('marks a session that ended, with the rest of the rows still imported in their own write', async () => {
    const fake = storeOver(bookOf([]))
    const port = portOf({ sessions: async () => [{ bank: 'OTP banka', usage: 'personal', status: 'EXPIRED', accounts: [] }] })

    const { problems } = await importerOver(port, fake.store).run(false)

    expect(fake.links).toEqual([expect.objectContaining({ bank: 'OTP banka', endsOn: '2026-10-29' })])
    expect(problems).toEqual(['The link to OTP banka ended early. Link it again.'])
  })

  it('leaves the day alone for a link already over', async () => {
    const fake = storeOver(bookOf([], '2026-10-01'))
    await importerOver(portOf({ sessions: async () => [{ bank: 'OTP banka', usage: 'personal', status: 'EXPIRED', accounts: [] }] }), fake.store).run(false)
    expect(fake.links).toEqual([])
  })

  it('moves the links of a book from before bank-link records onto records in the write that stamps the fetch, clearing the old settings', async () => {
    const fake = storeOver(oldBookOf())
    await importerOver(portOf({ transactions: async () => [] }), fake.store).run(false)
    expect(fake.titles).toEqual(['Banks asked'])
    expect(fake.links).toEqual([{ id: bankLinkId({ bank: 'OTP banka', usage: 'personal' }), bank: 'OTP banka', usage: 'personal', endsOn: '2027-01-01', fetchedAt: NOW }])
    expect(fake.removedSettings).toEqual([oldLinkEndKey('otp'), oldLinkFetchedKey('otp')])
  })
})

describe('finishing a link', () => {
  function pendingOver(first: PendingLink | null): PendingLinks & { held: () => PendingLink | null } {
    let held = first
    return { load: () => held, save: (next) => (held = next), held: () => held }
  }
  const WAITING: PendingLink = { bank: 'Revolut', usage: 'personal', state: 'one-time', code: 'made-up', validUntil: null }

  /** This browser's secrets, kept in a map. */
  function secretsOver(first: Record<string, string> = {}): BankSecretStore & { readonly kept: Map<string, string> } {
    const kept = new Map(Object.entries(first))
    return {
      kept,
      read: (id) => kept.get(id) ?? null,
      write: (id, value) => {
        if (value === null) kept.delete(id)
        else kept.set(id, value)
      },
      ids: () => [...kept.keys()],
    }
  }

  it('keeps the session as a secret, writes the link with the bank and login Enable Banking answered and forgets the pending one', async () => {
    const fake = storeOver(bookOf([], null))
    const pending = pendingOver(WAITING)
    const secrets = secretsOver()
    await finishBankLink({ script: portOf(), pending, secrets, saveLink: (link, until) => writeBankLink(fake.store, link, until) })
    expect(fake.links).toEqual([{ id: bankLinkId({ bank: 'Revolut', usage: 'personal' }), bank: 'Revolut', usage: 'personal', endsOn: '2027-05-03', fetchedAt: null }])
    expect(secrets.kept).toEqual(new Map([['enable-banking-session personal Revolut', 'made-up-session']]))
    expect(pending.held()).toBeNull()
  })

  it("closes the session a new link replaces, kept under the bank's old short name, and links even when the close fails", async () => {
    const fake = storeOver(bookOf([], null))
    const secrets = secretsOver({ 'enable-banking-session personal revolut': 'old-session' })
    const closeSession = vi.fn(async () => {
      throw new Error('The bank sync script did not answer: Failed to fetch')
    })
    await finishBankLink({ script: portOf({ closeSession }), pending: pendingOver(WAITING), secrets, saveLink: (link, until) => writeBankLink(fake.store, link, until) })
    expect(closeSession).toHaveBeenCalledWith('old-session')
    expect(secrets.kept).toEqual(new Map([['enable-banking-session personal Revolut', 'made-up-session']]))
    expect(fake.links).toEqual([expect.objectContaining({ bank: 'Revolut', endsOn: '2027-05-03' })])
  })

  it("keeps OTP's carried-over link beside a new one in a book from before bank-link records, under one write", async () => {
    const fake = storeOver(oldBookOf())
    await finishBankLink({ script: portOf(), pending: pendingOver(WAITING), secrets: secretsOver(), saveLink: (link, until) => writeBankLink(fake.store, link, until) })
    expect(fake.titles).toEqual(['Bank linked'])
    expect(fake.links.map(({ bank, endsOn }) => [bank, endsOn])).toEqual([
      ['OTP banka', '2027-01-01'],
      ['Revolut', '2027-05-03'],
    ])
    expect(fake.removedSettings).toEqual([oldLinkEndKey('otp'), oldLinkFetchedKey('otp')])
  })

  it('keeps what the code was traded for when the write fails, and a retry only writes', async () => {
    const fake = storeOver(bookOf([], null))
    const pending = pendingOver(WAITING)
    const finishLink = vi.fn(async () => ({ sessionId: 'made-up-session', bank: 'Revolut', usage: 'personal' as const, validUntil: '2027-05-03T12:00:00+00:00' }))
    const secrets = secretsOver()
    const ports: BankLinkPorts = { script: portOf({ finishLink }), pending, secrets, saveLink: (link, until) => writeBankLink(fake.store, link, until) }
    vi.mocked(fake.store.write).mockRejectedValueOnce(new Error('The file is being read'))

    await expect(finishBankLink(ports)).rejects.toThrow('being read')
    expect(pending.held()).toMatchObject({ code: 'made-up', validUntil: '2027-05-03T12:00:00+00:00' })
    expect(secrets.read('enable-banking-session personal Revolut')).toBe('made-up-session')

    await finishBankLink(ports)
    expect(finishLink).toHaveBeenCalledOnce()
    expect(fake.links).toEqual([expect.objectContaining({ bank: 'Revolut', endsOn: '2027-05-03' })])
    expect(pending.held()).toBeNull()
  })

  it('forgets a code the script refused, since it will never work', async () => {
    const fake = storeOver(bookOf([], null))
    const pending = pendingOver(WAITING)
    const script = portOf({
      finishLink: async () => {
        throw new BankScriptFailure('The bank sync script did not answer: EXPIRED_AUTHORIZATION_CODE')
      },
    })
    await expect(finishBankLink({ script, pending, secrets: secretsOver(), saveLink: (link, until) => writeBankLink(fake.store, link, until) })).rejects.toThrow('EXPIRED_AUTHORIZATION_CODE')
    expect(pending.held()).toBeNull()
  })

  it('keeps the code when the call never reached the script', async () => {
    const fake = storeOver(bookOf([], null))
    const pending = pendingOver(WAITING)
    const script = portOf({
      finishLink: async () => {
        throw new Error('The bank sync script did not answer: Failed to fetch')
      },
    })
    await expect(finishBankLink({ script, pending, secrets: secretsOver(), saveLink: (link, until) => writeBankLink(fake.store, link, until) })).rejects.toThrow('Failed to fetch')
    expect(pending.held()?.code).toBe('made-up')
  })
})

describe('what the step says', () => {
  const dryRun = { newRows: 2, alreadyIn: 1, filled: 0, fileNotes: [], leftOut: [], notes: [] } as never
  const noWrite = { dryRun, problems: [], linked: [], proposals: [], differences: [], stated: [], olderRows: [], receipt: null }
  const bookNow = () => bookOf([])
  const other = { bank: 'OTP banka', account: linked('u', 'HR0000000000000000077', 'EUR') }

  it('is done with a link to review when nothing went wrong', () => {
    expect(bankStepResult(noWrite, bookNow(), 7, 3)).toEqual({
      kind: 'done',
      line: '2 new, 1 already in, 0 paired with what you typed.',
      writeId: 7,
      link: { label: '3 rows to review', to: '/spending/transactions?tab=review' },
    })
  })

  it('is done and notes a linked account Kuna does not keep by its bank and currency, with a way to Settings', () => {
    const result = bankStepResult({ ...noWrite, linked: [other] }, bookNow(), null, 0)
    expect(result).toMatchObject({ kind: 'done', link: { to: '/spending/settings?tab=bank-sync' } })
    expect('line' in result && result.line).toContain('Kuna does not keep the account OTP banka EUR (ending 0077). Bank sync can add it or leave it out.')
    expect('line' in result && result.line).not.toContain('HR0000000000000000077')
  })

  it('names the accounts Kuna does not keep in one sentence, with the end of the number only where another account has the same bank and currency', () => {
    const pounds = { bank: 'Revolut', account: linked('gbp', 'LT000000000000000005', 'GBP') }
    const morePounds = { bank: 'Revolut', account: linked('gbp-2', 'LT000000000000000006', 'GBP') }
    const francs = { bank: 'Revolut', account: linked('chf', 'LT000000000000000007', 'CHF') }
    const result = bankStepResult({ ...noWrite, linked: [other, pounds, morePounds, francs] }, bookNow(), null, 0)
    expect('line' in result && result.line).toContain(
      'Kuna does not keep the accounts OTP banka EUR (ending 0077), Revolut GBP (ending 0005), Revolut GBP (ending 0006) and Revolut CHF. Bank sync can add them or leave them out.',
    )
  })

  it('keeps the link to review over the note of an account Kuna does not keep', () => {
    expect(bankStepResult({ ...noWrite, linked: [other] }, bookNow(), null, 3)).toMatchObject({ kind: 'done', link: { to: '/spending/transactions?tab=review' } })
  })

  it('waits on a balance that differs, which you act on', () => {
    const difference = { account: OTP, stated: accountMoneyFromCents(100), worked: accountMoneyFromCents(50), fixedOpening: accountMoneyFromCents(OTP.opening + 50) }
    expect(bankStepResult({ ...noWrite, differences: [difference] }, bookNow(), null, 0)).toMatchObject({ kind: 'waits', link: { to: '/spending/settings?tab=bank-sync' } })
  })

  it('names a multi-currency account by the currency the fetch drafted', () => {
    const all = linked('all', 'LT000000000000000009', 'XXX')
    const gbp = proposeAccount(all, 'Revolut', 'GBP' as never, [], [], 'account:gbp' as never, DAY, ACCOUNTS, accountWords.draftName)
    const result = bankStepResult({ ...noWrite, linked: [{ bank: 'Revolut', account: all }], proposals: [gbp] }, bookNow(), null, 0)
    expect('line' in result && result.line).toContain('Kuna does not keep the account Revolut GBP.')
  })

  it('says an account that fits one without its IBAN needs updating, not that Kuna does not keep it', () => {
    const typed = { ...REVOLUT_USD, iban: '' }
    const book = { ...bookNow(), accounts: [...bookNow().accounts.filter((account) => account.id !== REVOLUT_USD.id), typed] }
    const result = bankStepResult({ ...noWrite, linked: [{ bank: 'Revolut', account: linked('usd', 'LT000000000000000009', 'USD') }] }, book, null, 0)
    expect('line' in result && result.line).toContain(`Revolut has an account in USD that ${REVOLUT_USD.name} keeps once you update it with the bank's details.`)
  })

  it('stays quiet about a linked account kept by hand, which the person chose', () => {
    const byHand = { ...REVOLUT_USD, sources: [{ source: 'by-hand' as const, from: null }] }
    const book = { ...bookNow(), accounts: [...bookNow().accounts.filter((account) => account.id !== REVOLUT_USD.id), byHand] }
    expect(bankStepResult({ ...noWrite, linked: [{ bank: 'Revolut', account: linked('usd', REVOLUT_USD.iban, 'USD') }] }, book, null, 0)).toMatchObject({ kind: 'done' })
  })

  it('stays quiet about an account added since the fetch', () => {
    const added = { ...OTP, id: 'account:added', iban: 'HR0000000000000000077' } as typeof OTP
    const book = { ...bookNow(), accounts: [...bookNow().accounts, added] }
    expect(bankHeldResult([], [other], book)).toEqual({ kind: 'done', line: 'Asked the banks less than six hours ago, so they are left alone for now.', writeId: null, link: null })
  })

  it('holds back the next fetch done, with an account Kuna does not keep as a note', () => {
    expect(bankHeldResult([], [other], bookNow())).toEqual({
      kind: 'done',
      line: 'Asked the banks less than six hours ago, so they are left alone for now. Kuna does not keep the account OTP banka EUR (ending 0077). Bank sync can add it or leave it out.',
      writeId: null,
      link: { label: 'Bank sync in Settings', to: '/spending/settings?tab=bank-sync' },
    })
  })

  it('waits and says which bank gave no rows, keeping the write for Undo', () => {
    const result = bankStepResult({ ...noWrite, problems: ['OTP did not answer, so its rows wait for a later sync: HTTP 503'] }, bookNow(), 9, 0)
    expect(result).toMatchObject({ kind: 'waits', writeId: 9 })
  })

  it('waits and says older rows need a new link when a fetch reached back further than the bank gave', () => {
    const result = bankStepResult({ ...noWrite, olderRows: [{ link: { bank: 'Revolut', usage: 'personal' }, account: OTP, reached: civil('2026-08-10') }] }, bookNow(), null, 0)
    expect(result).toMatchObject({ kind: 'waits' })
    expect('line' in result && result.line).toContain('Older rows come only if you link Revolut again')
  })
})

describe('the six hours every device shares', () => {
  const transactions = vi.fn(async () => [BANK])

  afterEach(() => {
    transactions.mockClear()
  })

  it('leaves a bank alone on a second device within six hours of a fetch on another', async () => {
    const fake = storeOver(bookOf([], '2027-01-01', NOW - 6 * HOUR + 1))
    const { linked: reached } = await importerOver(portOf({ transactions }), fake.store).run(false)
    expect(transactions).not.toHaveBeenCalled()
    expect(reached.map((account) => account.bank)).toEqual(['OTP banka'])
    expect(fake.titles).toEqual([])
  })

  it('asks again once six hours have passed, and writes the time in the same write as the rows', async () => {
    const fake = storeOver(bookOf([], '2027-01-01', NOW - 6 * HOUR))
    await importerOver(portOf({ transactions }), fake.store).run(false)
    expect(transactions).toHaveBeenCalledOnce()
    expect(fake.titles).toEqual(['Bank rows imported'])
    expect(fake.links).toMatchObject([{ bank: 'OTP banka', fetchedAt: NOW }])
  })

  it('asks on Sync now within the six hours, and starts them again', async () => {
    const fake = storeOver(bookOf([], '2027-01-01', NOW - HOUR))
    await importerOver(portOf({ transactions }), fake.store).run(true)
    expect(transactions).toHaveBeenCalledOnce()
    expect(fake.links).toMatchObject([{ bank: 'OTP banka', fetchedAt: NOW }])
  })

  it('writes the time alone when the fetch brought nothing new', async () => {
    const fake = storeOver(bookOf([]))
    await importerOver(portOf({ transactions: async () => [] }), fake.store).run(false)
    expect(fake.titles).toEqual(['Banks asked'])
    expect(fake.links).toMatchObject([{ bank: 'OTP banka', fetchedAt: NOW }])
  })

  it('writes no time when the bank did not answer, so the next sync asks again', async () => {
    const fake = storeOver(bookOf([]))
    const failing = portOf({
      transactions: async () => {
        throw new BankScriptFailure('HTTP 503')
      },
    })
    await importerOver(failing, fake.store).run(false)
    expect(fake.links).toEqual([])
  })
})

describe('a link whose session this browser does not hold', () => {
  it('says so for a bank the file says is linked, and writes no end to its link', async () => {
    const fake = storeOver(bookOf([]))
    const outcome = await importerOver(portOf({ sessions: async () => [] }), fake.store).run(true)
    expect(outcome.problems).toEqual(['This browser does not hold the link to OTP banka. Get it from Google on Settings, Bank sync, or link it again.'])
    expect(fake.links).toEqual([])
  })
})
