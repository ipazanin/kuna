import { optionalReference } from './recordReference'
import type { Receipt } from './receipt'
import { ACCOUNT_RECORDS, RECEIPT_RECORDS, TRANSACTION_RECORDS } from './spendingKinds'
import type { SpendingBookProblem } from './spendingBookProblem'
import type { RecordLabel } from '../../../../shared/storage/domain/recordLabel'
import { parseCivilDate } from '../../../../shared/calendar/civilDate'
import type { CivilDate } from '../../../../shared/calendar/civilDate'
import { withIdField } from '../../../../shared/storage/domain/recordCodec'
import type { RecordCodec } from '../../../../shared/storage/domain/recordCodec'
import { amountText, filledFields } from '../../../../shared/storage/domain/recordFields'
import { keyOfRecordId } from '../../../../shared/storage/domain/recordId'
import type { RecordId } from '../../../../shared/storage/domain/recordId'
import { ownId, refuse, requiredMoney, textOf } from '../../../../shared/storage/domain/storedFields'
import type { StoredFields } from '../../../../shared/storage/domain/storedFields'
import type { Account } from './account'
import { readEach } from '../../../../shared/storage/domain/recordsRead'
import type { Reading, RecordsRead } from '../../../../shared/storage/domain/recordsRead'
import { sharedKeys } from '../../../../shared/storage/domain/sharedKeys'

const ISSUED_AT = /^(\d{4}-\d{2}-\d{2})(?: (\d{2}:\d{2}))?$/

function issuedOf(text: string): { readonly issuedOn: CivilDate; readonly issuedTime: string } {
  const [, day, time] = ISSUED_AT.exec(text) ?? []
  const issuedOn = day === undefined ? null : parseCivilDate(day)
  return issuedOn === null ? refuse<SpendingBookProblem>({ kind: 'not-issued-at', text }) : { issuedOn, issuedTime: time ?? '' }
}

/** A receipt names its entry, or the account it waits on until the bank brings its row, and never both. */
export function receiptOf(fields: StoredFields, id: RecordId | null): Receipt {
  const total = requiredMoney(fields, 'total')
  if (total <= 0) refuse<SpendingBookProblem>({ kind: 'total-not-above-zero' })
  const transaction = optionalReference(fields, 'transaction', TRANSACTION_RECORDS)
  const account = optionalReference(fields, 'account', ACCOUNT_RECORDS)
  if ((transaction === null) === (account === null)) refuse<SpendingBookProblem>({ kind: 'receipt-entry-or-account' })
  return {
    id: ownId(id),
    transaction,
    account,
    merchant: textOf(fields.merchant),
    merchantOib: textOf(fields.merchant_oib),
    buyerOib: textOf(fields.buyer_oib),
    ...issuedOf(textOf(fields.issued_at)),
    total,
    jir: textOf(fields.jir),
    zki: textOf(fields.zki),
    readBy: textOf(fields.read_by),
    photo: textOf(fields.photo),
    latitude: textOf(fields.latitude),
    longitude: textOf(fields.longitude),
  }
}

/** A receipt named by the day it was issued, its total and its merchant. */
function receiptLabel(fields: StoredFields): RecordLabel {
  return [textOf(fields.issued_at), { kind: 'money', field: fields.total }, textOf(fields.merchant)]
}

export const RECEIPT_CODEC: RecordCodec<Receipt, SpendingBookProblem> = withIdField(RECEIPT_RECORDS, receiptLabel, receiptOf, (receipt) =>
  filledFields({
    transaction: receipt.transaction === null ? null : keyOfRecordId(TRANSACTION_RECORDS, receipt.transaction),
    account: receipt.account === null ? null : keyOfRecordId(ACCOUNT_RECORDS, receipt.account),
    merchant: receipt.merchant,
    merchant_oib: receipt.merchantOib,
    buyer_oib: receipt.buyerOib,
    issued_at: receipt.issuedTime === '' ? receipt.issuedOn : `${receipt.issuedOn} ${receipt.issuedTime}`,
    total: amountText(receipt.total),
    jir: receipt.jir,
    zki: receipt.zki,
    read_by: receipt.readBy,
    photo: receipt.photo,
    latitude: receipt.latitude,
    longitude: receipt.longitude,
  }),
)

export function readReceipts(read: RecordsRead<Receipt, SpendingBookProblem>, transactions: ReadonlySet<string>, accounts: ReadonlyMap<string, Account>): Reading<Receipt, SpendingBookProblem> {
  const sharingRow = sharedKeys(
    read.records.filter((stored) => stored.record.transaction !== null),
    (stored) => stored.record.transaction ?? '',
  )
  const codes = read.records.flatMap(({ record }) => [record.jir, record.zki].filter((code) => code !== ''))
  const sharingCode = sharedKeys(codes, (code) => code)
  return readEach(read, ({ record: receipt }): SpendingBookProblem[] => {
    if (receipt.transaction === null) {
      if (receipt.account === null || !accounts.has(receipt.account)) return [{ kind: 'waiting-on-no-account' }]
    } else {
      if (!transactions.has(receipt.transaction)) return [{ kind: 'no-entry' }]
      if (sharingRow.has(receipt.transaction)) return [{ kind: 'entry-has-receipt' }]
    }
    return sharingCode.has(receipt.jir) || sharingCode.has(receipt.zki) ? [{ kind: 'fiscal-code-shared' }] : []
  })
}
