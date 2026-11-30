import { describe, expect, it } from 'vitest'

import { otherLeg } from '../src/apps/spending/entries/domain/transfer'
import { TRANSACTION_RECORDS } from '../src/apps/spending/workbook/domain/spendingKinds'
import { recordIdOf } from '../src/shared/storage/domain/recordId'

const OUT = recordIdOf(TRANSACTION_RECORDS, 'fa4e3000-0000-4000-8000-000000000001')
const IN = recordIdOf(TRANSACTION_RECORDS, 'fa4e3000-0000-4000-8000-000000000002')
const ENTRIES = [
  { id: OUT, pair: IN },
  { id: IN, pair: OUT },
]

describe('The other leg of a move between your own accounts', () => {
  it('finds each leg from the other', () => {
    expect(otherLeg(ENTRIES, ENTRIES[0]!)?.id).toBe(IN)
    expect(otherLeg(ENTRIES, ENTRIES[1]!)?.id).toBe(OUT)
  })

  it('is null for an entry that is no leg', () => {
    expect(otherLeg(ENTRIES, { pair: null })).toBeNull()
  })

  it('is null when the book lacks the other leg', () => {
    expect(otherLeg([ENTRIES[0]!], ENTRIES[0]!)).toBeNull()
  })
})
