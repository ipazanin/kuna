import { RULE_COLUMNS } from '../../rules/domain/readRules'
import { SUGGESTION_KINDS } from '../domain/dismissals'
import { ID_FIELD } from '../../../../shared/storage/domain/recordCodec'
import { VAT_TREATMENTS } from '../domain/vatTreatment'
import { packTabOf } from './packTabs'
import type { CoreTab, WorkbookTab } from './workbookSnapshot'

export interface TemplateColumn {
  readonly name: string
  /** The note on the header cell of every export. */
  readonly note: string
}

const RULE_COLUMN_NOTES: Readonly<Record<(typeof RULE_COLUMNS)[number], string>> = {
  rule: 'A short id, used once, such as merchant-telecom. Required.',
  order: 'A number. Rules are tried from the lowest, and the first enabled one whose conditions all hold decides the row. Give each enabled rule its own order. Required.',
  enabled: 'TRUE or FALSE. A FALSE rule is kept but never tried. Required.',
  direction: 'Condition: credit for money in, debit for money out, or blank.',
  counterparty_iban: 'Condition: the counterparty IBAN, spaces and case ignored.',
  has_counterparty_iban: 'Condition: TRUE when the row must carry a counterparty IBAN, FALSE when it must not, or blank.',
  counterparty_is_own: 'Condition: TRUE when the counterparty is one of the accounts in the accounts tab, or blank.',
  counterparty_is_client: 'Condition: TRUE when the counterparty IBAN is on the clients tab, or blank.',
  counterparty_contains: 'Condition: text the counterparty contains, accents and case ignored.',
  description_contains: 'Condition: text the description contains, accents and case ignored.',
  description_starts_with: 'Condition: text the description starts with, accents and case ignored.',
  tx_domain: 'Condition: the ISO bank transaction domain code, such as PMNT.',
  tx_family: 'Condition: the ISO bank transaction family code, such as CCRD.',
  tx_sub_family: 'Condition: the ISO bank transaction sub-family code, such as CHRG.',
  purpose: 'Condition: the ISO purpose code, such as LOAN.',
  revenue_code: 'Condition: a four-digit revenue code, from the creditor reference or the head of the description. Enter it as text.',
  is_card: 'Condition: TRUE for a card purchase, or blank.',
  foreign_currency: "Condition: TRUE for a payment in a currency other than the account's, or blank.",
  category: 'What the rule files the row as, from the categories tab. A review rule may leave it blank.',
  label_ids: "The labels the rule puts on the rows it files, by the ids in the labels tab's id column, separated by |. A rule with labels needs a category. Optional.",
  confidence: 'rule files the row as settled. review files it as ai, so it waits for review.',
  note: 'Why the rule exists and why it sits where it does. Optional.',
}

export const ID_TEMPLATE_COLUMN: TemplateColumn = {
  name: ID_FIELD,
  note: 'A code the app gives each row so it can find the row again. Leave it as it is.',
}

/** The column of a row's owner share, on the ledger, categories, splits, items and owner-advances tabs. */
const OWNER_SHARE_COLUMN = 'owner_share'

export const OWNER_SHARE_TEMPLATE_COLUMN: TemplateColumn = {
  name: OWNER_SHARE_COLUMN,
  note: 'The part of the cost the owner enjoys privately, as a whole percentage from 0 to 100. The app copies it from the category when it files the row. Optional.',
}

/**
 * The columns of each core tab, in the order an export writes them. The ledger keeps the Google
 * Sheet's own order, A to R, with the owner share after them, so an export lines up with a download
 * of the Sheet column for column. The reader finds every column by name, so a file may order
 * them as it likes and add its own.
 */
