import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'

import { LOANS_OPERATIONS } from '../src/apps/loans/assistant/operations/loansOperations'
import { words } from '../src/apps/loans/assistant/words'
import { entriesOf, movementEntriesFrom, owningEntry, owningEntryAmong, readMovementEntriesThrough } from '../src/apps/loans/informalLoans/application/movementEntries'
import type { MovementEntry } from '../src/apps/loans/informalLoans/application/movementEntries'
import { MOVEMENT_RECORDS } from '../src/apps/loans/workbook/domain/loanKinds'
import type { PublishedRowLink } from '../src/shared/app/rowLinks'
import { accountMoneyOfEuros } from '../src/shared/money/accountMoney'
import { EURO } from '../src/shared/money/currencyCode'
import { recordIdOf } from '../src/shared/storage/domain/recordId'
import { civil, euros } from './fixtures/ledger'
import { EXAMPLE_RECORDS, loansDesk } from './fixtures/loansDesk'
import { forgetCaches } from './fixtures/writeBack'
import { stepOf } from './fixtures/operationSteps'
import { exampleInput } from './fixtures/exampleInput'

const MOVEMENT_KEY = 'movement-2026-04-01-repaid'
const PAGE = { path: '/spending/entry', query: { entry: 'row' } }

function linked(overrides: Partial<PublishedRowLink> = {}): PublishedRowLink {
  return {
    row: 'row',
    item: 'row',
    account: null,
    payee: 'Konzum',
    day: civil('2026-04-01'),
    amount: accountMoneyOfEuros(euros(-500)),
    currency: EURO,
    euros: euros(-500),
    counts: 'spending',
    target: { app: 'loans', kind: MOVEMENT_RECORDS.name, key: MOVEMENT_KEY, due: null },
    to: PAGE,
    ...overrides,
  }
}

const OWNED: MovementEntry = { movement: recordIdOf(MOVEMENT_RECORDS, MOVEMENT_KEY), row: 'row', payee: 'Konzum', to: PAGE, ownsMovement: true }

describe('the entries Loans reads as linked to its movements', () => {
  it('takes one entry per row and movement, though each part of a split entry is linked on its own, and leaves out other targets', () => {
    const entries = movementEntriesFrom(
      [
        {
          app: 'spending',
          links: [
            linked({ item: 'part-1' }),
            linked({ item: 'part-2' }),
            linked({ row: 'other', account: 'account', payee: 'Marko' }),
            linked({ target: { app: 'loans', kind: 'bank-loan', key: MOVEMENT_KEY, due: civil('2026-04-05') } }),
            linked({ target: { app: 'assets', kind: MOVEMENT_RECORDS.name, key: MOVEMENT_KEY, due: null } }),
          ],
        },
        { app: 'company', links: null },
      ],
      'loans',
    )

    expect(entries).toEqual([OWNED, { ...OWNED, row: 'other', payee: 'Marko', ownsMovement: false }])
  })

  it('lets an entry with no account own its movement, and one on an account only name it', () => {
    const onAccount = movementEntriesFrom([{ app: 'spending', links: [linked({ account: 'account' })] }], 'loans')

    expect(owningEntry([OWNED], { id: OWNED.movement })).toEqual(OWNED)
    expect(owningEntry(onAccount, { id: OWNED.movement })).toBeNull()
    expect(entriesOf(onAccount, { id: OWNED.movement })).toHaveLength(1)
    expect(owningEntryAmong([OWNED], [{ id: recordIdOf(MOVEMENT_RECORDS, 'another') }, { id: OWNED.movement }])).toEqual(OWNED)
  })

  it('owns nothing while an app that links failed to open, so Loans keeps its own edits', () => {
    const entries = movementEntriesFrom([{ app: 'spending', links: 'failed' }], 'loans')

    expect(entries).toBe('unchecked')
    expect(owningEntry(entries, { id: OWNED.movement })).toBeNull()
    expect(entriesOf(entries, { id: OWNED.movement })).toEqual([])
  })
})

describe('the chat on a movement someone else paid for you', () => {
  const used = new Set<string>()
  afterEach(async () => {
    readMovementEntriesThrough(() => [])
    await forgetCaches(used)
  })

  it('refuses to change its date, amount or kind, or to delete it or its loan, naming the entry in Spending', async () => {
    readMovementEntriesThrough(() => [OWNED])
    const desk = await loansDesk(used)
    const movement = desk.ref('movement', EXAMPLE_RECORDS['movement']!)
    const loan = desk.ref('informal-loan', EXAMPLE_RECORDS['informal-loan']!)

    for (const step of [
      stepOf(LOANS_OPERATIONS, 'change-movement', { movement, date: null, kind: null, amount: 250, note: null }),
      stepOf(LOANS_OPERATIONS, 'change-movement', { movement, date: '2026-04-02', kind: null, amount: null, note: null }),
      stepOf(LOANS_OPERATIONS, 'change-movement', { movement, date: null, kind: 'forgiven', amount: null, note: null }),
      stepOf(LOANS_OPERATIONS, 'delete-movement', { movement }),
    ]) {
      const answer = await desk.propose([step])
      expect(answer.isError).toBe(true)
      expect(answer.text).toContain(words.refusals.movementOfEntry('Konzum'))
    }
    const loanAnswer = await desk.propose([stepOf(LOANS_OPERATIONS, 'delete-informal-loan', { loan })])
    expect(loanAnswer.isError).toBe(true)
    expect(loanAnswer.text).toContain(words.refusals.loanWithEntry('Konzum'))
  })

  it('refuses to turn round who owes on its loan, and takes it once no movement of the loan is one someone else paid for you', async () => {
    readMovementEntriesThrough(() => [OWNED])
    const desk = await loansDesk(used)
    const loan = desk.ref('informal-loan', EXAMPLE_RECORDS['informal-loan']!)
    const change = LOANS_OPERATIONS.find((operation) => operation.name === 'change-informal-loan')!
    const turned = { op: change.name, input: { ...exampleInput(change, desk, EXAMPLE_RECORDS), loan, direction: 'owed-to-you' } }

    const refused = await desk.propose([turned])
    expect(refused.isError).toBe(true)
    expect(refused.text).toContain(words.refusals.directionWithEntry('Konzum'))
    expect((await desk.propose([{ ...turned, input: { ...turned.input, direction: null } }])).isError).toBe(false)
    readMovementEntriesThrough(() => [{ ...OWNED, ownsMovement: false }])
    expect((await desk.propose([turned])).isError).toBe(false)
  })

  it('still takes a new note, and every change once the entry is on an account', async () => {
    readMovementEntriesThrough(() => [OWNED])
    const desk = await loansDesk(used)
    const movement = desk.ref('movement', EXAMPLE_RECORDS['movement']!)

    expect((await desk.propose([stepOf(LOANS_OPERATIONS, 'change-movement', { movement, date: null, kind: null, amount: null, note: 'Groceries' })])).isError).toBe(false)
    readMovementEntriesThrough(() => [{ ...OWNED, ownsMovement: false }])
    expect((await desk.propose([stepOf(LOANS_OPERATIONS, 'delete-movement', { movement })])).isError).toBe(false)
  })
})
