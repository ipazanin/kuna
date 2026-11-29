import { parseCivilDate } from '../../../../shared/calendar/civilDate'
import type { CivilDate } from '../../../../shared/calendar/civilDate'
import { amountOf, moneyFromAmount } from '../../../../shared/money/money'
import type { Money } from '../../../../shared/money/money'
import type { MoneyFormat } from '../../../../shared/money/moneyFormat'
import { normaliseIban } from '../../../../shared/text/fold'
import { intlLocale } from '../../../../shared/text/language'
import { BUCKETS } from '../../workbook/domain/bucket'
import type { DefinedBucket } from '../../workbook/domain/bucket'
import { SETTING_RECORDS } from '../../workbook/domain/coreKinds'
import { ibanListOf, isIban } from '../../../../shared/text/iban'
import { isValidOib } from '../../../../shared/text/oib'
import type { RecordCodec } from '../../../../shared/storage/domain/recordCodec'
import { amountText } from '../../../../shared/storage/domain/recordFields'
import { recordIdOf } from '../../../../shared/storage/domain/recordId'
import type { RecordProblem, RecordsRead } from '../../../../shared/storage/domain/recordsRead'
import type { StoredField } from '../../../../shared/storage/domain/storedFields'
import { sharedKeys } from '../../../../shared/storage/domain/sharedKeys'
import { ANY_VALUE, settingCodec } from '../../../../shared/storage/domain/settingRows'
import type { SettingChecks, SettingRow, SettingValueCheck } from '../../../../shared/storage/domain/settingRows'
import { DEFAULT_INVOICE_PATTERNS, invoicePatternProblem } from '../../invoicing/domain/invoiceTerms'
import { mailAddressesFault, mailAddressesOf, mailPhraseFault } from '../../../../shared/mail/domain/mailSource'
import type { MailSearchFault } from '../../../../shared/mail/domain/mailSource'
import { words as recordWords } from '../../../../shared/storage/domain/words'
import { personPayeesOf } from '../../../../shared/privacy/domain/personPayees'
import { personPayeesText } from './personPayeesSetting'
import { words } from './words'
import type { CompanyBookProblem, SettingRefusal } from '../../workbook/domain/companyBookProblem'
import type { LabelsClash, SettingProblem } from './settingProblem'

/** The workbook format this app writes. A higher number comes from a newer app. */
export const TEMPLATE_VERSION = 1

/**
 * Everything about a workbook that would otherwise be built into the app. The defaults are how the
 * app behaved before any of it was configurable, so a workbook without a `settings` tab reads the
 * same as before.
 */
export interface Settings {
  readonly templateVersion: number
  /** Whether the books store which invoice each client payment pays. Kuna turns it on when it starts placing them, and books without it match the payments to the invoices on every read. */
  readonly clientPaymentsPlaced: boolean
  /** Blank when unnamed. The app then uses the file's name. */
  readonly companyName: string
  /** An ISO 4217 code with at most two decimals, such as `EUR`. */
  readonly currency: string
  /** A BCP 47 tag, such as `en-GB`, for grouping and the decimal mark. Blank follows the language on screen. */
  readonly numberLocale: string
  /** What each bucket is called on screen. A label the file keeps as Kuna wrote it shows in the language on screen. The identifiers themselves never change. */
  readonly bucketLabels: Readonly<Record<DefinedBucket, string>>
  /** Off hides owner pay and owner earns. Owner-pay rows still count as costs. */
  readonly ownerPayModule: boolean
  /** The `flagged_by` value a person's confirmation will write. */
  readonly reviewLabel: string
  /** The bank accounts a card purchase settles against, normalised. The rules read such a row as a card purchase. */
  readonly cardSettlementIbans: readonly string[]
  readonly billing: BillingTerms
  readonly invoicing: InvoicingTerms
  /** Whether each sync reads the bank's statement mail, while a sender and a subject are named. Kuna settings can turn it off for every app's mail at once. */
  readonly statementsMail: boolean
  /** The addresses the bank mails statements from, in lower case. None leaves the bank's mail unread. */
  readonly statementsMailFrom: readonly string[]
  /** The phrase before the statement number in the subject of the bank's statement mail. Blank leaves the bank's mail unread. */
  readonly statementsMailSubject: string
  /** The day of the newest statement mail a sync filed or held, which the next search starts a week before. Null until a sync files one. */
  readonly statementsMailReadTo: CivilDate | null
  /** The counterparties the owner flagged as people, whose names the chat and the AI tasks send as aliases. */
  readonly personPayees: readonly string[]
  /** The Google Drive folder travel orders are filed under, by year, as the app's folder picker sets it. Blank until one is picked. */
  readonly tripFolderId: string
}

/**
 * What an invoice the app makes says about your company, and where it is filed and mailed from.
 * Blank text is left off the invoice. The number pattern, file path, mail texts and VAT note have
 * defaults, the invoice generator's own.
 */
export interface InvoicingTerms {
  /** Your company's name as the invoice prints it. */
  readonly name: string
  readonly address: string
  readonly country: string
  /** The company's OIB, eleven digits, which the invoice prints as its VAT ID. */
  readonly oib: string
  readonly phone: string
  readonly mail: string
  /** Normalised. The account the client pays into. */
  readonly iban: string
  readonly swift: string
  /** The bank the IBAN is with, for the footer. */
  readonly bank: string
  readonly courtRegister: string
  /** As printed, such as EUR 2,500.00 (fully paid-up). */
  readonly shareCapital: string
  /** Where the invoice is issued, printed before its date. */
  readonly place: string
  /** The issuing time the invoice prints, such as 17:00h. */
  readonly issueTime: string
  /** Who prepares and signs the invoice. */
  readonly signatory: string
  /** The signatory's role, such as director. */
  readonly signatoryTitle: string
  readonly numberPattern: string
  /** The Drive folder picked to file invoices under. Blank until one is picked. */
  readonly folderId: string
  readonly filePath: string
  readonly mailSubject: string
  readonly mailBody: string
  /** The note a reverse-charge invoice prints under its totals. */
  readonly reverseChargeNote: string
}

/** The company's VAT ID, which a Croatian company writes as HR and its OIB. Blank while the OIB is. */
export function companyVatId(terms: Pick<InvoicingTerms, 'oib'>): string {
  return terms.oib === '' ? '' : `HR${terms.oib}`
}

