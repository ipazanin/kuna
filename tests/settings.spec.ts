import { describe, expect, it } from 'vitest'

import {
  DEFAULT_SETTINGS,
  SETTING_DEFINITIONS,
  amountLocaleOf,
  changedPackSettings,
  packSettingKeys,
  parseSettings as parseSettingFacts,
  readPackSettings as readPackSettingFacts,
  readSettingsTab as readSettingsTabFacts,
  companySettingCodec,
  settingsTabEntries,
  unreadSettingKeys,
} from '../src/apps/company/settings/domain/settings'
import type { PackSettings, SettingEntry } from '../src/apps/company/settings/domain/settings'
import { companySettingLabel, settingsErrorsInWords } from '../src/apps/company/settings/application/words'
import { costLabelsInSentence, inSentence, lineLabel } from '../src/apps/company/settings/presentation/profitAndLossWords'
import { companyLabelInWords, en as companyEn, hr as companyHr } from '../src/apps/company/workbook/application/words'
import type { CompanyBookProblem } from '../src/apps/company/workbook/domain/companyBookProblem'
import type { RecordProblem } from '../src/shared/storage/domain/recordsRead'
import type { SettingRow } from '../src/shared/storage/domain/settingRows'
import { presentedTransactions, shownLines } from '../src/apps/company/settings/domain/profitAndLossLabels'
import { bucketTotals } from '../src/apps/company/workbook/domain/bucketTotals'
import { SETTING_RECORDS } from '../src/apps/company/workbook/domain/coreKinds'
import { euros, ledger } from './fixtures/ledger'
import { recordIdOf } from '../src/shared/storage/domain/recordId'
import { storedFieldOf } from '../src/shared/storage/domain/storedFields'
import { COMPANY_FACT_SETTINGS, companyFactsErrors, typedLoanInterest } from '../src/apps/company/packs/hr-doo/domain/companyFacts'
import { percentFromBasisPoints } from '../src/shared/money/percent'
import { companyFactsErrorsInWords, en as hrDooWords, hrDooSettingLabels } from '../src/apps/company/packs/hr-doo/application/words'

/** A cell of the value column, undefined for a blank one. */
type Cell = string | number | boolean | undefined

const SETTINGS = companySettingCodec(
  () => COMPANY_FACT_SETTINGS as PackSettings<unknown>,
  (key) => companySettingLabel(key, hrDooSettingLabels('en')),
)

/** The settings rows a tab of these cells holds, each value typed by its key as reading the workbook types it. */
function rows(...entries: [string, Cell][]): SettingRow[] {
  return entries.map(([key, value]) => SETTINGS.make(value === undefined ? { key: storedFieldOf(key) } : { key: storedFieldOf(key), value: storedFieldOf(value) }, recordIdOf(SETTING_RECORDS, key)))
}

/** A read of the settings with each problem in English, as the screens and the figure digest word it. */
function inEnglish<Read extends { readonly problems: readonly RecordProblem<CompanyBookProblem>[] }>(read: Read): Omit<Read, 'problems'> & { readonly problems: RecordProblem<string>[] } {
  return { ...read, problems: read.problems.map((problem) => ({ ...problem, reason: companyEn.bookProblem(problem.reason) })) }
}

function parseSettings(rows: readonly SettingEntry[], packKeys?: ReadonlySet<string>) {
  return inEnglish(parseSettingFacts(rows, packKeys))
}

function readPackSettings<Values>(rows: readonly SettingEntry[], pack: PackSettings<Values>) {
  return inEnglish(readPackSettingFacts(rows, pack))
}

function readSettingsTab<Values>(rows: readonly SettingEntry[], pack: PackSettings<Values> | null) {
  return inEnglish(readSettingsTabFacts(rows, pack))
}

function settingProblem(key: string, reason: string) {
  return { id: recordIdOf(SETTING_RECORDS, key), label: [key], reason }
}

