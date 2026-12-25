import type { PeriodSource, SourcePeriod } from '../../../../shared/app/accountSource'
import { latestOf } from '../../../../shared/calendar/civilDate'
import type { CivilDate } from '../../../../shared/calendar/civilDate'
import type { DateRange } from '../../../../shared/calendar/dateRange'
import { anchorWindow } from '../../../../shared/calendar/ledgerWindow'
import type { LedgerWindow } from '../../../../shared/calendar/ledgerWindow'
import { EURO, currencyCodeOf } from '../../../../shared/money/currencyCode'
import type { CurrencyCode } from '../../../../shared/money/currencyCode'
import { negateMoney } from '../../../../shared/money/money'
import type { Money } from '../../../../shared/money/money'
import { naturalOrder } from '../../../../shared/text/naturalOrder'
import type { OwnerPart, OwnerPartOf } from '../../owner-share/domain/ownerParts'
import type { OwnerShare } from '../../owner-share/domain/ownerShare'
import type { InvoiceLine } from '../../invoicing/domain/invoiceLine'
import type { InvoiceTemplateLine } from '../../invoicing/domain/invoiceTemplate'
import type { Rule } from '../../rules/domain/rule'
import type { TransactionSignals } from './transactionSignals'
import type { Settings } from '../../settings/domain/settings'
import type { BillingItem } from './billingPlan'
import type { Bucket, DefinedBucket } from './bucket'
import type { CategoryColour } from './categoryColour'
import { CATEGORY_RECORDS } from './coreKinds'
import type { Dismissal } from './dismissals'
import type { HeldStatement } from './heldStatements'
import { recordIdOf } from '../../../../shared/storage/domain/recordId'
import type { RecordId } from '../../../../shared/storage/domain/recordId'
import type { RecordProblem, WorkbookSource } from '../../../../shared/storage/domain/recordsRead'
import type { CompanyBookProblem } from './companyBookProblem'
import type { VatTreatment } from './vatTreatment'
import type { LedgerSplit } from './splits'
import type { Label } from '../../../../shared/categorising/domain/labels'
import type { SavedRecipe } from '../../../../shared/recipes/domain/savedRecipe'

export interface Category {
  readonly slug: string
  /** What the screens call it, when the tab gives a name. The slug stays the identity. */
  readonly label?: string
  readonly family: string
  readonly bucket: DefinedBucket
  readonly colour: CategoryColour
  /** What code may select the category for, such as `revenue` or `watched`. Lower case. */
  readonly roles: readonly string[]
  /** How a purchase in it splits into cost and VAT. */
  readonly vat: VatTreatment
  /** The share a row takes when it is filed in the category. */
  readonly ownerShare: OwnerShare | null
}

/** A category's record id, which its slug makes. */
export function categoryIdOf(category: Pick<Category, 'slug'>): RecordId {
  return recordIdOf(CATEGORY_RECORDS, category.slug)
}

/** Where a Company account's rows come from: the bank's statement mail, which each sync reads, the bank's camt file brought on Import or to the chat, or by hand. Company has no bank link yet. */
export const COMPANY_SOURCES = ['mail', 'provider-file', 'by-hand'] as const satisfies readonly PeriodSource[]

export type CompanySource = (typeof COMPANY_SOURCES)[number]

export type CompanyPeriod = SourcePeriod<CompanySource>

/** One period by hand from the account's start, as an account that names no other source has. */
export const BY_HAND_SOURCES: readonly CompanyPeriod[] = [{ source: 'by-hand', from: null }]

export interface Account {
  readonly slug: string
  /** What the screens call it, when the tab gives a name. The slug stays the identity. */
  readonly label?: string
  readonly iban: string
  /** Blank when the tab does not say, which means the workbook's currency. */
  readonly currency: string
  /** The bank that keeps it, as the person names it, which a table recipe finds its account by. Blank when none is named. */
  readonly bank: string
  /**
   * Where its rows come from, from each period's day until the next period's. The first may start on a day, and the account then
   * takes no row before it. As the accounts tab says it or, for an account that does not say, as `derivedSources` reads it from its rows.
   */
  readonly sources: readonly CompanyPeriod[]
}

