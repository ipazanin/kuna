import { describe, expect, it } from 'vitest'

import { entryFacts } from '../src/apps/spending/entries/presentation/entryFacts'
import { entryPlaceOf } from '../src/apps/spending/entries/presentation/entryPlace'
import type { ShownApp, ShownTarget } from '../src/apps/spending/links/application/linkTargets'
import type { InformalLoanTarget, MovementTarget } from '../src/apps/spending/links/domain/linkTarget'
import { euroRows } from '../src/apps/spending/rates/domain/euroRows'
import { parseCivilDate } from '../src/shared/calendar/civilDate'
import { moneyFromAmount } from '../src/shared/money/money'
import { NO_RATES } from '../src/shared/money/rateBook'
import { MOVEMENT_LINK, OTP, paidForYouRow, row, spendingBook } from './fixtures/spending'

/** The loan to Petra in Loans, which Paid by opens. */
const LOAN: ShownTarget & InformalLoanTarget = {
  kind: 'informal-loan',
  link: { app: 'loans', kind: 'informal-loan', key: 'loan-petra', due: null },
  name: 'To Petra',
  counterparty: 'Petra',
  direction: 'owed-to-you',
  to: { path: '/loans/informal-loan', query: { loan: 'loan-petra' } },
}

/** Petra's repaid-in-kind movement in Loans, which the entry she paid for you links to. */
const MOVEMENT: ShownTarget & MovementTarget = {
  kind: 'movement',
  link: MOVEMENT_LINK,
  loan: LOAN.link,
  loanName: 'To Petra',
  counterparty: 'Petra',
  direction: 'owed-to-you',
  day: parseCivilDate('2026-10-05')!,
  movement: 'repaid-in-kind',
  amount: moneyFromAmount(50),
  to: { path: '/loans/informal-loan/movement', query: { movement: 'movement-1' } },
}
const SHOWN: readonly ShownApp[] = [{ app: 'loans', source: 'loans', targets: [LOAN, MOVEMENT] }]
const OPENING: readonly ShownApp[] = [{ app: 'loans', source: 'loans', targets: 'opening' }]

const PAID = paidForYouRow('2026-10-05', -50, 'Food/Groceries', { payee: 'Konzum' })
const ON_OTP = row(OTP, '2026-10-06', -20, 'Food/Groceries', { payee: 'Pekara' })
const BOOK = spendingBook([PAID, ON_OTP])
const [paidRow, otpRow] = euroRows(BOOK, NO_RATES)

describe('where an entry sat, as lists and its page name it', () => {
  it('names the account of an entry on one, and who paid with their loan in Loans for one someone else paid for you', () => {
    expect(entryPlaceOf(otpRow!, SHOWN)).toEqual({ text: OTP.name, paidBy: null })
    expect(entryPlaceOf(paidRow!, SHOWN)).toEqual({ text: 'Paid by Petra', paidBy: { person: 'Petra', to: LOAN.to } })
  })

  it('says Someone else paid while Loans does not show the movement', () => {
    expect(entryPlaceOf(paidRow!, OPENING)).toEqual({ text: 'Someone else paid', paidBy: null })
  })

  it("lists Paid by on the entry's page in place of the account, opening the loan in Loans", () => {
    const facts = entryFacts(BOOK, paidRow!, entryPlaceOf(paidRow!, SHOWN))

    expect(facts.find((fact) => fact.label === 'Account')).toBeUndefined()
    expect(facts.find((fact) => fact.label === 'Paid by')).toMatchObject({ value: 'Petra', links: [{ text: 'Petra', to: LOAN.to }] })
  })
})
