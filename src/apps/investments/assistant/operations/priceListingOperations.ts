import { fundMixTexts } from '../../holdings/domain/fundMixDraft'
import { instrumentTexts, withListing } from '../../holdings/domain/instrumentDraft'
import type { PickedListing } from '../../holdings/domain/instrumentDraft'
import { fixedByAListing } from '../../holdings/domain/priceGaps'
import type { PriceGap, PriceGapReason } from '../../holdings/domain/priceGaps'
import type { SearchedListing, SymbolSearch } from '../../prices/application/symbolSearch'
import { PRICE_SOURCES } from '../../workbook/domain/instrument'
import type { Instrument } from '../../workbook/domain/instrument'
import type { InvestmentBook } from '../../workbook/domain/investmentBook'
import { INSTRUMENT_RECORDS } from '../../workbook/domain/investmentKinds'
import { words } from '../words'
import type { AssistantOperation, ProposalStep } from '../../../../shared/app/assistantOperations'
import { TEXT, TEXT_OR_NULL, found, inputOf } from '../../../../shared/app/operationInput'
import { StepRefused } from '../../../../shared/app/proposedWrites'
import type { InvestmentSteps } from './investmentSteps'
import { savedTexts } from './instrumentOperations'

const CHANGE_PRICE_LISTING = 'change-price-listing'

/** The vendors a listing can name, every price source but prices typed by hand. */
const LISTED_SOURCES = PRICE_SOURCES.filter((source) => source !== 'manual')

/** What the listing card reaches outside the books, which `app.ts` hands in: the dialog's search of the vendors and the price gaps the notice lists. */
export interface ListingPorts {
  readonly listings: Pick<SymbolSearch, 'canSearch' | 'search'>
  /** The held instruments whose price is missing, late or refused, or null while the books or prices are being read. */
  gaps(): readonly PriceGap[] | null
}

/** Where the card's listing was found: by the vendors' symbol search for a text, or by the AI on a web page. */
type FoundWhere = { readonly by: 'search'; readonly vendors: readonly string[]; readonly asked: string } | { readonly by: 'web'; readonly address: string }

/** What the check puts on the step for the write: the listing and where it was found. */
interface ListingFound {
  readonly listing: PickedListing
  readonly where: FoundWhere
}

type Refused = { readonly refused: readonly string[] }

/** Why another listing does not fix this gap, and what does, for the model. */
const NOT_BY_A_LISTING: Readonly<Partial<Record<PriceGapReason, string>>> = {
  'no-key': 'Its vendor needs a key that this browser does not keep. The person adds it on Settings, Prices.',
  limit: "Its vendor's daily limit was reached, so the next fetch asks again.",
  'no-rate': 'Its close has no ECB rate for its day yet, which the next fetch brings.',
  'not-asked': 'No fetch asked for it since its close turned late. Propose fetch-prices.',
}
const PASSING = 'The vendor answered with an error that clears when Kuna asks again. Propose a listing only if a later fetch fails for it again.'

export const PRICE_LISTING_OPERATIONS: readonly AssistantOperation[] = [
  {
    name: CHANGE_PRICE_LISTING,
    about:
      "Gives a held instrument whose price-gap row has fixedByListing the listing a vendor prices it by, through the holding dialog's rules, and Accept asks for its closes again, as Find a listing does. With prices and sourceSymbol null, Kuna asks the vendors' own symbol search for its ISIN, then its name, and takes the one listing on its exchange whose closes a free key gives, or refuses with the listings it found, so propose one of them by prices and sourceSymbol. When the search finds none or cannot be asked, search the web for its symbol at a vendor in this message, and propose it with foundAt, the address of a page your search cited that shows it. A listing the search finds needs no foundAt.",
    input: inputOf({
      instrument: TEXT,
      prices: { type: ['string', 'null'], enum: [...LISTED_SOURCES, null], description: 'The vendor of its daily closes, or null for the one the search finds.' },
      sourceSymbol: { type: ['string', 'null'], description: 'Its symbol at that vendor, or null for the one the search finds.' },
      foundAt: { ...TEXT_OR_NULL, description: "The address of the web page your search cited that shows the symbol at the vendor, or null when the vendors' search finds it." },
    }),
    refs: { instrument: INSTRUMENT_RECORDS.name },
    creates: null,
    alone: true,
    example: { instrument: 'instrument', prices: null, sourceSymbol: null, foundAt: null },
  },
]

