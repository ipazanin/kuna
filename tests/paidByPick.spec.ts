import 'fake-indexeddb/auto'
import { ref } from 'vue'
import { describe, expect, it, vi } from 'vitest'

import { usePaidForYou } from '../src/apps/spending/entries/presentation/usePaidForYou'
import { readLoanTargetsThrough } from '../src/apps/spending/links/application/loanRecords'
import { rowLinkText } from '../src/apps/spending/workbook/domain/rowLink'
import { SOMEONE_ELSE_PAID } from '../src/apps/spending/workbook/domain/transaction'
import type { PublishedInformalLoan } from '../src/shared/app/loanTargets'
import { parseCivilDate } from '../src/shared/calendar/civilDate'
import { moneyFromAmount } from '../src/shared/money/money'
import { MOVEMENT_LINK, paidForYouRow, wholeItems } from './fixtures/spending'

vi.mock('@nuxt/ui/composables/useToast', () => ({ useToast: () => ({ add: () => undefined }) }))

/** Petra's loan, which the saved entry's movement is on, and Marko's, another one Paid by offers. */
const PETRA: PublishedInformalLoan = {
  key: 'loan-petra',
  name: 'To Petra',
  counterparty: 'Petra',
  direction: 'owed-to-you',
  movements: [{ day: parseCivilDate('2026-10-05')!, kind: 'repaid-in-kind', amount: moneyFromAmount(50), note: '', link: MOVEMENT_LINK, to: { path: '/loans/informal-loan/movement' } }],
  link: { app: 'loans', kind: 'informal-loan', key: 'loan-petra', due: null },
  to: { path: '/loans' },
}
const MARKO: PublishedInformalLoan = { ...PETRA, key: 'loan-marko', name: 'From Marko', counterparty: 'Marko', movements: [], link: { ...PETRA.link, key: 'loan-marko' } }

readLoanTargetsThrough(() => [{ app: 'loans', targets: { instalments: [], extraPayments: [], informalLoans: [PETRA, MARKO] }, newInformalLoan: null }])

const PAID = paidForYouRow('2026-10-05', -50, 'Food/Groceries', { payee: 'Konzum' })

function paidByOnSavedEntry() {
  const picked = ref('')
  const typing = usePaidForYou({
    entry: () => PAID,
    lines: () => wholeItems([PAID]),
    kind: () => 'out',
    account: () => SOMEONE_ELSE_PAID,
    picked,
    draft: () => null,
    place: () => {
      throw new Error('picking a loan writes nothing')
    },
  })
  return { picked, typing }
}

describe('Paid by on a saved entry someone else paid for you', () => {
  it("shows the saved movement's loan while nothing is picked", () => {
    const { picked, typing } = paidByOnSavedEntry()

    expect(picked.value).toBe('')
    expect(typing.loanKey.value).toBe(rowLinkText(PETRA.link))
  })

  it("keeps nothing picked when the saved movement's loan is picked again, so the page counts no change", () => {
    const { picked, typing } = paidByOnSavedEntry()

    typing.loanKey.value = rowLinkText(MARKO.link)
    expect(picked.value).toBe('loan-marko')

    typing.loanKey.value = rowLinkText(PETRA.link)
    expect(picked.value).toBe('')
    expect(typing.loanKey.value).toBe(rowLinkText(PETRA.link))
  })
})