describe('parseSettings', () => {
  it('gives the defaults, which are how the app behaved before settings, for an empty tab', () => {
    expect(parseSettings([])).toEqual({ settings: DEFAULT_SETTINGS, problems: [] })
    expect(DEFAULT_SETTINGS).toMatchObject({ currency: 'EUR', numberLocale: '', ownerPayModule: false })
  })

  it('writes amounts in the language while number_locale is blank, and in the locale it names once set', () => {
    expect(amountLocaleOf(parseSettings(rows(['number_locale', undefined])).settings)).toBe('en-GB')
    expect(amountLocaleOf(parseSettings(rows(['number_locale', 'de-DE'])).settings)).toBe('de-DE')
  })

  it('reads every key, whatever the case of the key and the type of the cell', () => {
    const { settings, problems } = parseSettings(
      rows(
        ['template_version', 1],
        ['Company_Name', '  Example Studio '],
        ['currency', 'gbp'],
        ['number_locale', 'de-DE'],
        ['label_owner_pay', 'Drawings'],
        ['owner_pay_module', 'no'],
        ['review_label', 'Ana'],
      ),
    )

    expect(problems).toEqual([])
    expect(settings).toEqual({
      ...DEFAULT_SETTINGS,
      companyName: 'Example Studio',
      currency: 'GBP',
      numberLocale: 'de-DE',
      bucketLabels: { ...DEFAULT_SETTINGS.bucketLabels, 'owner-pay': 'Drawings' },
      ownerPayModule: false,
      reviewLabel: 'ana',
    })
  })

  it('falls back to the default for a value that does not hold, and says which key', () => {
    const { settings, problems } = parseSettings(rows(['currency', 'EURO'], ['currency', 'USD'], ['number_locale', 'not a locale!'], ['owner_pay_module', 'maybe'], ['review_label', 'ai']))

    expect(settings).toEqual(DEFAULT_SETTINGS)
    expect(problems.map((problem) => companyLabelInWords(problem.label))).toEqual(['currency', 'currency', 'number_locale', 'owner_pay_module', 'review_label'])
    expect(problems.slice(0, 2).map((problem) => problem.reason)).toEqual(['set on more than one row, so the default is used', 'set on more than one row, so the default is used'])
  })

  it('reads the import profiles older books still hold as retired keys, which report nothing and are not offered for removal', () => {
    const profiles = rows(['import_profile_bank', 'account=main; date=1; amount=2'], ['import_profile_bank', 'nonsense'], ['import_profile_other', ''])
    const { settings, problems } = parseSettings(profiles)

    expect(settings).toEqual(DEFAULT_SETTINGS)
    expect(problems).toEqual([])
    expect(unreadSettingKeys(profiles, null)).toEqual(new Map())
  })

  it('refuses a currency the cents arithmetic cannot hold', () => {
    const { settings, problems } = parseSettings(rows(['currency', 'KWD']))

    expect(settings.currency).toBe('EUR')
    expect(problems[0]?.reason).toMatch(/3 decimals/)
  })

  it('keeps an unknown key out of the settings and reports it', () => {
    expect(parseSettings(rows(['theme', 'dark'])).problems).toEqual([settingProblem('theme', 'not a setting this app knows, so it is kept but not used')])
  })

  it('treats a blank value as the default, without a problem', () => {
    expect(parseSettings(rows(['currency', '  '], ['company_name', undefined]))).toEqual({ settings: DEFAULT_SETTINGS, problems: [] })
  })

  it('puts every bucket label back when two buckets would share one', () => {
    const { settings, problems } = parseSettings(rows(['label_taxes', 'Costs'], ['label_operating', 'costs']))

    expect(settings.bucketLabels).toEqual(DEFAULT_SETTINGS.bucketLabels)
    expect(problems).toHaveLength(1)
  })

  it("reads Kuna's name for a bucket in either language as no label of the file's own", () => {
    const { settings, problems } = parseSettings(rows(['label_income', 'Prihodi'], ['label_operating', 'Operating cost'], ['label_taxes', 'Duties']))

    expect(settings.bucketLabels).toEqual({ ...DEFAULT_SETTINGS.bucketLabels, taxes: 'Duties' })
    expect(problems).toEqual([])
  })

  it("puts every bucket label back when one takes another bucket's name in either language, whatever the language on screen", () => {
    for (const taken of ['Income', 'prihodi']) {
      const { settings, problems } = parseSettings(rows(['label_taxes', taken]))

      expect(settings.bucketLabels).toEqual(DEFAULT_SETTINGS.bucketLabels)
      expect(problems.map((problem) => problem.reason)).toEqual([`Taxes is labelled "${taken}", which is already Kuna's name for Income, so every bucket label is back to its default`])
    }
  })

  it('names the buckets of a label that takes a name in Croatian without their ids', () => {
    const { problems } = parseSettingFacts(rows(['label_taxes', 'prihodi']))

    expect(problems.map((problem) => companyHr.bookProblem(problem.reason))).toEqual([
      'Skupina „Porezi” ima naziv „prihodi”, a to je već Kunin naziv skupine „Prihodi”, pa su svi nazivi skupina vraćeni na zadane',
    ])
  })

  it('says both buckets are labelled alike only when each is labelled with the name', () => {
    const { settings, problems } = parseSettingFacts(rows(['label_income', 'Revenue'], ['label_taxes', 'Revenue']))

    expect(settings.bucketLabels).toEqual(DEFAULT_SETTINGS.bucketLabels)
    expect(problems.map((problem) => companyEn.bookProblem(problem.reason))).toEqual(['Income and Taxes are both labelled "Revenue", so every bucket label is back to its default'])
    const croatian = problems.map((problem) => companyHr.bookProblem(problem.reason))
    expect(croatian).toEqual(['„Prihodi” i „Porezi” imaju isti naziv „Revenue”, pa su svi nazivi skupina vraćeni na zadane'])
    expect(croatian.join(' ')).not.toMatch(/\b(income|taxes)\b/)
  })

  it('reports a newer template version and reads the rest', () => {
    const { settings, problems } = parseSettings(rows(['template_version', 2], ['currency', 'USD']))

    expect(settings).toMatchObject({ templateVersion: 1, currency: 'USD' })
    expect(problems[0]?.reason).toMatch(/version 2/)
  })

  it('reads back what it writes', () => {
    const custom = { ...DEFAULT_SETTINGS, companyName: 'Studio', currency: 'CHF', ownerPayModule: false }
    const written = settingsTabEntries(custom, null)

    expect(parseSettings(written)).toEqual({ settings: custom, problems: [] })
    expect(written.map((entry) => entry.key)).toEqual(SETTING_DEFINITIONS.map((definition) => definition.key))
  })
})

