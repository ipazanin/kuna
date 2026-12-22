// @vitest-environment jsdom
import { nextTick, shallowReactive } from 'vue'
import { describe, expect, it } from 'vitest'

import { transactionRecords } from '../src/apps/investments/transactions/domain/listedTransactions'
import type { TransactionRecord } from '../src/apps/investments/transactions/domain/listedTransactions'
import { comparedTransactionFields, transactionFieldsOf } from '../src/apps/investments/transactions/presentation/transactionFormFields'
import type { InvestmentBook } from '../src/apps/investments/workbook/domain/investmentBook'
import { useEditPageForm } from '../src/shared/ui/useEditPageForm'
import { WORKED_RATES, workedPortfolio } from './fixtures/investments'

interface Books {
  workbook: { book: InvestmentBook } | null
  status: string
}

const firstTrade = (book: InvestmentBook): TransactionRecord => transactionRecords(book).find((entry) => entry.kind === 'trade')!

/** A trade's edit page wired as the transaction page wires it, on books a test can sync. */
function tradePageOn(book: InvestmentBook) {
  const state = shallowReactive<Books>({ workbook: { book }, status: 'ready' })
  const id = firstTrade(book).record.id
  const page = useEditPageForm({
    books: state,
    address: [],
    adding: () => false,
    named: () => transactionRecords(state.workbook!.book).find((entry) => entry.record.id === id) ?? null,
    fill: (shown) => transactionFieldsOf({ editing: shown }, state.workbook!.book, WORKED_RATES),
    compared: comparedTransactionFields,
  })
  return { state, page }
}

/** The book with its first trade's note changed, as a sync from another device brings it. */
function withTradeNote(book: InvestmentBook, note: string): InvestmentBook {
  const trade = firstTrade(book)
  return { ...book, trades: book.trades.map((held) => (held.id === trade.record.id ? { ...held, note } : held)) }
}

/** A new buy's page, whose rate follows the ECB's. */
function newBuyPageOn(book: InvestmentBook) {
  const state = shallowReactive<Books>({ workbook: { book }, status: 'ready' })
  const page = useEditPageForm({
    books: state,
    address: [],
    adding: () => true,
    named: () => null,
    fill: () => transactionFieldsOf({ editing: null, start: { happened: 'buy' } }, state.workbook!.book, WORKED_RATES),
    compared: comparedTransactionFields,
  })
  return { state, page }
}

describe("a transaction's edit page", () => {
  it('fills again from the synced record when nothing was typed, so a save never writes the old fields back over it', async () => {
    const book = workedPortfolio()
    const { state, page } = tradePageOn(book)

    state.workbook = { book: withTradeNote(book, 'Bought on the dip') }
    await nextTick()

    expect(page.form.value?.texts.note).toBe('Bought on the dip')
    expect(page.changed.value).toBe(false)
  })

  it('keeps a rate the person typed through a sync that changes the record, and counts it as a change', async () => {
    const book = workedPortfolio()
    const { state, page } = tradePageOn(book)

    page.form.value!.texts.rate = '1.2345'
    page.form.value!.rateTyped = true
    state.workbook = { book: withTradeNote(book, 'Bought on the dip') }
    await nextTick()

    expect(page.form.value?.texts.rate).toBe('1.2345')
    expect(page.changed.value).toBe(true)
  })

  it("counts the ECB's rate arriving on a new record as no change, and a rate typed over it as one", () => {
    const { page } = newBuyPageOn(workedPortfolio())
    const form = page.form.value!

    form.texts.rate = '1.0842'
    expect(page.changed.value).toBe(false)

    form.texts.rate = '1.09'
    form.rateTyped = true
    expect(page.changed.value).toBe(true)
  })
})
