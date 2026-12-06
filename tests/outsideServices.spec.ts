// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'

import { statementMailServices } from '../src/apps/company/assistant/companyServices'
import { mailReaderServices, priceVendorServices } from '../src/apps/investments/assistant/investmentsServices'
import type { VendorStanding } from '../src/apps/investments/assistant/investmentsServices'
import { emptyPricesFile } from '../src/apps/investments/prices/domain/pricesFile'
import { bankSyncServices } from '../src/apps/spending/assistant/spendingServices'
import { BANK_LINK_RECORDS } from '../src/apps/spending/workbook/domain/spendingKinds'
import { PROVIDER_PRESETS } from '../src/shared/ai/domain/providerPresets'
import { pickProvider } from '../src/shared/ai/application/assistSettings'
import { storeKeyTest, storeSecret } from '../src/shared/secrets/infrastructure/browserSecrets'
import { kunaReader } from '../src/shell/assistant/kunaReader'
import type { BankLink } from '../src/shared/bank-sync/domain/bankLink'
import { recordIdOf } from '../src/shared/storage/domain/recordId'
import { aiCompanyService, googleService } from '../src/shell/assistant/kunaServices'
import { civil } from './fixtures/ledger'

const KEY = 'made-up-key-0123456789abcdef'

const TESTED_AT = '2026-11-30T07:45:00.000Z'
const TWELVE: VendorStanding = { id: 'twelvedata', name: 'Twelve Data', needsKey: true, perDay: 800, keyKept: true, keyTest: null, requestsToday: 12 }
const ECB: VendorStanding = { id: 'ecb', name: 'ECB', needsKey: false, perDay: null, keyKept: false, keyTest: null, requestsToday: 0 }

function link(bank: string, endsOn: string, fetchedAt: number | null): BankLink {
  return { id: recordIdOf(BANK_LINK_RECORDS, `personal ${bank}`), bank, usage: 'personal', endsOn: civil(endsOn), fetchedAt }
}

describe('the price vendors the chat reads', () => {
  it('says a vendor has no key, and a vendor that needs none is ready with no key field', () => {
    const rows = priceVendorServices([{ ...TWELVE, keyKept: false }, ECB], null)

    expect(rows.map(({ id, state, keyKept }) => ({ id, state, keyKept }))).toEqual([
      { id: 'twelvedata', state: 'no-key', keyKept: false },
      { id: 'ecb', state: 'ready', keyKept: null },
    ])
  })

  it('counts the last fetch’s failures of one vendor by reason and leaves another vendor ready', () => {
    const prices = {
      ...emptyPricesFile(),
      writtenAt: '2026-11-30T08:00:00.000Z',
      answered: { twelvedata: '2026-11-30T08:00:00.000Z', ecb: '2026-11-27T07:30:00.000Z' },
      failures: [
        { series: 'twelvedata:AAA', day: '2026-11-30', reason: 'refused' as const },
        { series: 'twelvedata:BBB', day: '2026-11-30', reason: 'refused' as const },
        { series: 'twelvedata:CCC', day: '2026-11-30', reason: 'limit' as const },
      ],
    }

    const [twelve, ecb] = priceVendorServices([TWELVE, ECB], prices)

    expect(twelve).toMatchObject({ state: 'last-run-failed', detail: 'last fetch got nothing for refused 2, limit 1', requestsToday: 12, dailyLimit: 800, lastAnswered: '2026-11-30T08:00:00.000Z' })
    expect(ecb).toMatchObject({ state: 'ready', detail: '', lastAnswered: '2026-11-27T07:30:00.000Z' })
  })

  it('says a vendor with no answer in the prices file was never asked', () => {
    const [twelve] = priceVendorServices([TWELVE], { ...emptyPricesFile(), writtenAt: '2026-11-30T08:00:00.000Z', answered: { ecb: '2026-11-30T08:00:00.000Z' } })

    expect(twelve).toMatchObject({ state: 'ready', lastAnswered: null, detail: 'never asked' })
    expect(priceVendorServices([TWELVE], null)[0]).toMatchObject({ lastAnswered: null, detail: 'never asked' })
  })

  it('says what the last Test of a vendor’s key said and when, and nothing for a key never tested', () => {
    const [refused, untested] = priceVendorServices([{ ...TWELVE, keyTest: { outcome: 'refused', testedAt: TESTED_AT } }, TWELVE], null)

    expect(refused).toMatchObject({ keyTest: 'refused', keyTestedAt: TESTED_AT })
    expect(untested).toMatchObject({ keyTest: null, keyTestedAt: null })
    expect(refused).toMatchObject({ state: 'last-run-failed' })
    expect(untested).toMatchObject({ state: 'ready' })
  })

  it('reads the IBKR mail as off, ready or stopped, and none without a reader', () => {
    expect(mailReaderServices(null)).toEqual([])
    expect(mailReaderServices({ on: false, readAt: null, stopped: false })[0]!.state).toBe('off')
    expect(mailReaderServices({ on: true, readAt: '2026-11-30T08:00:00.000Z', stopped: false })[0]).toMatchObject({ state: 'ready', lastAnswered: '2026-11-30T08:00:00.000Z' })
    expect(mailReaderServices({ on: true, readAt: null, stopped: true })[0]!.state).toBe('last-run-failed')
  })

  it("reads Company's statement mail as off, not set up, stopped or ready, with the time it was last read", () => {
    const readAt = '2026-11-30T08:00:00.000Z'
    const standing = { on: true, senderNamed: true, readAt: null, stopped: false }

    expect(statementMailServices({ ...standing, on: false })[0]!.state).toBe('off')
    expect(statementMailServices({ ...standing, senderNamed: false })[0]!.state).toBe('not-set-up')
    expect(statementMailServices({ ...standing, stopped: true })[0]!.state).toBe('last-run-failed')
    expect(statementMailServices({ ...standing, readAt })[0]).toMatchObject({ kind: 'mail-reader', state: 'ready', lastAnswered: readAt })
  })
})

