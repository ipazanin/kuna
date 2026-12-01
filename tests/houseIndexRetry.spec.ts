// @vitest-environment jsdom
import { shallowReactive } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { FAKE_HOUSE_INDEX_ANSWER } from '../src/apps/assets/houseIndex/infrastructure/fake/fakeHouseIndex'
import type { Asset } from '../src/apps/assets/workbook/domain/asset'
import { ASSET_RECORDS } from '../src/apps/assets/workbook/domain/assetKinds'
import { recordIdOf } from '../src/shared/storage/domain/recordId'
import { civil, euros } from './fixtures/ledger'

const FLAT: Asset = {
  id: recordIdOf(ASSET_RECORDS, 'flat'),
  name: 'Flat in Zagreb',
  kind: 'home',
  bought: civil('2025-03-15'),
  price: euros(200_000),
  region: 'zagreb',
  firstRegistration: null,
  loan: null,
  note: '',
}

const books = vi.hoisted(() => ({ state: { workbook: null as unknown } }))

vi.mock('../src/apps/assets/workbook/application/assetsStore', () => ({ useAssetsBooks: () => books }))

async function settled(): Promise<void> {
  await vi.waitFor(() => expect(fetchCalls).toBeGreaterThan(0))
  await new Promise((resolve) => setTimeout(resolve, 0))
}

let fetchCalls = 0
let answers: Array<() => Response>

describe('the house price index asking again when the browser comes back online', () => {
  beforeEach(() => {
    vi.resetModules()
    fetchCalls = 0
    books.state = shallowReactive({ workbook: { assets: [{ asset: FLAT }] } })
    vi.stubGlobal('fetch', async () => {
      fetchCalls += 1
      return answers.shift()!()
    })
    window.fetch = globalThis.fetch
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('arrives after the first ask fails and the browser fires online', async () => {
    answers = [() => new Response('', { status: 503 }), () => new Response(JSON.stringify(FAKE_HOUSE_INDEX_ANSWER))]
    const { startHouseIndex, useHouseIndex } = await import('../src/apps/assets/houseIndex/presentation/useHouseIndex')
    const index = useHouseIndex()
    const stop = startHouseIndex()
    await vi.waitFor(() => expect(index.value).toBe('failed'))

    window.dispatchEvent(new Event('online'))

    await vi.waitFor(() => expect(typeof index.value).toBe('object'))
    expect(fetchCalls).toBe(2)
    stop()
  })

  it('asks once per event even after a second start, and not at all after stop', async () => {
    answers = [() => new Response('', { status: 503 }), () => new Response('', { status: 503 }), () => new Response('', { status: 503 })]
    const { startHouseIndex, useHouseIndex } = await import('../src/apps/assets/houseIndex/presentation/useHouseIndex')
    const index = useHouseIndex()
    const stopFirst = startHouseIndex()
    const stopSecond = startHouseIndex()
    await vi.waitFor(() => expect(index.value).toBe('failed'))

    window.dispatchEvent(new Event('online'))
    await vi.waitFor(() => expect(index.value).toBe('failed'))
    await settled()
    expect(fetchCalls).toBe(2)

    stopFirst()
    stopSecond()
    window.dispatchEvent(new Event('online'))
    await settled()
    expect(fetchCalls).toBe(2)
  })
})
