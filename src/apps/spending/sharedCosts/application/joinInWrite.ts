import type { RowWrite } from '../../entries/application/rowRecords'
import type { SpendingRecords } from '../../workbook/domain/readSpendingBook'
import type { Transaction } from '../../workbook/domain/transaction'
import type { TransactionItem } from '../../workbook/domain/transactionItem'
import { joinRefusal } from '../domain/sharedCostMembers'
import { JoinRefused } from './joinRefused'
import { SHARED_COST_WRITES } from './sharedCostRecords'
import type { UnitOfWork } from '../../../../shared/storage/application/repository'
import { recordsOf } from '../../../../shared/storage/domain/recordsRead'

/**
 * The rule of joining a shared cost, which `writeRows` keeps for every row it writes. A part joins a shared cost when its row held
 * no part of its id in it. `joinRefusal` refuses a written row that is a move between your accounts and a joining part that is
 * linked to a record in another app, and a settled shared cost a part joins opens again, since someone owes on it once more.
 */
export function joinInWrite(unit: UnitOfWork, records: Pick<SpendingRecords, 'sharedCosts'>, writes: readonly RowWrite[], heldOf: (row: Pick<Transaction, 'id'>) => readonly TransactionItem[]): void {
  const joining = writes.flatMap(({ before, after, items }) => {
    if (after === null || items === undefined) return []
    const held = new Map((before === null ? [] : heldOf(before)).map((part) => [part.id, part.sharedCost]))
    const parts = items.filter((part) => part.sharedCost !== null && held.get(part.id) !== part.sharedCost)
    return parts.length === 0 ? [] : [{ row: after, parts }]
  })
  if (joining.length === 0) return
  const partsOf = new Map(joining.map(({ row, parts }) => [row.id, parts]))
  const refusal = joinRefusal(
    joining.map(({ row }) => row),
    (row) => partsOf.get(row.id) ?? [],
  )
  if (refusal !== null) throw new JoinRefused(refusal)
  const joined = new Set(joining.flatMap(({ parts }) => parts.map((part) => part.sharedCost)))
  recordsOf(records.sharedCosts)
    .filter((sharedCost) => sharedCost.settled && joined.has(sharedCost.id))
    .forEach((sharedCost) => unit.of(SHARED_COST_WRITES).change(sharedCost, { ...sharedCost, settled: false }))
}