export const DEFAULT_REVERSE_CHARGE_NOTE = 'Not subject to VAT in accordance with Article 17 of the Croatian VAT Law - reverse charge'

/**
 * The amounts a client is billed on terms, which the billing plan shows and fills in from. Each
 * amount comes with the `item` text its rows carry on the `outgoing-plan` tab. Null and blank when not set.
 */
export interface BillingTerms {
  /** The fee for each worked month. */
  readonly monthlyAmount: Money | null
  readonly monthlyItem: string
  /** Subscriptions re-billed every month. */
  readonly subscriptionAmount: Money | null
  readonly subscriptionItem: string
  /** The bonus for a whole year, shown for reference and never filled in. */
  readonly bonusAmount: Money | null
  readonly bonusItem: string
  /** The client slug filled rows are for. */
  readonly client: string
}

/** The bucket labels new books store, which stay English whatever the language on screen. */
const STORED_BUCKET_LABELS: Readonly<Record<DefinedBucket, string>> = {
  income: 'Income',
  operating: 'Operating cost',
  taxes: 'Taxes',
  'owner-pay': 'Owner pay',
  financing: 'Financing',
  neutral: 'Neutral',
}

/** What each bucket is called on screen while the file keeps Kuna's label for it. */
export const DEFAULT_BUCKET_LABELS: Readonly<Record<DefinedBucket, string>> = words.bucketLabels

export const DEFAULT_SETTINGS: Settings = {
  templateVersion: TEMPLATE_VERSION,
  clientPaymentsPlaced: false,
  companyName: '',
  currency: 'EUR',
  numberLocale: '',
  bucketLabels: DEFAULT_BUCKET_LABELS,
  ownerPayModule: false,
  reviewLabel: 'human',
  cardSettlementIbans: [],
  billing: {
    monthlyAmount: null,
    monthlyItem: '',
    subscriptionAmount: null,
    subscriptionItem: '',
    bonusAmount: null,
    bonusItem: '',
    client: '',
  },
  invoicing: {
    name: '',
    address: '',
    country: '',
    oib: '',
    phone: '',
    mail: '',
    iban: '',
    swift: '',
    bank: '',
    courtRegister: '',
    shareCapital: '',
    place: '',
    issueTime: '',
    signatory: '',
    signatoryTitle: '',
    numberPattern: DEFAULT_INVOICE_PATTERNS.numberPattern,
    folderId: '',
    filePath: DEFAULT_INVOICE_PATTERNS.filePath,
    mailSubject: DEFAULT_INVOICE_PATTERNS.mailSubject,
    mailBody: DEFAULT_INVOICE_PATTERNS.mailBody,
    reverseChargeNote: DEFAULT_REVERSE_CHARGE_NOTE,
  },
  statementsMail: true,
  statementsMailFrom: [],
  statementsMailSubject: '',
  statementsMailReadTo: null,
  personPayees: [],
  tripFolderId: '',
}

/** `flagged_by` values the categoriser writes, which a person's label must not reuse. */
const MACHINE_FLAGS = ['rule', 'ai'] as const

/** Names the screens already give derived lines and chart series, so no bucket label may take them. */
const RESERVED_LABELS = [...new Set(['net', 'all costs', 'owner earns', 'kept', ...Object.values(words.lines).map((line) => line.toLowerCase())])]

const LABEL_MAX_LENGTH = 40

const BILLING_ITEM_MAX_LENGTH = 60

/** What a setting's value holds: a day, a number, TRUE or FALSE, or text. */
export type SettingType = 'date' | 'number' | 'flag' | 'text'

/** A setting's key and its value as text of the key's type, blank when it holds none: as stored, or to store as `SettingDefinition.valueOf` gives it. */
export interface SettingEntry {
  readonly key: string
  readonly value: string
}

type BucketLabelKey = `label_${string}`

/** The values with a setting's value applied, or why the value cannot be used. */
export type SettingApplied<Values, Problem = SettingProblem> = { readonly values: Values } | { readonly refused: Problem }

/** The values `values` makes, unless there is a problem. */
function appliedUnless<Values>(problem: SettingProblem | null, values: () => Values): SettingApplied<Values> {
  return problem === null ? { values: values() } : { refused: problem }
}

/**
 * One key of the settings, and how its value reads into the values it sets and back. The value is
 * text of the key's type: a day as `yyyy-mm-dd`, a number as decimal text, a flag as TRUE or FALSE.
 */
export interface SettingDefinition<Values, Problem = SettingProblem> {
  readonly key: string
  /** What its screen calls it, in the language of the app, which names it in a change and in any sentence. */
  readonly label: string
  /** What the key means, as the template's note on it says. */
  readonly note: string
  readonly type: SettingType
  valueOf(values: Values): string
  /** The values with this key applied, or the problem the value has. */
  apply(values: Values, value: string): SettingApplied<Values, Problem>
}

/** The settings keys a pack reads, with the values they hold when blank, which core leaves to the pack. A value's problem is the pack's own, which only the pack words. */
export interface PackSettings<Values, Problem = unknown> {
  readonly definitions: readonly SettingDefinition<Values, Problem>[]
  readonly defaults: Values
  /** Keys the pack no longer reads that older books may still hold. They read silently, and a save leaves their rows alone. */
  readonly retired: readonly string[]
}

/** The keys core leaves to a pack: those it reads and those it retired. */
export function packSettingKeys(pack: PackSettings<unknown> | null): ReadonlySet<string> {
  return new Set([...(pack?.definitions.map((definition) => definition.key) ?? []), ...(pack?.retired ?? [])])
}

export function bucketLabelKey(bucket: DefinedBucket): BucketLabelKey {
  return `label_${bucket.replace('-', '_')}`
}

const BUCKET_LABEL_DEFINITIONS: readonly SettingDefinition<Settings>[] = BUCKETS.map((bucket) => ({
  key: bucketLabelKey(bucket),
  label: words.settingLabels.bucketLabel(bucket),
  note: `What the ${bucket} bucket is called on screen. The bucket itself keeps its name in the categories tab.`,
  type: 'text',
  valueOf: (settings) => (settings.bucketLabels[bucket] === DEFAULT_BUCKET_LABELS[bucket] ? STORED_BUCKET_LABELS[bucket] : settings.bucketLabels[bucket]),
  apply: (settings, value) => {
    const label = value.trim() === STORED_BUCKET_LABELS[bucket] ? DEFAULT_BUCKET_LABELS[bucket] : value.trim()
    return appliedUnless(labelProblem(label), () => ({ ...settings, bucketLabels: { ...settings.bucketLabels, [bucket]: label } }))
  },
}))

