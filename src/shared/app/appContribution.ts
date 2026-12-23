import type { Component } from 'vue'
import type { Ref } from 'vue'
import type { LocationQuery, RouteComponent, RouteLocationRaw, Router } from 'vue-router'

import type { RedirectReturn } from '../google/googleRedirect'
import type { MoneyFormat, MoneyLook } from '../money/moneyFormat'
import type { AppData } from '../storage/application/appData'
import type { RatesDemand } from '../rates/domain/ratesDemand'
import type { AppLinkedRows, AppRowLinks } from './rowLinks'
import type { AppMoneyWithOwner, MoneyWithOwnerOfApp } from './moneyWithOwner'
import type { AppLoanTargets, LoanTargetsOfApp } from './loanTargets'
import type { AppCashMovements, CashMovementsOfApp } from './cashMovements'
import type { AppAssets, AssetsOfApp } from './assetTargets'
import type { RecordKind } from '../storage/domain/recordKind'
import type { WorkbookSource } from '../storage/domain/recordsRead'
import type { AppSyncGroup } from '../sync/presentation/pageSync'
import type { Money } from '../money/money'
import type { KnownPerson } from '../privacy/domain/pseudonyms'
import type { AppAcceptance, AppProposer, AssistantQuickAction } from './assistantOperations'
import type { AppReader } from './assistantReader'
import type { LawSource } from '../law/domain/lawSections'

/** A screen of an app, on a route under the app's id such as `/company/transactions`. Each one loads as its own chunk. */
export interface AppScreen {
  readonly path: `/${string}`
  readonly title: string
  /** A shorter name for the phone top bar, where the title would be cut beside the sync and export controls. The heading and the menu keep the title. */
  readonly topBarTitle?: string
  readonly icon: string
  readonly component: () => Promise<RouteComponent>
  /** Shown without the menu, as a first run is, and the browser tab says only Kuna. */
  readonly bare?: true
  /** Opens one record named in its address, such as one account, so no link can lead here without that record. */
  readonly needsRecord?: true
  /** The menu's screen this one opens from, such as an account's list, which the menu lights while this one shows. */
  readonly under?: `/${string}`
}

/** An old address of the app, which opens the screen and the part of it that now hold what it showed. */
export interface MovedScreen {
  readonly path: `/${string}`
  /** The `?tab=` that moved, when only that tab of a screen moved and the screen with its other tabs stays. */
  readonly tab?: string
  /** The query key a moved tab's old address carries, when only an address with it moved, such as `rule` while the tab stays. */
  readonly carrying?: string
  /** Where the old address opens, from the query it came with. */
  readonly to: (query: LocationQuery) => RouteLocationRaw
}

/** What waits on a screen, shown beside its menu item. */
export interface MenuCount {
  /** Always above zero, since a screen with nothing waiting has no count at all. */
  readonly count: number
  /** Where the menu item opens while something waits, when that is not the screen itself, such as its To review tab. */
  readonly opens?: string
}

/** A figure on the app's card on the Kuna home, such as cash on hand, with its tone and sign as on `MoneyText`. */
export type HomeAmount = {
  readonly label: string
  readonly cents: Money
} & MoneyLook

/** What the app's card on the Kuna home shows while the app's books are on screen. */
export interface HomeFigures {
  /** The first one leads the card. */
  readonly amounts: readonly HomeAmount[]
  /** What waits in the app, such as "3 rows to review", or null when nothing does. */
  readonly waiting: string | null
}

/** One thing an app still lacks, said in a line. */
export interface SetUpLine {
  readonly key: string
  readonly text: string
  /** The file shows this line only while it holds none of what the app keeps. While such a line is left, the app counts as new. */
  readonly whileEmpty?: true
  /** The screen that does it, or none for a line only the home card shows, whose screen already leads with it. */
  readonly link?: { readonly label: string; readonly to: RouteLocationRaw }
}

/** A button on the app's card on the Kuna home, such as Fetch today, which does its work without leaving the home. */
export interface HomeCardAction {
  readonly label: string
  /** A Lucide icon name such as `i-lucide-refresh-cw`. */
  readonly icon: string
  readonly busy: boolean
  /** What the last click left to say, such as "2 holdings got no price for today.", shown as a warning under the button, or null. */
  readonly note: string | null
  run(): Promise<void>
}

/** The app's card on the Kuna home. */
export interface AppHomeCard {
  /** A Lucide icon name such as `i-lucide-landmark`. */
  readonly icon: string
  /** What the app keeps, shown while it has no figures, such as before it is set up. */
  readonly purpose: string
  /** Null while the app has nothing to show yet, `opening` while its books are being read, and `failed` when reading them failed. */
  figures(): HomeFigures | 'opening' | 'failed' | null
  /** The card's button. The card calls this once in its setup, so what it starts lives as long as the card. Null hides the button. */
  useAction?(): Readonly<Ref<HomeCardAction | null>>
}