/** One booked bank entry from the `ledger` tab. Credits are positive. */
export interface Transaction {
  readonly account: string
  readonly date: CivilDate
  /**
   * Booking order across the whole ledger, oldest first, as `bookingOrder` derives it from the
   * fields: by date, then by account name, then in the order each account's balances chain. So the
   * highest sequence on an account's latest date is its closing balance.
   */
  readonly sequence: number
  readonly statement: string
  readonly counterparty: string
  readonly counterpartyIban: string
  readonly description: string
  readonly amount: Money
  /** The account's running balance after this entry. */
  readonly balance: Money
  /** As the row's items file it: its one item's, or for a row of several the category most of its money is in. Empty while it waits on To review. */
  readonly category: string
  readonly family: string
  readonly bucket: Bucket
  readonly flaggedBy: string
  readonly reference: string
  /** Ledger columns O to T. */
  readonly signals: TransactionSignals
  /** Why the statement parser wants a person to look at the row, such as `reversal`. Column U. */
  readonly reviewReasons: readonly string[]
  /** The share of the item its category comes from, copied from the category when it was filed. A part of a split row holds the part's. */
  readonly ownerShare: OwnerShare | null
  /** By its key: its account and reference, or for a row without a reference its account, day, amount, balance and description. */
  readonly id: RecordId
  /** The id the row carries in its `id` field, which every row gets when the books move into the file. Null on a row that has none yet. */
  readonly rowId: string | null
  /** Set on a part of a split bank row, which the screens count in the row's place. */
  readonly split?: SplitPartOf
  /** Set on a part of a shared row, which the cash screens count in the row's place. */
  readonly ownerPart?: OwnerPartOf<Transaction>
}

/** Where a part of a split row comes from: the bank row as booked, and the part's place among its parts. */
export interface SplitPartOf {
  readonly whole: Transaction
  /** From 0, larger parts first. */
  readonly index: number
  readonly count: number
  readonly note: string
  /** The part's own id. */
  readonly id: RecordId
}

/** What profit and loss counts of a row: a bank transaction, or a cost the owner paid privately. */
export type Booking = Pick<Transaction, 'date' | 'amount' | 'category' | 'family' | 'bucket'> & { readonly ownerPart?: OwnerPart }

/** One invoice on the `invoices` tab, which the invoice generator appends to. */
export interface Invoice {
  /** Text, such as `1-1-26`. */
  readonly number: string
  /** The client slug, as the `clients` tab names it. */
  readonly client: string
  /** The texts of its lines joined by `; `, or what was invoiced on a row that keeps no lines. */
  readonly item: string
  /** The lines the client read, which add up to the amount. Absent on a row that keeps none, such as one typed in the sheet. */
  readonly lines?: readonly InvoiceLine[]
  readonly amount: Money
  readonly issued: CivilDate
  /** Null when the tab leaves it blank. */
  readonly due: CivilDate | null
  /** The period the work was delivered in, or null when the tab leaves it blank and the issue date stands for it. */
  readonly deliveryPeriod: DateRange | null
  /** By its client and number. */
  readonly id: RecordId
}

/** The order invoices were issued in: by issue date, then by number, with the numbers inside it compared as numbers. */
export function invoiceOrder(earlier: Pick<Invoice, 'issued' | 'number'>, later: Pick<Invoice, 'issued' | 'number'>): number {
  return earlier.issued.localeCompare(later.issued) || naturalOrder(earlier.number, later.number)
}

/** A client from the `clients` tab, one row per client. */
export interface Client {
  readonly slug: string
  /** Blank when the row names none. */
  readonly name: string
  /** Normalised. A payment from one of them is the client's. */
  readonly ibans: readonly string[]
  readonly invoicing: ClientInvoicing
}