function withBilling(settings: Settings, terms: Partial<BillingTerms>): Settings {
  return { ...settings, billing: { ...settings.billing, ...terms } }
}

export type BillingAmountField = 'monthlyAmount' | 'subscriptionAmount' | 'bonusAmount'

export type BillingItemField = 'monthlyItem' | 'subscriptionItem' | 'bonusItem'

function billingAmountDefinition(key: string, field: BillingAmountField, note: string): SettingDefinition<Settings> {
  return {
    key,
    label: words.settingLabels.billing[field],
    note,
    type: 'number',
    valueOf: (settings) => {
      const amount = settings.billing[field]
      return amount === null ? '' : amountText(amount)
    },
    apply: (settings, value) => {
      const amount = Number(value.trim())
      return appliedUnless(billingAmountProblem(amount), () => withBilling(settings, { [field]: moneyFromAmount(amount) }))
    },
  }
}

/** The amount whose rows an item names. */
const AMOUNT_OF_ITEM: Readonly<Record<BillingItemField, BillingAmountField>> = { monthlyItem: 'monthlyAmount', subscriptionItem: 'subscriptionAmount', bonusItem: 'bonusAmount' }

function billingItemDefinition(key: string, field: BillingItemField, note: string): SettingDefinition<Settings> {
  return {
    key,
    label: words.settingLabels.billingItem(words.settingLabels.billing[AMOUNT_OF_ITEM[field]]),
    note,
    type: 'text',
    valueOf: (settings) => settings.billing[field],
    apply: (settings, value) => {
      const item = value.trim()
      return appliedUnless(billingItemProblem(item), () => withBilling(settings, { [field]: item }))
    },
  }
}

/** The billing plan's terms, for any freelancer or small business. */
const BILLING_DEFINITIONS: readonly SettingDefinition<Settings>[] = [
  billingAmountDefinition(
    'billing_monthly_amount',
    'monthlyAmount',
    'The fee invoiced for each worked month, such as 7200. "Fill the rest of the year" adds a row of it for every month to December. Optional.',
  ),
  billingItemDefinition('billing_monthly_item', 'monthlyItem', 'The item text of the monthly fee rows on the outgoing-plan tab, written as the tab writes it. Needed with billing_monthly_amount.'),
  billingAmountDefinition(
    'billing_subscription_amount',
    'subscriptionAmount',
    'Subscriptions re-billed every month, such as 60. "Fill the rest of the year" adds a row of it for every month to December. Optional.',
  ),
  billingItemDefinition('billing_subscription_item', 'subscriptionItem', 'The item text of the subscription rows on the outgoing-plan tab. Needed with billing_subscription_amount.'),
  billingAmountDefinition('billing_bonus_amount', 'bonusAmount', 'The bonus agreed for a whole year, such as 4800. It is shown for reference and never filled in. Optional.'),
  billingItemDefinition('billing_bonus_item', 'bonusItem', 'The item text of the bonus rows on the outgoing-plan tab. Needed with billing_bonus_amount.'),
  {
    key: 'billing_client',
    label: words.settingLabels.billing.client,
    note: 'The client the filled rows are for, by the client name in the clients tab, such as northwind. Optional.',
    type: 'text',
    valueOf: (settings) => settings.billing.client,
    apply: (settings, value) => ({ values: withBilling(settings, { client: value.trim().toLowerCase() }) }),
  },
]

export type InvoicingField = keyof InvoicingTerms

/** An OIB as typed or pasted, with spaces and a leading HR dropped, so a pasted VAT ID such as HR 123 456 789 01 gives its OIB. */
export function typedOib(text: string): string {
  return text.replace(/\s/g, '').replace(/^HR/i, '')
}

/** An invoicing value as the settings hold it, from what was typed. */
function invoicingText(field: InvoicingField, typed: string): string {
  switch (field) {
    case 'iban':
      return normaliseIban(typed)
    case 'oib':
      return typedOib(typed)
    case 'mailBody':
      return typed.replaceAll('\r\n', '\n').trim()
    default:
      return typed.replace(/\s*[\r\n]+\s*/g, ' ').trim()
  }
}

/** What is wrong with one invoicing value, or null. Only the fields the app fills in or files by have a rule. */
function invoicingProblem(field: InvoicingField, value: string): SettingProblem | null {
  switch (field) {
    case 'iban':
      return value === '' || isIban(value) ? null : { kind: 'setting-not-an-iban', text: value }
    case 'oib':
      return value === '' || isValidOib(value) ? null : { kind: 'setting-not-an-oib', text: value }
    case 'numberPattern':
    case 'filePath':
    case 'mailSubject':
    case 'mailBody': {
      const problem = invoicePatternProblem(field, value)
      return problem === null ? null : { kind: 'setting-invoice-pattern', problem }
    }
    default:
      return null
  }
}

function invoicingDefinition(key: string, field: InvoicingField, note: string): SettingDefinition<Settings> {
  return {
    key,
    label: words.settingLabels.invoicing[field],
    note,
    type: 'text',
    valueOf: (settings) => invoicingText(field, settings.invoicing[field]),
    apply: (settings, typed) => {
      const text = invoicingText(field, typed)
      return appliedUnless(invoicingProblem(field, text), () => ({ ...settings, invoicing: { ...settings.invoicing, [field]: text } }))
    },
  }
}

