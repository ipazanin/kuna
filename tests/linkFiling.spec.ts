import { describe, expect, it } from 'vitest'

import { rowLinksOf } from '../src/apps/spending/facts'
import { beyondRecord, linkFiling, linkedEntry } from '../src/apps/spending/links/domain/linkFiling'
import type { MovementTarget } from '../src/apps/spending/links/domain/linkTarget'
import { entryLink } from '../src/apps/spending/overview/presentation/spendingLinks'
import { entryCurrency } from '../src/apps/spending/rates/domain/euroRows'
import { ITEM_RECORDS } from '../src/apps/spending/workbook/domain/spendingKinds'
import { parseCivilDate } from '../src/shared/calendar/civilDate'
import { accountMoneyFromAmount } from '../src/shared/money/accountMoney'
import { EURO } from '../src/shared/money/currencyCode'
import { moneyFromAmount } from '../src/shared/money/money'
import { NO_RATES } from '../src/shared/money/rateBook'
import { recordIdOf } from '../src/shared/storage/domain/recordId'
import { ACCOUNTS, CATEGORIES, MOVEMENT_LINK, OTP, category, paidForYouRow, row, wholeItems } from './fixtures/spending'

const on = (date: string) => parseCivilDate(date)!
const GROCERIES = category('Food/Groceries').id
const EATING_OUT = category('Food/Eating out').id

const REPAID_IN_KIND: MovementTarget = {
  kind: 'movement',
  link: MOVEMENT_LINK,
  loan: { app: 'loans', kind: 'informal-loan', key: 'made-up-loan', due: null },
  loanName: 'To Petra',
  counterparty: 'Petra',
  direction: 'owed-to-you',
  day: on('2026-10-05'),
  movement: 'repaid-in-kind',
  amount: moneyFromAmount(80),
}

/** Petra paid €80 at Konzum for you, €60 of groceries and €20 of a meal there, not yet linked. */
function paidByPetra() {
  const paid = paidForYouRow('2026-10-05', -80, 'Food/Groceries', { payee: 'Konzum' })
  const [whole] = wholeItems([paid])
  const items = [
    { ...whole!, amount: accountMoneyFromAmount(-60), category: GROCERIES, link: null },
    { ...whole!, id: recordIdOf(ITEM_RECORDS, 'made-up-part'), amount: accountMoneyFromAmount(-20), category: EATING_OUT, link: null },
  ]
  return { row: paid, items }
}

describe('linking money someone else paid for you', () => {
  it('files it in kind, so each part keeps its category as spending and every part links to the movement', () => {
    const entry = paidByPetra()
    const place = { currency: EURO, categories: CATEGORIES, receipt: false }

    expect(linkFiling(entry, REPAID_IN_KIND, place)).toEqual({ split: false, why: 'in-kind' })
    const linked = linkedEntry(entry, REPAID_IN_KIND, { ...place, language: 'en', notes: { interest: 'Interest', difference: 'Difference' } })
    expect(linked.added).toEqual([])
    expect(linked.entry.items.map((part) => [part.amount, part.category, part.link])).toEqual([
      [accountMoneyFromAmount(-60), GROCERIES, MOVEMENT_LINK],
      [accountMoneyFromAmount(-20), EATING_OUT, MOVEMENT_LINK],
    ])
  })

  it('still files money out of your own account to a movement whole under Loans to and from people', () => {
    const paid = row(OTP, '2026-10-05', -80, 'Food/Groceries')
    expect(linkFiling({ row: paid, items: wholeItems([paid]) }, { ...REPAID_IN_KIND, direction: 'you-owe' }, { currency: EURO, categories: CATEGORIES, receipt: false })).toEqual({
      split: false,
      why: 'principal',
    })
  })

  it('compares it with the movement in euros, as it has no account', () => {
    const { row: paid } = paidByPetra()
    const currency = entryCurrency(paid, new Map(ACCOUNTS.map((account) => [account.id, account])))

    expect(currency).toBe(EURO)
    expect(beyondRecord(REPAID_IN_KIND, paid, currency)).toEqual(accountMoneyFromAmount(0))
    expect(beyondRecord({ ...REPAID_IN_KIND, amount: moneyFromAmount(50) }, paid, currency)).toEqual(accountMoneyFromAmount(30))
  })

  it('publishes each part with no account, in euros, with its payee and the entry page, so Loans can tell the entry owns the movement', () => {
    const entry = paidByPetra()
    const linked = { ...entry, items: entry.items.map((part) => ({ ...part, link: MOVEMENT_LINK })) }
    const book = { accounts: ACCOUNTS, transactions: [linked.row], items: linked.items, categories: CATEGORIES }

    expect(rowLinksOf(book, NO_RATES).map(({ account, payee, currency, euros, counts, target, to }) => ({ account, payee, currency, euros, counts, target, to }))).toEqual([
      { account: null, payee: 'Konzum', currency: EURO, euros: moneyFromAmount(-60), counts: 'spending', target: MOVEMENT_LINK, to: entryLink(linked.row) },
      { account: null, payee: 'Konzum', currency: EURO, euros: moneyFromAmount(-20), counts: 'spending', target: MOVEMENT_LINK, to: entryLink(linked.row) },
    ])
  })
})
