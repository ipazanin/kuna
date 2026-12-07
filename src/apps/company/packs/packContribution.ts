import type { Component } from 'vue'
import type { RouteLocationRaw } from 'vue-router'

import type { AppScreen, MovedScreen } from '../../../shared/app/appContribution'
import type { KnownPerson } from '../../../shared/privacy/domain/pseudonyms'
import { today } from '../../../shared/calendar/civilDate'
import type { CivilDate } from '../../../shared/calendar/civilDate'
import type { Language } from '../../../shared/text/language'
import type { WaitingJob } from '../overview/presentation/waitingForYou'
import type { Settings } from '../settings/domain/settings'
import type { SettingsTab } from '../settings/presentation/settingsTabs'
import type { FilteredLedger } from '../transactions/application/useFilteredLedger'
import { NO_VAT_ON_PRIVATE_SHARE } from '../owner-share/domain/ownerParts'
import type { VatOnPrivateShare } from '../owner-share/domain/ownerParts'
import type { Dismissal } from '../workbook/domain/dismissals'
import type { MissingStartingCategory, PackPart } from '../workbook/domain/packPart'
import type { CompanyBookProblem } from '../workbook/domain/companyBookProblem'
import type { CompanyWriteRefusal } from '../workbook/domain/companyWriteRefusal'
import type { CompanyBooks, WorkbookRecords } from '../workbook/domain/readWorkbook'
import type { ItemRecord } from '../workbook/domain/splitsReading'
import type { LedgerEntry } from '../workbook/domain/ledgerReading'
import type { RowPayments } from '../workbook/domain/rowPayments'
import { newestBookingOf } from '../workbook/domain/workbook'
import type { Category, OwnerAdvance, Transaction, Workbook } from '../workbook/domain/workbook'
import type { UnitOfWork } from '../../../shared/storage/application/repository'
import type { RecordProblem } from '../../../shared/storage/domain/recordsRead'
import type { RecordId } from '../../../shared/storage/domain/recordId'
import type { RecordKind } from '../../../shared/storage/domain/recordKind'
import type { WriteRules } from '../../../shared/storage/domain/writeRules'
import type { Money } from '../../../shared/money/money'
import type { RateBook } from '../../../shared/money/rateBook'
import type { RatesDemand } from '../../../shared/rates/domain/ratesDemand'

/**
 * A card on the To review tab of Transactions, under the rows to review. It stays mounted while it shows nothing, so
 * a dialog it opened outlives the card.
 */
export interface PackReviewCard {
  readonly component: Component
  /** Whether the card has something for the rows in view, so the To review tab can say nothing waits when no card does. */
  shows(ledger: FilteredLedger): boolean
}

/**
 * The facts card of Settings, General, saved with the rest of the settings by one Save. The facts
 * are the values of the pack's settings keys, which its part of the workbook holds.
 */
export interface PackCompanyFacts<Facts> {
  /** Takes `facts`, `saved` and `errors`, and emits `update` with the edited facts. */
  readonly card: Component
  /** The facts as the workbook holds them, or their defaults before there is a workbook. */
  factsOf(workbook: Workbook | null): Facts
  /** What is wrong with the drafted facts, by field. Empty when they may be saved. */
  errors(facts: Facts): Readonly<Record<string, string>>
}

/** What onboarding asks for the pack: one question whose Yes switches on the owner-pay module. */
export interface PackOnboarding {
  readonly question: string
  /** What Yes adds, said as the answer. */
  readonly yes: string
}

/** What the owner could take out of the company now, for Net worth, with the page that shows how it is made up, or why the pack cannot work it out. */
export type OwnerTakeOut =
  | {
      readonly kind: 'figure'
      readonly label: string
      readonly cents: Money
      /** What it is after, the owner's loan or the dividend tax, or why it is nothing. */
      readonly caption: string
      readonly to: RouteLocationRaw
    }
  | { readonly kind: 'missing'; readonly reason: string }

/**
 * What a part of the money between the company and the owner is: net salary, rent, a dividend, an owner loan either way, a
 * cost paid back either way, a tax-free payment with the ruleset's key of it, such as `foreign-per-diem`, or other money.
 */