describe('the bank sync the chat reads', () => {
  const day = civil('2026-11-30')
  const setUp = { bankSyncApplication: 'application-id' }

  it('says the sync is not set up and lists no link', () => {
    expect(bankSyncServices({ settings: { bankSyncApplication: '' }, bankLinks: [link('Bank A', '2027-02-01', null)] }, false, null, day).map(({ id, state }) => ({ id, state }))).toEqual([
      { id: 'enable-banking', state: 'not-set-up' },
    ])
  })

  it('reads each link as ready, ending within 14 days or ended, with its end and last answer', () => {
    const answered = Date.UTC(2026, 10, 29, 6, 0, 0)
    const rows = bankSyncServices({ settings: setUp, bankLinks: [link('Bank A', '2027-02-01', answered), link('Bank B', '2026-12-10', null), link('Bank C', '2026-11-20', null)] }, true, null, day)

    expect(rows.map(({ name, state, endsOn, lastAnswered }) => ({ name, state, endsOn, lastAnswered }))).toEqual([
      { name: 'Enable Banking', state: 'ready', endsOn: null, lastAnswered: null },
      { name: 'Bank A', state: 'ready', endsOn: '2027-02-01', lastAnswered: '2026-11-29T06:00:00.000Z' },
      { name: 'Bank B', state: 'link-ending', endsOn: '2026-12-10', lastAnswered: null },
      { name: 'Bank C', state: 'link-ended', endsOn: '2026-11-20', lastAnswered: null },
    ])
  })

  it('says what the last Test of the application’s key said on the application and each link', () => {
    const rows = bankSyncServices({ settings: setUp, bankLinks: [link('Bank A', '2027-02-01', null)] }, true, { outcome: 'works', testedAt: TESTED_AT }, day)

    expect(rows.map(({ keyTest, keyTestedAt }) => ({ keyTest, keyTestedAt }))).toEqual([
      { keyTest: 'works', keyTestedAt: TESTED_AT },
      { keyTest: 'works', keyTestedAt: TESTED_AT },
    ])
  })

  it('says no key here for the application and for each link that has not ended', () => {
    const rows = bankSyncServices({ settings: setUp, bankLinks: [link('Bank A', '2027-02-01', null), link('Bank C', '2026-11-20', null)] }, false, null, day)

    expect(rows.map(({ state, keyKept }) => ({ state, keyKept }))).toEqual([
      { state: 'no-key', keyKept: false },
      { state: 'no-key', keyKept: false },
      { state: 'link-ended', keyKept: false },
    ])
  })
})