/** A counterparty a person merged from several spellings and IBANs. Rows keep their own text and find it by their own key. */
export interface Counterparty {
  readonly id: RecordId
  /** The name it shows under first, then every other spelling of it, as the bank writes them. */
  readonly names: readonly string[]
  /** Normalised, each on one counterparty only. */
  readonly ibans: readonly string[]
  readonly note: string
}

/** What an invoice to the client prints and where its mail goes, blank where the row gives nothing. */
export interface ClientInvoicing {
  readonly address: string
  readonly country: string
  readonly taxId: string
  /** Who the invoice mail goes to. */
  readonly invoiceMail: string
  /** A language tag such as en or hr, for the month's name in the mail. English when blank. */
  readonly mailLanguage: string
  /** True when the client accounts for the VAT, so the invoice carries none and prints the reverse-charge note. */
  readonly reverseCharge: boolean
  /** The client's own invoice lines, absent when each open plan row makes a line. */
  readonly lines?: readonly InvoiceTemplateLine[]
}

export const NO_CLIENT_INVOICING: ClientInvoicing = { address: '', country: '', taxId: '', invoiceMail: '', mailLanguage: '', reverseCharge: false }

/** A cost the owner paid privately for the company, as profit and loss counts it. A pack reads them. */
export interface OwnerAdvance {
  readonly date: CivilDate
  /** Above zero. */
  readonly amount: Money
  readonly description: string
  /** A category in the operating or taxes bucket. */
  readonly category: string
  readonly family: string
  readonly bucket: Bucket
  /** Copied from its category when the advance was filed. */
  readonly ownerShare: OwnerShare | null
  /** Held by no other row of its tab. */
  readonly id: RecordId
  /** Set on a part of a shared advance, which the cash screens count in the advance's place. */
  readonly ownerPart?: OwnerPartOf<OwnerAdvance>
  /** The labels it carries, by their ids. Left out while it carries none, as the tab's blank cell holds it. */
  readonly labels?: readonly RecordId[]
}

/** Costs the owner paid, oldest first, and on one day by amount, description and category. */
export function ownerAdvanceOrder(earlier: OwnerAdvance, later: OwnerAdvance): number {
  return earlier.date.localeCompare(later.date) || earlier.amount - later.amount || naturalOrder(earlier.description, later.description) || naturalOrder(earlier.category, later.category)
}

/** The buckets a cost the owner paid privately may count in. */
export const ADVANCE_BUCKETS = ['operating', 'taxes'] as const satisfies readonly DefinedBucket[]

/** An advance as profit and loss counts it: a cost on its date, in its category. */
export function bookingOfAdvance(advance: OwnerAdvance): Booking {
  const booking: Booking = { date: advance.date, amount: negateMoney(advance.amount), category: advance.category, family: advance.family, bucket: advance.bucket }
  return advance.ownerPart === undefined ? booking : { ...booking, ownerPart: advance.ownerPart }
}

/** A record the reader could not turn into a fact, or doubts, kept so the screen can say what was left out. A line a pack already words has a sentence for `P`. */
export interface WorkbookProblem<P = CompanyBookProblem> extends RecordProblem<P> {
  readonly tab:
    | 'ledger'
    | 'categories'
    | 'accounts'
    | 'settings'
    | 'rules'
    | 'invoices'
    | 'clients'
    | 'outgoing-plan'
    | 'owner-advances'
    | 'assets'
    | 'grants'
    | 'year-end'
    | 'plan'
    | 'scenarios'
    | 'employees'
    | 'trips'
    | 'trip-legs'
    | 'trip-costs'
    | 'splits'
    | 'items'
    | 'labels'
    | 'dismissed'
    | 'held-statements'
    | 'recipes'
    | 'counterparties'
}

