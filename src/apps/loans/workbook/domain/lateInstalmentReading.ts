import type { LateInstalment } from './lateInstalment'
import type { LoanBookProblem } from './loanBookProblem'
import { BANK_LOAN_RECORDS, LATE_INSTALMENT_RECORDS } from './loanKinds'
import { LOAN_FIELD, namedLoanId } from './loanReference'
import { withIdField } from '../../../../shared/storage/domain/recordCodec'
import type { RecordCodec } from '../../../../shared/storage/domain/recordCodec'
import { filledFields } from '../../../../shared/storage/domain/recordFields'
import { keyOfRecordId } from '../../../../shared/storage/domain/recordId'
import type { RecordId } from '../../../../shared/storage/domain/recordId'
import { ownId, refuse, requiredDate } from '../../../../shared/storage/domain/storedFields'
import type { StoredFields } from '../../../../shared/storage/domain/storedFields'
import type { RecordLabel } from '../../../../shared/storage/domain/recordLabel'

/** A late instalment named by the day it was due and the day it was paid. */
function lateInstalmentLabel(fields: StoredFields): RecordLabel {
  return [
    { kind: 'named', name: 'due', part: { kind: 'day', field: fields.due } },
    { kind: 'named', name: 'paid', part: { kind: 'day', field: fields.paid } },
  ]
}

export function lateInstalmentOf(fields: StoredFields, id: RecordId | null): LateInstalment {
  const loan = namedLoanId(fields, BANK_LOAN_RECORDS)
  const due = requiredDate(fields, 'due')
  const paid = requiredDate(fields, 'paid')
  if (paid <= due) refuse<LoanBookProblem>({ kind: 'paid-not-after-due', paid, due })
  return { id: ownId(id), loan, due, paid }
}

export const LATE_INSTALMENT_CODEC: RecordCodec<LateInstalment, LoanBookProblem> = withIdField(LATE_INSTALMENT_RECORDS, lateInstalmentLabel, lateInstalmentOf, (late) =>
  filledFields({ [LOAN_FIELD]: keyOfRecordId(BANK_LOAN_RECORDS, late.loan), due: late.due, paid: late.paid }),
)