/** What an invoice the app makes prints about your company, and how it is numbered, filed and mailed. */
const INVOICING_DEFINITIONS: readonly SettingDefinition<Settings>[] = [
  invoicingDefinition('invoice_company_name', 'name', 'Your company’s name as the invoice prints it, such as Example Studio d.o.o. Needed to make an invoice.'),
  invoicingDefinition('invoice_address', 'address', 'Your street and town, such as Example Street 1, Zagreb. Needed to make an invoice.'),
  invoicingDefinition('invoice_country', 'country', 'Your country, printed under the address. Optional.'),
  invoicingDefinition('invoice_oib', 'oib', 'Your company’s OIB, eleven digits, or your VAT ID, whose HR is dropped. The invoice prints HR and the OIB as your VAT ID. Needed to make an invoice.'),
  invoicingDefinition('invoice_phone', 'phone', 'The phone number the invoice prints. Optional.'),
  invoicingDefinition('invoice_mail', 'mail', 'The mail address the invoice prints. Optional.'),
  invoicingDefinition('invoice_iban', 'iban', 'The IBAN the client pays into. Needed to make an invoice.'),
  invoicingDefinition('invoice_swift', 'swift', 'Your bank’s SWIFT or BIC code. Optional.'),
  invoicingDefinition('invoice_bank', 'bank', 'The bank the IBAN is with, for the footer. Optional.'),
  invoicingDefinition('invoice_court_register', 'courtRegister', 'Your court register number, for the footer. Optional.'),
  invoicingDefinition('invoice_share_capital', 'shareCapital', 'Your share capital as the footer prints it, such as EUR 2,500.00 (fully paid-up). Optional.'),
  invoicingDefinition('invoice_place', 'place', 'The town the invoice is issued in, printed before its date. Needed to make an invoice.'),
  invoicingDefinition('invoice_issue_time', 'issueTime', 'The issuing time the invoice prints, such as 17:00h. Blank leaves the line out.'),
  invoicingDefinition('invoice_signatory', 'signatory', 'Who prepares and signs the invoice, by name. Needed to make an invoice.'),
  invoicingDefinition('invoice_signatory_title', 'signatoryTitle', 'The signatory’s role, such as director. Optional.'),
  invoicingDefinition(
    'invoice_number_pattern',
    'numberPattern',
    `How invoice numbers are written: {n} is the sequence, which restarts each year, {yy} and {yyyy} the year. Blank means ${DEFAULT_INVOICE_PATTERNS.numberPattern}.`,
  ),
  invoicingDefinition('invoice_folder_id', 'folderId', 'The Google Drive folder invoices are filed under, as the app’s folder picker sets it. Optional.'),
  invoicingDefinition(
    'invoice_file_path',
    'filePath',
    `Where under that folder each invoice is filed, with {yyyy}, {yy}, {mm}, {client} and {number}. Blank means ${DEFAULT_INVOICE_PATTERNS.filePath}.`,
  ),
  invoicingDefinition(
    'invoice_mail_subject',
    'mailSubject',
    `The subject of the invoice mail, with {month}, {number}, {client}, {company} and {signatory}. Blank means ${DEFAULT_INVOICE_PATTERNS.mailSubject}.`,
  ),
  invoicingDefinition('invoice_mail_body', 'mailBody', 'The text of the invoice mail, with the same words in braces as the subject. Blank means a short note signed by the signatory.'),
  invoicingDefinition('invoice_reverse_charge_note', 'reverseChargeNote', 'The note a reverse-charge invoice prints under its totals. Blank means the Croatian VAT law’s Article 17 note.'),
]

/** Keys core no longer reads that older books may still hold. They read silently, and a save leaves their rows alone. */
export const COMPANY_RETIRED_SETTING_KEYS: ReadonlySet<string> = new Set(['invoice_vat_id', 'statements_sync', 'mail_since', 'statements_folder'])

/** How the key of an import profile starts, `import_profile_<name>`, which told how one bank's export read before Import kept recipes. */
const RETIRED_IMPORT_PROFILE_PREFIX = 'import_profile_'

/** Whether core once read the key and no longer does, so it reads silently and a save leaves its row alone. */
function isRetiredSettingKey(key: string): boolean {
  return COMPANY_RETIRED_SETTING_KEYS.has(key) || key.startsWith(RETIRED_IMPORT_PROFILE_PREFIX)
}

/** The key that says the books store which invoice each client payment pays. Only Kuna sets it. */
export const CLIENT_PAYMENTS_PLACED_KEY = 'client_payments_placed'

/** The key of the Drive folder travel orders are filed under. Only Google's Picker sets it. */
export const TRIP_FOLDER_KEY = 'trip_folder_id'

/** The key of the switch that reads the bank's statement mail. A blank cell reads as on. */
export const STATEMENTS_MAIL_KEY = 'statements_mail'

/** The key of the day the bank's statement mail was last read up to. Only a sync sets it. */
export const STATEMENTS_MAIL_READ_TO_KEY = 'statements_mail_read_to'

/** The key of the counterparties the owner flagged as people. Only a person sets it, from a row in To review. */
export const PERSON_PAYEES_KEY = 'person_payees'

/** Why Gmail cannot search for what a mail setting holds, or null. */
function searchProblem(fault: MailSearchFault | null): SettingProblem | null {
  return fault === null ? null : { kind: 'setting-mail-search', fault }
}