/** A figure of the app on Net worth, which opens the screen it comes from. */
export interface HubPart {
  /** Names the part in English in both languages and never by a name a person gave, such as `bank loan from Example Bank paid out 2021-03-01`, so a list keys on it and the chat reads it. */
  readonly key: string
  readonly label: string
  readonly cents: Money
  readonly caption: string | null
  readonly to: RouteLocationRaw
}

/** A part of the sum Net worth leads with: what you have, or what you owe, which is taken off. */
export interface CountedHubPart extends HubPart {
  readonly side: 'has' | 'owes'
}

/** What the app shows on Net worth. */
export interface HubFigures<Part extends HubPart = HubPart> {
  readonly parts: readonly Part[]
  /** What the parts leave out, each a phrase such as "1 holding without a price", which Net worth lists after "Leaves out". */
  readonly leavesOut: readonly string[]
  /** Lines shown as they are under the parts, such as what they count at a late price or why there are none. */
  readonly notes: readonly string[]
}

/** Null while the app has nothing to show, `opening` while its books are being read, and `failed` when reading them failed. */
export type HubState<Part extends HubPart = HubPart> = HubFigures<Part> | 'opening' | 'failed' | null

/**
 * The app's part of Net worth. An app that counts adds its parts into the sum, and its wait or its failure
 * holds the sum back. One that does not, such as the company, shows its parts beside the sum and never in it.
 */
export type AppHub = { readonly counts: true; figures(): HubState<CountedHubPart> } | { readonly counts: false; figures(): HubState }

/** The period keys a screen reads from its address: how they are written, for the chat, and whether a key is one the screen's own reader takes. */
export interface PeriodParam {
  readonly periods: string
  readonly reads: (key: string) => boolean
}

/** A part of a screen the chat can link to, such as a tab, with the address that opens it. */
export interface AssistantPlace {
  readonly route: `/${string}`
  readonly title: string
  /** The query keys a link may fill: a month, a year, a day, a period the screen reads, or a ref of a record of a kind. */
  readonly params?: Readonly<Record<string, 'month' | 'year' | 'day' | PeriodParam | { readonly kind: string }>>
}

/** A settings key the app reads and what it means. Only ever the meaning, never the value a file holds. */
export interface AssistantSetting {
  readonly key: string
  readonly note: string
  /** The chat can never propose it, as it routes bank data or only a screen sets it. */
  readonly neverPropose?: true
}

/** A short how-to the chat can read, written in the language on screen, with the places it sends a person to. */
export interface AssistantGuide {
  readonly id: string
  /** The short words of the set-up guide's button in the empty chat, which sends the title as the task. Other guides have none. */
  readonly label?: string
  readonly title: string
  readonly body: string
  readonly places: readonly `/${string}`[]
}

/** Something Kuna does on its own once it is set up, such as filing bank mail, and the place that sets it up. */
export interface AssistantAutomation {
  readonly id: string
  readonly title: string
  /** What it does for the person, in a sentence or two, written in the language on screen. */
  readonly what: string
  /** A screen or place of the app that sets it up, which the chat can link. */
  readonly setUpRoute: `/${string}`
  /** The id of one of the app's guides that walks through the set-up. */
  readonly guide?: string
}

/** A set-up line the chat may see by its key, with what the line means and the operations that settle it. */
export interface AssistantSetUpStep {
  readonly key: string
  readonly about: string
  readonly operations: readonly string[]
}

/** What the app tells the chat about itself. All but `reader` is built from what the code declares and holds nothing from a person's books. */
export interface AppAssistant {
  readonly kinds: readonly RecordKind[]
  readonly places: readonly AssistantPlace[]
  readonly settings: readonly AssistantSetting[]
  readonly guides: readonly AssistantGuide[]
  readonly automations: readonly AssistantAutomation[]
  /** Every key the app's set-up lines can have. The chat hears only the keys still left, never a line's text, as a line may name payees. */
  readonly setUp: readonly AssistantSetUpStep[]
  /** What the chat can read of the app once allowed, or null for an app it cannot read yet. */
  readonly reader: AppReader | null
  /** The changes the chat can propose, or null for an app that takes none yet. */
  readonly proposer: AppProposer | null
  /** Writes a checked proposal. Only the proposal card reaches it, and no tool does. */
  readonly acceptance: AppAcceptance | null
  /** One tap in an empty chat. */
  readonly quickActions: readonly AssistantQuickAction[]
  /** The files of `docs/law` the app rests on, which the chat reads and cites. An app with none leaves it out. */
  readonly law?: readonly LawSource[]
  /** The people the app knows by name, read from its books at each call, whose names go under an alias while Anonymise is on. */
  persons(): readonly KnownPerson[]
}

/** The app that is better set up first, and what a person gains by it. */
export interface SetUpOrder {
  readonly after: string
  readonly why: string
}

