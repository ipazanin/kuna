import { describe, expect, it } from 'vitest'
import { mayLinkTo, paidForYouKind, paidForYouMovement } from '../src/apps/spending/links/domain/linkTarget'
import type { LinkTarget, LoanDirection, MovementKind } from '../src/apps/spending/links/domain/linkTarget'
import { parseCivilDate } from '../src/shared/calendar/civilDate'
import { accountMoneyFromAmount } from '../src/shared/money/accountMoney'
import { EURO } from '../src/shared/money/currencyCode'
import { moneyFromAmount } from '../src/shared/money/money'
import { REVOLUT_USD } from './fixtures/spending'

const on = (date: string) => parseCivilDate(date)!
const DAY = '2026-11-20'
const EUROS = { currency: EURO, iban: '' }
const LOAN_LINK = { app: 'loans', kind: 'informal-loan', key: 'made-up-loan', due: null }

function movement(direction: LoanDirection, kind: MovementKind): LinkTarget {
  return {
    kind: 'movement',
    link: { app: 'loans', kind: 'movement', key: 'made-up-movement', due: null },
    loan: LOAN_LINK,
    loanName: 'Made-up loan',
    counterparty: 'Petra',
    direction,
    day: on(DAY),
    movement: kind,
    amount: moneyFromAmount(50),
  }
}

const INSTALMENT: LinkTarget = {
  kind: 'instalment',
  interim: false,
  link: { app: 'loans', kind: 'bank-loan', key: 'made-up-bank-loan', due: on(DAY) },
  loanName: 'Home loan',
  lender: 'Made-up Bank',
  number: 3,
  count: 120,
  due: on(DAY),
  youPay: moneyFromAmount(650),
  interest: moneyFromAmount(250),
  principal: moneyFromAmount(400),
}
const EXTRA_PAYMENT: LinkTarget = { kind: 'extra-payment', link: { app: 'loans', kind: 'extra-payment', key: 'e', due: null }, loanName: 'Home loan', day: on(DAY), amount: moneyFromAmount(2000) }
const ADVANCE: LinkTarget = {
  kind: 'owner-advance',
  link: { app: 'company', kind: 'hr-doo.owner-advance', key: 'a', due: null },
  day: on(DAY),
  amount: moneyFromAmount(50),
  description: 'Printer paper',
  categoryName: 'Office supplies',
}
const ASSET: LinkTarget = { kind: 'asset', link: { app: 'assets', kind: 'asset', key: 'c', due: null }, name: 'Family car', assetKind: 'car', bought: null }
const INFORMAL: LinkTarget = { kind: 'informal-loan', link: LOAN_LINK, name: 'Made-up loan', counterparty: 'Petra', direction: 'owed-to-you' }

const mayLink = (amount: number, target: LinkTarget, account: typeof EUROS | null = EUROS) => mayLinkTo({ date: on(DAY), amount: accountMoneyFromAmount(amount) }, account, target)

