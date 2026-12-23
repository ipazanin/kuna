import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'

import { mergeCounterparties, saveCounterparty, unmergeCounterparty } from '../src/apps/company/counterparties/application/counterpartyWrites'
import { counterpartyIdentity, counterpartyReadingOf } from '../src/apps/company/counterparties/domain/counterpartyIdentity'
import { counterpartyToEdit, counterpartyToMerge } from '../src/apps/company/counterparties/domain/counterpartyMerge'
import { editedCounterparty, newCounterparty } from '../src/apps/company/counterparties/domain/counterpartyRecords'
import { setSettings } from '../src/apps/company/settings/application/settingWrites'
import type { CompanyBooks } from '../src/apps/company/workbook/domain/readWorkbook'
import type { WorkbookStore } from '../src/shared/storage/application/createWorkbookStore'
import { LEDGER_HEADER, LEDGER_ROWS, browserHarness, forgetCaches, workbookGrids } from './fixtures/writeBack'

const used = new Set<string>()
afterEach(async () => forgetCaches(used))

/** A made-up IBAN whose check digits hold. */
const GADGET_IBAN = 'HR1210010051863000160'

/** The seed books with a transfer from Gadget Corner's own account beside its card purchase, and these card settlement accounts. */
async function storeWith(cardSettlementIbans = ''): Promise<WorkbookStore<CompanyBooks>> {
  const grids = workbookGrids()
  const transfer = [46301, 'main', 's-002', 'Gadget Corner d.o.o.', GADGET_IBAN, 'Invoice 7', -60, 940, 'equipment', 'human', 'REF-5', '', '', '', '', '', '', '']
  const { store } = await browserHarness(used, {
    ...grids,
    ledger: [LEDGER_HEADER, transfer, ...LEDGER_ROWS.map((row) => [...row])],
    settings: [
      ['key', 'value'],
      ['card_settlement_ibans', cardSettlementIbans],
      ['review_label', 'ivan'],
    ],
  })
  return store
}

/** The key each row's counterparty reads under, by the row's counterparty text. */
function keysOf(store: WorkbookStore<CompanyBooks>): Record<string, string> {
  const workbook = store.state.workbook!
  const reading = counterpartyReadingOf(workbook)
  return Object.fromEntries(workbook.transactions.map((row) => [row.counterparty, counterpartyIdentity(row, reading).key]))
}

