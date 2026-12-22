import { describe, expect, it } from 'vitest'
import { mayBecomePaidForYou, paidForYouProblem } from '../src/apps/spending/workbook/domain/paidForYou'
import { SHARED_COST_RECORDS } from '../src/apps/spending/workbook/domain/spendingKinds'
import { onAccounts, paidForYou } from '../src/apps/spending/workbook/domain/transaction'
import { recordIdOf } from '../src/shared/storage/domain/recordId'
import { MOVEMENT_LINK, OTP, paidForYouRow, row, transactionId } from './fixtures/spending'

const LINKED = { link: MOVEMENT_LINK, sharedCost: null }
const UNLINKED = { link: null, sharedCost: null }
const OTHER_MOVEMENT = { link: { ...MOVEMENT_LINK, key: 'movement-2' }, sharedCost: null }
/** A part in the dinner shared with friends, linked to the movement as the rest of the entry. */
const IN_SHARED_COST = { link: MOVEMENT_LINK, sharedCost: recordIdOf(SHARED_COST_RECORDS, 'dinner-with-friends') }

describe('money someone else paid for you', () => {
  it.each([
    ['typed money out with every part linked', {}, [LINKED, LINKED], null],
    ['money in', { amount: paidForYouRow('2026-10-05', 50, 'Food/Groceries').amount }, [LINKED], 'money-in'],
    ['a row a statement brought', { source: 'statement' as const }, [LINKED], 'not-typed'],
    ['a row a receipt made', { source: 'receipt' as const }, [LINKED], 'not-typed'],
    ['a leg of a transfer', { pair: transactionId(2) }, [LINKED], 'transfer-leg'],
    ['a row with an import key', { importKey: 'otp-1' }, [LINKED], 'import-key'],
    ['a part not linked', {}, [LINKED, UNLINKED], 'not-linked'],
    ['parts linked to two records', {}, [LINKED, OTHER_MOVEMENT], 'links-apart'],
    ['the whole entry in a shared cost', {}, [IN_SHARED_COST], 'shared-cost'],
    ['one part of a split entry in a shared cost', {}, [LINKED, IN_SHARED_COST], 'shared-cost'],
  ] as const)('holds only for typed money out, no transfer leg, bank row or shared cost, every part linked to one record: %s', (_case, fields, items, problem) => {
    expect(paidForYouProblem(paidForYouRow('2026-10-05', -50, 'Food/Groceries', fields), items)).toBe(problem)
  })

  it('always holds for a row on one of your accounts, whatever it is', () => {
    expect(paidForYouProblem(row(OTP, '2026-10-05', 50, null, { source: 'statement', importKey: 'otp-1' }), [UNLINKED])).toBeNull()
  })

  it.each([
    ['typed money out linked to nothing', {}, [UNLINKED], true],
    ['money in', { amount: row(OTP, '2026-10-05', 50, null).amount }, [UNLINKED], false],
    ['a row a statement brought', { source: 'statement' as const, importKey: 'otp-1' }, [UNLINKED], false],
    ['a leg of a transfer', { pair: transactionId(2) }, [UNLINKED], false],
    ['a row with a part linked', {}, [UNLINKED, LINKED], false],
    ['a row with a part in a shared cost', {}, [UNLINKED, { ...UNLINKED, sharedCost: IN_SHARED_COST.sharedCost }], false],
  ] as const)('lets an entry on an account become one someone else paid for you only when it would hold once linked: %s', (_case, fields, items, may) => {
    expect(mayBecomePaidForYou(row(OTP, '2026-10-05', -50, 'Food/Groceries', fields), items)).toBe(may)
  })

  it('leaves money someone else paid for you out of the rows on your accounts', () => {
    const onOtp = row(OTP, '2026-10-05', -12, 'Food/Groceries')
    const paid = paidForYouRow('2026-10-05', -50, 'Food/Groceries')

    expect(onAccounts([onOtp, paid])).toEqual([onOtp])
    expect([onOtp, paid].map(paidForYou)).toEqual([false, true])
  })
})
