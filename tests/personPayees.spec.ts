import { describe, expect, it } from 'vitest'

import { companyAssistant } from '../src/apps/company/assistant/companyAssistant'
import { HR_DOO_ASSISTANT } from '../src/apps/company/packs/hr-doo/assistant/hrDooAssistant'
import { SETTING_WRITES as COMPANY_SETTING_WRITES, treatPayeeAsPerson as treatCounterpartyAsPerson } from '../src/apps/company/settings/application/settingWrites'
import { DEFAULT_SETTINGS, PERSON_PAYEES_KEY as COMPANY_PERSON_PAYEES_KEY, parseSettings, settingsTabEntries } from '../src/apps/company/settings/domain/settings'
import { companyLabelInWords } from '../src/apps/company/workbook/application/words'
import { SETTING_RECORDS as COMPANY_SETTING_RECORDS } from '../src/apps/company/workbook/domain/coreKinds'
import { SPENDING_OPERATIONS } from '../src/apps/spending/assistant/operations/spendingOperations'
import { SETTING_RECORDS } from '../src/apps/spending/workbook/domain/spendingKinds'
import { PERSON_PAYEES_KEY } from '../src/apps/spending/workbook/domain/spendingSettings'
import { SPENDING_RETIRED_SETTING_KEYS, SPENDING_SETTING_CHECKS } from '../src/apps/spending/workbook/domain/readSpendingBook'
import { flaggedAsPerson, personPayeesOf } from '../src/shared/privacy/domain/personPayees'
import { withPayeeAsPerson } from '../src/apps/company/settings/domain/personPayeesSetting'
import { changesOf } from '../src/shared/storage/application/recordWrites'
import { readSettingRows, settingRow } from '../src/shared/storage/domain/settingRows'
import type { SettingRow } from '../src/shared/storage/domain/settingRows'
import type { RecordsRead } from '../src/shared/storage/domain/recordsRead'
import { storedFieldOf } from '../src/shared/storage/domain/storedFields'
import { NO_RATES } from '../src/shared/money/rateBook'
import { en as spendingBookWords } from '../src/apps/spending/workbook/application/words'

function spendingRead(rows: readonly SettingRow[]): RecordsRead<SettingRow> {
  return { records: rows.map((row) => ({ record: row, id: row.id, label: [row.key], fields: { key: storedFieldOf(row.key), value: storedFieldOf(row.value) } })), refused: [] }
}

function companyRow(value: string): SettingRow {
  return settingRow(COMPANY_SETTING_RECORDS, COMPANY_PERSON_PAYEES_KEY, value)
}

describe('the payees flagged as people', () => {
  it('read one per line, trimmed, with blank lines dropped', () => {
    expect(personPayeesOf('Ana Horvat\n\n  Marko Kovač  \n \n')).toEqual(['Ana Horvat', 'Marko Kovač'])
    expect(personPayeesOf('')).toEqual([])
  })

  it('match the same words in any order and case, and nothing else', () => {
    expect(flaggedAsPerson(['Ana Horvat'], 'HORVAT ANA')).toBe(true)
    expect(flaggedAsPerson(['Ana Horvat'], 'Ana Horvat d.o.o.')).toBe(false)
    expect(flaggedAsPerson(['Ana Horvat'], '')).toBe(false)
  })

  it('take a payee once, and take every spelling of it off', () => {
    expect(withPayeeAsPerson(['Ana Horvat'], 'HORVAT ANA', true)).toEqual(['Ana Horvat'])
    expect(withPayeeAsPerson(['Ana Horvat'], ' Marko Kovač ', true)).toEqual(['Ana Horvat', 'Marko Kovač'])
    expect(withPayeeAsPerson(['Ana Horvat', 'horvat ana', 'Marko Kovač'], 'HORVAT ANA', false)).toEqual(['Marko Kovač'])
    expect(withPayeeAsPerson(['Ana Horvat'], '  ', true)).toEqual(['Ana Horvat'])
  })
})