/** A tab's record problems as the workbook lists them. */
export function tabProblems<Problem extends RecordProblem<unknown>>(tab: WorkbookProblem['tab'], problems: readonly Problem[]): (Problem & Pick<WorkbookProblem, 'tab'>)[] {
  return problems.map((problem) => ({ tab, ...problem }))
}

export interface Workbook {
  /** The Google spreadsheet id, or the id of the workbook kept in this browser. */
  readonly id: string
  readonly source: WorkbookSource
  readonly title: string
  /** ISO timestamp of the read this copy came from, or of the last change kept in this browser. */
  readonly syncedAt: string
  /** In the order the tab holds them, which the app keeps newest first for a person reading an export. `sequence` gives the booking order. */
  readonly transactions: readonly Transaction[]
  readonly categories: readonly Category[]
  readonly accounts: readonly Account[]
  /** Every rule the `rules` tab could read, disabled ones included, in the order they are tried. */
  readonly rules: readonly Rule[]
  /** In the order the tab holds them. */
  readonly invoices: readonly Invoice[]
  readonly clients: readonly Client[]
  /** What is to be invoiced, in the order the tab holds it. */
  readonly billingPlan: readonly BillingItem[]
  /** The costs the owner paid privately, which a pack hands core, in the order its tab holds them. */
  readonly ownerAdvances: readonly OwnerAdvance[]
  /**
   * The bank rows of several items, each once its items pass the guards. The screens count such a row through its items, and the
   * ledger and its readers keep the row whole.
   */
  readonly splits: readonly LedgerSplit[]
  /** The ledger rows a pack keeps whole, by record id, each with why as a fact of the pack's own, which only the pack words. */
  readonly rowsKeptWhole: ReadonlyMap<RecordId, unknown>
  /**
   * The invoice each item pays, by the item's id, on books that store which invoice each client payment pays, as their settings
   * record. Absent on other books, which match a client's payments to its invoices on every read.
   */
  readonly paidInvoices?: ReadonlyMap<RecordId, RecordId>
  /** The labels of the labels tab, in the order it holds them. */
  readonly labels: readonly Label[]
  /** The labels each counted item carries, by the item's id. An item that carries none is left out, and so is every item of books from before items. */
  readonly itemLabels: ReadonlyMap<RecordId, readonly RecordId[]>
  /** The suggestions under Sorting's Rules card a person dismissed, in the order the dismissed tab holds them. */
  readonly dismissals: readonly Dismissal[]
  /** The statements the sync read from the bank's mail and holds for the person, in the order the tab holds them. */
  readonly heldStatements: readonly HeldStatement[]
  /** The recipes Import reads a bank's table files with, in the order the file keeps them. */
  readonly recipes: readonly SavedRecipe[]
  /** The counterparties a person merged, in the order the tab holds them. */
  readonly counterparties: readonly Counterparty[]
  readonly settings: Settings
  /** Each pack's part, by its key's name, which `packPart` reads. */
  readonly packParts: Readonly<Record<string, unknown>>
  readonly problems: readonly WorkbookProblem[]
}

/** The books' currency, which every amount of the company is in, or euros when the settings name no currency Kuna knows. */
export function booksCurrencyOf(workbook: Pick<Workbook, 'settings'>): CurrencyCode {
  return currencyCodeOf(workbook.settings.currency) ?? EURO
}

/** The day of the newest transaction, or null when the ledger holds none. */
export function newestBookingOf(transactions: readonly Transaction[]): CivilDate | null {
  return latestOf(transactions.map((transaction) => transaction.date))
}

/** The complete-month window of the whole ledger, or null when it holds no transaction. */
export function ledgerWindowOf(transactions: readonly Transaction[]): LedgerWindow | null {
  if (transactions.length === 0) {
    return null
  }
  let earliest = transactions[0].date
  let newest = earliest
  for (const transaction of transactions) {
    if (transaction.date < earliest) {
      earliest = transaction.date
    }
    if (transaction.date > newest) {
      newest = transaction.date
    }
  }
  return anchorWindow(earliest, newest)
}