/** Every key the app reads, in the order the template lists them. */
export const SETTING_DEFINITIONS: readonly SettingDefinition<Settings>[] = [
  {
    key: 'template_version',
    label: words.settingLabels.templateVersion,
    note: 'The workbook format. Leave it as the app wrote it.',
    type: 'number',
    valueOf: (settings) => String(settings.templateVersion),
    apply: (settings, value) => {
      const version = Number(value.trim())
      if (!Number.isInteger(version) || version < 1) {
        return { refused: { kind: 'setting-not-a-version', value } }
      }
      if (version > TEMPLATE_VERSION) {
        return { refused: { kind: 'setting-newer-version', version, read: TEMPLATE_VERSION } }
      }
      return { values: { ...settings, templateVersion: version } }
    },
  },
  {
    key: CLIENT_PAYMENTS_PLACED_KEY,
    label: words.settingLabels.clientPaymentsPlaced,
    note: 'TRUE once Kuna stores which invoice each client payment pays. Leave it as Kuna wrote it.',
    type: 'flag',
    valueOf: (settings) => flagText(settings.clientPaymentsPlaced),
    apply: (settings, value) => {
      const placed = booleanOf(value)
      return placed === null ? { refused: { kind: 'setting-not-a-flag', value } } : { values: { ...settings, clientPaymentsPlaced: placed } }
    },
  },
  {
    key: 'company_name',
    label: words.settingLabels.companyName,
    note: 'Shown in the app and used in the name of an exported file. Leave it blank to use the file name.',
    type: 'text',
    valueOf: (settings) => settings.companyName,
    apply: (settings, value) => ({ values: { ...settings, companyName: value.trim() } }),
  },
  {
    key: 'currency',
    label: words.settingLabels.currency,
    note: 'The three-letter ISO code of the money in the ledger, such as EUR, USD or GBP.',
    type: 'text',
    valueOf: (settings) => settings.currency,
    apply: (settings, value) => {
      const currency = value.trim().toUpperCase()
      return appliedUnless(currencyProblem(currency), () => ({ ...settings, currency }))
    },
  },
  {
    key: 'number_locale',
    label: words.settingLabels.numberLocale,
    note: 'How amounts are written: en-GB gives 1,234.56 and de-DE gives 1.234,56. Blank follows the language of the app, and dates always do.',
    type: 'text',
    valueOf: (settings) => settings.numberLocale,
    apply: (settings, value) => {
      const locale = value.trim()
      return appliedUnless(localeProblem(locale), () => ({ ...settings, numberLocale: locale }))
    },
  },
  ...BUCKET_LABEL_DEFINITIONS,
  {
    key: 'owner_pay_module',
    label: words.settingLabels.ownerPay,
    note: 'TRUE shows owner pay and owner earns, and the installed pack with them. FALSE, the default, hides them, and the owner-pay rows then count as operating cost.',
    type: 'flag',
    valueOf: (settings) => flagText(settings.ownerPayModule),
    apply: (settings, value) => {
      const enabled = booleanOf(value)
      return enabled === null ? { refused: { kind: 'setting-not-a-flag', value } } : { values: { ...settings, ownerPayModule: enabled } }
    },
  },
  {
    key: 'review_label',
    label: words.settingLabels.reviewLabel,
    note: 'What flagged_by says on a row a person confirmed, such as human or your first name. rule and ai are taken.',
    type: 'text',
    valueOf: (settings) => settings.reviewLabel,
    apply: (settings, value) => {
      const label = value.trim().toLowerCase()
      return appliedUnless(reviewLabelProblem(label), () => ({ ...settings, reviewLabel: label }))
    },
  },
  {
    key: 'card_settlement_ibans',
    label: words.settingLabels.cardIbans,
    note: 'The bank accounts a card purchase settles against, comma separated. A row with one of them as counterparty reads as a card purchase. Optional.',
    type: 'text',
    valueOf: (settings) => settings.cardSettlementIbans.join(', '),
    apply: (settings, value) => {
      const ibans = ibanListOf(value)
      return appliedUnless(ibanListProblem(ibans), () => ({ ...settings, cardSettlementIbans: ibans }))
    },
  },
  ...BILLING_DEFINITIONS,
  ...INVOICING_DEFINITIONS,
  {
    key: TRIP_FOLDER_KEY,
    label: words.settingLabels.tripFolderId,
    note: 'The Google Drive folder travel orders are filed under, in a folder for each year, as the app’s folder picker sets it. Optional.',
    type: 'text',
    valueOf: (settings) => settings.tripFolderId,
    apply: (settings, value) => ({ values: { ...settings, tripFolderId: value.trim() } }),
  },
  {
    key: STATEMENTS_MAIL_KEY,
    label: words.settingLabels.statementsMail,
    note: 'TRUE, or blank, reads the bank’s statement mail on each sync while a sender and a subject are set. FALSE stops it, and Kuna then asks Google for no Gmail access for it.',
    type: 'flag',
    valueOf: (settings) => flagText(settings.statementsMail),
    apply: (settings, value) => {
      const on = booleanOf(value)
      return on === null ? { refused: { kind: 'setting-not-a-flag', value } } : { values: { ...settings, statementsMail: on } }
    },
  },
  {
    key: STATEMENTS_MAIL_READ_TO_KEY,
    label: words.settingLabels.statementsMailReadTo,
    note: 'The day of the newest statement mail a sync filed or held, as a date cell. The next search starts a week before it. Leave it as Kuna wrote it.',
    type: 'text',
    valueOf: (settings) => settings.statementsMailReadTo ?? '',
    apply: (settings, value) => {
      const trimmed = value.trim()
      const day = trimmed === '' ? null : parseCivilDate(trimmed)
      return trimmed !== '' && day === null ? { refused: { kind: 'setting-not-a-day', value } } : { values: { ...settings, statementsMailReadTo: day } }
    },
  },
  {
    key: 'statements_mail_from',
    label: words.settingLabels.statementsMailFrom,
    note: 'The addresses the bank mails its statements from, comma separated. Each sync then looks in Gmail for them. Blank leaves the bank’s mail unread.',
    type: 'text',
    valueOf: (settings) => settings.statementsMailFrom.join(', '),
    apply: (settings, value) => {
      const senders = mailAddressesOf(value)
      return appliedUnless(searchProblem(mailAddressesFault(senders)), () => ({ ...settings, statementsMailFrom: senders }))
    },
  },
  {
    key: 'statements_mail_subject',
    label: words.settingLabels.statementsMailSubject,
    note: 'The words before the statement number in the subject of the bank’s statement mail, such as Izvadak. Needed with statements_mail_from.',
    type: 'text',
    valueOf: (settings) => settings.statementsMailSubject,
    apply: (settings, value) => {
      const subject = value.trim()
      return appliedUnless(searchProblem(mailPhraseFault('subject', subject)), () => ({ ...settings, statementsMailSubject: subject }))
    },
  },
  {
    key: PERSON_PAYEES_KEY,
    label: words.settingLabels.personPayees,
    note: 'The counterparties that are people, one per line, whose names the assistant sends as aliases. A row in To review flags one. Optional.',
    type: 'text',
    valueOf: (settings) => personPayeesText(settings.personPayees),
    apply: (settings, value) => ({ values: { ...settings, personPayees: personPayeesOf(value) } }),
  },
]

const DEFINITION_BY_KEY = new Map(SETTING_DEFINITIONS.map((definition) => [definition.key, definition]))

function keyOfRow(row: SettingEntry): string {
  return row.key.trim().toLowerCase()
}

