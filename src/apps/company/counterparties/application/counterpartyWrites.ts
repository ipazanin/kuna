import type { UnitOfWork } from '../../../../shared/storage/application/repository'
import { recordsOf } from '../../../../shared/storage/domain/recordsRead'
import type { RecordsRead } from '../../../../shared/storage/domain/recordsRead'
import type { WriteRules } from '../../../../shared/storage/domain/writeRules'
import { cardSettlementAccounts } from '../../settings/domain/cardSettlementAccounts'
import { readSettingsTab } from '../../settings/domain/settings'
import type { CompanyBookProblem } from '../../workbook/domain/companyBookProblem'
import type { CompanyWriteRefusal } from '../../workbook/domain/companyWriteRefusal'
import { COUNTERPARTY_RECORDS, SETTING_RECORDS } from '../../workbook/domain/coreKinds'
import { readCounterparties } from '../../workbook/domain/counterpartiesReading'
import type { Counterparty } from '../../workbook/domain/workbook'
import { mergedCounterparties, tidiedCounterparty } from '../domain/counterpartyRecords'

/**
 * A merged counterparty keeps a name, and no spelling or IBAN another one holds, as its reader says against the card settlement
 * accounts the settings name. No other record names one, and Undo takes back what a write did.
 */
export const COUNTERPARTY_WRITES: WriteRules<Counterparty, CompanyBookProblem, CompanyWriteRefusal> = {
  kind: COUNTERPARTY_RECORDS,
  reads: [SETTING_RECORDS],
  undoable: true,
  read: (read, records) => readCounterparties(read, cardSettlementAccounts(readSettingsTab(recordsOf(records.of(SETTING_RECORDS)), null).settings)),
  refusals: () => [],
}

type CounterpartyRecords = RecordsRead<Counterparty, CompanyBookProblem>

/** Keeps the counterparty as given, adding it when the books hold none of its id. No row changes, and each reads under it by its own key. */
export function saveCounterparty(unit: UnitOfWork, records: CounterpartyRecords, counterparty: Counterparty): void {
  const writes = unit.of(COUNTERPARTY_WRITES)
  const before = recordsOf(records).find((held) => held.id === counterparty.id)
  if (before === undefined) writes.add(tidiedCounterparty(counterparty))
  else writes.change(before, tidiedCounterparty(counterparty))
}

/** The joined counterparty's spellings, IBANs and note join the kept one, and the joined one goes when the books keep it, in one write. */
export function mergeCounterparties(unit: UnitOfWork, records: CounterpartyRecords, kept: Counterparty, joined: Counterparty): void {
  const stored = recordsOf(records).find((held) => held.id === joined.id)
  if (stored !== undefined) unit.of(COUNTERPARTY_WRITES).remove(stored)
  saveCounterparty(unit, records, mergedCounterparties(kept, joined))
}

/** Takes the merged counterparty out, so each of its spellings and IBANs reads on its own again. */
export function unmergeCounterparty(unit: UnitOfWork, records: CounterpartyRecords, counterparty: Counterparty): void {
  const stored = recordsOf(records).find((held) => held.id === counterparty.id)
  if (stored !== undefined) unit.of(COUNTERPARTY_WRITES).remove(stored)
}