describe("Spending's person_payees setting", () => {
  it('is a retired key that reads silently, while a key it does not know is still refused', () => {
    const rows = [settingRow(SETTING_RECORDS, PERSON_PAYEES_KEY, 'Ana Horvat\n\nMarko Kovač\n')]
    expect(readSettingRows(spendingRead(rows), SPENDING_SETTING_CHECKS, SPENDING_RETIRED_SETTING_KEYS)).toEqual({ facts: rows, problems: [] })
    expect(SPENDING_SETTING_CHECKS.has(PERSON_PAYEES_KEY)).toBe(false)

    const reading = readSettingRows(spendingRead([settingRow(SETTING_RECORDS, 'person_payee', 'Ana Horvat')]), SPENDING_SETTING_CHECKS, SPENDING_RETIRED_SETTING_KEYS)
    expect(reading.facts).toEqual([])
    expect(reading.problems.map((problem) => spendingBookWords.bookProblem(problem.reason))).toEqual(['this Kuna knows no setting person_payee'])
  })

  it('is no key the chat may propose', () => {
    expect(JSON.stringify(SPENDING_OPERATIONS.map((operation) => operation.input))).not.toContain(PERSON_PAYEES_KEY)
  })
})

describe("Company's person_payees setting", () => {
  it('reads one counterparty per line with blank lines dropped, writes them back the same way, and holds none by default', () => {
    const { settings, problems } = parseSettings([{ key: 'person_payees', value: 'Ana Horvat\n \nMarko Kovač\n' }])

    expect(problems).toEqual([])
    expect(settings.personPayees).toEqual(['Ana Horvat', 'Marko Kovač'])
    expect(settingsTabEntries(settings, null)).toContainEqual({ key: 'person_payees', value: 'Ana Horvat\nMarko Kovač' })
    expect(DEFAULT_SETTINGS.personPayees).toEqual([])
  })

  it('still reports a key it does not know', () => {
    expect(parseSettings([{ key: 'person_payee', value: 'Ana Horvat' }]).problems.map((problem) => companyLabelInWords(problem.label))).toEqual(['person_payee'])
  })

  it('adds a counterparty to the list, and a first one as a new row', () => {
    const first = changesOf((unit) => treatCounterpartyAsPerson(unit, spendingRead([]), 'Ana Horvat', true))
    expect(first.map(({ change }) => change)).toMatchObject([{ verb: 'add', after: { key: 'person_payees', value: 'Ana Horvat' } }])

    const held = companyRow('Ana Horvat')
    const second = changesOf((unit) => treatCounterpartyAsPerson(unit, spendingRead([held]), 'Marko Kovač', true))
    expect(second.map(({ change }) => change)).toMatchObject([{ verb: 'change', before: held, after: { key: 'person_payees', value: 'Ana Horvat\nMarko Kovač' } }])
  })

  it('removes a counterparty by the same words, and the row with the last one', () => {
    const two = companyRow('Ana Horvat\nMarko Kovač')
    expect(changesOf((unit) => treatCounterpartyAsPerson(unit, spendingRead([two]), 'HORVAT ANA', false)).map(({ change }) => change)).toMatchObject([
      { verb: 'change', before: two, after: { key: 'person_payees', value: 'Marko Kovač' } },
    ])

    const one = companyRow('Ana Horvat')
    expect(changesOf((unit) => treatCounterpartyAsPerson(unit, spendingRead([one]), 'ana horvat', false)).map(({ change }) => change)).toMatchObject([{ verb: 'remove', before: one }])
  })

  it('keeps an Undo, as every write to the settings does', () => {
    expect(COMPANY_SETTING_WRITES.undoable).toBe(true)
  })

  it('is never told to the chat', () => {
    const told = companyAssistant(
      HR_DOO_ASSISTANT,
      { status: () => 'none', workbook: () => null, records: () => null, rates: () => NO_RATES, statementMail: () => ({ readAt: null, stopped: false }) },
      () => [],
    ).settings.map((setting) => setting.key)

    expect(told).toContain('company_name')
    expect(told).not.toContain(COMPANY_PERSON_PAYEES_KEY)
  })
})
