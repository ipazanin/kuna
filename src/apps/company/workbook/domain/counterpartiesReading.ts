import { withIdField } from '../../../../shared/storage/domain/recordCodec'
import type { RecordCodec } from '../../../../shared/storage/domain/recordCodec'
import { filledFields } from '../../../../shared/storage/domain/recordFields'
import type { RecordId } from '../../../../shared/storage/domain/recordId'
import { readEach } from '../../../../shared/storage/domain/recordsRead'
import type { Reading, RecordsRead } from '../../../../shared/storage/domain/recordsRead'
import { ownId, textOf } from '../../../../shared/storage/domain/storedFields'
import type { StoredFields } from '../../../../shared/storage/domain/storedFields'
import { ibanListOf } from '../../../../shared/text/iban'
import { counterpartyProblem, counterpartyRecordName } from '../../counterparties/domain/counterpartyRecords'
import type { CompanyBookProblem } from './companyBookProblem'
import { COUNTERPARTY_RECORDS } from './coreKinds'
import type { Counterparty } from './workbook'

/** The names a field holds, one per line, trimmed, blank lines left out. A name may hold a comma, so lines part them. */
function namesOf(text: string): readonly string[] {
  return text
    .split('\n')
    .map((name) => name.trim())
    .filter((name) => name !== '')
}

/** A merged counterparty from its fields: its names one per line and its IBANs separated by commas. */
export function counterpartyOf(fields: StoredFields, id: RecordId | null): Counterparty {
  return { id: ownId(id), names: namesOf(textOf(fields.names)), ibans: ibanListOf(textOf(fields.ibans)), note: textOf(fields.note).trim() }
}

export const COUNTERPARTY_CODEC: RecordCodec<Counterparty, CompanyBookProblem> = withIdField(
  COUNTERPARTY_RECORDS,
  (fields) => [counterpartyRecordName({ names: namesOf(textOf(fields.names)), ibans: ibanListOf(textOf(fields.ibans)) })],
  counterpartyOf,
  (counterparty) => filledFields({ names: counterparty.names.join('\n'), ibans: counterparty.ibans.join(', '), note: counterparty.note }),
)

/** Merged counterparties count as `counterpartyProblem` says, each against every other stored one, so two that share a name or an IBAN both stay out. */
export function readCounterparties(read: RecordsRead<Counterparty, CompanyBookProblem>, cardSettlementIbans: ReadonlySet<string>): Reading<Counterparty, CompanyBookProblem> {
  const counterparties = read.records.map((stored) => stored.record)
  return readEach(read, ({ record }): CompanyBookProblem[] => {
    const problem = counterpartyProblem(record, counterparties, cardSettlementIbans)
    return problem === null ? [] : [{ kind: 'counterparty', problem }]
  })
}
