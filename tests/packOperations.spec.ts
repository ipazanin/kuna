import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'

import { hrDooOperations, PACK_OPERATIONS } from '../src/apps/company/packs/hr-doo/assistant/operations/packOperations'
import {
  ASSET_RECORDS,
  EMPLOYEE_RECORDS,
  GRANT_RECORDS,
  OWNER_ADVANCE_RECORDS,
  PLAN_RECORDS,
  SCENARIO_RECORDS,
  TRIP_COST_RECORDS,
  TRIP_LEG_RECORDS,
  TRIP_RECORDS,
  YEAR_END_RECORDS,
} from '../src/apps/company/packs/hr-doo/domain/hrDooKinds'
import { saveTripCost, saveTripLeg, tripOfOrder, tripOfSettlement } from '../src/apps/company/packs/hr-doo/application/tripWrites'
import { grantOfFields } from '../src/apps/company/packs/hr-doo/domain/grants/grantsReading'
import { GRANT_WRITES, TRIP_COST_WRITES, TRIP_WRITES } from '../src/apps/company/packs/hr-doo/domain/hrDooWrites'
import { fakeStaffOf } from '../src/apps/company/packs/hr-doo/infrastructure/fake/fakeStaff'
import type { CompanyBooks } from '../src/apps/company/workbook/domain/readWorkbook'
import { CATEGORY_RECORDS, ITEM_RECORDS, LEDGER_RECORDS, SPLIT_PART_RECORDS } from '../src/apps/company/workbook/domain/coreKinds'
import { ITEM_WRITES, writeRowItems } from '../src/apps/company/transactions/application/itemWrites'
import { wholeItemId } from '../src/apps/company/workbook/domain/splits'
import { recordIdOf } from '../src/shared/storage/domain/recordId'
import { removeSplit } from '../src/apps/company/transactions/application/splitWrites'
import { fileTripRows, linkTripRow } from '../src/apps/company/packs/hr-doo/application/tripRowWrites'
import { presentedWorkbook } from '../src/apps/company/transactions/domain/presentedWorkbook'
import { canUndo } from '../src/shared/storage/application/createWorkbookStore'
import { filedBySettlement, paidOutsideTrip, tripRowsSplit } from '../src/apps/company/packs/hr-doo/domain/trips/tripBankRows'
import { tripSettlement } from '../src/apps/company/packs/hr-doo/domain/trips/tripSettlement'
import { hrDooWorkbook } from '../src/apps/company/packs/hr-doo/domain/hrDooPart'
import { ruleValue } from '../src/apps/company/packs/hr-doo/ruleset/ruleset'
import { storedSplitsOf } from '../src/apps/company/workbook/domain/storedSplits'
import { recordsOfKindIn } from '../src/apps/company/workbook/domain/readWorkbook'
import { fakeWorkbookDocument, fakeWorkbookDocumentBeforeItems } from '../src/apps/company/workbook/infrastructure/fake/fakeWorkbook'
import type { CheckedProposal } from '../src/shared/app/assistantOperations'
import type { WorkbookStore } from '../src/shared/storage/application/createWorkbookStore'
import type { RuledChange } from '../src/shared/storage/application/recordWrites'
import { recordsOf } from '../src/shared/storage/domain/recordsRead'
import type { RecordKind } from '../src/shared/storage/domain/recordKind'
import { defaultsOnAdd, fieldName, packFieldsInLabel } from '../src/apps/company/packs/hr-doo/assistant/operations/proposalLines'
import { storedFieldsOfValues } from '../src/shared/storage/domain/storedFields'
import { CATEGORY_WRITES } from '../src/apps/company/categories/application/categoryWrites'
import type { Transaction } from '../src/apps/company/workbook/domain/workbook'
import { addMoney, negateMoney, subtractMoney } from '../src/shared/money/money'
import { amountText } from '../src/shared/storage/domain/recordFields'
import { companyChat, deskPorts } from './fixtures/companyDesk'
import { civil, euros } from './fixtures/ledger'
import { recordOf } from './fixtures/records'
import type { CompanyChat } from './fixtures/companyDesk'
import { browserHarness, forgetCaches } from './fixtures/writeBack'
import { expectCountsOfChanges } from './fixtures/cardCounts'
import { stepOf } from './fixtures/operationSteps'
import { storedDataOn } from './fixtures/cardValues'
import { exampleInput } from './fixtures/exampleInput'
import { exampleAmountPaths, otherCurrencyFigure, otherCurrencyRefusal, withRefAt } from './fixtures/otherCurrencyFigures'
import { NO_RATES } from '../src/shared/money/rateBook'
import { words as packWords } from '../src/apps/company/packs/hr-doo/assistant/words'

const used = new Set<string>()
afterEach(async () => forgetCaches(used))

/** The record an example names by the name it gives it, as the chat reads its id, from the fake company's books. */
function exampleRecords(desk: PackDesk): Readonly<Record<string, string>> {
  const books = desk.store.state as CompanyBooks
  const first = <R>(kind: RecordKind<R>, pick: (record: R) => boolean, idOf: (record: R) => string) => idOf(recordsOf(recordsOfKindIn(books.records, kind)).find(pick)!)
  const labelCalled = (name: string) => books.workbook.labels.find((label) => label.name === name)!.id
  return {
    category: 'ai-services',
    label: labelCalled('New office 2027'),
    'label-on-advance': labelCalled('Berlin conference'),
    advance: first(
      OWNER_ADVANCE_RECORDS,
      () => true,
      (advance) => advance.id,
    ),
    'plan-line': first(
      PLAN_RECORDS,
      (line) => line.kind === 'amount' && line.year === 2026,
      (line) => line.id,
    ),
    component: first(
      SCENARIO_RECORDS,
      (row) => row.slug === 'floor-salary' && row.component.component === 'dividend',
      (row) => row.component.id,
    ),
    'year-end-line': first(
      YEAR_END_RECORDS,
      (line) => line.statement === 'konto',
      (line) => line.id,
    ),
    asset: first(
      ASSET_RECORDS,
      () => true,
      (asset) => asset.id,
    ),
    grant: first(
      GRANT_RECORDS,
      (grant) => grant.slug === 'startup-grant',
      (grant) => grant.slug,
    ),
    'grant-unused': first(
      GRANT_RECORDS,
      (grant) => grant.slug === 'unused-grant',
      (grant) => grant.slug,
    ),
    employee: first(
      EMPLOYEE_RECORDS,
      () => true,
      (employee) => employee.slug,
    ),
    trip: first(
      TRIP_RECORDS,
      () => true,
      (trip) => trip.id,
    ),
    'trip-leg': first(
      TRIP_LEG_RECORDS,
      () => true,
      (leg) => leg.id,
    ),
    'trip-cost': first(
      TRIP_COST_RECORDS,
      () => true,
      (cost) => cost.id,
    ),
    'ledger-row': tripRows(books).payout.id,
  }
}

