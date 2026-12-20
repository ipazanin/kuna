import { describe, expect, it, vi } from 'vitest'

import { VALUATION_WRITES } from '../src/apps/assets/asset/application/assetWrites'
import { cardRecords, partsAccess } from '../src/shared/app/cardRecords'
import type { CodecOfKind } from '../src/shared/storage/domain/recordCodec'

async function inCroatian() {
  vi.resetModules()
  vi.doMock('../src/shared/text/language', async (original) => ({ ...(await original<object>()), language: 'hr' }))
  const input = await import('../src/shared/app/operationInput')
  const texts = await import('../src/shared/app/operationTexts')
  const records = await import('../src/shared/app/cardRecords')
  vi.doUnmock('../src/shared/text/language')
  return { ...input, ...texts, ...records }
}

const noCodec: CodecOfKind = () => {
  throw new Error('No codec is read before the refusal.')
}

describe("the refusals every app's operations share", () => {
  it('refuses a day, a choice, a record and an amount in English', async () => {
    const { choiceOf, dayOf, found } = await import('../src/shared/app/operationInput')
    const { moneyOf } = await import('../src/shared/app/operationTexts')

    expect(() => dayOf('31.10.2026')).toThrow('31.10.2026 does not read as a day such as 2026-10-31.')
    expect(() => choiceOf(['out', 'in'], 'sideways', 'kind')).toThrow('kind is one of out, in.')
    expect(() => found([{ id: 'kept' }], 'gone')).toThrow('That record is no longer in the file.')
    expect(() => moneyOf(-1)).toThrow('-1 is not an amount in euros of zero or more, with at most two decimals.')
  })

  it("refuses a day, a choice, a record and an amount in the chat's language", async () => {
    const croatian = await inCroatian()

    expect(() => croatian.dayOf('31.10.2026')).toThrow('31.10.2026 nije dan u obliku 2026-10-31.')
    expect(() => croatian.choiceOf(['out', 'in'], 'sideways', 'kind')).toThrow('Polje kind prima jedno od: out, in.')
    expect(() => croatian.found([{ id: 'kept' }], 'gone')).toThrow('Taj zapis više nije u datoteci.')
    expect(() => croatian.moneyOf(-1)).toThrow('-1 nije iznos u eurima od nula ili više, s najviše dvije decimale.')
  })

  it("refuses a kind the card's app does not keep, named in the chat's language", async () => {
    const english = cardRecords({}, partsAccess({}, noCodec))
    expect(() => english.unit.of(VALUATION_WRITES)).toThrow(`The chat writes no ${VALUATION_WRITES.kind.noun.en.many} from this card.`)

    const croatian = await inCroatian()
    const staged = croatian.cardRecords({}, croatian.partsAccess({}, noCodec))
    expect(() => staged.unit.of(VALUATION_WRITES)).toThrow(`Razgovor s ove kartice ne zapisuje ${VALUATION_WRITES.kind.noun.hr.other}.`)
  })
})