/** The texts the vendors' search is asked for, in order: the ISIN, then the name. */
function searchTexts(instrument: Instrument): readonly string[] {
  return [instrument.isin ?? '', instrument.name].filter((text) => text.trim() !== '')
}

/** The listing with only the vendors that would give other closes than the series the instrument already has. */
function otherThanHeld(listing: SearchedListing, instrument: Instrument): SearchedListing {
  const held = (source: string): boolean => source === instrument.prices && listing.symbol.toUpperCase() === instrument.sourceSymbol.toUpperCase()
  return { ...listing, sources: listing.sources.filter((source) => !held(source)) }
}

/** The listings a free key gives closes of, by the first text the search finds any for, with that text. */
async function searched(instrument: Instrument, ports: ListingPorts): Promise<{ readonly asked: string; readonly listings: readonly SearchedListing[] }> {
  const texts = searchTexts(instrument)
  for (const asked of texts) {
    const { listings } = await ports.listings.search(asked)
    const priced = listings.map((listing) => otherThanHeld(listing, instrument)).filter((listing) => listing.sources.length > 0)
    if (priced.length > 0) return { asked, listings: priced }
  }
  return { asked: texts[0] ?? instrument.name, listings: [] }
}

/** The listings that fit the instrument best: those on its exchange, then of its currency, where any are. */
function bestFits(listings: readonly SearchedListing[], instrument: Instrument): readonly SearchedListing[] {
  const narrowed = (from: readonly SearchedListing[], fits: (listing: SearchedListing) => boolean): readonly SearchedListing[] => {
    const fitting = from.filter(fits)
    return fitting.length > 0 ? fitting : from
  }
  const onExchange = instrument.exchange === null ? listings : narrowed(listings, (listing) => listing.mic === instrument.exchange)
  return narrowed(onExchange, (listing) => listing.currency === instrument.currency)
}

function listedInWords(listings: readonly SearchedListing[]): string {
  return listings
    .map((listing) => `${listing.sources.join(' or ')} ${listing.symbol} (${[listing.name, listing.mic ?? listing.market, listing.currency].filter((part) => part !== null).join(', ')})`)
    .join('; ')
}

/** The address of a web page the model gave, or null when it is not one. */
function webAddress(text: string | null): string | null {
  if (text === null) return null
  try {
    const address = new URL(text.trim())
    return address.protocol === 'https:' || address.protocol === 'http:' ? `${address.host}${address.pathname === '/' ? '' : address.pathname}` : null
  } catch {
    return null
  }
}

function refused(reason: string): Refused {
  return { refused: [reason] }
}