/** The traveller's first two payments, which the desk's trip takes as its advance and its payout. */
function tripRows(books: CompanyBooks): { readonly advance: Transaction; readonly payout: Transaction } {
  const iban = recordsOf(recordsOfKindIn(books.records, EMPLOYEE_RECORDS)).at(-1)!.ibans[0]
  const [advance, payout] = books.workbook.transactions
    .filter((row) => row.amount < 0 && row.rowId !== null && row.counterpartyIban === iban)
    .sort((first, second) => first.date.localeCompare(second.date))
  return { advance: advance!, payout: payout! }
}

/** Categories that hold the tax-free payments of the desk's trip, so its rows can be filed by its settlement. */
const TRIP_CATEGORIES: readonly (readonly [string, string])[] = [
  ['per-diems', 'tax-free:domestic-per-diem-over-12-hours'],
  ['car-kilometres', 'tax-free:private-car-business-travel'],
  ['trip-costs', 'tax-free:business-travel-cost'],
]

/** A grant no asset is funded by, so the example of a delete has one to take. */
const UNUSED_GRANT = grantOfFields(storedFieldsOfValues({ grant: 'unused-grant', received: '2026-03-01', amount: '500', fixed_part: '500', variable_part: '0' }))

/** A made-up order to Split by private car, which the trip operations' examples change. */
const SPLIT_ORDER = {
  number: '1/2026',
  issued: '2026-03-10',
  traveller: '',
  role: 'Director',
  destination: 'Split',
  country: '',
  task: 'Client meeting',
  departs: '2026-03-12',
  days: '2',
  transport: 'private-car',
  car: 'Made-up Estate',
  plate: 'ZG-000-XX',
  kmRate: '0.50',
  advance: '',
  settleBy: '',
  note: '',
}

interface PackDesk extends CompanyChat {
  readonly store: WorkbookStore<CompanyBooks>
  anonymising: boolean
}

/** The fake company with five employees, and the chat proposing to it through Company's proposer with the pack's operations. */
async function packDesk(books = fakeWorkbookDocument): Promise<PackDesk> {
  const { store } = await browserHarness(used, books('2026-11-07T09:00:00.000Z', 'browser', fakeStaffOf('five-employees')))
  await store.write('A grant and a travel order', (unit) => {
    unit.of(GRANT_WRITES).add(UNUSED_GRANT)
    // The last employee travels, so the examples' first employee stays free to delete.
    const traveller = recordsOf(recordsOfKindIn(store.state.records!, EMPLOYEE_RECORDS)).at(-1)!.slug
    const ordered = tripOfOrder({ ...SPLIT_ORDER, traveller }, null)
    if (!('made' in ordered)) throw new Error(ordered.refused)
    const settled = tripOfSettlement(ordered.made, {
      left: '2026-03-12 07:00',
      returned: '2026-03-13 20:00',
      borderOut: '',
      borderIn: '',
      odometerStart: '10000',
      odometerEnd: '10900',
      meals: '',
      report: '',
      settledOn: '',
    })
    if (!('made' in settled)) throw new Error(settled.refused)
    const trip = settled.made
    // The advance is the traveller's first payment, linked, and a ticket brings what the trip owes to that and their second payment.
    const { advance, payout } = tripRows(store.state as CompanyBooks)
    const linked = { ...trip, advance: negateMoney(advance.amount), advanceRow: advance.rowId, report: 'Met the client.', settledOn: civil('2026-03-16') }
    unit.of(TRIP_WRITES).add(linked)
    saveTripLeg(unit, linked, { date: '2026-03-12', from: 'Zagreb', to: 'Split', km: '410' }, null)
    saveTripCost(unit, linked, { date: '2026-03-12', kind: 'toll', description: 'Motorway', amount: '27.40', foreignAmount: '', currency: '', paidBy: 'traveller' }, null)
    // 60.00 of per diems for two days over 12 hours and 410 km at 0.50, beside the toll.
    const ticket = subtractMoney(negateMoney(addMoney(advance.amount, payout.amount)), euros(60 + 205 + 27.4))
    saveTripCost(unit, linked, { date: '2026-03-12', kind: 'ticket', description: 'Ferry', amount: amountText(ticket), foreignAmount: '', currency: '', paidBy: 'traveller' }, null)
    for (const [category, role] of TRIP_CATEGORIES) {
      unit.of(CATEGORY_WRITES).add(recordOf(CATEGORY_RECORDS, { category, family: 'owner', bucket: 'owner-pay', roles: role }))
    }
  })
  const desk = { anonymising: false } as { anonymising: boolean }
  return Object.assign(desk, { ...companyChat(store, deskPorts({ pack: hrDooOperations({ anonymising: () => desk.anonymising, rates: () => NO_RATES }) }), false), store })
}

/** Fields Kuna keeps by itself or shows through another field, which a card leaves off. */
const NOT_ON_CARD: ReadonlySet<string> = new Set(['id', 'ownerPart', 'kind', 'key', 'row'])

/** For each record a card adds or changes, the field names it shows and the names of the fields the change sets. */
function fieldsOnCard(card: CheckedProposal): { readonly shown: readonly string[]; readonly set: readonly string[] }[] {
  const { changes } = card.held as { readonly changes: readonly RuledChange[] }
  const taken = new Map<string, number>()
  return changes.flatMap(({ change }) => {
    if (change.verb !== 'add' && change.verb !== 'change') return []
    const group = card.groups.find((candidate) => candidate.verb === change.verb && candidate.noun === change.kind.noun)!
    const at = taken.get(group.verb + group.noun.en.one) ?? 0
    taken.set(group.verb + group.noun.en.one, at + 1)
    const before = (change.verb === 'change' ? change.before : defaultsOnAdd(change.kind)) as Readonly<Record<string, unknown>>
    const after = change.after as Readonly<Record<string, unknown>>
    const said = (value: unknown) => JSON.stringify(value === undefined || value === '' || (Array.isArray(value) && value.length === 0) ? null : value)
    const inLabel = change.verb === 'add' ? packFieldsInLabel(change.kind) : new Set<string>()
    const set = Object.keys({ ...before, ...after }).filter((field) => !NOT_ON_CARD.has(field) && !inLabel.has(field) && said(before[field]) !== said(after[field]))
    return [{ shown: group.lines[at]!.fields.map((field) => field.name), set: set.map(fieldName) }]
  })
}