/** The type of a key's value, core's or the pack's. Any other key holds text. */
export function settingTypeOf(key: string, pack: PackSettings<unknown> | null): SettingType {
  return (DEFINITION_BY_KEY.get(key) ?? pack?.definitions.find((definition) => definition.key === key))?.type ?? 'text'
}

/** What a key's screen calls it, core's or the pack's, and any other key, such as a retired one, as it is stored. */
export function settingLabel(key: string, pack: PackSettings<unknown> | null): string {
  return (DEFINITION_BY_KEY.get(key) ?? pack?.definitions.find((definition) => definition.key === key))?.label ?? key
}

/** A stored value as text of its key's type: a date cell as its day and a checkbox as TRUE or FALSE. */
function settingValueOf(field: StoredField | undefined, type: SettingType): string {
  if (field === undefined) return ''
  if (type === 'date') return field.date ?? field.text
  if (type === 'flag' && field.flag !== null) return flagText(field.flag)
  return field.text
}

/**
 * How settings are stored, each value typed by its key, core's or those of the pack `packSettings`
 * gives: a flag the app wrote as TRUE or FALSE is stored as a flag, and anything else as text.
 */
export function companySettingCodec(packSettings: () => PackSettings<unknown> | null): RecordCodec<SettingRow, CompanyBookProblem> {
  const typeOf = (key: string): SettingType => settingTypeOf(key.trim().toLowerCase(), packSettings())
  return settingCodec(SETTING_RECORDS, (key) => settingLabel(key, packSettings()), {
    read: (field, key) => settingValueOf(field, typeOf(key)),
    write: (value, key) => (typeOf(key) === 'flag' && (value === 'TRUE' || value === 'FALSE') ? value === 'TRUE' : value),
  })
}

/**
 * The values with one row's value applied by its definition, or the problem that leaves the default, its value's problem as `refusalOf` names it.
 * A key set on more than one row is used from none of them, since where a row sits decides nothing.
 */
function applySettingRow<Values, Problem>(
  values: Values,
  row: SettingEntry,
  definition: SettingDefinition<Values, Problem>,
  shared: ReadonlySet<string>,
  refusalOf: (problem: Problem) => SettingRefusal,
): { readonly values: Values; readonly problem: RecordProblem<CompanyBookProblem> | null } {
  const named = { id: recordIdOf(SETTING_RECORDS, definition.key), label: definition.key }
  if (shared.has(definition.key)) {
    return { values, problem: { ...named, reason: { kind: 'setting-set-twice' } } }
  }
  if (row.value.trim() === '') {
    return { values, problem: null }
  }
  const applied = definition.apply(values, row.value)
  return 'refused' in applied ? { values, problem: { ...named, reason: { kind: 'setting-default-used', problem: refusalOf(applied.refused) } } } : { values: applied.values, problem: null }
}

/** A pack's problem with a setting's value, which only the pack words. */
function packRefusal(problem: unknown): SettingRefusal {
  return { kind: 'pack', problem }
}

/**
 * The settings a `settings` tab describes, and what in it could not be used. A blank value means the
 * default. An unknown key is kept in the tab and reported. A value that does not hold falls back to
 * the default and is reported. A key set on more than one row takes its default. The keys a pack
 * reads or retired are left to it, so they are neither read nor reported here.
 */
export function parseSettings(rows: readonly SettingEntry[], packKeys: ReadonlySet<string> = new Set()): { readonly settings: Settings; readonly problems: RecordProblem<CompanyBookProblem>[] } {
  const { settings, problems } = readCoreKeys(rows, packKeys)
  const clash = labelClash(settings.bucketLabels)
  if (clash === null) {
    return { settings, problems }
  }
  const key = rows.map(keyOfRow).find((candidate) => candidate.startsWith('label_')) ?? null
  const reset: RecordProblem<CompanyBookProblem> = { id: key === null ? null : recordIdOf(SETTING_RECORDS, key), label: key ?? 'label_', reason: { kind: 'setting-labels-reset', clash } }
  return { settings: { ...settings, bucketLabels: DEFAULT_BUCKET_LABELS }, problems: [...problems, reset] }
}

/** Why the bucket labels the settings hold would be reset, two of them being the same, or null when each is its own. */
export function bucketLabelsClash(rows: readonly SettingEntry[]): LabelsClash | null {
  return labelClash(readCoreKeys(rows, new Set()).settings.bucketLabels)
}

/** Core's settings from each key's row, before the bucket labels are checked against each other. */
function readCoreKeys(rows: readonly SettingEntry[], packKeys: ReadonlySet<string>): { readonly settings: Settings; readonly problems: RecordProblem<CompanyBookProblem>[] } {
  const problems: RecordProblem<CompanyBookProblem>[] = []
  const shared = sharedKeys(rows, keyOfRow)
  let settings = DEFAULT_SETTINGS
  for (const row of rows) {
    const key = keyOfRow(row)
    if (key === '') {
      problems.push({ id: null, label: recordWords.unnamed, reason: { kind: 'setting-no-key' } })
      continue
    }
    if (packKeys.has(key) || isRetiredSettingKey(key)) {
      continue
    }
    const definition = DEFINITION_BY_KEY.get(key)
    if (definition !== undefined) {
      const applied = applySettingRow(settings, row, definition, shared, (problem) => problem)
      settings = applied.values
      if (applied.problem !== null) problems.push(applied.problem)
      continue
    }
    problems.push({ id: recordIdOf(SETTING_RECORDS, key), label: key, reason: { kind: 'setting-unknown-key' } })
  }
  return { settings, problems }
}

/**
 * The keys of the settings that no setting of core or the pack reads and that are not retired, each with how many rows hold it.
 * A person may take one off the tab while one row holds it, since a write refuses a key on two rows.
 */
export function unreadSettingKeys(rows: readonly SettingEntry[], pack: PackSettings<unknown> | null): ReadonlyMap<string, number> {
  const packKeys = packSettingKeys(pack)
  const holding = new Map<string, number>()
  for (const key of rows.map(keyOfRow).filter((candidate) => candidate !== '' && !packKeys.has(candidate) && !isRetiredSettingKey(candidate) && !DEFINITION_BY_KEY.has(candidate))) {
    holding.set(key, (holding.get(key) ?? 0) + 1)
  }
  return holding
}