describe('card_settlement_ibans', () => {
  it('reads a comma-separated list of IBANs, normalised, and writes it back the same way', () => {
    const { settings, problems } = parseSettings(rows(['card_settlement_ibans', 'xx66 fake 0000 0000 99, , XX93FAKE0000000098']))

    expect(problems).toEqual([])
    expect(settings.cardSettlementIbans).toEqual(['XX66FAKE0000000099', 'XX93FAKE0000000098'])
    expect(parseSettings(rows(...settingsTabEntries(settings, null).map(({ key, value }) => [key, value] as [string, Cell]))).settings).toEqual(settings)
  })

  it('reports an entry that is not an IBAN, or whose check digits do not hold, and keeps the default', () => {
    const { settings, problems } = parseSettings(rows(['card_settlement_ibans', 'XX66FAKE0000000099, card account, XX00FAKE0000000098']))

    expect(settings.cardSettlementIbans).toEqual([])
    expect(problems).toEqual([settingProblem('card_settlement_ibans', '"CARDACCOUNT", "XX00FAKE0000000098" are not IBANs, so the default is used')])
    expect(settingsErrorsInWords({ ...DEFAULT_SETTINGS, cardSettlementIbans: ['NOPE'] }).cardSettlementIbans).toBe('"NOPE" is not an IBAN')
  })

  it('is empty by default and listed in the template', () => {
    expect(DEFAULT_SETTINGS.cardSettlementIbans).toEqual([])
    expect(settingsTabEntries(DEFAULT_SETTINGS, null)).toContainEqual({ key: 'card_settlement_ibans', value: '' })
  })
})

describe('statements_folder', () => {
  it('reads without a problem from an older file and is no longer listed, since statements now come by mail or through Import', () => {
    const { settings, problems } = parseSettings(rows(['statements_folder', 'finance/statements']))

    expect(problems).toEqual([])
    expect(settings).toEqual(DEFAULT_SETTINGS)
    expect(settingsTabEntries(DEFAULT_SETTINGS, null).map(({ key }) => key)).not.toContain('statements_folder')
  })
})

