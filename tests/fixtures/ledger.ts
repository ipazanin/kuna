import { counterpartyReadingOf } from '../../src/apps/company/counterparties/domain/counterpartyIdentity'
import type { CounterpartyReading } from '../../src/apps/company/counterparties/domain/counterpartyIdentity'
import { DEFAULT_SETTINGS } from '../../src/apps/company/settings/domain/settings'
import { COUNTERPARTY_RECORDS, LEDGER_RECORDS } from '../../src/apps/company/workbook/domain/coreKinds'
import { parseCivilDate } from '../../src/shared/calendar/civilDate'
import type { CivilDate } from '../../src/shared/calendar/civilDate'
import { anchorWindow } from '../../src/shared/calendar/ledgerWindow'
import type { LedgerWindow } from '../../src/shared/calendar/ledgerWindow'
import { parseMonthKey } from '../../src/shared/calendar/monthKey'
import type { MonthKey } from '../../src/shared/calendar/monthKey'
import { moneyFromAmount, moneyFromCents } from '../../src/shared/money/money'
import type { Money } from '../../src/shared/money/money'
import type { Bucket } from '../../src/apps/company/workbook/domain/bucket'
import type { Counterparty, Transaction } from '../../src/apps/company/workbook/domain/workbook'
import type { TransactionSignals } from '../../src/apps/company/workbook/domain/transactionSignals'
import { recordIdOf } from '../../src/shared/storage/domain/recordId'

/** Buckets and families of the categories the specs use, as the Sheet's seed defines them. */
const SEED: Readonly<Record<string, { readonly family: string; readonly bucket: Bucket }>> = {
  revenue: { family: 'income', bucket: 'income' },
  'grant-income': { family: 'income', bucket: 'income' },
  'tax-refund': { family: 'income', bucket: 'income' },
  'client-refund': { family: 'income', bucket: 'income' },
  'payroll-contributions': { family: 'taxes', bucket: 'taxes' },
  'payroll-tax': { family: 'taxes', bucket: 'taxes' },
  'salary-net': { family: 'owner', bucket: 'owner-pay' },
  'owner-loan-out': { family: 'owner', bucket: 'owner-pay' },
  'owner-loan-repaid': { family: 'owner', bucket: 'owner-pay' },
  'reimbursement-to-owner': { family: 'owner', bucket: 'financing' },
  equipment: { family: 'operating', bucket: 'operating' },
  accounting: { family: 'operating', bucket: 'operating' },
  consulting: { family: 'operating', bucket: 'operating' },
  'ai-services': { family: 'operating', bucket: 'operating' },
  travel: { family: 'operating', bucket: 'operating' },
  'internal-transfer': { family: 'neutral', bucket: 'neutral' },
  'share-capital': { family: 'neutral', bucket: 'neutral' },
}

/** How books with these card settlement accounts and merged counterparties read their rows' counterparties. */
export function counterpartyReading(cardSettlementIbans: readonly string[] = [], counterparties: readonly Counterparty[] = []): CounterpartyReading {
  return counterpartyReadingOf({ settings: { ...DEFAULT_SETTINGS, cardSettlementIbans }, counterparties })
}

/** Books that name no account card purchases settle against and merge no counterparty. */
export const PLAIN_READING: CounterpartyReading = counterpartyReading()

/** A merged counterparty of these names, the first the one it shows under, and IBANs, with no note. */
export function mergedCounterparty(id: string, names: readonly string[], ibans: readonly string[] = []): Counterparty {
  return { id: recordIdOf(COUNTERPARTY_RECORDS, id), names, ibans, note: '' }
}

export const NO_SIGNALS: TransactionSignals = {
  purpose: '',
  txDomain: '',
  txFamily: '',
  txSubFamily: '',
  creditorReference: '',
  instructedCurrency: '',
}

export interface RowSpec {
  readonly date: string
  /** Euros, credits positive. */
  readonly amount: number
  readonly category?: string
  readonly account?: string
  readonly counterparty?: string
  readonly iban?: string
  readonly description?: string
  /** Defaults to one of the row's own, by its place. */
  readonly reference?: string
  /** Euros. Defaults to the account's running balance. */
  readonly balance?: number
  readonly flaggedBy?: string
  readonly reviewReasons?: readonly string[]
}

/**
 * Transactions in booking order, oldest first, given as the specs read best. Sequence follows the
 * order given, family and bucket follow the seed, and balances run per account from zero unless
 * stated. Returned newest first, as the workbook holds them.
 */
export function ledger(rows: readonly RowSpec[]): Transaction[] {
  const running = new Map<string, number>()
  return rows
    .map((row, position): Transaction => {
      const account = row.account ?? 'main'
      const amount = moneyFromAmount(row.amount)
      const balance = row.balance === undefined ? (running.get(account) ?? 0) + amount : moneyFromAmount(row.balance)
      running.set(account, balance)
      const category = row.category ?? 'ai-services'
      const seeded = SEED[category]
      const reference = row.reference ?? `REF-${position + 1}`
      return {
        account,
        date: civil(row.date),
        sequence: position + 1,
        statement: `${row.date}-statement-001`,
        counterparty: row.counterparty ?? 'Somebody',
        counterpartyIban: row.iban ?? '',
        description: row.description ?? '',
        amount,
        balance: moneyFromCents(balance),
        category,
        family: seeded?.family ?? 'unclassified',
        bucket: seeded?.bucket ?? 'unclassified',
        flaggedBy: row.flaggedBy ?? 'rule',
        reference,
        signals: NO_SIGNALS,
        reviewReasons: row.reviewReasons ?? [],
        ownerShare: null,
        id: recordIdOf(LEDGER_RECORDS, reference),
        rowId: null,
      }
    })
    .reverse()
}

export function civil(text: string): CivilDate {
  const date = parseCivilDate(text)
  if (date === null) {
    throw new Error(`${text} is not a date`)
  }
  return date
}

export function month(text: string): MonthKey {
  const key = parseMonthKey(text)
  if (key === null) {
    throw new Error(`${text} is not a month`)
  }
  return key
}

/** A window as the whole ledger would anchor it, from its earliest and newest days. */
export function windowOf(earliest: string, newest: string): LedgerWindow {
  return anchorWindow(civil(earliest), civil(newest))
}

export function euros(amount: number): Money {
  return moneyFromAmount(amount)
}
