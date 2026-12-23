import { installedPack } from '../../packs/packContribution'
import type { UnitOfWork } from '../../../../shared/storage/application/repository'
import { counterpartyRecordName } from '../../counterparties/domain/counterpartyRecords'
import { COUNTERPARTY_RECORDS, SETTING_RECORDS } from '../../workbook/domain/coreKinds'
import type { Counterparty } from '../../workbook/domain/workbook'
import { cardSettlementAccounts } from '../domain/cardSettlementAccounts'
import { recordIdOf } from '../../../../shared/storage/domain/recordId'
import { recordsOf, storedOf } from '../../../../shared/storage/domain/recordsRead'
import type { RecordsRead } from '../../../../shared/storage/domain/recordsRead'
import { readSettingRows, settingRow } from '../../../../shared/storage/domain/settingRows'
import type { SettingRow } from '../../../../shared/storage/domain/settingRows'
import { personPayeesOf } from '../../../../shared/privacy/domain/personPayees'
import { personPayeesText, withPayeeAsPerson } from '../domain/personPayeesSetting'
import { slugOf } from '../../../../shared/storage/domain/storedFields'
import type { WriteRules } from '../../../../shared/storage/domain/writeRules'
import { COMPANY_RETIRED_SETTING_KEYS, PERSON_PAYEES_KEY, bucketLabelsClash, companySettingChecks, heldSettingValue, readSettingsTab } from '../domain/settings'
import type { SettingEntry } from '../domain/settings'
import type { CompanyBookProblem } from '../../workbook/domain/companyBookProblem'
import type { CompanyWriteRefusal } from '../../workbook/domain/companyWriteRefusal'

/**
 * Settings, core's keys and the installed pack's. A value the key's check refuses, a key on two rows,
 * bucket labels that would clash and a card settlement account a merged counterparty holds are refused. A key nothing reads is kept, so Undo can put one back.
 */
export const SETTING_WRITES: WriteRules<SettingRow, CompanyBookProblem, CompanyWriteRefusal> = {
  kind: SETTING_RECORDS,
  reads: [COUNTERPARTY_RECORDS],
  undoable: true,
  read: (read) =>
    readSettingRows(
      read,
      companySettingChecks(
        read.records.map((stored) => stored.record.key),
        installedPack().workbook?.settings ?? null,
      ),
      COMPANY_RETIRED_SETTING_KEYS,
    ),
  refusals: (change, _fresh, after) => {
    const stored = storedOf(change.before)
    const twice = change.edits.flatMap((edit): CompanyWriteRefusal[] => {
      const key = slugOf((edit.before ?? edit.after)?.fields.key)
      const holding = stored.filter((other) => slugOf(other.fields.key) === key).length
      return holding > 1 ? [{ kind: 'setting-key-on-rows', key, rows: holding }] : []
    })
    if (twice.length > 0) {
      return twice
    }
    const clash = bucketLabelsClash(recordsOf(change.after))
    return [
      ...(clash !== null && bucketLabelsClash(recordsOf(change.before)) === null ? [clash] : []),
      ...settlementOnMerged(recordsOf(change.before), recordsOf(change.after), recordsOf(after.of(COUNTERPARTY_RECORDS))),
    ]
  },
}

/** Each card settlement account the change adds that a merged counterparty holds, which would leave that counterparty out of the books. */
function settlementOnMerged(before: readonly SettingRow[], now: readonly SettingRow[], counterparties: readonly Counterparty[]): CompanyWriteRefusal[] {
  const settling = (rows: readonly SettingRow[]) => cardSettlementAccounts(readSettingsTab(rows, null).settings)
  const was = settling(before)
  return [...settling(now)]
    .filter((iban) => !was.has(iban))
    .flatMap((iban): CompanyWriteRefusal[] => {
      const holder = counterparties.find((counterparty) => counterparty.ibans.includes(iban))
      return holder === undefined ? [] : [{ kind: 'card-settlement-merged', iban, counterparty: counterpartyRecordName(holder) }]
    })
}

/**
 * Sets each key to its value: the setting the app read for the key is changed, or one is added when
 * the settings lack the key. A blank value for a key they lack adds nothing.
 */
export function setSettings(unit: UnitOfWork, held: RecordsRead<SettingRow, CompanyBookProblem>, values: readonly SettingEntry[]): void {
  const settings = unit.of(SETTING_WRITES)
  for (const { key, value } of values) {
    const id = recordIdOf(SETTING_RECORDS, key.trim().toLowerCase())
    const stored = held.records.find((candidate) => candidate.id === id)
    if (stored !== undefined) {
      settings.change(stored.record, { ...stored.record, value })
    } else if (value.trim() !== '') {
      settings.add(settingRow(SETTING_RECORDS, key.trim().toLowerCase(), value))
    }
  }
}

/** Takes each key off the settings, the record the app read for it removed. A key the settings lack is left alone. */
export function removeSettings(unit: UnitOfWork, held: RecordsRead<SettingRow, CompanyBookProblem>, keys: readonly string[]): void {
  const settings = unit.of(SETTING_WRITES)
  for (const key of keys) {
    const id = recordIdOf(SETTING_RECORDS, key.trim().toLowerCase())
    const stored = held.records.find((candidate) => candidate.id === id)
    if (stored !== undefined) {
      settings.remove(stored.record)
    }
  }
}

/** Flags the counterparty as a person, whose name the chat and the AI tasks then send as an alias, or takes every spelling of it off the flags. */
export function treatPayeeAsPerson(unit: UnitOfWork, held: RecordsRead<SettingRow, CompanyBookProblem>, payee: string, asPerson: boolean): void {
  const flagged = personPayeesText(withPayeeAsPerson(personPayeesOf(heldSettingValue(held, PERSON_PAYEES_KEY) ?? ''), payee, asPerson))
  if (flagged === '') {
    removeSettings(unit, held, [PERSON_PAYEES_KEY])
  } else {
    setSettings(unit, held, [{ key: PERSON_PAYEES_KEY, value: flagged }])
  }
}