describe('the mail keys', () => {
  it("reads the bank's statement mail switch as on while its cell is blank or missing, and off only when it says so", () => {
    expect(DEFAULT_SETTINGS.statementsMail).toBe(true)
    expect(parseSettings(rows(['statements_mail', ''])).settings.statementsMail).toBe(true)
    expect(parseSettings(rows(['statements_mail', 'FALSE'])).settings.statementsMail).toBe(false)
    expect(parseSettings(rows(['statements_mail', 'no'])).settings.statementsMail).toBe(false)
    expect(parseSettings(rows(['statements_mail', 'maybe'])).problems).toHaveLength(1)
  })

  it('read no bank mail by default, both listed blank in the template', () => {
    expect(DEFAULT_SETTINGS).toMatchObject({ statementsMailFrom: [], statementsMailSubject: '' })
    expect(settingsTabEntries(DEFAULT_SETTINGS, null).filter((entry) => ['statements_mail_from', 'statements_mail_subject'].includes(entry.key))).toEqual([
      { key: 'statements_mail_from', value: '' },
      { key: 'statements_mail_subject', value: '' },
    ])
  })

  it('read the senders as lower-case addresses and the subject trimmed, and write them back the same way', () => {
    const { settings, problems } = parseSettings(rows(['statements_mail_from', 'Statements@Bank.example.com, notices@bank.example.com'], ['statements_mail_subject', ' Izvadak ']))

    expect(problems).toEqual([])
    expect(settings).toMatchObject({ statementsMailFrom: ['statements@bank.example.com', 'notices@bank.example.com'], statementsMailSubject: 'Izvadak' })
    expect(parseSettings(rows(...settingsTabEntries(settings, null).map(({ key, value }) => [key, value] as [string, Cell]))).settings).toEqual(settings)
  })

  it('fall back for an address that is not one and a subject with a double quote, and say which key', () => {
    const { settings, problems } = parseSettings(rows(['statements_mail_from', 'bank'], ['statements_mail_subject', '"Izvadak"']))

    expect(settings).toMatchObject({ statementsMailFrom: [], statementsMailSubject: '' })
    expect(problems).toEqual([
      settingProblem('statements_mail_from', '"bank" is not a mail address, so the default is used'),
      settingProblem('statements_mail_subject', 'a subject cannot hold a double quote, which would end the phrase Gmail searches for, so the default is used'),
    ])
  })

  it('need a subject with a sender when typed in the app, so other mail from the bank is left alone', () => {
    expect(settingsErrorsInWords({ ...DEFAULT_SETTINGS, statementsMailFrom: ['statements@bank.example.com'] })).toEqual({
      statementsMailSubject: 'name the words before the statement number in the subject, so other mail from the bank is left alone',
    })
    expect(settingsErrorsInWords({ ...DEFAULT_SETTINGS, statementsMailFrom: ['statements@bank.example.com'], statementsMailSubject: 'Izvadak' })).toEqual({})
  })
})