const recordsOfKind = <R>(desk: PackDesk, kind: RecordKind<R>) => recordsOf(recordsOfKindIn(desk.store.state.records!, kind))

/** The operations on a row Kuna cannot read, which have no Undo, as the editor's save of such a row has none. */
const ON_UNREADABLE_ROWS = PACK_OPERATIONS.filter((operation) => operation.name.includes('-unreadable-'))

describe('every operation of the d.o.o. pack', () => {
  it.each(PACK_OPERATIONS.filter((operation) => !ON_UNREADABLE_ROWS.includes(operation)).map((operation) => [operation.name, operation] as const))(
    'has an example that passes the checks, writes once and is undone once: %s',
    async (_name, operation) => {
      const desk = await packDesk()
      const before = JSON.stringify(desk.store.state.records)

      const answer = await desk.propose([{ op: operation.name, input: exampleInput(operation, desk, exampleRecords(desk)) }])

      expect(answer.text).toContain('The card shows')
      const [card] = desk.cards
      expectCountsOfChanges(card!)
      expect(storedDataOn(card!)).toEqual([])
      expect(card!.undoable).toBe(true)
      for (const { shown, set } of fieldsOnCard(card!)) expect(shown).toEqual(expect.arrayContaining([...set]))
      const accepted = await desk.accept()
      expect(accepted.kind).toBe('done')
      expect(desk.store.state.writes).toHaveLength(2)
      expect(accepted.kind === 'done' && (await accepted.undo!())).toEqual({ kind: 'undone' })
      expect(JSON.stringify(desk.store.state.records)).toBe(before)
    },
  )

  it.each(exampleAmountPaths(PACK_OPERATIONS))('refuses a figure in another currency than the books: %s %s', async (_name, path, operation) => {
    const desk = await packDesk()
    const ref = otherCurrencyFigure(desk.reads.refs)

    const answer = await desk.propose([{ op: operation.name, input: withRefAt(exampleInput(operation, desk, exampleRecords(desk)), path, ref) }])

    expect(answer).toMatchObject({ text: otherCurrencyRefusal(ref), isError: true })
    expect(desk.cards).toEqual([])
  })
})

describe('a label on a cost the owner paid', () => {
  it('names a label the same card adds on the cost it labels', async () => {
    const desk = await packDesk()
    const answer = await desk.propose([
      { op: 'add-label', input: { name: 'Workshop' }, as: '$workshop' },
      {
        op: 'add-owner-advance',
        input: { date: '2026-10-10', amount: 117.3, description: 'Desk lamp', category: desk.ref('category', 'ai-services'), ownerShare: null, paidBackBy: [], labels: ['$workshop'] },
      },
    ])
    expect(answer.isError, answer.text).toBe(false)
    const advances = desk.cards[0]!.groups.find((group) => group.noun === OWNER_ADVANCE_RECORDS.noun)!
    expect(advances.lines[0]!.fields.find((field) => field.name === fieldName('labels'))?.after).toBe('Workshop')
  })
})

describe('a travel order deleted on a card', () => {
  it('names the order on each leg and cost it deletes with it', async () => {
    const desk = await packDesk()
    const trip = recordsOfKind(desk, TRIP_RECORDS)[0]!
    const answer = await desk.propose([{ op: 'delete-trip', input: { trip: desk.ref(TRIP_RECORDS.name, trip.id) } }])
    expect(answer.isError, answer.text).toBe(false)
    const legs = desk.cards[0]!.groups.find((group) => group.verb === 'remove' && group.noun === TRIP_LEG_RECORDS.noun)!
    expect(legs.lines.map((line) => line.label)).toEqual([packWords.proposals.onTrip('Zagreb – Split', trip.number)])
  })
})

describe('employees and pay', () => {
  it('refuses to change an employee or a pay scenario while Anonymise is on, and asks to turn it off', async () => {
    const desk = await packDesk()
    desk.anonymising = true
    for (const name of ['change-employee', 'add-employee', 'add-component']) {
      const operation = PACK_OPERATIONS.find((candidate) => candidate.name === name)!

      const answer = await desk.propose([{ op: name, input: exampleInput(operation, desk, exampleRecords(desk)) }])

      expect(answer.isError).toBe(true)
      expect(answer.text).toContain('turn Anonymise off')
    }
    expect(desk.cards).toEqual([])
  })

  it("plans and clears the owner's own pay while Anonymise is on, as it is the owner's", async () => {
    const desk = await packDesk()
    desk.anonymising = true
    const switched = recordsOfKind(desk, PLAN_RECORDS).find((line) => line.kind === 'owner-pay-scenario' && line.from !== null)!

    const planned = await desk.propose([stepOf(PACK_OPERATIONS, 'plan-owner-pay', { year: 2027, scenario: 'early-exit' })])
    const cleared = await desk.propose([stepOf(PACK_OPERATIONS, 'clear-plan', { line: desk.ref(PLAN_RECORDS.name, switched.id) })])

    for (const answer of [planned, cleared]) expect(answer.isError, answer.text).toBe(false)
    expect(desk.cards).toHaveLength(2)
  })

  it("warns on the accounts an employee's pay goes to", async () => {
    const desk = await packDesk()
    const operation = PACK_OPERATIONS.find((candidate) => candidate.name === 'change-employee')!

    await desk.propose([{ op: 'change-employee', input: exampleInput(operation, desk, exampleRecords(desk)) }])

    const [line] = desk.cards[0]!.groups[0]!.lines
    expect(line!.fields[0]).toMatchObject({ before: expect.any(String), after: 'HR1210010051863000160', warns: true })
  })

  it("keeps an employee's other columns as they were when only one changes", async () => {
    const desk = await packDesk()
    const [employee] = recordsOfKind(desk, EMPLOYEE_RECORDS)
    const operation = PACK_OPERATIONS.find((candidate) => candidate.name === 'change-employee')!

    await desk.propose([{ op: 'change-employee', input: { ...exampleInput(operation, desk, exampleRecords(desk)), iban: null, dependants: '2' } }])
    await desk.accept()

    const [after] = recordsOfKind(desk, EMPLOYEE_RECORDS)
    expect(after).toEqual({ ...employee, dependants: 2 })
  })
})

