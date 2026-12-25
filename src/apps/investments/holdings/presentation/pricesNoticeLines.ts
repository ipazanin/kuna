import type { RouteLocationRaw } from 'vue-router'

import type { HoldingFigures } from '../domain/holding'
import { fixedByAListing } from '../domain/priceGaps'
import type { PriceGap } from '../domain/priceGaps'
import type { PricesNotice } from '../domain/pricesNotice'
import type { Instrument } from '../../workbook/domain/instrument'
import { inVendorOrder } from '../../prices/application/priceVendor'
import { PRICE_VENDORS } from '../../prices/infrastructure/vendors/priceVendors'
import { keyFieldRoute } from '../../prices/presentation/keyField'
import { words as pricesWords } from '../../prices/presentation/words'
import { words } from './words'
import { dayLabel } from '../../../../shared/calendar/dayLabel'
import { formatCurrencyAmount } from '../../../../shared/money/moneyFormat'
import type { RecordId } from '../../../../shared/storage/domain/recordId'
import { plural } from '../../../../shared/text/translation'

export interface NoticeLine {
  readonly text: string
  /** The key field of the vendor that needs a key this browser lacks, with what a screen reader hears for its link, or null. */
  readonly addKey: { readonly label: string; readonly to: RouteLocationRaw } | null
  /** The holding a listing found at a price source would fix, or null. */
  readonly fix: Instrument | null
}

/** What the lines read beside the notice: whether a fetch is under way, which vendors this browser keeps a key for, and the accounts' names. */
export interface NoticeSurroundings {
  readonly fetching: boolean
  readonly hasKey: (vendorId: string) => boolean
  readonly accountName: (account: RecordId) => string
}

export interface NoticeLines {
  readonly problems: readonly NoticeLine[]
  readonly byHand: readonly NoticeLine[]
}

function named(instrument: Instrument): string {
  return words.notice.holding(instrument.name, instrument.symbol)
}

function closeDay(holding: HoldingFigures): string {
  return holding.valuation === null ? '' : dayLabel(holding.valuation.close.date)
}

function vendorOf(instrument: Instrument): string {
  return PRICE_VENDORS.find((vendor) => vendor.id === instrument.prices)?.name ?? instrument.prices
}

/** When Kuna asks a vendor it has not asked since: on the next fetch, or once this browser keeps the key it needs. */
function whenAsked(gap: PriceGap, surroundings: NoticeSurroundings): string {
  return wantsKey(gap, surroundings) ? words.notice.asksWithKey : words.notice.asksNextFetch
}

function why(gap: PriceGap, surroundings: NoticeSurroundings): string {
  const vendor = vendorOf(gap.instrument)
  switch (gap.reason) {
    case 'by-hand':
      return gap.state === 'missing' ? words.notice.reason.byHand : ''
    case 'no-symbol':
      return words.notice.reason.noSymbol
    case 'no-rate':
      return words.notice.reason.noRate(gap.instrument.currency)
    case 'no-newer-close':
      return words.notice.reason.noNewerClose(vendor)
    case 'not-asked':
      return `${gap.state === 'missing' ? words.notice.reason.notAskedYet(vendor) : words.notice.reason.notAsked(vendor)} ${whenAsked(gap, surroundings)}`
    case 'no-key':
      return pricesWords.failures.noKeyFor(vendor)
    default:
      return `${pricesWords.failures.reason[gap.reason](vendor)} ${pricesWords.advice[gap.reason]()}`
  }
}

function what(gap: PriceGap): string {
  const day = gap.close === null ? '' : dayLabel(gap.close.date)
  if (gap.state === 'missing') return words.notice.missing(named(gap.instrument))
  if (gap.state === 'refused') return words.notice.refused(named(gap.instrument), day)
  return gap.close?.byHand === true ? words.notice.lateByHand(named(gap.instrument), day) : words.notice.lateClose(named(gap.instrument), day)
}

/** The Prices settings, landing on the key field of the instrument's vendor. */
function toKeyField(instrument: Instrument): NonNullable<NoticeLine['addKey']> {
  return { label: pricesWords.advice.addKeyFor(vendorOf(instrument)), to: keyFieldRoute(instrument.prices) }
}