export type OwnerMoneyKind = { readonly kind: 'net-salary' | 'rent' | 'dividend' | 'owner-loan' | 'cost-refund' | 'other' } | { readonly kind: 'tax-free'; readonly payment: string }

/** One kind of money in a payment between the company and the owner. Above zero. */
export type OwnerPaymentPart = OwnerMoneyKind & { readonly amount: Money }

/** A bank row between the company and the owner, by the row id it carries, with what its money is. */
export interface OwnerPayment {
  readonly rowId: string
  readonly date: CivilDate
  /** Above zero, whichever way the money went. */
  readonly amount: Money
  readonly direction: 'to-owner' | 'from-owner'
  /** The company account's own IBAN, as the accounts tab gives it. */
  readonly companyIban: string
  /** The owner's IBAN the row was paid to or from, normalised. */
  readonly ownerIban: string
  /** One part per kind, larger first, which add up to the amount. */
  readonly parts: readonly OwnerPaymentPart[]
}

/** A cost the owner paid privately that another app adds, such as a purchase on the owner's own card. */
export interface NewOwnerAdvance {
  readonly date: CivilDate
  /** Above zero. */
  readonly amount: Money
  readonly description: string
  /** The slug of a category in a bucket an advance may count in. */
  readonly category: string
}

/** One of the pack's records a bank row pays, as the row's page names it: what the record is, its name and its page. */
export interface PackRowRecord {
  readonly label: string
  readonly name: string
  readonly to: RouteLocationRaw
  /** What of the row goes to the record, where the row may pay several, such as the costs a payment to the owner pays back. */
  readonly amount?: Money
}

/** How the categories editor explains a class: its name, what Kuna counts with it, and where the rule behind it shows. */
export interface CategoryClassHelp {
  readonly name: string
  /** Such as Kuna counts this under "Other income". */
  readonly sentence: string
  readonly link: { readonly label: string; readonly to: RouteLocationRaw }
}

/** How the screens and the chat name the records of one of the pack's kinds that name categories. */
export interface CategoryNamingWords {
  /** Such as "3 owner advances". */
  counted(count: number): string
  /** The screen and tab where they are changed, named such as "Year, Plan". */
  readonly editedOn: { readonly label: string; readonly to: RouteLocationRaw }
  /** What deleting a category into another does to the records that join one already there, or null for a kind whose records never join. */
  joined(count: number): string | null
}

/** The day a class's help reads the law's shares on: the newest booking's, or today's in books with none yet. */
export function classSharesDay(workbook: Workbook | null): CivilDate {
  return newestBookingOf(workbook?.transactions ?? []) ?? today()
}

/**
 * A line of Categories to sort. A line that suggests the tax class new books give a category names that category, and the person
 * may dismiss it. A line that offers a starting category the books lack carries it with its rules, to add or dismiss.
 */
export interface CategoryToSort extends RecordProblem<string> {
  readonly newerClassOf?: string
  readonly missing?: MissingStartingCategory
}

/** What the move to the items tab writes of the ledger's money, before the pack splits any of it further. */
export interface MovedItems {
  /** Row by row, in the order of the ledger. */
  readonly items: readonly ItemRecord[]
  /** The moved item a row as the books present it stands for: a split row's part, or a row not split its one item. */
  itemOf(row: Transaction): ItemRecord | undefined
}

/** A kind of the pack's records that carries Company's labels, such as a cost the owner paid privately, with how to read and set them. */
export interface LabelCarrier<R> {
  readonly writes: WriteRules<R, CompanyBookProblem, CompanyWriteRefusal>
  idOf(record: R): RecordId
  labelsOf(record: R): readonly RecordId[]
  withLabels(record: R, labels: readonly RecordId[]): R
}

