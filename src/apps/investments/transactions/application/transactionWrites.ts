import { heldRefusals } from '../../holdings/application/heldRefusals'
import { importKeyRefusals, mailOwnedRefusals } from '../../holdings/application/intakeRefusals'
import { HAND_PRICE_WRITES } from '../../holdings/application/holdingWrites'
import type { TransactionKind, TransactionRecord } from '../domain/listedTransactions'
import { INVESTMENT_KINDS, bookWith } from '../../workbook/application/investmentWriteGuards'
import type { CashMovement } from '../../workbook/domain/cashMovement'
import type { Exchange } from '../../workbook/domain/exchange'
import type { Income } from '../../workbook/domain/income'
import { CASH_MOVEMENT_RECORDS, EXCHANGE_RECORDS, INCOME_RECORDS, SPIN_OFF_RECORDS, SPLIT_RECORDS, TRADE_RECORDS, TRANSFER_RECORDS } from '../../workbook/domain/investmentKinds'
import type { SpinOff } from '../../workbook/domain/spinOff'
import type { Split } from '../../workbook/domain/split'
import type { Trade } from '../../workbook/domain/trade'
import type { Transfer } from '../../workbook/domain/transfer'
import type { InvestmentBookProblem } from '../../workbook/domain/investmentBookProblem'
import type { InvestmentWriteRefusal } from '../../workbook/domain/investmentWriteRefusal'
import type { UnitOfWork } from '../../../../shared/storage/application/repository'
import type { RecordKind } from '../../../../shared/storage/domain/recordKind'
import type { WriteRules } from '../../../../shared/storage/domain/writeRules'

/**
 * A trade moves units, so no write of it may leave a sale beyond what its account holds. Like every record on an account, one by hand stays off
 * the days the mail fills it. Like every record an import writes, it takes no import key another record holds.
 */
export const TRADE_WRITES: WriteRules<Trade, InvestmentBookProblem, InvestmentWriteRefusal> = {
  kind: TRADE_RECORDS,
  reads: INVESTMENT_KINDS,
  undoable: true,
  read: (read, records) => bookWith(TRADE_RECORDS, read, records).readings.trades,
  refusals: (change, fresh, after) => [...mailOwnedRefusals(change, after), ...importKeyRefusals(change, after), ...heldRefusals(fresh, after)],
}

export const INCOME_WRITES: WriteRules<Income, InvestmentBookProblem, InvestmentWriteRefusal> = {
  kind: INCOME_RECORDS,
  reads: INVESTMENT_KINDS,
  undoable: true,
  read: (read, records) => bookWith(INCOME_RECORDS, read, records).readings.income,
  refusals: (change, _fresh, after) => [...mailOwnedRefusals(change, after), ...importKeyRefusals(change, after)],
}

export const CASH_MOVEMENT_WRITES: WriteRules<CashMovement, InvestmentBookProblem, InvestmentWriteRefusal> = {
  kind: CASH_MOVEMENT_RECORDS,
  reads: INVESTMENT_KINDS,
  undoable: true,
  read: (read, records) => bookWith(CASH_MOVEMENT_RECORDS, read, records).readings.cashMovements,
  refusals: (change, _fresh, after) => [...mailOwnedRefusals(change, after), ...importKeyRefusals(change, after)],
}

export const EXCHANGE_WRITES: WriteRules<Exchange, InvestmentBookProblem, InvestmentWriteRefusal> = {
  kind: EXCHANGE_RECORDS,
  reads: INVESTMENT_KINDS,
  undoable: true,
  read: (read, records) => bookWith(EXCHANGE_RECORDS, read, records).readings.exchanges,
  refusals: (change, _fresh, after) => [...mailOwnedRefusals(change, after), ...importKeyRefusals(change, after)],
}

/** A transfer of units may not move more than its account holds on its day. */
export const TRANSFER_WRITES: WriteRules<Transfer, InvestmentBookProblem, InvestmentWriteRefusal> = {
  kind: TRANSFER_RECORDS,
  reads: INVESTMENT_KINDS,
  undoable: true,
  read: (read, records) => bookWith(TRANSFER_RECORDS, read, records).readings.transfers,
  refusals: (change, fresh, after) => [...mailOwnedRefusals(change, after), ...importKeyRefusals(change, after), ...heldRefusals(fresh, after)],
}

/** A split changes the units every later sale and transfer counts on, and may not empty a lot. */
export const SPLIT_WRITES: WriteRules<Split, InvestmentBookProblem, InvestmentWriteRefusal> = {
  kind: SPLIT_RECORDS,
  reads: INVESTMENT_KINDS,
  undoable: true,
  read: (read, records) => bookWith(SPLIT_RECORDS, read, records).readings.splits,
  refusals: (change, fresh, after) => [...importKeyRefusals(change, after), ...heldRefusals(fresh, after)],
}

/** A spin-off gives the units a later sale of the received instrument counts on. */
export const SPIN_OFF_WRITES: WriteRules<SpinOff, InvestmentBookProblem, InvestmentWriteRefusal> = {
  kind: SPIN_OFF_RECORDS,
  reads: INVESTMENT_KINDS,
  undoable: true,
  read: (read, records) => bookWith(SPIN_OFF_RECORDS, read, records).readings.spinOffs,
  refusals: (change, fresh, after) => [...importKeyRefusals(change, after), ...heldRefusals(fresh, after)],
}

/** The rules of each kind of record the transaction's edit page writes. */
const TRANSACTION_WRITES: { readonly [Kind in TransactionKind]: WriteRules<Extract<TransactionRecord, { readonly kind: Kind }>['record'], InvestmentBookProblem> } = {
  trade: TRADE_WRITES,
  income: INCOME_WRITES,
  'cash-movement': CASH_MOVEMENT_WRITES,
  exchange: EXCHANGE_WRITES,
  transfer: TRANSFER_WRITES,
  split: SPLIT_WRITES,
  'spin-off': SPIN_OFF_WRITES,
  price: HAND_PRICE_WRITES,
}

/** The record kind a transaction of this kind is kept as. */
export function transactionRecordKind(kind: TransactionKind): RecordKind<unknown> {
  return TRANSACTION_WRITES[kind].kind
}

/** Adds a record when there is none before, removes it when there is none after, and otherwise changes it, keeping its kind. */
export function writeTransaction(unit: UnitOfWork, before: TransactionRecord | null, after: TransactionRecord | null): void {
  const kind = (after ?? before)?.kind
  if (kind === undefined) return
  if (before !== null && after !== null && before.kind !== after.kind) {
    throw new Error(`A ${before.kind} cannot become a ${after.kind}.`)
  }
  const records = unit.of(TRANSACTION_WRITES[kind] as WriteRules<unknown, InvestmentBookProblem>)
  if (before === null) records.add(after!.record)
  else if (after === null) records.remove(before.record)
  else records.change(before.record, after.record)
}