/** The values a pack's settings keys hold, read the way `parseSettings` reads core's, and what in them could not be used. */
export function readPackSettings<Values>(rows: readonly SettingEntry[], pack: PackSettings<Values>): { readonly values: Values; readonly problems: RecordProblem<CompanyBookProblem>[] } {
  const definitions = new Map(pack.definitions.map((definition) => [definition.key, definition]))
  const shared = sharedKeys(rows, keyOfRow)
  const problems: RecordProblem<CompanyBookProblem>[] = []
  let values = pack.defaults
  for (const row of rows) {
    const definition = definitions.get(keyOfRow(row))
    if (definition === undefined) continue
    const applied = applySettingRow(values, row, definition, shared, packRefusal)
    values = applied.values
    if (applied.problem !== null) problems.push(applied.problem)
  }
  return { values, problems }
}

/** Core's settings and a pack's values from one settings tab, and what in either could not be used. Each reads its own keys. */
export function readSettingsTab<Values>(
  rows: readonly SettingEntry[],
  pack: PackSettings<Values> | null,
): { readonly settings: Settings; readonly packValues: Values | null; readonly problems: RecordProblem<CompanyBookProblem>[] } {
  const core = parseSettings(rows, packSettingKeys(pack))
  const packRead = pack === null ? null : readPackSettings(rows, pack)
  return { settings: core.settings, packValues: packRead?.values ?? null, problems: [...core.problems, ...(packRead?.problems ?? [])] }
}

/**
 * The check the value of each of these keys must pass for a write to keep its row: core's and the pack's keys as they read.
 * A retired key, and one nothing reads, which the settings keep unused, take any value.
 */
export function companySettingChecks(keys: readonly string[], pack: PackSettings<unknown> | null): SettingChecks<CompanyBookProblem> {
  return new Map(keys.map((key) => [key, settingCheckOf(key.trim().toLowerCase(), pack)]))
}

function settingCheckOf(key: string, pack: PackSettings<unknown> | null): SettingValueCheck<CompanyBookProblem> {
  const core = DEFINITION_BY_KEY.get(key)
  if (core !== undefined) return definitionCheck(core, DEFAULT_SETTINGS, (problem) => problem)
  const packDefinition = pack?.definitions.find((definition) => definition.key === key)
  if (pack !== null && packDefinition !== undefined) return definitionCheck(packDefinition, pack.defaults, packRefusal)
  return ANY_VALUE
}

/** A blank value means the default, and any other must read by the key's definition. */
function definitionCheck<Values, Problem>(definition: SettingDefinition<Values, Problem>, defaults: Values, refusalOf: (problem: Problem) => SettingRefusal): SettingValueCheck<CompanyBookProblem> {
  return (value) => {
    if (value.trim() === '') return []
    const applied = definition.apply(defaults, value)
    return 'refused' in applied ? [refusalOf(applied.refused)] : []
  }
}

/** The value the settings hold for a key, which a write of it checks is still there, or null when no setting has the key. */
export function heldSettingValue(read: RecordsRead<SettingRow, unknown>, key: string): string | null {
  const held = read.records.find((stored) => stored.record.key.trim().toLowerCase() === key)
  return held === undefined ? null : held.record.value
}

/** A pack's settings keys with the values they hold. */
export interface PackSettingValues<Values> {
  readonly settings: PackSettings<Values>
  readonly values: Values
}

/** The key and value of every setting in template order, as a `settings` tab holds them: core's keys, then a pack's. */
export function settingsTabEntries<Values>(settings: Settings, pack: PackSettingValues<Values> | null): SettingEntry[] {
  return [...SETTING_DEFINITIONS.map((definition) => ({ key: definition.key, value: definition.valueOf(settings) })), ...(pack === null ? [] : packSettingEntries(pack))]
}

function packSettingEntries<Values>(pack: PackSettingValues<Values>): SettingEntry[] {
  return pack.settings.definitions.map((definition) => ({ key: definition.key, value: definition.valueOf(pack.values) }))
}

/** The template's note on a key, core's or the pack's, or null for a key neither reads. */
export function settingNote(key: string, pack: PackSettings<unknown> | null): string | null {
  return (DEFINITION_BY_KEY.get(key) ?? pack?.definitions.find((definition) => definition.key === key))?.note ?? null
}

export type SettingsField =
  | 'companyName'
  | 'currency'
  | 'numberLocale'
  | 'reviewLabel'
  | 'cardSettlementIbans'
  | 'statementsMailFrom'
  | 'statementsMailSubject'
  | BillingAmountField
  | BillingItemField
  | InvoicingField
  | DefinedBucket

/**
 * What is wrong with settings typed in the app, by field. The same rules as reading the tab, so a
 * workbook saved from the app always reads back without a problem.
 */
export function settingsErrors(settings: Settings): Partial<Record<SettingsField, SettingProblem>> {
  const errors: Partial<Record<SettingsField, SettingProblem>> = {}
  const currency = currencyProblem(settings.currency)
  if (currency !== null) errors.currency = currency
  const locale = localeProblem(settings.numberLocale)
  if (locale !== null) errors.numberLocale = locale
  const review = reviewLabelProblem(settings.reviewLabel)
  if (review !== null) errors.reviewLabel = review
  const cardAccounts = ibanListProblem(settings.cardSettlementIbans)
  if (cardAccounts !== null) errors.cardSettlementIbans = cardAccounts
  const senders = searchProblem(mailAddressesFault(settings.statementsMailFrom))
  if (senders !== null) errors.statementsMailFrom = senders
  const subject = searchProblem(mailPhraseFault('subject', settings.statementsMailSubject))
  if (subject !== null) errors.statementsMailSubject = subject
  else if (settings.statementsMailFrom.length > 0 && settings.statementsMailSubject === '') errors.statementsMailSubject = { kind: 'setting-name-the-subject' }
  Object.assign(errors, billingErrors(settings.billing))
  for (const [field, value] of Object.entries(settings.invoicing) as [InvoicingField, string][]) {
    const problem = invoicingProblem(field, invoicingText(field, value))
    if (problem !== null) errors[field] = problem
  }
  const seen = new Map<string, DefinedBucket>()
  for (const bucket of BUCKETS) {
    const label = settings.bucketLabels[bucket]
    const problem = labelProblem(label)
    const taken = seen.get(label.toLowerCase())
    if (problem !== null) {
      errors[bucket] = problem
    } else if (taken !== undefined) {
      errors[bucket] = { kind: 'setting-label-taken', bucket: taken }
    }
    seen.set(label.toLowerCase(), bucket)
  }
  return errors
}

