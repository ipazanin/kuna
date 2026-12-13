import type { InvestmentBook } from '../../workbook/domain/investmentBook'
import type { InvestmentsBooks } from '../../workbook/domain/investmentsBooks'
import { INVESTMENT_PARTS, readInvestmentBook } from '../../workbook/domain/readInvestmentBook'
import type { InvestmentsRecords } from '../../workbook/domain/readInvestmentBook'
import { codecOfInvestmentsKind } from '../../workbook/application/investmentsCodecs'
import { INVESTMENT_RETIRED_SETTING_KEYS, INVESTMENT_SETTING_CHECKS } from '../../workbook/application/settingWrites'
import { cardRecords, partsAccess, recordsAfter } from '../../../../shared/app/cardRecords'
import { acceptingBrowserFileCards, withBrowserFileCards } from '../../../../shared/app/browserFileCards'
import type { BrowserFile } from '../../../../shared/app/browserFileCards'
import { words } from '../words'
import { ACCOUNT_STEPS } from './accountOperations'
import { HOLDING_STEPS } from './holdingOperations'
import { HISTORY_OPERATIONS, historyCards } from './historyOperations'
import type { HistoryAnswer } from './historyOperations'
import { IMPORTING, IMPORT_STEPS, importTooLarge, withRowsRead } from './importOperations'
import { INSTRUMENT_STEPS } from './instrumentOperations'
import { PRICE_LISTING_STEPS, withListingsFound } from './priceListingOperations'
import type { ListingPorts } from './priceListingOperations'
import type { CardBooks, InvestmentSteps, PricesFetched, SideCards } from './investmentSteps'
import { PRICES_OPERATIONS, pricesCards } from './pricesOperations'
import { SETTING_STEPS } from './settingOperations'
import type { PricesPorts } from './pricesOperations'
import { proposalGroupsOf } from './proposalLines'
import { REQUEST_COUNT_OPERATIONS, requestCountCards } from './requestCountOperations'
import type { RequestCounts } from './requestCountOperations'
import { TRANSACTION_STEPS, refuseRowBookedTwice } from './transactionOperations'
import type { WorkbookRows } from '../../imports/domain/importDryRun'
import type { AppAcceptance, AppProposer, AssistantOperation, CardNote, CheckedProposal, ProposalStep } from '../../../../shared/app/assistantOperations'
import { StepRefused, proposedWrites, refuseBesideImport } from '../../../../shared/app/proposedWrites'
import type { OpenBooks, ProposalWork } from '../../../../shared/app/proposedWrites'
import type { RateBook } from '../../../../shared/money/rateBook'
import type { WorkbookStore } from '../../../../shared/storage/application/createWorkbookStore'
import type { UnitOfWork } from '../../../../shared/storage/application/repository'
import { recordsOf } from '../../../../shared/storage/domain/recordsRead'

/**
 * What `app.ts` hands in from outside the books: the rates a new record's rate is filled from, the prices file and its
 * runs, the vendors' symbol search and the price gaps, the report the last sync read from mail, the answer this device keeps that the history is complete, and this browser's requests to each price vendor today.
 */
export interface InvestmentsPorts extends PricesPorts, ListingPorts {
  rates(): RateBook | null
  /** Starts the fetch of the series the books just gained, as the holding dialog does after adding a holding. */
  fetchAddedPrices(): void
  /** Starts asking again for these series, as the holding dialog does after changing a holding. */
  askPricesAgain(keys: readonly string[]): void
  /** The rows of IBKR's report the last sync read from Gmail, or null before one did. */
  mailReport(): WorkbookRows | null
  readonly history: HistoryAnswer
  readonly requestCounts: RequestCounts
}

type InvestmentsStore = Pick<WorkbookStore<InvestmentsBooks>, 'state' | 'check' | 'write' | 'undo'>

/** Each part of the operations, which a later part joins by a line here. */
const PARTS: readonly InvestmentSteps[] = [ACCOUNT_STEPS, INSTRUMENT_STEPS, PRICE_LISTING_STEPS, TRANSACTION_STEPS, HOLDING_STEPS, IMPORT_STEPS, SETTING_STEPS]

/** The cards that write nothing to the books, each over the ports that do their work. */
function sideCards(appName: string, ports: InvestmentsPorts): readonly SideCards[] {
  return [historyCards(appName, ports.history), pricesCards(appName, ports), requestCountCards(ports.requestCounts)]
}

/** Every change the chat can propose in Investments. Each calls the write functions and checks the screens use. */
export const INVESTMENTS_OPERATIONS: readonly AssistantOperation[] = [...PARTS.flatMap((part) => part.operations), ...HISTORY_OPERATIONS, ...PRICES_OPERATIONS, ...REQUEST_COUNT_OPERATIONS]

const PART_OF = new Map(PARTS.flatMap((part) => part.operations.map((operation) => [operation.name, part] as const)))

/** The cards whose Accept starts a price fetch, as the holding dialog starts one after saving a priced holding, with the series it asks again. */
const FETCHING = new WeakMap<CheckedProposal, readonly string[]>()

/** What a plan leaves beside the write: the holdings whose prices Accept fetches, the card's notes, and what it holds back, for the model. */
interface Planned {
  readonly fetches: readonly PricesFetched[]
  readonly notes: readonly CardNote[]
  readonly heldBack: readonly string[]
}