describe('which records an entry may link to', () => {
  it.each([
    ['owed-to-you', -50, 'borrowed', true],
    ['owed-to-you', -50, 'borrowed-in-kind', true],
    ['owed-to-you', -50, 'repaid', false],
    ['owed-to-you', -50, 'repaid-in-kind', false],
    ['owed-to-you', -50, 'forgiven', false],
    ['owed-to-you', 50, 'borrowed', false],
    ['owed-to-you', 50, 'borrowed-in-kind', false],
    ['owed-to-you', 50, 'repaid', true],
    ['owed-to-you', 50, 'repaid-in-kind', false],
    ['owed-to-you', 50, 'forgiven', false],
    ['you-owe', -50, 'borrowed', false],
    ['you-owe', -50, 'borrowed-in-kind', false],
    ['you-owe', -50, 'repaid', true],
    ['you-owe', -50, 'repaid-in-kind', true],
    ['you-owe', -50, 'forgiven', false],
    ['you-owe', 50, 'borrowed', true],
    ['you-owe', 50, 'borrowed-in-kind', false],
    ['you-owe', 50, 'repaid', false],
    ['you-owe', 50, 'repaid-in-kind', false],
    ['you-owe', 50, 'forgiven', false],
  ] as const)('on a loan that runs %s, an entry of %d may be a %s movement: %s', (direction, amount, kind, allowed) => {
    expect(mayLink(amount, movement(direction, kind))).toBe(allowed)
  })

  it.each([
    ['an instalment', -650, 'EUR', true, INSTALMENT],
    ['an instalment', 650, 'EUR', false, INSTALMENT],
    ['an extra payment', -2000, 'EUR', true, EXTRA_PAYMENT],
    ['an extra payment', -2000, 'USD', false, EXTRA_PAYMENT],
    ['an extra payment', 2000, 'EUR', false, EXTRA_PAYMENT],
    ['a cost paid for the company', -50, 'EUR', true, ADVANCE],
    ['a cost paid for the company', 50, 'EUR', false, ADVANCE],
    ['an asset with no use', -50, 'EUR', true, ASSET],
    ['an asset with no use', 50, 'EUR', true, ASSET],
    ['an asset bought', -50, 'EUR', true, { ...ASSET, use: 'bought' }],
    ['an asset bought', 50, 'EUR', false, { ...ASSET, use: 'bought' }],
    ['an asset cost', 50, 'EUR', false, { ...ASSET, use: 'cost' }],
    ['an asset income', -50, 'EUR', false, { ...ASSET, use: 'income' }],
    ['an asset income', 50, 'EUR', true, { ...ASSET, use: 'income' }],
    ['an informal loan as a whole', -50, 'EUR', false, INFORMAL],
    ['an informal loan as a whole', 50, 'EUR', false, INFORMAL],
  ] as const)('%s from an entry of %d on an account in %s may link: %s', (_name, amount, currency, allowed, target) => {
    expect(mayLink(amount, target, currency === 'EUR' ? EUROS : REVOLUT_USD)).toBe(allowed)
  })

  it.each([
    ['owed-to-you', -50, 'repaid-in-kind', true],
    ['owed-to-you', -50, 'borrowed-in-kind', false],
    ['owed-to-you', -50, 'repaid', false],
    ['owed-to-you', -50, 'borrowed', false],
    ['owed-to-you', 50, 'repaid-in-kind', false],
    ['you-owe', -50, 'borrowed-in-kind', true],
    ['you-owe', -50, 'repaid-in-kind', false],
    ['you-owe', -50, 'repaid', false],
    ['you-owe', -50, 'forgiven', false],
    ['you-owe', 50, 'borrowed-in-kind', false],
  ] as const)('on a loan that runs %s, an entry of %d someone else paid for you may be a %s movement: %s', (direction, amount, kind, allowed) => {
    expect(mayLink(amount, movement(direction, kind), null)).toBe(allowed)
  })

  it.each([
    ['an instalment', INSTALMENT],
    ['an extra payment', EXTRA_PAYMENT],
    ['a cost paid for the company', ADVANCE],
    ['an asset', ASSET],
    ['an asset bought', { ...ASSET, use: 'bought' as const }],
    ['an informal loan as a whole', INFORMAL],
  ])('an entry someone else paid for you never links to %s', (_name, target) => {
    expect(mayLink(-50, target, null)).toBe(false)
  })

  it('gives the in-kind movement the loan with the person who paid takes, for all of the entry in euros on its day', () => {
    expect(paidForYouKind('owed-to-you')).toBe('repaid-in-kind')
    expect(paidForYouKind('you-owe')).toBe('borrowed-in-kind')
    expect(paidForYouMovement({ date: on(DAY), amount: accountMoneyFromAmount(-45.3) }, 'owed-to-you')).toEqual({ day: on(DAY), kind: 'repaid-in-kind', amount: moneyFromAmount(45.3) })
  })
})