/** The listing a step names or the search picks, with where it was found, or why there is none. */
async function listingOfStep(step: ProposalStep, book: InvestmentBook, ports: ListingPorts, cited: readonly string[]): Promise<ListingFound | Refused> {
  const instrument = book.instruments.find((candidate) => candidate.id === step.input['instrument'])
  if (instrument === undefined) return refused('That instrument is no longer in the file.')
  const gaps = ports.gaps()
  if (gaps === null) return refused('The prices file is still being read. Try again in a moment.')
  const gap = gaps.find((candidate) => candidate.instrument.id === instrument.id)
  if (gap === undefined) return refused('Its price is current, so there is no listing to change.')
  if (!fixedByAListing(gap)) return refused(NOT_BY_A_LISTING[gap.reason] ?? PASSING)
  const prices = step.input['prices'] as string | null
  const symbol = (step.input['sourceSymbol'] as string | null)?.trim() ?? null
  if ((prices === null) !== (symbol === null || symbol === '')) return refused('Give prices and sourceSymbol together, or both null for the search to pick.')
  const address = webAddress(step.input['foundAt'] as string | null)
  if (step.input['foundAt'] !== null && address === null) return refused('foundAt is the web address of the page that shows the symbol, starting with https.')
  const search = ports.listings.canSearch() ? await searched(instrument, ports) : null
  if (prices === null || symbol === null) {
    if (search === null) return refused("No vendor's symbol search can be asked in this browser, since none has its key. Search the web for its symbol at a vendor and propose it with foundAt.")
    const fits = bestFits(search.listings, instrument)
    if (fits.length === 0)
      return refused(`The vendors' symbol search finds no other listing with free closes for ${search.asked}. Search the web for its symbol at a vendor and propose it with foundAt.`)
    if (fits.length > 1)
      return refused(`The vendors' symbol search finds several listings for ${search.asked}: ${listedInWords(fits)}. Propose the one that is this instrument by prices and sourceSymbol.`)
    const [listing] = fits as [SearchedListing]
    return { listing, where: { by: 'search', vendors: listing.foundBy, asked: search.asked } }
  }
  const named = search?.listings.find((listing) => listing.sources.includes(prices) && listing.symbol.toUpperCase() === symbol.toUpperCase())
  if (named !== undefined) return { listing: { ...named, sources: [prices] }, where: { by: 'search', vendors: named.foundBy, asked: search!.asked } }
  if (address === null) {
    const others = search === null || search.listings.length === 0 ? '' : ` It finds ${listedInWords(search.listings)}.`
    return refused(`The vendors' symbol search does not find ${symbol} at ${prices}.${others} Propose a listing it finds, or give foundAt, the page that shows ${symbol} at ${prices}.`)
  }
  if (!cited.some((page) => webAddress(page) === address))
    return refused(`Your web search in this message cited no page at ${address}. Search the web for ${symbol} at ${prices}, cite the page that shows it, and give its address as foundAt.`)
  return { listing: { symbol, name: instrument.name, mic: null, currency: null, proposedType: null, sources: [prices] }, where: { by: 'web', address } }
}

/**
 * The steps with the listing each listing step takes and where it was found, since a dry run cannot wait for the search.
 * Or why a step cannot be checked, such as a page the chat's web search did not cite.
 */
export async function withListingsFound(steps: readonly ProposalStep[], book: InvestmentBook | null, ports: ListingPorts, cited: readonly string[]): Promise<readonly ProposalStep[] | Refused> {
  const read: ProposalStep[] = []
  for (const step of steps) {
    if (step.operation !== CHANGE_PRICE_LISTING || book === null) {
      read.push(step)
      continue
    }
    const listing = await listingOfStep(step, book, ports, cited)
    if ('refused' in listing) return listing
    read.push({ ...step, input: { ...step.input, found: listing } })
  }
  return read
}

function whereInWords(where: FoundWhere): string {
  return where.by === 'search' ? words.cards.foundBySearch(where.vendors, where.asked) : words.cards.foundOnWeb(where.address)
}

/** A held instrument's listing at a vendor, as Find a listing in the holding dialog picks one and saves it. */
export const PRICE_LISTING_STEPS: InvestmentSteps = {
  operations: PRICE_LISTING_OPERATIONS,
  write(unit, card, { input }) {
    const before = found(card.book.instruments, card.idOf(input['instrument']), 'instrument')
    const { listing, where } = input['found'] as ListingFound
    const texts = withListing(instrumentTexts(before), listing)
    if (texts.prices === before.prices && texts.sourceSymbol === before.sourceSymbol) throw new StepRefused(words.refusals.hasListing)
    const written = savedTexts(unit, card, before, texts, fundMixTexts(card.book.fundMixes.filter((line) => line.instrument === before.id)))
    const note = { label: words.cards.foundWhere, text: whereInWords(where), tone: where.by === 'search' ? 'neutral' : 'warning' } as const
    return { ...written, notes: [...written.notes, { noun: INSTRUMENT_RECORDS.noun, note }] }
  },
}