/** What the shell lets an app read of the other apps, handed over as the app installs. */
export interface ShellReads {
  /** The rows each installed app has linked to records in other apps, by app, read afresh at each call. */
  linkedRows(): readonly AppLinkedRows[]
  /** The money between a company and its owner each installed app keeps, its bank rows and the costs the owner paid, by app, read afresh at each call. */
  moneyWithOwner(): readonly MoneyWithOwnerOfApp[]
  /** The loan records each installed app publishes for payments to name, by app, read afresh at each call. */
  loanTargets(): readonly LoanTargetsOfApp[]
  /** The deposits and withdrawals of brokers' accounts each installed app publishes for payments to name, by app, read afresh at each call. */
  cashMovements(): readonly CashMovementsOfApp[]
  /** The assets each installed app publishes for rows to be paid for or earned by, by app, read afresh at each call. */
  assets(): readonly AssetsOfApp[]
}

/** What an app gives the shell: its screens and menu, its card on the home, its figures on Net worth, its first run, its part of the page's sync, and what runs while the page is open. */
export interface AppContribution {
  /** The first part of every route of the app, and the app the document names. */
  readonly id: string
  /** The app's name, on its row in the menu and its card on the home, and in the browser tab of its screens, such as Company. */
  readonly name: string
  /** The custom property of the app's identity colour, such as `--app-company`, on the tile of its icon on the home card, on its row in the menu, in the phone top bar and beside its figures on Net worth. */
  readonly colour: `--${string}`
  /** Called once before the router is made and before any books are read, with what the app may read of the others. */
  install(shell: ShellReads): Promise<void>
  /** Every route of the app, whatever its settings switch on, its Settings included. The first one is where the app opens. */
  readonly screens: readonly AppScreen[]
  /** Old addresses that open where their screens moved, so a link kept from before still lands. */
  readonly moved?: readonly MovedScreen[]
  /** The menu items, in order, without Settings. */
  menu(): readonly AppScreen[]
  /** The app's Settings, one of its screens, last among its pages in the menu. */
  readonly settings: AppScreen
  /** What waits on a screen, shown beside its menu item, or null when nothing waits. An app where nothing ever waits leaves it out. */
  menuCount?(screen: AppScreen): MenuCount | null
  /** The line under the app's name in the menu and on its card, such as the company the books belong to. */
  subtitle(): string | null
  /** The currency and number locale of the app's books, which its screens and its card on the home format money in. */
  moneyFormat(): MoneyFormat
  readonly homeCard: AppHomeCard
  /** Its figures on Net worth, for an app that has any. */
  readonly hub?: AppHub
  /** What the app still lacks, most pressing first, gone one by one as it is done. None while it has no file open. */
  setUpLines(): readonly SetUpLine[]
  /** True while the app has nothing to show, so the shell sends an address under the app to `startPath`, the menu leaves it out, and its card on the home offers Set up. */
  firstRun(): boolean
  readonly startPath: `/${string}`
  /** The order the home welcome suggests when the person picks both apps. It is a suggestion, and no first run waits for it. */
  readonly setUpOrder?: SetUpOrder
  /** The app's part of the page's one sync, which the shell asks for once as it starts. */
  syncGroup(): AppSyncGroup
  /** What the app holds and how it goes, for the delete in the app's Settings and in Kuna settings. */
  readonly data: AppData
  /** The app's own specimens for the gallery, which only development and fake builds load. */
  readonly gallery?: () => Promise<Component>
  /** What the app tells the chat about itself, which loads only once a chat starts. */
  readonly assistant: () => Promise<AppAssistant>
  /** The rows the app has linked to records in other apps, for an app that links any, which the shell gathers for matching across apps. */
  readonly rowLinks?: () => AppRowLinks
  /** The money between the company and its owner, its bank rows and the costs the owner paid, for an app that keeps any, which the shell gathers for matching across apps. */
  readonly moneyWithOwner?: () => AppMoneyWithOwner
  /** The loan records a payment in another app may name, for an app that keeps loans, which the shell gathers for matching across apps. */
  readonly loanTargets?: () => AppLoanTargets
  /**
   * The page that adds money owed between you and someone, for an app that keeps it, which another app opens when the person it
   * needs has no such loan yet. `pick` names the field of the other app's held page that the new loan goes into on Save.
   */
  readonly newInformalLoan?: (pick: string) => RouteLocationRaw
  /** The deposits and withdrawals a payment in another app may name, for an app that keeps brokers' accounts, which the shell gathers for matching across apps. */
  readonly cashMovements?: () => AppCashMovements
  /** The assets a row in another app may be paid for or earned by, for an app that keeps assets, which the shell gathers for matching across apps. */
  readonly assets?: () => AppAssets
  /** The exchange rates the app's records need, for an app that holds other currencies, or null before its file is read. */
  readonly ratesDemand?: () => RatesDemand | null
  /** Where this device keeps the app's books, as remembered here before the page opens them, or null while it keeps none. */
  booksKeptIn(): WorkbookSource | null
  /**
   * Starts what runs while the page is open, from the shell's setup. `googleReturn` is Google's
   * answer to a trip the app's own find or pick asked for, or null. Returns the function that stops it.
   */
  start(router: Router, googleReturn: RedirectReturn | null): () => void
}
