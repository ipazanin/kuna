import { language } from '../../../../shared/text/language'
import { plural } from '../../../../shared/text/translation'
import type { EnglishForms, Translation } from '../../../../shared/text/translation'
import { words as bookProblemWords } from '../../workbook/application/words'
import { BUCKETS } from '../../workbook/domain/bucket'
import {
  BILLING_SETTING_KEYS,
  CLIENT_PAYMENTS_PLACED_KEY,
  INVOICING_SETTING_KEYS,
  PERSON_PAYEES_KEY,
  STATEMENTS_MAIL_KEY,
  STATEMENTS_MAIL_READ_TO_KEY,
  TRIP_FOLDER_KEY,
  bucketLabelKey,
  settingsErrors,
} from '../domain/settings'
import type { InvoicingField, Settings, SettingsField } from '../domain/settings'
import type { SettingProblem } from '../domain/settingProblem'
import { words as settingWords } from '../domain/words'

// Croatian addresses the reader as vi, written lowercase inside a sentence. Buttons take the short imperative: Spremi, Poništi, Obriši.

export const en = {
  /** Why a write to the settings tab is refused. */
  settings: {
    keyOnRows: (key: string, rows: number) => `The settings tab sets "${key}" on ${rows} rows. Keep one of them in an export and open that file again.`,
  },
  /** What names a category outside its tab, as a refusal and the editor's lock say it. */
  uses: {
    ledgerRows: (count: number): EnglishForms => ({ one: `${count} ledger row`, other: `${count} ledger rows` }),
    splitParts: (count: number): EnglishForms => ({ one: `${count} split part`, other: `${count} split parts` }),
    rule: (id: string) => `the rule ${id}`,
    rules: (ids: string) => `the rules ${ids}`,
    ruleWithoutId: 'one without an id',
  },
}

export const hr: Translation<typeof en> = {
  settings: {
    keyOnRows: (key, rows) =>
      `Postavka „${key}” postavljena je u ${rows} ${plural({ one: 'retku', few: 'retka', other: 'redaka' }, rows)} kartice postavki. U izvozu zadržite jedan od njih i ponovno otvorite tu datoteku.`,
  },
  uses: {
    ledgerRows: (count) => ({ one: `${count} stavka evidencije`, few: `${count} stavke evidencije`, other: `${count} stavki evidencije` }),
    splitParts: (count) => ({ one: `${count} dio podjele`, few: `${count} dijela podjele`, other: `${count} dijelova podjele` }),
    rule: (id) => `pravilo „${id}”`,
    rules: (ids) => `pravila ${ids}`,
    ruleWithoutId: 'jedno bez oznake',
  },
}

export const words = language === 'hr' ? hr : en

/** Each of core's settings keys by the label its screen shows. */
function coreSettingLabels(): Readonly<Record<string, string>> {
  const labels = settingWords.settingLabels
  return {
    template_version: labels.templateVersion,
    [CLIENT_PAYMENTS_PLACED_KEY]: labels.clientPaymentsPlaced,
    company_name: labels.companyName,
    currency: labels.currency,
    number_locale: labels.numberLocale,
    ...Object.fromEntries(BUCKETS.map((bucket) => [bucketLabelKey(bucket), labels.bucketLabel(bucket)])),
    owner_pay_module: labels.ownerPay,
    review_label: labels.reviewLabel,
    card_settlement_ibans: labels.cardIbans,
    [BILLING_SETTING_KEYS.monthlyAmount]: labels.billing.monthlyAmount,
    [BILLING_SETTING_KEYS.monthlyItem]: labels.billingItem(labels.billing.monthlyAmount),
    [BILLING_SETTING_KEYS.subscriptionAmount]: labels.billing.subscriptionAmount,
    [BILLING_SETTING_KEYS.subscriptionItem]: labels.billingItem(labels.billing.subscriptionAmount),
    [BILLING_SETTING_KEYS.bonusAmount]: labels.billing.bonusAmount,
    [BILLING_SETTING_KEYS.bonusItem]: labels.billingItem(labels.billing.bonusAmount),
    [BILLING_SETTING_KEYS.client]: labels.billing.client,
    ...Object.fromEntries(Object.entries(INVOICING_SETTING_KEYS).map(([field, key]) => [key, labels.invoicing[field as InvoicingField]])),
    [TRIP_FOLDER_KEY]: labels.tripFolderId,
    [STATEMENTS_MAIL_KEY]: labels.statementsMail,
    [STATEMENTS_MAIL_READ_TO_KEY]: labels.statementsMailReadTo,
    statements_mail_from: labels.statementsMailFrom,
    statements_mail_subject: labels.statementsMailSubject,
    [PERSON_PAYEES_KEY]: labels.personPayees,
  }
}

/** What a key's screen calls it, core's or one of `packLabels`, and any other key, such as a retired one, as it is stored. */
export function companySettingLabel(key: string, packLabels: Readonly<Record<string, string>>): string {
  return coreSettingLabels()[key] ?? packLabels[key] ?? key
}

/** What is wrong with settings typed in the app, by field, in the screen's words. */
export function settingsErrorsInWords(settings: Settings): Partial<Record<SettingsField, string>> {
  const worded: Partial<Record<SettingsField, string>> = {}
  for (const [field, problem] of Object.entries(settingsErrors(settings)) as [SettingsField, SettingProblem][]) {
    worded[field] = bookProblemWords.bookProblem(problem)
  }
  return worded
}
