import { describe, expect, it } from 'vitest'

import { accountFigures } from '../src/apps/investments/accounts/domain/accountFigures'
import { portfolioFigures } from '../src/apps/investments/holdings/domain/portfolioFigures'
import { transactionRecords } from '../src/apps/investments/transactions/domain/listedTransactions'
import { PICKED_FIELDS, pickedIntoTransaction } from '../src/apps/investments/transactions/presentation/newRecordPages'
import type { TransactionFormFields } from '../src/apps/investments/transactions/presentation/transactionFormFields'
import { newTransactionLink, newTransactionOf, transactionLink, transactionNamed } from '../src/apps/investments/transactions/presentation/transactionPages'
import { textsOf } from '../src/apps/investments/transactions/domain/transactionDraft'
import { holdPage, pickedFieldOf, pickForHeldPage, takeHeldPage } from '../src/shared/ui/heldPage'
import { BROKER, WORKED_PRICES, WORKED_RATES, WORLD_ETF, account, unitTransfer, workedPortfolio } from './fixtures/investments'
import { civil, euros } from './fixtures/ledger'
import { queryOf } from './fixtures/routeLinks'

const TODAY = civil('2026-10-29')
const OTHER = account('other', 'Other broker')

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
    const opened = { texts, rateTyped: false, key: 'key' }
    holdPage({
      page: '/investments/transaction/new?happened=buy',
      label: 'Back to the transaction',
      form: { ...opened, texts: { ...texts, quantity: '3' } },
      opened,
      fields: PICKED_FIELDS,
      picked: pickedIntoTransaction,
    })

    expect(pickedFieldOf({ for: 'received' }, PICKED_FIELDS)).toBe('received')
    expect(pickedFieldOf({ for: 'note' }, PICKED_FIELDS)).toBeNull()

    pickForHeldPage('instrument', WORLD_ETF.id)

    expect(takeHeldPage('/investments/transaction/new')).toBeNull()
    const kept = takeHeldPage<TransactionFormFields>('/investments/transaction/new?happened=buy')
    expect(kept?.form.texts.instrument).toBe(WORLD_ETF.id)
    expect(kept?.form.texts.quantity).toBe('3')
    expect(takeHeldPage('/investments/transaction/new?happened=buy')).toBeNull()
  })
})