describe('the plan', () => {
  it('refuses a purchase on a day outside its year', async () => {
    const desk = await packDesk()

    const answer = await desk.propose([stepOf(PACK_OPERATIONS, 'plan-purchase', { year: 2026, date: '2027-01-02', amount: 100, group: 'computers', name: 'Chair' })])

    expect(answer).toMatchObject({ isError: true, text: 'date is a day of 2026.' })
  })

  it("replaces the year's owner pay with one scenario, taking the switch row away", async () => {
    const desk = await packDesk()

    await desk.propose([stepOf(PACK_OPERATIONS, 'plan-owner-pay', { year: 2027, scenario: 'early-exit' })])
    await desk.accept()

    const ownerPay = recordsOfKind(desk, PLAN_RECORDS).filter((line) => line.kind === 'owner-pay-scenario')
    expect(ownerPay).toEqual([expect.objectContaining({ year: 2027, scenario: 'early-exit', from: null })])
  })

  it("clears both owner pay rows of a year from either one, as the plan's Clear does", async () => {
    const desk = await packDesk()
    const switched = recordsOfKind(desk, PLAN_RECORDS).find((line) => line.kind === 'owner-pay-scenario' && line.from !== null)!

    await desk.propose([stepOf(PACK_OPERATIONS, 'clear-plan', { line: desk.ref(PLAN_RECORDS.name, switched.id) })])

    expect(desk.cards[0]!.count).toBe(2)
  })

  it('refuses a copy of a scenario under a short name another scenario holds', async () => {
    const desk = await packDesk()

    const answer = await desk.propose([stepOf(PACK_OPERATIONS, 'copy-scenario', { scenario: 'floor-extras', slug: 'early-exit' })])

    expect(answer).toMatchObject({ isError: true, text: 'early-exit is already the short name of a scenario.' })
  })
})

describe('the editors', () => {
  it("refuses a row the editor's factory refuses, with its reason", async () => {
    const desk = await packDesk()
    const operation = PACK_OPERATIONS.find((candidate) => candidate.name === 'add-asset')!

    const answer = await desk.propose([{ op: 'add-asset', input: { ...exampleInput(operation, desk, exampleRecords(desk)), bought: 'soon' } }])

    expect(answer.isError).toBe(true)
    expect(desk.cards).toEqual([])
  })

  it('refuses a trip leg the leg factory refuses, saying why', async () => {
    const desk = await packDesk()
    const operation = PACK_OPERATIONS.find((candidate) => candidate.name === 'add-trip-leg')!

    const answer = await desk.propose([{ op: 'add-trip-leg', input: { ...exampleInput(operation, desk, exampleRecords(desk)), km: '0' } }])

    expect(answer).toMatchObject({ isError: true, text: expect.stringContaining('km "0" is not a whole number from 1') })
    expect(desk.cards).toEqual([])
  })

  it("names the asset on the card and shows its cost in the company's money", async () => {
    const desk = await packDesk()
    const operation = PACK_OPERATIONS.find((candidate) => candidate.name === 'add-asset')!

    await desk.propose([{ op: 'add-asset', input: exampleInput(operation, desk, exampleRecords(desk)) }])

    const [line] = desk.cards[0]!.groups[0]!.lines
    expect(line!.label).toBe('Laptop')
    expect(line!.fields.find((field) => field.name === 'Cost without VAT')?.after).toMatch(/1,500\.00/)
  })
})

describe('linking an asset to its payment', () => {
  it('links an asset to the one item of the payment out a ledger row names', async () => {
    const desk = await packDesk()
    const [asset] = recordsOf(recordsOfKindIn(desk.store.state.records!, ASSET_RECORDS))
    const payment = desk.store.state.workbook!.transactions.find((row) => row.amount < 0 && row.rowId !== null)!

    await desk.propose([{ op: 'change-asset', input: { ...editorRow('change-asset', {}), row: desk.ref(ASSET_RECORDS.name, asset!.id), payment: desk.ref(LEDGER_RECORDS.name, payment.id) } }])
    expect(desk.cards[0]!.groups[0]!.lines[0]!.fields.map((field) => field.name)).toEqual(['Payment'])
    await desk.accept()

    const linked = recordsOf(recordsOfKindIn(desk.store.state.records!, ASSET_RECORDS)).find((candidate) => candidate.id === asset!.id)!
    expect([linked.payment, linked.rowId]).toEqual([wholeItemId(payment), null])
  })

  it('refuses money coming in as an asset’s payment', async () => {
    const desk = await packDesk()
    const [asset] = recordsOf(recordsOfKindIn(desk.store.state.records!, ASSET_RECORDS))
    const income = desk.store.state.workbook!.transactions.find((row) => row.amount > 0 && row.rowId !== null)!

    const answer = await desk.propose([
      { op: 'change-asset', input: { ...editorRow('change-asset', {}), row: desk.ref(ASSET_RECORDS.name, asset!.id), payment: desk.ref(LEDGER_RECORDS.name, income.id) } },
    ])

    expect(answer).toMatchObject({ isError: true, text: expect.stringContaining('brings money in') })
    expect(desk.cards).toEqual([])
  })
})

describe.each([
  ['on the items tab', fakeWorkbookDocument],
  ['from before items', fakeWorkbookDocumentBeforeItems],
] as const)("filing a trip's rows by its settlement in books %s", (_shape, document) => {
  it('refuses to take off by hand the split a travel order filed, in the chat and on the screen, naming the order', async () => {
    const desk = await packDesk(document)
    const trip = recordsOf(recordsOfKindIn(desk.store.state.records!, TRIP_RECORDS))[0]!
    await desk.propose([{ op: 'file-trip-rows', input: { trip: desk.ref(TRIP_RECORDS.name, trip.id) } }])
    expect((await desk.accept()).kind).toBe('done')
    const { advance } = tripRows(desk.store.state as CompanyBooks)
    const said = "stays as travel order 1/2026 names it. Unlink it on the trip's Settlement tab to change it."

    const answer = await desk.propose([{ op: 'delete-split', input: { row: desk.ref(LEDGER_RECORDS.name, advance.id) } }])

    expect(answer).toMatchObject({ isError: true, text: expect.stringContaining(said) })
    const books = desk.store.state as CompanyBooks
    const stored = storedSplitsOf(books.records)(advance)
    await expect(desk.store.write('Removed', (unit) => removeSplit(unit, books, advance, stored))).rejects.toThrow(said)
    expect(desk.store.state.workbook!.splits.some((split) => split.row.id === advance.id)).toBe(true)
  })
})