const TEMPLATE_COLUMNS: Readonly<Record<CoreTab, readonly TemplateColumn[]>> = {
  ledger: [
    { name: 'date', note: 'The booking date, as a date cell. Required.' },
    { name: 'account', note: 'Which of your accounts, by the name in the accounts tab. Required.' },
    { name: 'statement', note: 'The bank statement the row came from. Optional.' },
    { name: 'counterparty', note: 'Who paid or was paid. Optional, but the figures group rows by it.' },
    { name: 'counterparty_iban', note: 'Their IBAN, which groups a payee better than a name. Optional.' },
    { name: 'description', note: 'The payment description. Optional.' },
    { name: 'amount', note: 'The amount as a number, money in positive and money out negative. Required.' },
    { name: 'balance', note: "The account's balance after this row, as a number. Required." },
    {
      name: 'category',
      note: 'In books from before the items tab, a category from the categories tab, and a blank or unknown one waits for review. Books with an items tab file each item there and leave it blank.',
    },
    { name: 'flagged_by', note: "Who filed the row's items: rule, ai for a guess that waits for review, or a person." },
    { name: 'reference', note: "The bank's own reference for the entry. Optional." },
    { name: 'purpose', note: 'The ISO purpose code a camt statement gave the entry, such as SALA. Optional.' },
    { name: 'tx_domain', note: 'The ISO bank transaction domain code from a camt statement, such as PMNT. Optional.' },
    { name: 'tx_family', note: 'The ISO bank transaction family code from a camt statement, such as ICDT. Optional.' },
    { name: 'tx_sub_family', note: 'The ISO bank transaction sub-family code from a camt statement, such as CHRG. Optional.' },
    { name: 'creditor_reference', note: 'The structured creditor reference from a camt statement. Optional.' },
    { name: 'instructed_currency', note: 'The currency the payment was instructed in, from a camt statement. Optional.' },
    { name: 'review_reasons', note: 'Why the statement wants a person to look at the row, such as reversal, separated by |. Such a row waits for review.' },
    OWNER_SHARE_TEMPLATE_COLUMN,
    { name: ID_FIELD, note: 'A code the app gives each row, so it keeps the row apart from every other. Leave it as it is.' },
  ],
  categories: [
    { name: 'category', note: 'A short name in lower case, such as software. Each category once. Required.' },
    { name: 'family', note: 'A group for reading, such as operating or owner. Required.' },
    {
      name: 'bucket',
      note:
        'Where the category counts: income, operating, taxes, owner-pay, financing or neutral. Required. ' +
        'owner-pay belongs to the owner-pay module: with owner_pay_module FALSE it counts as operating cost. ' +
        'financing and neutral never count as income or cost.',
    },
    {
      name: 'colour',
      note:
        'The colour the app paints the category with, one of the swatches the app offers for a category, such as #2a78d6 for Blue, or an own colour as #rrggbb that keeps 3:1 on a white card. ' +
        'Blank, or any other value, paints it in its bucket colour.',
    },
    { name: 'roles', note: 'Optional, comma separated, such as revenue or watched, for features that pick categories by role.' },
    { name: 'label', note: 'What the screens call the category, such as Software. Optional. Blank shows the category with spaces for hyphens.' },
    {
      name: 'vat',
      note:
        `How a purchase in the category splits into cost and VAT: ${VAT_TREATMENTS.join(', ')}. Optional. Blank means none. ` +
        'deductible-25 means the bank amount holds 25% VAT that is reclaimed, so it is not a cost.',
    },
    {
      name: OWNER_SHARE_COLUMN,
      note:
        'The owner share a row filed in the category takes, as a whole percentage from 0 to 100: the part of the cost the owner enjoys privately. Optional. ' +
        'Only an operating category holds one, and only while a category carries the owner-benefit role.',
    },
  ],
  accounts: [
    { name: 'account', note: 'A short name for one of your bank accounts, such as main. Required.' },
    { name: 'iban', note: "The account's IBAN. Optional." },
    { name: 'currency', note: 'Optional. The app counts in the currency from the settings tab and reports an account in another one.' },
    { name: 'label', note: 'What the screens call the account, such as Main account. Optional. Blank shows the account name.' },
    { name: 'bank', note: 'The bank that keeps the account, such as Example banka. A table recipe finds the account by its bank and currency. Optional.' },
    {
      name: 'sources',
      note: "Where the account's rows come from, in order, each later one with the day it takes over, such as by-hand, mail 2026-03-01: mail when each sync reads the bank's statements from the bank's mail, provider-file for the bank's camt file you import or give the chat, by-hand for its sheets, camt files and the chat's copies. The first may carry a day, before which the account takes no row, and mail first needs one. Blank is worked out from its rows once.",
    },
  ],
  rules: RULE_COLUMNS.map((name) => ({ name, note: RULE_COLUMN_NOTES[name] })),
  settings: [
    { name: 'key', note: 'A setting name. The note on each key says what it does. Unknown keys are kept and reported.' },
    { name: 'value', note: 'Its value. A blank value means the default.' },
  ],
  invoices: [
    { name: 'number', note: 'The invoice number, entered as text so a number such as 1-1-26 is not read as a date. Each number once. Required.' },
    { name: 'client', note: 'Who the invoice is for, by the client name in the clients tab. Required.' },
    { name: 'item', note: 'What was invoiced, the texts of its lines joined by a semicolon. Optional.' },
    { name: 'amount', note: 'The invoice total as a number. Required.' },
    { name: 'issued', note: 'The issue date, as a date cell. Required.' },
    { name: 'due', note: 'The due date, as a date cell. Optional. Ageing counts from it, or from the issue date when it is blank.' },
    { name: 'period_from', note: 'The first day of the work the invoice is for, as a date cell. Optional, with period_to. Blank means the issue date.' },
    { name: 'period_to', note: 'The last day of the work the invoice is for, as a date cell. Optional, with period_from.' },
    {
      name: 'lines',
      note: 'The lines of the invoice, one per line of the cell: its text, its amount in euros with a dot for the decimals, then each outgoing-plan item it summed, separated by |, such as Software development | 3000.00 | Development. Optional. The amounts add up to amount, or the invoice reads with no lines.',
    },
  ],
  clients: [
    { name: 'client', note: 'A short name in lower case, such as northwind. One row per client. Required.' },
    { name: 'name', note: 'What the screens call the client. Optional.' },
    { name: 'iban', note: 'The IBANs the client pays from, separated by commas. A payment from any of them counts against the client’s invoices. Required.' },
    { name: 'address', note: 'The street and town an invoice to the client prints. Needed to make an invoice.' },
    { name: 'country', note: 'The country printed under the address. Optional.' },
    { name: 'tax_id', note: 'The client’s tax or VAT ID, printed on the invoice. Optional.' },
    { name: 'invoice_mail', note: 'Who the invoice mail goes to, one address. Optional.' },
    { name: 'mail_language', note: 'The language of the month’s name in the mail, such as en or hr. Blank means English.' },
    { name: 'reverse_charge', note: 'TRUE when the client accounts for the VAT, so the invoice carries none and prints the reverse-charge note. The app makes only such invoices.' },
    {
      name: 'invoice_lines',
      note: 'The lines an invoice to the client has, one per line of the cell: its text, then each plan item it sums after a |, such as Software services for {month} | Monthly Fee. The last line also sums every plan item no line names. Blank means one line per plan row.',
    },
  ],
  'outgoing-plan': [
    {
      name: 'item',
      note: 'What kind of item it is, such as the monthly fee, a bonus, a re-billed plane ticket or hotel, a contractor or a subscription. Rows of one kind share the same text. Required.',
    },
    {
      name: 'date',
      note: 'The day it becomes billable, as a date cell: the last day of the worked month for a monthly fee, the purchase day for a re-billed cost, the day a bonus is agreed. Required.',
    },
    { name: 'amount', note: 'What to invoice for it, as a number above zero. A formula is fine. Required.' },
    { name: 'client', note: 'Who to invoice, by the client name in the clients tab. Required.' },
    { name: 'description', note: 'What the invoice line says, such as October fee. Optional.' },
    ID_TEMPLATE_COLUMN,
  ],
  splits: [
    { name: 'date', note: 'The booking date of the ledger row the part belongs to, as a date cell. Required.' },
    { name: 'account', note: 'The account of that ledger row. Required.' },
    { name: 'row_amount', note: 'The amount of that ledger row, as the ledger holds it. Required.' },
    {
      name: 'row_balance',
      note: 'The balance of that ledger row, copied from the ledger. With the date, account and amount it finds exactly one row while row_id is blank. Required.',
    },
    {
      name: 'row_id',
      note: "The id of that ledger row, which the app writes. The part finds its row by it, even after the row's amount or balance is corrected. Leave it as it is.",
    },
    {
      name: 'amount',
      note: "What of the row this part is, with the row's sign. A row's parts add up to it, and a row has at least two. Required.",
    },
    { name: 'category', note: 'A category from the categories tab. The part counts there, with its own timing. Required.' },
    { name: 'note', note: 'What this part paid for. Optional.' },
    OWNER_SHARE_TEMPLATE_COLUMN,
    ID_TEMPLATE_COLUMN,
  ],
  items: [
    { name: 'date', note: 'The booking date of the ledger row, copied from the ledger for reading. The app ignores it on import.' },
    { name: 'account', note: 'The account of the ledger row, copied from the ledger for reading. The app ignores it on import.' },
    { name: 'counterparty', note: 'Who paid or was paid on the ledger row, copied from the ledger for reading. The app ignores it on import.' },
    { name: 'row_id', note: 'The id of the ledger row whose money this is, from its id column. Required.' },
    {
      name: 'amount',
      note: "What of the row this item is, with the row's sign. A row's items add up to it, so filtering this tab by category gives the books by category. Required.",
    },
    { name: 'category', note: "A category from the categories tab. A row's one item may leave it blank or name one the tab lacks, and then waits for review." },
    OWNER_SHARE_TEMPLATE_COLUMN,
    { name: 'note', note: 'What this item paid for. Optional.' },
    {
      name: 'invoice_id',
      note: 'The invoice a client paid with this item, by its client and number as the app keeps them, such as ["northwind","1-5-26"]. The app writes it when it places a payment on an invoice. Optional.',
    },
    { name: 'label_ids', note: "The labels this item carries, by the ids in the labels tab's id column, separated by |. A label counts none of the item's money anywhere else. Optional." },
    ID_TEMPLATE_COLUMN,
  ],
  labels: [{ name: 'name', note: 'What the label is called, such as Berlin conference. It groups items across categories and months. No two labels share a name. Required.' }, ID_TEMPLATE_COLUMN],
  dismissed: [
    {
      name: 'kind',
      note: `What was dismissed: ${SUGGESTION_KINDS.join(' or ')}. The first two are groups of confirmed rows no rule repeats, newer-class is the tax class new books give a category in place of the one it carries, and missing-category is a category new books start with that these books lack. Required.`,
    },
    {
      name: 'key',
      note: "The counterparty the suggestion groups its rows by: iban: and the IBAN, or name: and the name in lower case without accents. An exception adds | and the id of the rule it differs from. A newer-class or missing-category row holds the category's short name. Required.",
    },
    { name: 'category', note: "The category most of the group's rows were in when it was dismissed, or for newer-class and missing-category the category itself. Optional." },
    { name: 'dismissed_on', note: 'The day it was dismissed, as a date cell. Optional.' },
    ID_TEMPLATE_COLUMN,
  ],
  'held-statements': [
    { name: 'mail_id', note: "Gmail's id of the bank's mail the statement came in. Kuna writes it as the sync holds the statement. Required." },
    { name: 'attachment', note: 'The name of the attachment the statement was read from. Required.' },
    { name: 'label', note: 'What the ledger’s statement column would say for its rows. Required.' },
    { name: 'iban', note: 'The account the statement is of, as an IBAN. Optional.' },
    { name: 'mailed_on', note: 'The day the mail came, as a date cell. Each sync searches the mail back to it while the statement waits. Required.' },
    { name: 'passed_over_on', note: 'The day the person passed the statement over, as a date cell. Blank while it waits to be filed. Filing it deletes the row. Optional.' },
    ID_TEMPLATE_COLUMN,
  ],
  recipes: [
    { name: 'name', note: "What the app calls the recipe, such as the bank's export it reads. Required." },
    { name: 'bank', note: 'The bank whose account takes the rows, as the accounts tab names it. Required.' },
    { name: 'currency', note: 'The currency of the account that takes the rows, such as EUR. The recipe reads the file into the one account of that bank and currency. Optional.' },
    { name: 'format', note: 'table for a csv or a spreadsheet, xml for an XML file. Required.' },
    { name: 'root', note: "An XML file's root element. Blank for a table. Optional." },
    { name: 'sections', note: 'How the recipe reads the file, as Kuna writes it: the columns it reads and the kinds of rows, in JSON. Edit it in the app. Required.' },
    ID_TEMPLATE_COLUMN,
  ],
  counterparties: [
    {
      name: 'names',
      note: 'One name per line: the name the counterparty shows under first, then every other way the bank spells it. A row whose name is one of them counts under it, unless the row carries an IBAN. No two counterparties share a name. Required.',
    },
    {
      name: 'ibans',
      note: 'The IBANs whose rows count under this counterparty, separated by commas. No two counterparties share an IBAN, and an account card purchases settle against is not one. Optional.',
    },
    { name: 'note', note: 'Anything worth keeping about the counterparty. Optional.' },
    ID_TEMPLATE_COLUMN,
  ],
}

/** The columns of a tab, core's or the installed pack's, in export order. Throws for a pack tab no installed pack maps. */
export function templateColumns(tab: WorkbookTab): readonly TemplateColumn[] {
  if (tab in TEMPLATE_COLUMNS) {
    return TEMPLATE_COLUMNS[tab as CoreTab]
  }
  const mapping = packTabOf(tab)
  if (mapping === null) {
    throw new Error(`The ${tab} tab belongs to a pack that is not installed.`)
  }
  return mapping.columns
}

/** The names of a tab's columns, in export order. */
export function templateColumnNames(tab: WorkbookTab): string[] {
  return templateColumns(tab).map((column) => column.name)
}

/** The tab's columns other than its id. */
export function contentColumns(tab: WorkbookTab): string[] {
  return templateColumnNames(tab).filter((name) => name !== ID_FIELD)
}