describe('company facts', () => {
  it('default to no registration day, the accrual return, the invoice principle and owner loans at 0%', () => {
    expect(COMPANY_FACT_SETTINGS.defaults).toEqual({
      companyRegistered: null,
      citReturn: 'pd',
      vatPrinciple: 'invoice',
      depreciationDoubled: false,
      ownerLoanInterest: 0,
    })
  })

  it('read every key, a registration day from a date cell or from text, and write them back the same way', () => {
    const { values, problems } = readPackSettings(
      rows(['hr_company_registered', 45789], ['hr_cit_return', 'PD-NN'], ['hr_vat_principle', 'cash'], ['hr_depreciation_doubled', 'TRUE'], ['hr_owner_loan_interest', '2.5%']),
      COMPANY_FACT_SETTINGS,
    )

    expect(problems).toEqual([])
    expect(values).toEqual({
      companyRegistered: '2025-05-12',
      citReturn: 'pd-nn',
      vatPrinciple: 'cash',
      depreciationDoubled: true,
      ownerLoanInterest: 250,
    })
    expect(readPackSettings(rows(['hr_company_registered', '2025-05-12']), COMPANY_FACT_SETTINGS).values.companyRegistered).toBe('2025-05-12')
    const written = settingsTabEntries(DEFAULT_SETTINGS, { settings: COMPANY_FACT_SETTINGS, values })
    expect(readPackSettings(rows(...written.map(({ key, value }) => [key, value] as [string, Cell])), COMPANY_FACT_SETTINGS).values).toEqual(values)
  })

  it('are stored typed by their key: a date cell as its day, a flag the app wrote as a flag, and anything else as text', () => {
    expect(rows(['hr_company_registered', 45789], ['hr_depreciation_doubled', false], ['hr_owner_loan_interest', 0.02])).toMatchObject([
      { key: 'hr_company_registered', value: '2025-05-12' },
      { key: 'hr_depreciation_doubled', value: 'FALSE' },
      { key: 'hr_owner_loan_interest', value: '0.02' },
    ])
    expect(SETTINGS.fieldsOf({ id: recordIdOf(SETTING_RECORDS, 'x'), key: 'hr_depreciation_doubled', value: 'TRUE' })).toEqual({ key: 'hr_depreciation_doubled', value: true })
    expect(SETTINGS.fieldsOf({ id: recordIdOf(SETTING_RECORDS, 'x'), key: 'hr_depreciation_doubled', value: 'yes' })).toEqual({ key: 'hr_depreciation_doubled', value: 'yes' })
    expect(SETTINGS.fieldsOf({ id: recordIdOf(SETTING_RECORDS, 'x'), key: 'company_name', value: 'TRUE' })).toEqual({ key: 'company_name', value: 'TRUE' })
    expect(SETTINGS.fieldsOf({ id: recordIdOf(SETTING_RECORDS, 'x'), key: 'hr_company_registered', value: '' })).toEqual({ key: 'hr_company_registered' })
  })

  it('are left to the pack by the core parser, which neither reads nor reports them', () => {
    expect(parseSettings(rows(['hr_cit_return', 'pd'], ['hr_company_registered', 'unknown']), packSettingKeys(COMPANY_FACT_SETTINGS))).toEqual({ settings: DEFAULT_SETTINGS, problems: [] })
    expect(parseSettings(rows(['hr_cit_return', 'pd'])).problems).toEqual([settingProblem('hr_cit_return', 'not a setting this app knows, so it is kept but not used')])
  })

  it('report the owner keys that the director row on the employees tab holds as keys the app does not know', () => {
    expect(
      parseSettings(rows(['hr_residence_city', 'Zagreb'], ['hr_birth_year', 1990], ['hr_pension_pillar_2', true], ['hr_dependants', 0]), packSettingKeys(COMPANY_FACT_SETTINGS)).problems.map(
        (problem) => companyLabelInWords(problem.label),
      ),
    ).toEqual(['hr_residence_city', 'hr_birth_year', 'hr_pension_pillar_2', 'hr_dependants'])
  })

  it('read the retired rows of the accountant’s mail and the typed VAT ID silently, list none of them as unread, and leave them out of a save', () => {
    const retired = rows(
      ['hr_accountant_sync', true],
      ['hr_accountant_mail_from', 'office@bookkeeper.example.com'],
      ['hr_payroll_mail_sync', 'TRUE'],
      ['hr_vat_mail_sync', false],
      ['hr_invoices_mail_sync', 'TRUE'],
      ['hr_payroll_mail_subject', 'Plaća za'],
      ['hr_vat_mail_subject', 'PDV "za"'],
      ['hr_invoices_mail_subject', 'Račun za'],
      ['hr_payroll_folder', 'finance/payroll'],
      ['hr_vat_returns_folder', ' / '],
      ['hr_incoming_invoices_folder', 'finance/incoming-invoices'],
      ['invoice_vat_id', 'HR00000000000'],
      ['old_switch', 'TRUE'],
    )
    const read = readSettingsTab(retired, COMPANY_FACT_SETTINGS)

    expect(read.problems).toEqual([settingProblem('old_switch', 'not a setting this app knows, so it is kept but not used')])
    expect(read.packValues).toEqual(COMPANY_FACT_SETTINGS.defaults)
    expect(unreadSettingKeys(retired, COMPANY_FACT_SETTINGS as PackSettings<unknown>)).toEqual(new Map([['old_switch', 1]]))
    expect(changedPackSettings(COMPANY_FACT_SETTINGS, COMPANY_FACT_SETTINGS.defaults, { ...COMPANY_FACT_SETTINGS.defaults, citReturn: 'pd-nn' })).toEqual([{ key: 'hr_cit_return', value: 'pd-nn' }])
  })

  it('change only the keys whose value differs, in template order', () => {
    const before = COMPANY_FACT_SETTINGS.defaults

    expect(changedPackSettings(COMPANY_FACT_SETTINGS, before, { ...before, ownerLoanInterest: 200, citReturn: 'pd-nn' })).toEqual([
      { key: 'hr_cit_return', value: 'pd-nn' },
      { key: 'hr_owner_loan_interest', value: '2%' },
    ])
  })

  it('fall back to the default for a value that does not hold, and say which key', () => {
    const { values, problems } = readPackSettings(
      rows(['hr_company_registered', '12.05.2025.'], ['hr_cit_return', 'cash'], ['hr_vat_principle', 'monthly'], ['hr_depreciation_doubled', 'perhaps']),
      COMPANY_FACT_SETTINGS,
    )

    expect(values).toEqual(COMPANY_FACT_SETTINGS.defaults)
    expect(problems).toEqual([
      settingProblem('hr_company_registered', '"12.05.2025." is not a date such as 2025-05-12, so the default is used'),
      settingProblem('hr_cit_return', '"cash" is neither pd nor pd-nn, so the default is used'),
      settingProblem('hr_vat_principle', '"monthly" is neither invoice nor cash, so the default is used'),
      settingProblem('hr_depreciation_doubled', '"perhaps" is neither TRUE nor FALSE, so the default is used'),
    ])
    expect(companyFactsErrors(COMPANY_FACT_SETTINGS.defaults)).toEqual({})
  })

  it('read the owner loan interest as a percentage cell or as a percent typed as text', () => {
    const rate = (cell: Cell) => readPackSettings(rows(['hr_owner_loan_interest', cell]), COMPANY_FACT_SETTINGS)
    expect(rate('2%').values.ownerLoanInterest).toBe(200)
    expect(rate('2,5 %').values.ownerLoanInterest).toBe(250)
    expect(rate('0.5%').values.ownerLoanInterest).toBe(50)
    expect(rate(0).values.ownerLoanInterest).toBe(0)
    expect(rate(2).problems).toEqual([settingProblem('hr_owner_loan_interest', '2 reads as 200%. Write the rate with its percent sign, such as 2%, so the default is used')])
    expect(rate('two').problems[0]?.reason).toBe('"two" is not a rate such as 2%, so the default is used')
    expect(rate(-0.01).problems[0]?.reason).toBe('use a rate from 0% to 100% with at most two decimals, such as 2%, so the default is used')
    expect(rate('2.345%').problems[0]?.reason).toBe('use a rate from 0% to 100% with at most two decimals, such as 2%, so the default is used')
    expect(rate('0.8%').values.ownerLoanInterest).toBe(80)
    expect(rate('100%').values.ownerLoanInterest).toBe(10_000)
    expect(rate('100.01%').problems[0]?.reason).toBe('use a rate from 0% to 100% with at most two decimals, such as 2%, so the default is used')
    expect(companyFactsErrorsInWords({ ...COMPANY_FACT_SETTINGS.defaults, ownerLoanInterest: null }, 'en').ownerLoanInterest).toBe('use a rate from 0% to 100% with at most two decimals, such as 2%')
  })

  it('say what a cell above 1 reads as without float noise', () => {
    const read = readPackSettings(rows(['hr_owner_loan_interest', 2.3]), COMPANY_FACT_SETTINGS)
    expect(read.problems[0]?.reason).toContain('2.3 reads as 230%.')
    expect(hrDooWords.problems.rateAboveOne(2.3)).toBe('amount 2.3 reads as 230%. Enter the rate as a percentage cell, such as 10%')
  })

  it('refuse a rate with no percent sign, saying both readings, and read back what the app writes', () => {
    const rate = (cell: Cell) => readPackSettings(rows(['hr_owner_loan_interest', cell]), COMPANY_FACT_SETTINGS)
    for (const [cell, readings] of [
      [0.8, ['0.8%', '80%']],
      [0.5, ['0.5%', '50%']],
      ['0.5', ['0.5%', '50%']],
      [1, ['1%', '100%']],
      [0.02, ['0.02%', '2%']],
    ] as const) {
      const read = rate(cell)
      expect(read.values.ownerLoanInterest).toBe(0)
      expect(read.problems[0]?.reason).toContain(`so it could be ${readings[0]} or ${readings[1]}`)
    }
    const definition = COMPANY_FACT_SETTINGS.definitions.find((candidate) => candidate.key === 'hr_owner_loan_interest')!
    for (const ownerLoanInterest of [0, 1, 50, 200, 265, 10_000]) {
      const written = definition.valueOf({ ...COMPANY_FACT_SETTINGS.defaults, ownerLoanInterest: percentFromBasisPoints(ownerLoanInterest) })
      expect(rate(written)).toMatchObject({ values: { ownerLoanInterest }, problems: [] })
    }
  })

  it.each([
    ['', 0],
    ['  ', 0],
    ['0.8', 80],
    ['0,8', 80],
    ['2.5', 250],
    ['2,65', 265],
    ['100', 10_000],
    ['100.01', null],
    ['2.345', null],
    ['-1', null],
    ['two', null],
    ['2%', null],
  ])('read %j typed into the facts card as a percent, %j basis points', (typed, points) => {
    expect(typedLoanInterest(typed)).toBe(points)
  })

  it('are listed in the template with their defaults, a blank registration day among them', () => {
    expect(settingsTabEntries(DEFAULT_SETTINGS, { settings: COMPANY_FACT_SETTINGS, values: COMPANY_FACT_SETTINGS.defaults }).filter((entry) => entry.key.startsWith('hr_'))).toEqual([
      { key: 'hr_company_registered', value: '' },
      { key: 'hr_cit_return', value: 'pd' },
      { key: 'hr_vat_principle', value: 'invoice' },
      { key: 'hr_depreciation_doubled', value: 'FALSE' },
      { key: 'hr_owner_loan_interest', value: '0%' },
    ])
  })
})