/** The desk with the fake staff's first trip filed by its settlement, and what it filed. */
async function filedTrip(document: typeof fakeWorkbookDocument) {
  const desk = await packDesk(document)
  const trip = recordsOf(recordsOfKindIn(desk.store.state.records!, TRIP_RECORDS))[0]!
  const fileRows = async () => {
    await desk.propose([{ op: 'file-trip-rows', input: { trip: desk.ref(TRIP_RECORDS.name, trip.id) } }])
    expect((await desk.accept()).kind).toBe('done')
  }
  const { advance } = tripRows(desk.store.state as CompanyBooks)
  const partsOfAdvance = () => desk.store.state.workbook!.splits.find((split) => split.row.id === advance.id)!.parts
  await fileRows()
  const held = desk.store.state.records!
  const stored = storedSplitsOf(held)(advance)
  const [, larger, smaller] = [...stored.parts].sort((one, other) => Math.abs(other.amount) - Math.abs(one.amount))
  // A person moves a euro between the two smaller parts and notes one.
  const moved = stored.parts
    .map((part) => ({ ...part, labels: [] }))
    .map((part) =>
      part.id === larger!.id
        ? { ...part, amount: addMoney(part.amount, euros(1)) }
        : part.id === smaller!.id
          ? { ...part, amount: subtractMoney(part.amount, euros(1)), note: 'Two days in Split' }
          : part,
    )
  return {
    desk,
    advance,
    fileRows,
    partsOfAdvance,
    filed: partsOfAdvance(),
    moveByHand: () => desk.store.write('Changed', (unit) => writeRowItems(unit, held, advance, stored, moved)),
    smaller: smaller!,
  }
}

describe('a payout that pays more than its trip', () => {
  /** The desk with the traveller's second payment linked as the payout, which pays 50.00 more than the settlement once the ferry costs that less. */
  async function overpaid(document: typeof fakeWorkbookDocument) {
    const desk = await packDesk(document)
    const books = desk.store.state as CompanyBooks
    const trip = recordsOf(recordsOfKindIn(books.records, TRIP_RECORDS))[0]!
    const ferry = recordsOf(recordsOfKindIn(books.records, TRIP_COST_RECORDS)).find((cost) => cost.kind === 'ticket')!
    const { payout } = tripRows(books)
    await desk.store.write('Linked', (unit) => {
      unit.of(TRIP_COST_WRITES).change(ferry, { ...ferry, amount: subtractMoney(ferry.amount, euros(50)) })
      linkTripRow(unit, books, trip, 'payout', payout)
    })
    await desk.propose([{ op: 'file-trip-rows', input: { trip: desk.ref(TRIP_RECORDS.name, trip.id) } }])
    return { desk, payout }
  }

  it('files the trip on the items tab and keeps the 50.00 as one item in the payment’s category, outside the trip', async () => {
    const { desk, payout } = await overpaid(fakeWorkbookDocument)
    expect((await desk.accept()).kind).toBe('done')

    const books = desk.store.state as CompanyBooks
    const parts = books.workbook.splits.find((split) => split.row.id === payout.id)!.parts
    const trip = recordsOf(recordsOfKindIn(books.records, TRIP_RECORDS))[0]!
    const outside = parts.filter((part) => !trip.payoutItems.includes(part.id))
    expect(outside.map((part) => [part.amount, part.category])).toEqual([[euros(-50), payout.category]])
    expect(trip.payoutItems).toHaveLength(parts.length - 1)
    // Filed, the trip names only the settlement's parts, and the 50.00 stays beside them as the row's item it does not name.
    const file = hrDooWorkbook(books.workbook).trips.find((held) => held.trip.id === trip.id)!
    const settlement = tripSettlement(file, ruleValue)
    if (settlement.kind !== 'worked') throw new Error('The settlement waits.')
    const filed = tripRowsSplit(file, settlement, books.workbook, books.workbook.categories, true)
    if ('refused' in filed) throw new Error(filed.refused.kind)
    const filedPayout = filed.rows.find((row) => row.link === 'payout')!
    expect([filedBySettlement(filedPayout), filedPayout.rest, filedPayout.others.map((item) => item.amount), paidOutsideTrip(filedPayout)]).toEqual([true, null, [euros(-50)], euros(50)])
  })

  it('refuses it in books from before items, which cannot keep the rest apart from the trip', async () => {
    const { desk } = await overpaid(fakeWorkbookDocumentBeforeItems)
    expect(desk.cards).toEqual([])
  })
})