/** What a pack adds to the core screens and figures. Its components are async, so the pack's code loads only with them. */
export interface PackContribution {
  /** The pack's part of the workbook, read whatever the owner-pay switch says. */
  readonly workbook: PackPart<unknown, unknown> | null
  /** Screens of the pack's own, listed after the core screens. The routes exist whatever the switch says, and their menu items show only while it is on, like the slots below. */
  readonly screens: readonly AppScreen[]
  /** Pages of the pack's records, such as one owner advance, which open from its screens and have no menu item of their own. */
  readonly pages: readonly AppScreen[]
  /** Old addresses of the pack's screens and tabs, which open where they went. */
  readonly moved: readonly MovedScreen[]
  /** Jobs for Overview's Waiting for you, listed after the core jobs. */
  waitingJobs(workbook: Workbook, asOf: CivilDate, rates: RateBook): readonly WaitingJob[]
  /** What the owner could take out on the newest booking. Null without a pack, which has no such figure. */
  ownerTakeOut(workbook: Workbook, asOf: CivilDate): OwnerTakeOut | null
  /** Each bank row with a row id to or from one of the owner's IBANs, oldest first. None without a pack, which knows no owner. */
  moneyWithOwner(workbook: Workbook): readonly OwnerPayment[]
  /** Whether a tax-free payment, by the ruleset's key of it, is one a trip pays, such as a per diem or kilometres. None without a pack. */
  paysForTrip(payment: string): boolean
  /** The kind the pack keeps the costs the owner paid privately in, which a link from another app names. Null without a pack, which keeps none. */
  readonly ownerAdvanceRecords: RecordKind | null
  /** The page of a cost the owner paid privately. Null without a pack, which keeps none. */
  ownerAdvanceLink(advance: Pick<OwnerAdvance, 'id'>): RouteLocationRaw | null
  /** Adds a cost the owner paid privately in the write given, with its category's share and no labels, and gives its id. Throws without a pack. */
  addOwnerAdvance(unit: UnitOfWork, records: WorkbookRecords, categories: readonly Category[], advance: NewOwnerAdvance): RecordId
  /** The VAT the company owes beyond a shared row for the owner's private share of it, which the owner's part carries. None without a pack. */
  readonly vatOnPrivateShare: VatOnPrivateShare
  /** The ECB rates the pack's figures need, each currency from the first day it is needed. Empty without a pack. */
  ratesDemand(workbook: Workbook): RatesDemand
  readonly reviewCards: readonly PackReviewCard[]
  /** Tabs of Settings, after Accounts. */
  readonly settingsTabs: readonly SettingsTab[]
  /** Cards on Settings, General, under the settings form. */
  readonly settingsCards: readonly Component[]
  readonly companyFacts: PackCompanyFacts<unknown> | null
  /** The pack's settings keys by the label its screen shows them, in the language of the app, which names a setting in a change and in a problem. */
  readonly settingLabels: Readonly<Record<string, string>>
  /** Where the spending breakdown links a cost group the pack breaks down further. */
  costGroupLinks(group: string): { readonly label: string; readonly to: RouteLocationRaw } | null
  /**
   * The pack's records a bank row as booked pays, such as the travel order whose advance it paid or the costs of the owner it pays
   * back, each named with its page. The books are as booked, each split row in its parts.
   */
  rowRecords(booked: Workbook, row: Transaction): readonly PackRowRecord[]
  /** The help for the class a role carries, with the law's figures in force on the day, or null for a role that carries none. */
  categoryClassHelp(role: string, on: CivilDate): CategoryClassHelp | null
  /**
   * The categories that do not count one way yet, or not the way new books count them, each with what to change, with the
   * law's figures in force on the day. A suggestion the person dismissed is left out. They are no reading problem.
   */
  categoriesToSort(categories: readonly Category[], on: CivilDate, dismissals: readonly Dismissal[]): readonly CategoryToSort[]
  /** A line for each category new books start with that the books lack, with the rules of the day that file into it, unless the person dismissed it. None without a pack. */
  missingCategoriesToSort(workbook: Pick<Workbook, 'categories' | 'rules' | 'dismissals'>, on: CivilDate): readonly CategoryToSort[]
  /** The words for the records of one of the kinds the pack's part names categories with, by the kind's name. */
  categoryNamingWords(kind: string): CategoryNamingWords
  /** A problem the pack's readers find with its records, as Company's problems carry it, in the language given. */
  problemInWords(problem: unknown, language: Language): string
  /** Why a write to the pack's records is refused, as Company's refusals carry it, in the language given. */
  refusalInWords(refusal: unknown, language: Language): string
  /**
   * Why the pack keeps a row whole or an item as it is, as its part of the workbook gives it, in the language given. A row's reason
   * follows "since", such as `the asset "Desk" claims it as payment`, and an item's follows "stays as".
   */
  keptInWords(why: unknown, language: Language): string
  readonly onboarding: PackOnboarding | null
  /** The employees from their records, each with the IBANs they are paid into, so a row that names one or pays one can be kept from a model. */
  employees(records: WorkbookRecords): readonly KnownPerson[]
  /** Links the pack's records that find their bank row by its content to that row's id, in the write that gives the ledger rows their ids. */
  linkToRows(unit: UnitOfWork, records: WorkbookRecords, ledger: { readonly transactions: readonly Transaction[]; readonly categories: readonly Category[] }): void
  /**
   * In the write that moves the books from before items to the items tab, splits the moved items by what the pack's records count
   * them as today, such as a payment to the owner by the advances it paid back, and turns the pack's records that name a bank row
   * to name its items. Gives the items the move writes.
   */
  linkToItems(unit: UnitOfWork, books: CompanyBooks, moved: MovedItems): readonly ItemRecord[]
  /**
   * What the new rows an import adds pay back of the records the pack keeps open, such as the costs the owner paid, each row as
   * the items it becomes, for the dry run to propose. None in books from before items, which match such payments on every read.
   */
  repaymentsOf(workbook: Workbook, added: readonly LedgerEntry[]): readonly RowPayments[]
  /** Has each record the import's rows pay back name the items that pay it, in the write that adds them. */
  linkRepayments(unit: UnitOfWork, records: WorkbookRecords, repayments: readonly RowPayments[]): void
  /** The first day whose figures are not yet filed, before which an account's start day may not reach, or null when the pack files nothing. */
  firstOpenDay(today: CivilDate): CivilDate | null
  /** The pack's record kinds that carry labels, which the label writes keep, take a deleted label off and label when picked. None without a pack. */
  readonly labelCarriers: readonly LabelCarrier<unknown>[]
}