describe('billing terms', () => {
  it('default to blank, so the billing plan fills nothing until they are set', () => {
    expect(DEFAULT_SETTINGS.billing).toEqual({
      monthlyAmount: null,
      monthlyItem: '',
      subscriptionAmount: null,
      subscriptionItem: '',
      bonusAmount: null,
      bonusItem: '',
      client: '',
    })
    expect(settingsTabEntries(DEFAULT_SETTINGS, null).filter((entry) => entry.key.startsWith('billing_'))).toEqual([
      { key: 'billing_monthly_amount', value: '' },
      { key: 'billing_monthly_item', value: '' },
      { key: 'billing_subscription_amount', value: '' },
      { key: 'billing_subscription_item', value: '' },
      { key: 'billing_bonus_amount', value: '' },
      { key: 'billing_bonus_item', value: '' },
      { key: 'billing_client', value: '' },
    ])
  })

  it('read amounts in cents from a number or text, items as written and the client in lower case, and write them back the same way', () => {
    const { settings, problems } = parseSettings(
      rows(
        ['billing_monthly_amount', 5000],
        ['billing_monthly_item', ' Monthly Fee '],
        ['billing_subscription_amount', '199.99'],
        ['billing_subscription_item', 'Subscription'],
        ['billing_bonus_amount', 8000],
        ['billing_bonus_item', 'Bonus'],
        ['billing_client', 'North'],
      ),
    )

    expect(problems).toEqual([])
    expect(settings.billing).toEqual({
      monthlyAmount: 500000,
      monthlyItem: 'Monthly Fee',
      subscriptionAmount: 19999,
      subscriptionItem: 'Subscription',
      bonusAmount: 800000,
      bonusItem: 'Bonus',
      client: 'north',
    })
    expect(parseSettings(rows(...settingsTabEntries(settings, null).map(({ key, value }) => [key, value] as [string, Cell]))).settings).toEqual(settings)
  })

  it('fall back to blank for an amount that is not above zero, and say which key', () => {
    const { settings, problems } = parseSettings(rows(['billing_monthly_amount', 'a lot'], ['billing_bonus_amount', -10], ['billing_monthly_item', 'x'.repeat(61)]))

    expect(settings.billing).toEqual(DEFAULT_SETTINGS.billing)
    expect(problems).toEqual([
      settingProblem('billing_monthly_amount', 'use an amount above zero, such as 7200, so the default is used'),
      settingProblem('billing_bonus_amount', 'use an amount above zero, such as 7200, so the default is used'),
      settingProblem('billing_monthly_item', 'an item can be at most 60 characters, so the default is used'),
    ])
  })

  it('need an item beside each amount before the editor saves them', () => {
    const errors = settingsErrorsInWords({ ...DEFAULT_SETTINGS, billing: { ...DEFAULT_SETTINGS.billing, monthlyAmount: euros(5000), bonusItem: 'Bonus', subscriptionAmount: euros(-0.01) } })

    expect(errors).toEqual({
      monthlyItem: 'name the item its rows carry on the outgoing-plan tab',
      subscriptionAmount: 'use an amount above zero, such as 7200',
      subscriptionItem: 'name the item its rows carry on the outgoing-plan tab',
    })
  })
})