function labelProblem(label: string): SettingProblem | null {
  if (label === '') return { kind: 'setting-label-blank' }
  if (label.length > LABEL_MAX_LENGTH) return { kind: 'setting-label-too-long', most: LABEL_MAX_LENGTH }
  if (RESERVED_LABELS.includes(label.toLowerCase())) return { kind: 'setting-label-reserved', label }
  return null
}

function labelClash(labels: Readonly<Record<DefinedBucket, string>>): LabelsClash | null {
  const seen = new Map<string, DefinedBucket>()
  for (const bucket of BUCKETS) {
    const label = labels[bucket].toLowerCase()
    const taken = seen.get(label)
    if (taken !== undefined) {
      return { kind: 'setting-labels-clash', taken, bucket, label: labels[bucket] }
    }
    seen.set(label, bucket)
  }
  return null
}

/** Why a currency cannot be the books' or an account's: not a code, not one the browser knows, or one with more decimals than cents hold. */
export type CurrencyFault =
  | { readonly kind: 'not-a-code'; readonly currency: string }
  | { readonly kind: 'unknown'; readonly currency: string }
  | { readonly kind: 'too-many-decimals'; readonly currency: string; readonly digits: number }

/** Null for a currency the browser knows and the cents arithmetic can hold. */
export function currencyFault(currency: string): CurrencyFault | null {
  if (!/^[A-Z]{3}$/.test(currency)) {
    return { kind: 'not-a-code', currency }
  }
  if (!Intl.supportedValuesOf('currency').includes(currency)) {
    return { kind: 'unknown', currency }
  }
  const digits = new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2
  if (digits > 2) {
    return { kind: 'too-many-decimals', currency, digits }
  }
  return null
}

/** Why a currency cannot be used, or null for one that can. */
export function currencyProblem(currency: string): SettingProblem | null {
  const fault = currencyFault(currency)
  return fault === null ? null : { kind: 'setting-currency', fault }
}

/** The locale amounts are written in: the setting's, or the language's while it is blank. */
export function amountLocaleOf(settings: Pick<Settings, 'numberLocale'>): string {
  return settings.numberLocale || intlLocale
}

/** The currency and number locale the company's screens and its figures elsewhere in Kuna show money in. */
export function moneyFormatOf(settings: Pick<Settings, 'currency' | 'numberLocale'>): MoneyFormat {
  return { currency: settings.currency, locale: amountLocaleOf(settings) }
}

function localeProblem(locale: string): SettingProblem | null {
  if (locale === '') return null
  try {
    return Intl.NumberFormat.supportedLocalesOf([locale]).length > 0 ? null : { kind: 'setting-unknown-locale', locale }
  } catch {
    return { kind: 'setting-not-a-locale', locale }
  }
}

function ibanListProblem(ibans: readonly string[]): SettingProblem | null {
  const malformed = ibans.filter((iban) => !isIban(iban))
  return malformed.length === 0 ? null : { kind: 'setting-not-ibans', ibans: malformed }
}

/** An amount needs the item its rows carry, or the plan cannot tell which rows it is about. */
function billingErrors(terms: BillingTerms): Partial<Record<BillingAmountField | BillingItemField, SettingProblem>> {
  const errors: Partial<Record<BillingAmountField | BillingItemField, SettingProblem>> = {}
  const pairs = [
    ['monthlyAmount', 'monthlyItem'],
    ['subscriptionAmount', 'subscriptionItem'],
    ['bonusAmount', 'bonusItem'],
  ] as const
  for (const [amountField, itemField] of pairs) {
    const amount = terms[amountField]
    const amountProblem = amount === null ? null : billingAmountProblem(amountOf(amount))
    if (amountProblem !== null) errors[amountField] = amountProblem
    const itemProblem = billingItemProblem(terms[itemField])
    if (itemProblem !== null) errors[itemField] = itemProblem
    else if (amount !== null && terms[itemField] === '') errors[itemField] = { kind: 'setting-name-the-item' }
  }
  return errors
}

function billingAmountProblem(amount: number): SettingProblem | null {
  return Number.isFinite(amount) && amount > 0 ? null : { kind: 'setting-amount-above-zero' }
}

function billingItemProblem(item: string): SettingProblem | null {
  return item.length > BILLING_ITEM_MAX_LENGTH ? { kind: 'setting-item-too-long', most: BILLING_ITEM_MAX_LENGTH } : null
}

function reviewLabelProblem(label: string): SettingProblem | null {
  if (!/^[a-z0-9][a-z0-9_-]*$/.test(label)) {
    return { kind: 'setting-review-label-format' }
  }
  if ((MACHINE_FLAGS as readonly string[]).includes(label)) {
    return { kind: 'setting-review-label-taken', label }
  }
  return null
}

/** A flag as a setting's value holds it. */
export function flagText(flag: boolean): string {
  return flag ? 'TRUE' : 'FALSE'
}

/** A flag from a setting's value: TRUE or FALSE, and the words people type for them. Null for anything else. */
export function booleanOf(value: string): boolean | null {
  const text = value.trim().toLowerCase()
  if (['true', 'yes', 'on', '1'].includes(text)) return true
  if (['false', 'no', 'off', '0'].includes(text)) return false
  return null
}

/** The keys whose value differs between two settings, with the new value, in template order. */
export function changedSettings(current: Settings, next: Settings): SettingEntry[] {
  return changedEntries(settingsTabEntries(current, null), settingsTabEntries(next, null))
}

/** The keys of a pack whose value differs between two sets of its values, with the new value, in template order. */
export function changedPackSettings<Values>(settings: PackSettings<Values>, current: Values, next: Values): SettingEntry[] {
  return changedEntries(packSettingEntries({ settings, values: current }), packSettingEntries({ settings, values: next }))
}

function changedEntries(current: readonly SettingEntry[], next: readonly SettingEntry[]): SettingEntry[] {
  const before = new Map(current.map((entry) => [entry.key, entry.value]))
  return next.filter((entry) => before.get(entry.key) !== entry.value)
}