const NO_PACK: PackContribution = {
  workbook: null,
  screens: [],
  pages: [],
  moved: [],
  waitingJobs: () => [],
  ownerTakeOut: () => null,
  moneyWithOwner: () => [],
  paysForTrip: () => false,
  ownerAdvanceRecords: null,
  ownerAdvanceLink: () => null,
  addOwnerAdvance: () => {
    throw new Error('Company keeps no costs the owner paid without its pack.')
  },
  vatOnPrivateShare: NO_VAT_ON_PRIVATE_SHARE,
  ratesDemand: () => new Map(),
  reviewCards: [],
  settingsTabs: [],
  settingsCards: [],
  companyFacts: null,
  settingLabels: {},
  costGroupLinks: () => null,
  rowRecords: () => [],
  categoryClassHelp: () => null,
  categoriesToSort: () => [],
  missingCategoriesToSort: () => [],
  categoryNamingWords: (kind) => {
    throw new Error(`No pack is installed, so no ${kind} record names a category.`)
  },
  problemInWords: () => {
    throw new Error('No pack is installed, so no record of a pack has a problem.')
  },
  refusalInWords: () => {
    throw new Error('No pack is installed, so no write of a pack is refused.')
  },
  keptInWords: () => {
    throw new Error('No pack is installed, so no row or item is kept by a pack.')
  },
  onboarding: null,
  employees: () => [],
  linkToRows: () => {},
  linkToItems: (_unit, _books, moved) => moved.items,
  repaymentsOf: () => [],
  linkRepayments: () => {},
  firstOpenDay: () => null,
  labelCarriers: [],
}

let installed: PackContribution = NO_PACK

/** Called once by the company app's install, before the router is made. */
export function installPack(pack: PackContribution): void {
  installed = pack
}

/** The installed pack, for its routes and its part of the workbook. */
export function installedPack(): PackContribution {
  return installed
}

/** The installed pack while the owner-pay switch is on, and no pack while it is off. */
export function shownPack(settings: Pick<Settings, 'ownerPayModule'>): PackContribution {
  return settings.ownerPayModule ? installed : NO_PACK
}