describe('Google and the AI company the chat reads', () => {
  it('says signed out, and names the permissions needed and not granted', () => {
    expect(googleService({ signedIn: false, granted: [], needed: ['gmail.readonly'], silentRefusal: false })).toMatchObject({ state: 'signed-out' })
    expect(googleService({ signedIn: true, granted: ['drive.file'], needed: ['drive.file', 'gmail.readonly'], silentRefusal: false })).toMatchObject({
      state: 'ready',
      detail: 'permissions granted: drive.file. needed and not granted: gmail.readonly',
    })
    expect(googleService({ signedIn: true, granted: ['drive.file'], needed: [], silentRefusal: true }).state).toBe('last-run-failed')
  })

  it('says whether the AI company has a key kept, and none set up before a company is in use', () => {
    const preset = PROVIDER_PRESETS[0]!

    expect(aiCompanyService({ preset: null, keyKept: false, keyTest: null, model: '', webSearch: false })).toMatchObject({ state: 'not-set-up', keyKept: null })
    expect(aiCompanyService({ preset, keyKept: false, keyTest: null, model: 'Sonnet 5.5', webSearch: true })).toMatchObject({ state: 'no-key', keyKept: false })
    expect(aiCompanyService({ preset, keyKept: true, keyTest: null, model: 'Sonnet 5.5', webSearch: false })).toMatchObject({ state: 'ready', detail: 'model Sonnet 5.5, web search off' })
  })

  it('says what the last Test of the AI company’s key said and when', () => {
    expect(aiCompanyService({ preset: PROVIDER_PRESETS[0]!, keyKept: true, keyTest: { outcome: 'works', testedAt: TESTED_AT }, model: 'Sonnet 5.5', webSearch: false })).toMatchObject({
      keyTest: 'works',
      keyTestedAt: TESTED_AT,
    })
  })

  it('stands the AI company as last-run-failed while the last Test of its key was refused', () => {
    expect(aiCompanyService({ preset: PROVIDER_PRESETS[0]!, keyKept: true, keyTest: { outcome: 'refused', testedAt: TESTED_AT }, model: 'Sonnet 5.5', webSearch: false })).toMatchObject({
      state: 'last-run-failed',
    })
  })
})

describe('a key never reaches the chat', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('reads only that the AI company’s key is kept and what its last Test said, from the secrets this browser holds', () => {
    storeSecret('anthropic', KEY, '2026-11-30T08:00:00.000Z')
    storeKeyTest('anthropic', KEY, 'works', TESTED_AT)
    pickProvider('anthropic')

    const services = kunaReader().kinds.find((kind) => kind.name === 'outside-service')!
    const sent = JSON.stringify(services.rows())

    expect(sent).toContain('"keyKept"')
    expect(sent).not.toContain(KEY)
    expect(services.rows().find((row) => row.fields.some((field) => field.name === 'kind' && 'value' in field && field.value === 'ai-company'))!.fields).toContainEqual({
      name: 'keyKept',
      exposure: 'plain',
      value: true,
    })
    expect(services.rows().find((row) => row.fields.some((field) => field.name === 'kind' && 'value' in field && field.value === 'ai-company'))!.fields).toContainEqual({
      name: 'keyTest',
      exposure: 'plain',
      value: 'works',
    })
    expect(services.fields.map((field) => field.name)).toEqual(['id', 'name', 'kind', 'state', 'keyKept', 'keyTest', 'keyTestedAt', 'lastAnswered', 'endsOn', 'requestsToday', 'dailyLimit', 'detail'])
    expect(services.fields.every((field) => field.exposure === 'plain')).toBe(true)
  })
})
