import { describe, expect, it } from 'vitest'
import { paidForYouProblem } from '../src/apps/spending/workbook/domain/paidForYou'
import { onAccounts, paidForYou } from '../src/apps/spending/workbook/domain/transaction'
import { MOVEMENT_LINK, OTP, paidForYouRow, row, transactionId } from './fixtures/spending'

const LINKED = { link: MOVEMENT_LINK }
const UNLINKED = { link: null }

describe('money someone else paid for you', () => {
  it.each([
    ['typed money out with every part linked', {}, [LINKED, LINKED], null],
    ['money in', { amount: paidForYouRow('2026-10-05', 50, 'Food/Groceries').amount }, [LINKED], 'money-in'],
    ['a row a statement brought', { source: 'statement' as const }, [LINKED], 'not-typed'],
    ['a row a receipt made', { source: 'receipt' as const }, [LINKED], 'not-typed'],
    ['a leg of a transfer', { pair: transactionId(2) }, [LINKED], 'transfer-leg'],
    ['a row with an import key', { importKey: 'otp-1' }, [LINKED], 'import-key'],
    ['a part not linked', {}, [LINKED, UNLINKED], 'not-linked'],
  ] as const)('holds only for typed money out, no transfer leg or bank row, every part linked: %s', (_case, fields, items, problem) => {
    expect(paidForYouProblem(paidForYouRow('2026-10-05', -50, 'Food/Groceries', fields), items)).toBe(problem)
  })

  it('always holds for a row on one of your accounts, whatever it is', () => {
    expect(paidForYouProblem(row(OTP, '2026-10-05', 50, null, { source: 'statement', importKey: 'otp-1' }), [UNLINKED])).toBeNull()
  })

  it('leaves money someone else paid for you out of the rows on your accounts', () => {
    const onOtp = row(OTP, '2026-10-05', -12, 'Food/Groceries')
    const paid = paidForYouRow('2026-10-05', -50, 'Food/Groceries')

    expect(onAccounts([onOtp, paid])).toEqual([onOtp])
    expect([onOtp, paid].map(paidForYou)).toEqual([false, true])
  })
})