describe("filing a trip's rows from its screen", () => {
  it('keeps Undo on books as booked, for a payout of two items, and Undo puts back its items and the trip', async () => {
    const desk = await packDesk(fakeWorkbookDocument)
    const books = () => desk.store.state as CompanyBooks
    const tripHeld = () => recordsOf(recordsOfKindIn(desk.store.state.records!, TRIP_RECORDS))[0]!
    const { payout } = tripRows(books())
    const whole = { id: wholeItemId(payout), category: payout.category, note: '', ownerShare: payout.ownerShare, labels: [] }
    await desk.store.write('Split', (unit) =>
      writeRowItems(unit, books().records, payout, storedSplitsOf(books().records)(payout), [
        { ...whole, amount: addMoney(payout.amount, euros(100)) },
        { ...whole, id: null, amount: euros(-100), note: 'Second part' },
      ]),
    )
    await desk.store.write('Linked', (unit) => linkTripRow(unit, books(), tripHeld(), 'payout', payout))
    const itemsOfPayout = () => recordsOf(desk.store.state.records!.items).filter((item) => item.row === payout.rowId)
    const [itemsBefore, tripBefore] = [itemsOfPayout(), tripHeld()]
    // The trip's screen reads the books as booked, with the payout as one row per item.
    const booked = hrDooWorkbook(presentedWorkbook(books().workbook))
    const file = booked.trips.find((entry) => entry.trip.id === tripBefore.id)!
    const settlement = tripSettlement(file, ruleValue)
    if (settlement.kind !== 'worked') throw new Error('The settlement waits.')
    const split = tripRowsSplit(file, settlement, booked, booked.categories, true)
    if ('refused' in split) throw new Error(split.refused.kind)

    await desk.store.write('Filed', (unit) => fileTripRows(unit, { records: books().records, workbook: booked }, file.trip, split.rows, booked.settings.reviewLabel))

    const [filing] = desk.store.state.writes
    expect(itemsOfPayout()).not.toEqual(itemsBefore)
    expect(canUndo(filing!, desk.store.state.writes)).toBe(true)
    await desk.store.undo(filing!)
    expect([itemsOfPayout(), tripHeld()]).toEqual([itemsBefore, tripBefore])
  })

  it('takes the payout off the invoice its items name, since only revenue pays one', async () => {
    const desk = await packDesk(fakeWorkbookDocument)
    const books = () => desk.store.state as CompanyBooks
    const tripHeld = () => recordsOf(recordsOfKindIn(desk.store.state.records!, TRIP_RECORDS))[0]!
    const { payout } = tripRows(books())
    const invoice = books().workbook.invoices[0]!.id
    const itemsOfPayout = () => recordsOf(desk.store.state.records!.items).filter((item) => item.row === payout.rowId)
    const whole = { id: wholeItemId(payout), category: payout.category, note: '', ownerShare: payout.ownerShare, labels: [] }
    await desk.store.write('Split', (unit) =>
      writeRowItems(unit, books().records, payout, storedSplitsOf(books().records)(payout), [
        { ...whole, amount: addMoney(payout.amount, euros(100)) },
        { ...whole, id: null, amount: euros(-100), note: 'Second part' },
      ]),
    )
    await desk.store.write('Placed', (unit) => itemsOfPayout().forEach((item) => unit.of(ITEM_WRITES).change(item, { ...item, invoice })))
    const itemsBefore = itemsOfPayout()
    await desk.store.write('Linked', (unit) => linkTripRow(unit, books(), tripHeld(), 'payout', payout))
    const booked = hrDooWorkbook(presentedWorkbook(books().workbook))
    const file = booked.trips.find((entry) => entry.trip.id === tripHeld().id)!
    const settlement = tripSettlement(file, ruleValue)
    if (settlement.kind !== 'worked') throw new Error('The settlement waits.')
    const split = tripRowsSplit(file, settlement, booked, booked.categories, true)
    if ('refused' in split) throw new Error(split.refused.kind)

    await desk.store.write('Filed', (unit) => fileTripRows(unit, { records: books().records, workbook: booked }, file.trip, split.rows, booked.settings.reviewLabel))

    expect(itemsOfPayout()).not.toEqual(itemsBefore)
    expect(new Set(itemsOfPayout().map((item) => item.invoice))).toEqual(new Set([null]))
  })
})

describe('changing by hand the parts a trip filed', () => {
  it('files a row again in books from before items with each part it holds in a category the settlement files kept, by its id and with its note', async () => {
    const { advance, fileRows, partsOfAdvance, filed, moveByHand, smaller } = await filedTrip(fakeWorkbookDocumentBeforeItems)
    expect(filed.map((part) => part.id)).toContain(recordIdOf(SPLIT_PART_RECORDS, advance.rowId!))
    await moveByHand()

    await fileRows()

    expect(partsOfAdvance().map((part) => [part.id, part.amount, part.note])).toEqual(filed.map((part) => [part.id, part.amount, part.id === smaller.id ? 'Two days in Split' : part.note]))
  })

  it('refuses on the items tab to change the amount of a part the travel order filed, naming the order', async () => {
    const { advance, partsOfAdvance, filed, moveByHand } = await filedTrip(fakeWorkbookDocument)
    expect(filed.map((part) => part.id)).toContain(recordIdOf(ITEM_RECORDS, advance.rowId!))

    await expect(moveByHand()).rejects.toThrow("stays as travel order 1/2026 names it. Unlink it on the trip's Settlement tab to change it.")
    expect(partsOfAdvance()).toEqual(filed)
  })
})

/** The input of an editor's add, every column left as it is but the ones given. */
function editorRow(name: string, columns: Readonly<Record<string, string>>): Record<string, unknown> {
  const operation = PACK_OPERATIONS.find((candidate) => candidate.name === name)!
  const fields = Object.keys((operation.input as { readonly properties: object }).properties)
  return { ...Object.fromEntries(fields.map((field) => [field, null])), ...columns }
}