/** A vendor gave nothing without a key, or was not asked since it needs a key this browser does not keep. */
function wantsKey(gap: PriceGap, surroundings: NoticeSurroundings): boolean {
  if (gap.reason === 'no-key') {
    return true
  }
  const vendor = PRICE_VENDORS.find((candidate) => candidate.id === gap.instrument.prices)
  return gap.reason === 'not-asked' && vendor?.needsKey === true && !surroundings.hasKey(vendor.id)
}

function gapLine(gap: PriceGap, surroundings: NoticeSurroundings): NoticeLine {
  return {
    text: [what(gap), why(gap, surroundings)].filter((part) => part !== '').join(' '),
    addKey: wantsKey(gap, surroundings) ? toKeyField(gap.instrument) : null,
    fix: fixedByAListing(gap) ? gap.instrument : null,
  }
}

/**
 * One line per vendor in the vendors' order, and within a vendor one per kind the line names, which names the holding
 * only when it is alone. The kinds keep the order of the gaps.
 */
function perVendor(
  gaps: readonly PriceGap[],
  surroundings: NoticeSurroundings,
  lineOfMany: (first: PriceGap, count: number) => NoticeLine,
  kindOf: (gap: PriceGap) => string = () => '',
): NoticeLine[] {
  return inVendorOrder(
    gaps.map((gap) => gap.instrument.prices),
    PRICE_VENDORS,
  ).flatMap((source) => {
    const ofVendor = gaps.filter((gap) => gap.instrument.prices === source)
    return [...new Set(ofVendor.map(kindOf))].flatMap((kind) => {
      const ofKind = ofVendor.filter((gap) => kindOf(gap) === kind)
      const [first] = ofKind
      return first === undefined || ofKind.length === 1 ? ofKind.map((gap) => gapLine(gap, surroundings)) : [lineOfMany(first, ofKind.length)]
    })
  })
}

/** A missing price a fetch under way may still bring is left to the header's line. */
function shown(gap: PriceGap, surroundings: NoticeSurroundings): boolean {
  return gap.state !== 'missing' || gap.instrument.prices === 'manual' || !surroundings.fetching
}

const plain = (text: string): NoticeLine => ({ text, addKey: null, fix: null })

/**
 * Every gap of the notice one line each, but those a vendor gave nothing for without a key share one line per vendor,
 * and those a vendor was not asked for since share one per vendor and per late or missing price. Then cash below zero,
 * and apart from them the holdings valued at a price entered by hand.
 */
export function noticeLines(notice: PricesNotice, surroundings: NoticeSurroundings): NoticeLines {
  const gaps = notice.gaps.filter((gap) => shown(gap, surroundings))
  const ofReason = (reason: PriceGap['reason']) => gaps.filter((gap) => gap.reason === reason)
  return {
    problems: [
      ...gaps.filter((gap) => gap.reason !== 'no-key' && gap.reason !== 'not-asked').map((gap) => gapLine(gap, surroundings)),
      ...perVendor(
        ofReason('not-asked'),
        surroundings,
        (first, count) => ({
          text: `${plural(first.state === 'missing' ? words.notice.notAskedMissing(count, vendorOf(first.instrument)) : words.notice.notAskedLate(count, vendorOf(first.instrument)), count)} ${whenAsked(first, surroundings)}`,
          addKey: wantsKey(first, surroundings) ? toKeyField(first.instrument) : null,
          fix: null,
        }),
        (gap) => gap.state,
      ),
      ...perVendor(ofReason('no-key'), surroundings, (first) => ({ text: pricesWords.failures.noKeyFor(vendorOf(first.instrument)), addKey: toKeyField(first.instrument), fix: null })),
      ...notice.cashBelowZero.map((balance) => plain(words.notice.cashBelowZero(surroundings.accountName(balance.account), formatCurrencyAmount(balance.balance, balance.currency)))),
    ],
    byHand: notice.byHand.map((holding) => plain(words.notice.byHand(named(holding.instrument), closeDay(holding)))),
  }
}