describe('writing merged counterparties', () => {
  it('joins an IBAN into a counterparty its card spelling names in one write, so both rows read under it, and one Undo parts them', async () => {
    const store = await storeWith()
    const workbook = store.state.workbook!
    const reading = counterpartyReadingOf(workbook)
    const gadget = counterpartyToEdit(workbook.transactions, reading, 'name:GADGET CORNER')!
    const transfer = counterpartyToMerge(workbook.transactions, reading, `iban:${GADGET_IBAN}`)!

    expect(gadget.stored).toBe(false)
    expect(transfer.names).toEqual([])
    const written = await store.write('Joined', (unit) => mergeCounterparties(unit, store.state.records!.counterparties, gadget.record, transfer))

    const [merged] = store.state.workbook!.counterparties
    expect(merged).toMatchObject({ names: ['GADGET CORNER'], ibans: [GADGET_IBAN] })
    expect(keysOf(store)['GADGET CORNER']).toBe(merged!.id)
    expect(keysOf(store)['Gadget Corner d.o.o.']).toBe(merged!.id)

    await store.undo(store.state.writes.find((write) => write.receipt === written)!)
    expect(store.state.workbook!.counterparties).toEqual([])
    expect(keysOf(store)['Gadget Corner d.o.o.']).toBe(`iban:${GADGET_IBAN}`)
  })

  it('joins a kept counterparty into another, taking the joined one out in the same write', async () => {
    const store = await storeWith()
    const desk = newCounterparty(['Desk Co'])
    const gadget = newCounterparty(['GADGET CORNER'])
    await store.write('Kept', (unit) => {
      saveCounterparty(unit, store.state.records!.counterparties, desk)
      saveCounterparty(unit, store.state.records!.counterparties, gadget)
    })

    await store.write('Joined', (unit) => mergeCounterparties(unit, store.state.records!.counterparties, gadget, desk))

    expect(store.state.workbook!.counterparties).toEqual([{ ...gadget, names: ['GADGET CORNER', 'Desk Co'] }])
  })

  it('takes a spelling off so its rows read on their own again, keeping a renamed first name among the spellings', async () => {
    const store = await storeWith()
    const gadget = newCounterparty(['GADGET CORNER', 'MODEL API INC'])
    await store.write('Kept', (unit) => saveCounterparty(unit, store.state.records!.counterparties, gadget))
    expect(keysOf(store)['MODEL API INC']).toBe(gadget.id)

    await store.write('Saved', (unit) =>
      saveCounterparty(unit, store.state.records!.counterparties, editedCounterparty({ name: 'GADGET CORNER', record: gadget }, { name: 'Gadget Corner shop', otherNames: [], ibans: [], note: '' })),
    )

    expect(store.state.workbook!.counterparties[0]!.names).toEqual(['Gadget Corner shop', 'GADGET CORNER'])
    expect(keysOf(store)['MODEL API INC']).toBe('name:MODEL API INC')
    expect(keysOf(store)['GADGET CORNER']).toBe(gadget.id)
  })

  it('unmerges a counterparty, so each spelling reads on its own, and one Undo merges them again', async () => {
    const store = await storeWith()
    const gadget = newCounterparty(['GADGET CORNER', 'MODEL API INC'])
    await store.write('Kept', (unit) => saveCounterparty(unit, store.state.records!.counterparties, gadget))

    const written = await store.write('Unmerged', (unit) => unmergeCounterparty(unit, store.state.records!.counterparties, gadget))
    expect(keysOf(store)['MODEL API INC']).toBe('name:MODEL API INC')

    await store.undo(store.state.writes.find((write) => write.receipt === written)!)
    expect(keysOf(store)['MODEL API INC']).toBe(gadget.id)
  })

  it('refuses a spelling another merged counterparty holds and an account card purchases settle against', async () => {
    const store = await storeWith(GADGET_IBAN)
    await store.write('Kept', (unit) => saveCounterparty(unit, store.state.records!.counterparties, newCounterparty(['GADGET CORNER'])))

    await expect(store.write('Kept', (unit) => saveCounterparty(unit, store.state.records!.counterparties, newCounterparty(['gadget corner'])))).rejects.toThrow(/also called gadget corner/)
    await expect(store.write('Kept', (unit) => saveCounterparty(unit, store.state.records!.counterparties, newCounterparty(['Desk Co'], [GADGET_IBAN])))).rejects.toThrow(
      /card purchases settle against/,
    )
    expect(store.state.workbook!.counterparties.map((counterparty) => counterparty.names)).toEqual([['GADGET CORNER']])
  })

  it('refuses a card settlement account a merged counterparty holds, which would leave it out of the books, and takes one none holds', async () => {
    const store = await storeWith()
    await store.write('Kept', (unit) => saveCounterparty(unit, store.state.records!.counterparties, newCounterparty(['GADGET CORNER'], [GADGET_IBAN])))

    await expect(store.write('Set', (unit) => setSettings(unit, store.state.records!.settings, [{ key: 'card_settlement_ibans', value: GADGET_IBAN }]))).rejects.toThrow(
      /The merged counterparty GADGET CORNER holds HR1210010051863000160/,
    )
    await store.write('Set', (unit) => setSettings(unit, store.state.records!.settings, [{ key: 'card_settlement_ibans', value: 'HR6212345670000000001' }]))
    expect(store.state.workbook!.settings.cardSettlementIbans).toEqual(['HR6212345670000000001'])
    expect(store.state.workbook!.counterparties).toHaveLength(1)
  })
})