describe('what the write check refuses for the chat as for the screens', () => {
  it('refuses an employee under a short name another employee holds', async () => {
    const desk = await packDesk()
    const [employee] = recordsOfKind(desk, EMPLOYEE_RECORDS)

    const answer = await desk.propose([{ op: 'add-employee', input: editorRow('add-employee', { employee: employee!.slug, name: 'Ana Two', residence_city: 'Zagreb', from: '2026-11-01' }) }])

    expect(answer).toMatchObject({ isError: true, text: expect.stringContaining(`"${employee!.slug}" is in the workbook already`) })
    expect(desk.cards).toEqual([])
  })

  it('refuses a second director, since neither would then count', async () => {
    const desk = await packDesk()

    const answer = await desk.propose([
      { op: 'add-employee', input: editorRow('add-employee', { employee: 'second-boss', name: 'Second Boss', residence_city: 'Zagreb', from: '2026-11-01', director: 'TRUE' }) },
    ])

    expect(answer).toMatchObject({ isError: true, text: expect.stringContaining('more than one row is marked director') })
    expect(desk.cards).toEqual([])
  })

  it('refuses a year-end line its statement lacks by naming the lines it has', async () => {
    const desk = await packDesk()

    const answer = await desk.propose([{ op: 'add-year-end-line', input: editorRow('add-year-end-line', { year: '2026', statement: 'pl', line: 'made-up', amount: '5' }) }])

    expect(answer).toMatchObject({ isError: true, text: expect.stringContaining('"made-up" is not a line of pl, which has sales, own-use') })
  })

  it('refuses a year-end line under a year, statement and line another line holds', async () => {
    const desk = await packDesk()
    const [line] = recordsOfKind(desk, YEAR_END_RECORDS)

    const answer = await desk.propose([{ op: 'add-year-end-line', input: editorRow('add-year-end-line', { year: String(line!.year), statement: line!.statement, line: line!.line, amount: '5' }) }])

    expect(answer).toMatchObject({ isError: true, text: expect.stringContaining('is listed on more than one row') })
    expect(desk.cards).toEqual([])
  })

  it('refuses an owner advance in a category outside the operating and taxes buckets, added or moved there', async () => {
    const desk = await packDesk()
    const [advance] = recordsOfKind(desk, OWNER_ADVANCE_RECORDS)
    const revenue = desk.ref('category', 'revenue')

    const added = await desk.propose([stepOf(PACK_OPERATIONS, 'add-owner-advance', { date: '2026-10-10', amount: 10, description: 'Lamp', category: revenue })])
    const moved = await desk.propose([stepOf(PACK_OPERATIONS, 'change-owner-advance', { advance: desk.ref(OWNER_ADVANCE_RECORDS.name, advance!.id), category: revenue })])

    for (const answer of [added, moved]) expect(answer).toMatchObject({ isError: true, text: expect.stringContaining('"revenue" is in the income bucket') })
    expect(desk.cards).toEqual([])
  })

  it("sets an owner advance's share as Transactions does, and refuses one off operating cost", async () => {
    const desk = await packDesk()
    const advance = recordsOfKind(desk, OWNER_ADVANCE_RECORDS).find(
      (candidate) => desk.store.state.workbook!.categories.find((category) => category.slug === candidate.category)?.bucket === 'operating',
    )!
    const change = (fields: Record<string, unknown>) => ({
      op: 'change-owner-advance',
      input: { advance: desk.ref(OWNER_ADVANCE_RECORDS.name, advance.id), date: null, amount: null, description: null, category: null, ownerShare: null, paidBack: 'keep', paidBackBy: [], ...fields },
    })

    const set = await desk.propose([change({ ownerShare: '30' })])
    const wrong = await desk.propose([change({ ownerShare: '130' })])

    expect(set.isError, set.text).toBe(false)
    expect((await desk.accept(0)).kind).toBe('done')
    expect(recordsOfKind(desk, OWNER_ADVANCE_RECORDS).find((candidate) => candidate.id === advance.id)!.ownerShare).toBe(30)
    expect(wrong).toMatchObject({ isError: true, text: expect.stringContaining('whole number from 0 to 100') })
  })

  it('adds an owner advance with the share it gives over its category’s default, and refuses one on a taxes cost', async () => {
    const desk = await packDesk()
    const add = (category: string) => stepOf(PACK_OPERATIONS, 'add-owner-advance', { date: '2026-10-10', amount: 10, description: 'Seats', category: desk.ref('category', category), ownerShare: '30' })

    const offTaxes = await desk.propose([add('corporate-income-tax')])
    const set = await desk.propose([add('ai-services')])

    expect(offTaxes).toMatchObject({ isError: true, text: expect.stringContaining('operating cost') })
    expect(set.isError, set.text).toBe(false)
    expect((await desk.accept(0)).kind).toBe('done')
    expect(recordsOfKind(desk, OWNER_ADVANCE_RECORDS).find((candidate) => candidate.description === 'Seats')!.ownerShare).toBe(30)
  })

  it('adds a cost the owner paid with the payment that paid it back, which splits off the part it repays, and refuses one on offer to no cost', async () => {
    const desk = await packDesk()
    const parking = desk.store.state.workbook!.transactions.find((row) => row.description === 'Refund of a parking fee')!
    const train = desk.store.state.workbook!.transactions.find((row) => row.description === 'Refund of travel paid privately')!
    const add = (item: string) =>
      stepOf(PACK_OPERATIONS, 'add-owner-advance', {
        date: '2026-10-05',
        amount: 20,
        description: 'Parking at the client',
        category: desk.ref(CATEGORY_RECORDS.name, 'travel'),
        paidBackBy: [desk.ref(ITEM_RECORDS.name, item)],
      })

    const taken = await desk.propose([add(recordIdOf(ITEM_RECORDS, train.rowId!))])
    const answer = await desk.propose([add(recordIdOf(ITEM_RECORDS, parking.rowId!))])

    expect(taken).toMatchObject({ isError: true, text: expect.stringContaining('no advance accounts for') })
    expect(answer.isError, answer.text).toBe(false)
    expect((await desk.accept(0)).kind).toBe('done')
    const items = recordsOf(desk.store.state.records!.items).filter((item) => item.row === parking.rowId)
    expect(items.map((item) => [item.amount, item.note])).toEqual([
      [euros(-18.5), ''],
      [euros(-20), 'Parking at the client'],
    ])
    expect(recordsOfKind(desk, OWNER_ADVANCE_RECORDS).find((advance) => advance.description === 'Parking at the client')?.repaidBy).toEqual([items[1]!.id])
  })

  it('refuses to lower an owner advance below the payments that paid it back', async () => {
    const desk = await packDesk()
    const paper = recordsOfKind(desk, OWNER_ADVANCE_RECORDS).find((advance) => advance.description === 'Printer paper')!
    const lowered = (amount: number) => ({
      op: 'change-owner-advance',
      input: { advance: desk.ref(OWNER_ADVANCE_RECORDS.name, paper.id), date: null, amount, description: null, category: null, ownerShare: null, paidBack: 'keep', paidBackBy: [] },
    })

    const below = await desk.propose([lowered(20)])
    const raised = await desk.propose([lowered(40)])

    expect(below).toMatchObject({ isError: true, text: expect.stringContaining('add up to more than this amount') })
    expect(raised.isError, raised.text).toBe(false)
  })

  it('refuses to delete a grant an asset is funded by', async () => {
    const desk = await packDesk()

    const answer = await desk.propose([stepOf(PACK_OPERATIONS, 'delete-grant', { row: desk.ref(GRANT_RECORDS.name, 'startup-grant') })])

    expect(answer).toMatchObject({ isError: true, text: expect.stringContaining('"startup-grant" cannot be deleted') })
  })

  it('refuses to rename a scenario the plan picks', async () => {
    const desk = await packDesk()

    const answer = await desk.propose([stepOf(PACK_OPERATIONS, 'rename-scenario', { scenario: 'floor-salary', slug: 'renamed' })])

    expect(answer).toMatchObject({ isError: true, text: expect.stringContaining('"floor-salary" cannot be renamed') })
  })

  it.each([
    ['a first day outside the scenario year', { kind: 'rent_monthly', amount: 400, item: null, from: '2030-03-01', to: null }, 'is outside 2027'],
    ['a last day before the first', { kind: 'rent_monthly', amount: 400, item: null, from: '2027-05-01', to: '2027-03-01' }, 'to 2027-03-01 is before from 2027-05-01'],
    ['a tax-free item the year does not list', { kind: 'nontaxable', amount: 50, item: 'made-up-item', from: null, to: null }, 'is not a tax-free payment the ruleset lists for 2027'],
  ])('refuses a scenario part with %s', async (_case, part, reason) => {
    const desk = await packDesk()

    const answer = await desk.propose([{ op: 'add-component', input: { scenario: 'early-exit', basis: null, ...part } }])

    expect(answer).toMatchObject({ isError: true, text: expect.stringContaining(reason) })
  })
})

