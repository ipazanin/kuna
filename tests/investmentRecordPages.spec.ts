import { describe, expect, it } from 'vitest'
import type { LocationQuery, RouteLocationRaw } from 'vue-router'

import { accountFigures } from '../src/apps/investments/accounts/domain/accountFigures'
import { portfolioFigures } from '../src/apps/investments/holdings/domain/portfolioFigures'
import { transactionRecords } from '../src/apps/investments/transactions/domain/listedTransactions'
import { heldTransactionPage, holdTransaction, pickedFieldOf, pickForTransaction, takeTransaction } from '../src/apps/investments/transactions/presentation/heldTransaction'
import { newTransactionLink, newTransactionOf, transactionLink, transactionNamed } from '../src/apps/investments/transactions/presentation/transactionPages'
import { textsOf } from '../src/apps/investments/transactions/domain/transactionDraft'
import { BROKER, WORKED_PRICES, WORKED_RATES, WORLD_ETF, account, unitTransfer, workedPortfolio } from './fixtures/investments'
import { civil, euros } from './fixtures/ledger'

const TODAY = civil('2026-10-29')
const OTHER = account('other', 'Other broker')

/** A link's query as the page reads it back from its address. */
function queryOf(link: RouteLocationRaw): LocationQuery {
  if (typeof link === 'string' || !('query' in link) || link.query === undefined) throw new Error('The link names no query.')
  return Object.fromEntries(Object.entries(link.query).map(([key, value]) => [key, String(value)]))
}

describe('an account page', () => {
  it('keeps the value Holdings gives a holding held in the account alone, and values the units of one spread over accounts at the same close', () => {
    const records = { ...workedPortfolio(), accounts: [BROKER, OTHER], transfers: [unitTransfer(BROKER, OTHER, '2026-03-02', WORLD_ETF, '5')] }
    const sources = { book: records, prices: WORKED_PRICES, rates: WORKED_RATES, today: TODAY }
    const figures = portfolioFigures(sources)

    const other = accountFigures(figures, sources, OTHER.id)
    const broker = accountFigures(figures, sources, BROKER.id)

    // 5 units of the world ETF at the close of 125
    expect(other.holdings.map((held) => [held.holding.instrument.id, held.value])).toEqual([[WORLD_ETF.id, euros(625)]])
    expect(other.cash).toEqual([])
    expect(other.value).toBe(euros(625))
    // 10 of its 15 units stay with the broker
    expect(broker.holdings.find((held) => held.holding.instrument.id === WORLD_ETF.id)?.value).toBe(euros(1250))
    expect(broker.partial).toBe(false)
  })
})

describe('a transaction page', () => {
  it('names a record by its kind and bare key, and finds no record of another kind under the same key', () => {
    const records = transactionRecords(workedPortfolio())
    const sale = records.find((entry) => entry.kind === 'trade' && entry.record.side === 'sell')!
    const query = queryOf(transactionLink(sale))

    expect(transactionNamed(records, query)).toBe(sale)
    expect(transactionNamed(records, { income: query['trade']! })).toBeNull()
    expect(transactionNamed(records, {})).toBeNull()
  })

  it('starts a new record as its link asks, as a buy of something held when marked so, and as the row an import books', () => {
    expect(newTransactionOf(queryOf(newTransactionLink({ happened: 'sell', instrument: WORLD_ETF })))).toEqual({ happened: 'sell', instrument: WORLD_ETF.id, alreadyHeld: false, booking: null })
    expect(newTransactionOf(queryOf(newTransactionLink({ alreadyHeld: true })))).toEqual({ happened: undefined, instrument: null, alreadyHeld: true, booking: null })
    expect(newTransactionOf(queryOf(newTransactionLink({ booking: 'report-row-7' }))).booking).toBe('report-row-7')
    expect(newTransactionOf({ happened: 'gift' }).happened).toBeUndefined()
  })
})

describe('a transaction held while a holding or an account is added for it', () => {
  it('comes back once to its own page with the new record in the field it was added for', () => {
    const texts = textsOf(null, { happened: 'buy', instrument: null, today: TODAY }, workedPortfolio())
    holdTransaction({ page: '/investments/transaction/new?happened=buy', texts: { ...texts, quantity: '3' }, rateTyped: false, key: 'key', opened: 'opened' })

    expect(heldTransactionPage()).toBe('/investments/transaction/new?happened=buy')
    expect(pickedFieldOf({ for: 'received' })).toBe('received')
    expect(pickedFieldOf({ for: 'note' })).toBeNull()

    pickForTransaction('instrument', WORLD_ETF.id)

    expect(takeTransaction('/investments/transaction/new')).toBeNull()
    const kept = takeTransaction('/investments/transaction/new?happened=buy')
    expect(kept?.texts.instrument).toBe(WORLD_ETF.id)
    expect(kept?.texts.quantity).toBe('3')
    expect(takeTransaction('/investments/transaction/new?happened=buy')).toBeNull()
  })
})