describe('settingsErrors', () => {
  it('finds nothing wrong with the defaults', () => {
    expect(settingsErrorsInWords(DEFAULT_SETTINGS)).toEqual({})
  })

  it("refuses in English a bucket label that is Kuna's Croatian name for a line or another bucket", () => {
    const errors = settingsErrorsInWords({ ...DEFAULT_SETTINGS, bucketLabels: { ...DEFAULT_SETTINGS.bucketLabels, neutral: 'Neto', taxes: 'Prihodi' } })

    expect(errors).toEqual({ neutral: '"Neto" already names another line', taxes: 'Income already uses this label' })
  })

  it('names each field the editor must not save', () => {
    const errors = settingsErrorsInWords({
      ...DEFAULT_SETTINGS,
      currency: 'EU',
      numberLocale: '??',
      reviewLabel: 'rule',
      bucketLabels: { ...DEFAULT_SETTINGS.bucketLabels, taxes: 'Income', neutral: ' '.trim(), financing: 'Net' },
    })

    expect(Object.keys(errors).sort()).toEqual(['currency', 'financing', 'neutral', 'numberLocale', 'reviewLabel', 'taxes'])
  })

  it('names the company facts the editor must not save', () => {
    const errors = companyFactsErrorsInWords({ ...COMPANY_FACT_SETTINGS.defaults, ownerLoanInterest: null }, 'en')

    expect(errors).toEqual({ ownerLoanInterest: 'use a rate from 0% to 100% with at most two decimals, such as 2%' })
  })
})

