import { bookOf } from '../../workbook/application/investmentWriteGuards'
import type { InvestmentWriteRefusal } from '../../workbook/domain/investmentWriteRefusal'
import { investmentLots } from '../domain/lots'
import type { RecordId } from '../../../../shared/storage/domain/recordId'
import type { FreshRecords } from '../../../../shared/storage/domain/writeRules'

/** Each sale and unit transfer beyond what its account holds, and each split that empties a lot, by its id. */
function heldProblems(records: FreshRecords): ReadonlyMap<RecordId, InvestmentWriteRefusal> {
  const { book } = bookOf(records)
  const names = new Map(book.instruments.map((instrument) => [instrument.id, instrument.name]))
  const problems = new Map<RecordId, InvestmentWriteRefusal>()
  for (const [instrument, lots] of investmentLots(book)) {
    const name = names.get(instrument) ?? ''
    for (const record of lots.refused) {
      problems.set(record.id, { kind: 'side' in record ? 'sale-beyond' : 'transfer-beyond', instrument: name, date: record.date })
    }
    for (const split of lots.emptied) {
      problems.set(split.id, { kind: 'split-empties', instrument: name, date: split.date })
    }
  }
  return problems
}

/**
 * Why the write would leave a sale or a unit transfer beyond what its account holds on its day, or a split that empties
 * a lot, where the file had none of them before. The figures would leave such a sale out, so the write is refused instead.
 */
export function heldRefusals(fresh: FreshRecords, after: FreshRecords): InvestmentWriteRefusal[] {
  const before = heldProblems(fresh)
  return [...heldProblems(after)].filter(([id]) => !before.has(id)).map(([, refusal]) => refusal)
}
