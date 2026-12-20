import type { RouteLocationRaw } from 'vue-router'

import { inVendorOrder } from '../application/priceVendor'
import type { PriceVendor } from '../application/priceVendor'
import { ECB_SOURCE, keyParts } from '../domain/pricesFile'
import type { PriceFailure } from '../domain/pricesFile'
import { fixedByAListing } from '../../holdings/domain/priceGaps'
import { findListingLink } from '../../holdings/presentation/holdingLinks'
import { words as holdingWords } from '../../holdings/presentation/words'
import type { Instrument } from '../../workbook/domain/instrument'
import type { InvestmentBook } from '../../workbook/domain/investmentBook'
import { plural } from '../../../../shared/text/translation'
import { words } from './words'

/** One line of the last fetch's failures: what got nothing, by the instruments that name its series, why, and what to do about it. */
export interface FailureLine {
  readonly key: string
  readonly what: string
  readonly why: string
  readonly advice: string
  /** The holding's edit page searching for a listing, where the person fixes it, or null. */
  readonly link: { readonly label: string; readonly to: RouteLocationRaw } | null
  /** The vendor whose key field below the line fixes it, with what a screen reader hears for its button, or null. */
  readonly addKey: { readonly vendorId: string; readonly label: string } | null
}

function listingLinkOf(failure: PriceFailure, named: readonly Instrument[]): FailureLine['link'] {
  const first = named[0]
  return fixedByAListing(failure) && first !== undefined ? { label: holdingWords.notice.findListing, to: findListingLink(first) } : null
}

/**
 * The last fetch's failures on the Prices tab, one line each, except that the series a vendor gave nothing for without a key
 * share one line per vendor in the vendors' order, which names the series only when it is alone, else the vendor and
 * how many in its title alone, and points at that vendor's key field below.
 */
export function failureLines(failures: readonly PriceFailure[], book: InvestmentBook | null, vendors: readonly PriceVendor[]): FailureLine[] {
  const vendorName = (source: string): string => vendors.find((candidate) => candidate.id === source)?.name ?? source
  const lineOf = (failure: PriceFailure): FailureLine => {
    const { vendorId: source, asked: symbol } = keyParts(failure.series)
    const named = (book?.instruments ?? []).filter((instrument) => instrument.prices === source && instrument.sourceSymbol === symbol)
    const what = source === ECB_SOURCE ? words.failures.rates(symbol) : named.length > 0 ? named.map((instrument) => `${instrument.name} (${symbol})`).join(', ') : symbol
    const vendor = vendorName(source)
    const noKey = failure.reason === 'no-key'
    return {
      key: failure.series,
      what,
      why: words.failures.reason[failure.reason](vendor),
      advice: noKey ? words.advice.keyBelow(vendor) : words.advice[failure.reason](),
      link: listingLinkOf(failure, named),
      addKey: noKey ? { vendorId: source, label: words.advice.addKeyFor(vendor) } : null,
    }
  }
  const noKey = failures.filter((failure) => failure.reason === 'no-key')
  const noKeyLines = inVendorOrder(
    noKey.map((failure) => keyParts(failure.series).vendorId),
    vendors,
  ).flatMap((source): FailureLine[] => {
    const ofVendor = noKey.filter((failure) => keyParts(failure.series).vendorId === source)
    const [first] = ofVendor
    if (first === undefined) return []
    const line = lineOf(first)
    if (ofVendor.length === 1) return [line]
    return [
      {
        ...line,
        key: `no-key:${source}`,
        what: `${vendorName(source)}: ${plural(words.failures.series(ofVendor.length), ofVendor.length)}`,
        why: words.failures.noKeyHere,
        advice: words.advice.yourKeyBelow,
      },
    ]
  })
  return [...failures.filter((failure) => failure.reason !== 'no-key').map(lineOf), ...noKeyLines]
}