describe('profit and loss labels', () => {
  const withoutOwnerPay = DEFAULT_SETTINGS
  const withOwnerPay = { ...DEFAULT_SETTINGS, ownerPayModule: true }

  it('names each line from the bucket labels', () => {
    const settings = { ...withOwnerPay, bucketLabels: { ...DEFAULT_SETTINGS.bucketLabels, operating: 'Running costs' } }

    expect(lineLabel(settings, 'operating')).toBe('Running costs')
    expect(lineLabel(settings, 'net')).toBe('Net')
    expect(costLabelsInSentence(settings)).toBe('running costs, taxes and owner pay')
  })

  it('hides owner pay and owner earns with the module off, as by default', () => {
    expect(shownLines(withoutOwnerPay)).toEqual(['income', 'operating', 'taxes', 'cost', 'net'])
    expect(costLabelsInSentence(withoutOwnerPay)).toBe('operating cost and taxes')
  })

  it('keeps an abbreviation as written inside a sentence', () => {
    expect(inSentence('VAT')).toBe('VAT')
    expect(inSentence('Operating cost')).toBe('operating cost')
  })

  it('counts owner-pay rows as operating cost with the module off, so costs and net stay the same', () => {
    const rows = ledger([
      { date: '2026-09-01', amount: 5000, category: 'revenue' },
      { date: '2026-09-02', amount: -300, category: 'travel' },
      { date: '2026-09-03', amount: -1100, category: 'salary-net' },
    ])

    const shown = bucketTotals(presentedTransactions(rows, withoutOwnerPay))
    const kept = bucketTotals(rows)

    expect(shown).toMatchObject({ operating: 140000, ownerPay: 0, cost: kept.cost, net: kept.net })
    expect(presentedTransactions(rows, withOwnerPay)).toBe(rows)
    expect(rows.map((row) => row.bucket)).toContain('owner-pay')
  })
})