/** Plans the steps into one write, in order, each on the books the steps before it leave. A record two steps change is written once. */
function planned(unit: UnitOfWork, books: OpenBooks<InvestmentsBooks>, steps: readonly ProposalStep[], ports: InvestmentsPorts): Planned {
  refuseBesideImport(steps, IMPORTING)
  refuseRowBookedTwice(steps)
  const staged = cardRecords(books.records, INVESTMENTS_CARD_RECORDS)
  const storedSettings = recordsOf(books.records.settings)
  const made = new Map<string, string>()
  const fetches: PricesFetched[] = []
  const notes: CardNote[] = []
  const heldBack: string[] = []
  for (const step of steps) {
    const part = PART_OF.get(step.operation)
    if (part === undefined) throw new StepRefused(words.refusals.noSuchOperation)
    const card: CardBooks = {
      book: bookOf(staged.records()),
      rates: ports.rates(),
      pricesFile: ports.pricesFile(),
      storedSettings,
      mailReport: ports.mailReport(),
      idOf: (value) => made.get(String(value)) ?? String(value),
    }
    const written = part.write(staged.unit, card, step)
    if (step.as !== null && written.made !== null) made.set(step.as, written.made)
    fetches.push(...written.fetchesPricesOf)
    notes.push(...written.notes)
    heldBack.push(...written.heldBack)
  }
  staged.writeInto(unit)
  return { fetches, notes, heldBack }
}

/** How a card reaches the Investments file's records, by the part that holds each kind. */
const INVESTMENTS_CARD_RECORDS = partsAccess<InvestmentsRecords>(INVESTMENT_PARTS, codecOfInvestmentsKind)

/** The book the records make, read as the file is read. */
function bookOf(records: InvestmentsRecords): InvestmentBook {
  return readInvestmentBook(records, INVESTMENT_SETTING_CHECKS, INVESTMENT_RETIRED_SETTING_KEYS).book
}

/** How the chat's steps become one write of the Investments file. The card says which holdings' prices Accept fetches and what an import leaves, from its own plan. */
function investmentsWork(appName: string, ports: InvestmentsPorts, fetching: (fetches: readonly PricesFetched[]) => void = () => {}): ProposalWork<InvestmentsBooks, never, Planned> {
  return {
    appName,
    plan: (unit, books, steps) => planned(unit, books, steps, ports),
    card: (checked, { workbook, records }, { fetches, notes }) => {
      fetching(fetches)
      return {
        groups: proposalGroupsOf(checked, workbook.book, bookOf(recordsAfter(records, INVESTMENTS_CARD_RECORDS, checked)), notes),
        outside: fetches.length === 0 ? [] : [words.proposals.pricesFetched([...new Set(fetches.map(({ name }) => name))])],
      }
    },
    heldBack: ({ heldBack }) => (heldBack.length === 0 ? null : heldBack.join(' ')),
    overLimit: importTooLarge,
  }
}

/** The changes the chat can propose and their dry run, over the app's own store, which `app.ts` hands in. */
export function investmentsProposer(store: InvestmentsStore, ports: InvestmentsPorts, file: BrowserFile): AppProposer {
  const sides = sideCards(file.appName, ports)
  return withBrowserFileCards(
    {
      operations: INVESTMENTS_OPERATIONS,
      readsBooks: true,
      async check(title, steps, cited) {
        const sideStep = steps.find((step) => !PART_OF.has(step.operation))
        const side = sides.find((cards) => cards.operations.some((operation) => operation.name === sideStep?.operation))
        if (sideStep !== undefined && side !== undefined) {
          if (steps.length !== 1) return { refused: [`${sideStep.operation} goes alone on a card.`] }
          return side.check(title, sideStep, store.state.workbook?.book ?? null)
        }
        const read = await withRowsRead(steps, ports.mailReport)
        if ('refused' in read) return read
        const found = await withListingsFound(read, store.state.workbook?.book ?? null, ports, cited)
        if ('refused' in found) return found
        let fetches: readonly PricesFetched[] = []
        const checked = await proposedWrites(
          store,
          investmentsWork(file.appName, ports, (planned) => {
            fetches = planned
          }),
        ).check(title, found)
        if ('held' in checked && fetches.length > 0) FETCHING.set(checked, [...new Set(fetches.flatMap(({ askedAgain }) => (askedAgain === null ? [] : [askedAgain])))])
        return checked
      },
    },
    file,
  )
}

/** Writes a proposal as it was checked, in one write with one Undo, then starts the price fetch its card names. A card beside the books runs its own work. */
export function investmentsAcceptance(store: InvestmentsStore, ports: InvestmentsPorts, file: BrowserFile): AppAcceptance {
  const { accept } = proposedWrites(store, investmentsWork(file.appName, ports))
  const sides = sideCards(file.appName, ports)
  return acceptingBrowserFileCards(
    {
      async accept(proposal) {
        const side = sides.map((cards) => cards.acceptOwn(proposal)).find((accepted) => accepted !== null)
        if (side !== undefined) return side
        const result = await accept(proposal)
        const askedAgain = FETCHING.get(proposal)
        if (result.kind === 'done' && askedAgain !== undefined) {
          if (askedAgain.length > 0) ports.askPricesAgain(askedAgain)
          else ports.fetchAddedPrices()
        }
        return result
      },
    },
    file,
  )
}
