import { describe, expect, it } from 'vitest'

import { fakeLoansDocument } from '../src/apps/loans/workbook/infrastructure/fake/fakeLoans'
import { LOANS_DOCUMENT } from '../src/apps/loans/workbook/infrastructure/loansDocument'
import { paidForYouMovement } from '../src/apps/spending/links/domain/linkTarget'
import { paidForYou } from '../src/apps/spending/workbook/domain/transaction'
import { fakeSpendingDocument } from '../src/apps/spending/workbook/infrastructure/fake/fakeSpending'
import { SPENDING_DOCUMENT } from '../src/apps/spending/workbook/infrastructure/spendingDocument'
import { keyOfRecordId } from '../src/shared/storage/domain/recordId'
import { MOVEMENT_RECORDS } from '../src/apps/loans/workbook/domain/loanKinds'
import { civil } from './fixtures/ledger'

const META = { id: 'paid-for-you', source: 'browser' as const, title: 'paid-for-you', syncedAt: '2026-11-30T09:00:00.000Z', lastExportedAt: null, unexportedSince: null }

describe("the people set's entries someone else paid for you", () => {
  it.each(['2026-11-30', '2027-06-01'])('each own a movement of the sample Loans file on its day, for its amount and of the kind its loan gives, the ferry split by its receipt, on %s', (date) => {
    const spending = SPENDING_DOCUMENT.read({ meta: META, revision: '1', document: fakeSpendingDocument(META.syncedAt, 'people', civil(date)) }).workbook
    const loans = LOANS_DOCUMENT.read({ meta: META, revision: '1', document: fakeLoansDocument(META.syncedAt, 'sample') }).workbook
    const movements = loans.informalLoans.flatMap(({ loan, movements }) => movements.map((movement) => ({ movement, direction: loan.direction, counterparty: loan.counterparty })))

    const owned = spending.transactions.filter(paidForYou).map((row) => {
      const keys = [...new Set(spending.items.filter((item) => item.transaction === row.id).map((item) => item.link?.key))]
      const found = movements.find(({ movement }) => keys.length === 1 && keyOfRecordId(MOVEMENT_RECORDS, movement.id) === keys[0])
      if (found === undefined) throw new Error(`${row.payee} links to no one movement of the sample Loans file`)
      const { day, kind, amount } = paidForYouMovement(row, found.direction)
      return [row.payee, found.counterparty, day === found.movement.date, kind === found.movement.kind, amount === found.movement.amount]
    })

    expect(spending.problems).toEqual([])
    const receiptRows = spending.receipts.map((receipt) => spending.transactions.find((row) => row.id === receipt.transaction))
    expect(receiptRows.map((row) => [row?.payee, row !== undefined && paidForYou(row)])).toEqual([
      ['Jadrolinija', true],
      ['Village bakery', false],
    ])
    expect(owned).toEqual([
      ['Nautika', 'Marko', true, true, true],
      ['Jadrolinija', 'Petra', true, true, true],
    ])
  })
})