describe('the plan rows', () => {
  it('refuses to move a planned purchase to another year', async () => {
    const desk = await packDesk()
    const purchase = recordsOfKind(desk, PLAN_RECORDS).find((line) => line.kind === 'purchase')!

    const answer = await desk.propose([
      stepOf(PACK_OPERATIONS, 'plan-purchase', {
        purchase: desk.ref(PLAN_RECORDS.name, purchase.id),
        year: purchase.year + 1,
        date: `${purchase.year + 1}-02-01`,
        amount: 100,
        group: 'computers',
        name: 'Moved',
      }),
    ])

    expect(answer).toMatchObject({ isError: true, text: `That purchase is planned for ${purchase.year}, so year is ${purchase.year}.` })
  })

  it('refuses an amount below zero, as the plan dialog takes zero or more', async () => {
    const desk = await packDesk()

    const answer = await desk.propose([stepOf(PACK_OPERATIONS, 'plan-category', { category: desk.ref('category', 'ai-services'), year: 2027, amount: -40 })])

    expect(answer).toMatchObject({ isError: true, text: expect.stringContaining('zero or more') })
  })

  it("shows a category's amount for every month as every month", async () => {
    const desk = await packDesk()

    await desk.propose([stepOf(PACK_OPERATIONS, 'plan-category', { category: desk.ref('category', 'ai-services'), year: 2027, amount: 40 })])

    const [line] = desk.cards[0]!.groups[0]!.lines
    expect(line!.fields).toContainEqual(expect.objectContaining({ name: 'Month', after: 'every month' }))
  })
})

/** The fake company with an asset whose cost reads as no amount, as a person might type it in a file, so the Assets editor cannot read the row. */
async function unreadableAssetDesk(): Promise<PackDesk> {
  const document = fakeWorkbookDocument('2026-11-07T09:00:00.000Z', 'browser', fakeStaffOf('five-employees'))
  const assets = (document.records['hr-doo.asset'] ?? []).map((record, at) => (at === 0 ? { ...record, cost_net: 'lots' } : record))
  const { store } = await browserHarness(used, { ...document, records: { ...document.records, 'hr-doo.asset': assets } })
  const desk = { anonymising: false } as { anonymising: boolean }
  return Object.assign(desk, { ...companyChat(store, deskPorts({ pack: hrDooOperations({ anonymising: () => desk.anonymising, rates: () => NO_RATES }) }), false), store })
}

describe('a row the editor cannot read', () => {
  it('is fixed through the editor’s columns on a card with no Undo, which shows the row as it will be', async () => {
    const desk = await unreadableAssetDesk()
    expect(recordsOfKindIn(desk.store.state.records!, ASSET_RECORDS).refused).toHaveLength(1)

    const answer = await desk.propose([{ op: 'fix-unreadable-asset', input: { ...editorRow('fix-unreadable-asset', { cost_net: '1519.20' }), row: 1 } }])

    expect(answer.isError, answer.text).toBe(false)
    const [card] = desk.cards
    expect(card!.undoable).toBe(false)
    expect(card!.groups).toEqual([expect.objectContaining({ verb: 'change', lines: [expect.objectContaining({ label: 'Laptop 14 inch' })] })])
    const accepted = await desk.accept()
    expect(accepted).toEqual({ kind: 'done', undo: null })
    expect(recordsOfKindIn(desk.store.state.records!, ASSET_RECORDS).refused).toEqual([])
    expect(recordsOfKind(desk, ASSET_RECORDS).find((asset) => asset.name === 'Laptop 14 inch')?.costNet).toBe(151920)
  })

  it('is removed on a card with no Undo that names it', async () => {
    const desk = await unreadableAssetDesk()

    await desk.propose([stepOf(PACK_OPERATIONS, 'remove-unreadable-asset', { row: 1 })])

    expect(desk.cards[0]!.undoable).toBe(false)
    expect(desk.cards[0]!.groups).toEqual([expect.objectContaining({ verb: 'remove', lines: [expect.objectContaining({ label: 'Laptop 14 inch' })] })])
    await desk.accept()
    expect(recordsOfKindIn(desk.store.state.records!, ASSET_RECORDS).refused).toEqual([])
  })

  it('goes alone on its card, so a fix never takes the Undo of other changes with it', async () => {
    const desk = await unreadableAssetDesk()
    const [waiting] = recordsOf(recordsOfKindIn(desk.store.state.records!, LEDGER_RECORDS))

    const answer = await desk.propose([
      { op: 'file-row', input: { row: desk.ref(LEDGER_RECORDS.name, waiting!.id), category: desk.ref(CATEGORY_RECORDS.name, 'office-supplies') } },
      { op: 'fix-unreadable-asset', input: { ...editorRow('fix-unreadable-asset', { cost_net: '1519.20' }), row: 1 } },
    ])

    expect(answer).toMatchObject({ isError: true, text: expect.stringContaining('A change with no Undo goes alone on a card') })
    expect(desk.cards).toEqual([])
  })

  it('is refused by a place past the rows Kuna cannot read, and when it reads every row', async () => {
    const unreadable = await unreadableAssetDesk()
    const readable = await packDesk()

    const past = await unreadable.propose([stepOf(PACK_OPERATIONS, 'remove-unreadable-asset', { row: 2 })])
    const none = await readable.propose([stepOf(PACK_OPERATIONS, 'remove-unreadable-grant', { row: 1 })])

    expect(past).toMatchObject({ isError: true, text: 'row is a whole number from 1 to 1.' })
    expect(none).toMatchObject({ isError: true, text: 'Kuna reads every grant row.' })
  })

  it("leaves an employee's row to the person while Anonymise is on", async () => {
    const desk = await packDesk()
    desk.anonymising = true

    const answer = await desk.propose([stepOf(PACK_OPERATIONS, 'remove-unreadable-employee', { row: 1 })])

    expect(answer).toMatchObject({ isError: true, text: expect.stringContaining('turn Anonymise off') })
  })
})
