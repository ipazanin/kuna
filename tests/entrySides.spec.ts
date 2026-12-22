// @vitest-environment jsdom
import { ref } from 'vue'
import { describe, expect, it } from 'vitest'

import { amountChangeOn, choosableAccounts, legsOf, rowOnFromOf, rowOnToOf } from '../src/apps/spending/entries/application/entrySides'
import { splitOfItems } from '../src/apps/spending/entries/presentation/useEntrySplit'
import { useLabelsAndEvents } from '../src/apps/spending/entries/presentation/useLabelsAndEvents'
import type { PartKey } from '../src/apps/spending/entries/presentation/useLabelsAndEvents'
import { BY_DAYS, OUT_OF_EVENTS } from '../src/apps/spending/workbook/domain/event'
import type { EventChoice } from '../src/apps/spending/workbook/domain/event'
import type { StoredRow } from '../src/apps/spending/workbook/domain/transaction'
import type { TransactionItem } from '../src/apps/spending/workbook/domain/transactionItem'
import { accountMoneyFromAmount } from '../src/shared/money/accountMoney'
import type { ReadRecord } from '../src/shared/storage/domain/recordsRead'
import type { RecordId } from '../src/shared/storage/domain/recordId'
import { ACCOUNTS_BY_HAND, CASH, OTP, REVOLUT_EUR, account, paidForYouRow, row, wholeItems } from './fixtures/spending'
import { civil } from './fixtures/ledger'

const read = (rows: readonly StoredRow[]): { transactions: { records: ReadRecord<StoredRow>[]; refused: [] } } => ({
  transactions: { records: rows.map((held) => ({ record: held, id: held.id, label: [], fields: {} })), refused: [] },
})

describe("the sides of an entry's edit page", () => {
  const out = row(OTP, '2026-10-12', -40, null)
  const into = row(REVOLUT_EUR, '2026-10-12', 40, null)
  const pairedOut = { ...out, pair: into.id }
  const pairedIn = { ...into, pair: out.id }

  it("finds a transfer's legs with money out first, whichever leg the page opened, and none for a plain entry", () => {
    const records = read([pairedOut, pairedIn])

    expect(legsOf(records, pairedIn)).toEqual([pairedOut, pairedIn])
    expect(legsOf(records, pairedOut)).toEqual([pairedOut, pairedIn])
    expect(legsOf(read([out]), out)).toBeNull()
  })

  it('puts money in on the To side once it is typed as a transfer, and keeps it on the From side otherwise', () => {
    expect(rowOnFromOf(into, null, false)).toBe(into)
    expect(rowOnToOf(into, null, false)).toBeNull()
    expect(rowOnFromOf(into, null, true)).toBeNull()
    expect(rowOnToOf(into, null, true)).toBe(into)
    expect(rowOnFromOf(null, null, false)).toBeNull()
  })

  it('lets the amount change over the whole for a new entry or one on an account that is gone, and part by part on a split typed by hand', () => {
    const coffee = row(CASH, '2026-10-12', -10, 'Food/Eating out')
    const [whole] = wholeItems([coffee])
    const halves = [
      { ...whole!, id: 'half-one' as RecordId, amount: accountMoneyFromAmount(-5) },
      { ...whole!, id: 'half-two' as RecordId, amount: accountMoneyFromAmount(-5) },
    ]

    expect(amountChangeOn(null, ACCOUNTS_BY_HAND, [])).toBe('whole')
    expect(amountChangeOn(coffee, [], [whole!])).toBe('whole')
    expect(amountChangeOn(coffee, ACCOUNTS_BY_HAND, [whole!])).toBe('whole')
    expect(amountChangeOn(coffee, ACCOUNTS_BY_HAND, halves)).toBe('parts')
  })

  it("follows the same rule on money someone else paid for you, whose receipt's lines keep their amounts", () => {
    const ferry = paidForYouRow('2026-10-05', -500, 'Travel/Travel tickets and car hire')
    const [whole] = wholeItems([ferry])
    const halves = [
      { ...whole!, id: 'half-one' as RecordId, amount: accountMoneyFromAmount(-250) },
      { ...whole!, id: 'half-two' as RecordId, amount: accountMoneyFromAmount(-250) },
    ]
    const receiptLines = halves.map((half) => ({ ...half, receipt: 'receipt-1' as RecordId }))

    expect([[whole!], halves, receiptLines].map((items) => amountChangeOn(ferry, ACCOUNTS_BY_HAND, items))).toEqual(['whole', 'parts', 'fixed'])
  })

  it('offers the open accounts that take typed rows on the day, and a closed one the entry is already on', () => {
    const closed = account(9, { ...CASH, name: 'Old cash', closed: true })
    const accounts = [...ACCOUNTS_BY_HAND, closed]
    const onClosed = row(closed, '2026-10-12', -5, null)

    expect(choosableAccounts(accounts, civil('2026-10-12'), null, null)).not.toContain(closed)
    expect(choosableAccounts(accounts, civil('2026-10-12'), onClosed, null)).toContain(closed)
  })
})

describe('the parts of an entry split already, as its split starts', () => {
  it('starts each part at its item, the last taking the rest unless the amount follows the parts, with its payee, labels and event', () => {
    const coffee = row(CASH, '2026-10-12', -10, 'Food/Eating out')
    const [whole] = wholeItems([coffee])
    const label = 'label-1' as RecordId
    const items: TransactionItem[] = [
      { ...whole!, id: 'part-one' as RecordId, amount: accountMoneyFromAmount(-5), payee: 'Ana', labels: [label] },
      { ...whole!, id: 'part-two' as RecordId, amount: accountMoneyFromAmount(-5), event: OUT_OF_EVENTS },
    ]

    const split = splitOfItems(items, false)
    const following = splitOfItems(items, true)

    expect(split.parts.map((part) => [part.amount, part.rest, part.held])).toEqual([
      ['5.00', false, 'part-one'],
      ['', true, 'part-two'],
    ])
    expect(following.parts.map((part) => part.rest)).toEqual([false, false])
    expect(split.parts.map((part) => split.payees[part.id])).toEqual(['Ana', ''])
    expect(split.opened.map(({ labels, event }) => [labels, event])).toEqual([
      [[label], whole!.event],
      [whole!.labels, OUT_OF_EVENTS],
    ])
  })
})

describe("the labels and events of an entry's parts", () => {
  it('keeps the choices in the state the page hands it, and in refs of its own without one', () => {
    const partLabels = ref<Readonly<Record<PartKey, readonly RecordId[]>>>({})
    const partEvents = ref<Record<PartKey, EventChoice>>({})
    const held = useLabelsAndEvents(() => null, { partLabels, partEvents })
    const own = useLabelsAndEvents(() => null)

    held.addParts([{ part: 'part-one', labels: ['label-1' as RecordId], event: BY_DAYS }])
    held.eventPart('part-one', OUT_OF_EVENTS)
    own.addParts([{ part: 'part-two', labels: [], event: BY_DAYS }])

    expect(partLabels.value).toEqual({ 'part-one': ['label-1'] })
    expect(partEvents.value).toEqual({ 'part-one': OUT_OF_EVENTS })
    expect(own.partEvents.value).toEqual({ 'part-two': BY_DAYS })
  })
})
