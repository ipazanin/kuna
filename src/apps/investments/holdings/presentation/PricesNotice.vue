<script setup lang="ts">
import { computed } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
import UAlert from '@nuxt/ui/components/Alert.vue'
import UButton from '@nuxt/ui/components/Button.vue'

import type { HoldingFigures } from '../domain/holding'
import type { PortfolioFigures } from '../domain/portfolioFigures'
import { fixedByAListing } from '../domain/priceGaps'
import type { PriceGap } from '../domain/priceGaps'
import { noticeIsEmpty, pricesNotice } from '../domain/pricesNotice'
import type { Instrument } from '../../workbook/domain/instrument'
import type { InvestmentBook } from '../../workbook/domain/investmentBook'
import { usePrices } from '../../prices/presentation/usePrices'
import { inVendorOrder } from '../../prices/application/priceVendor'
import { PRICE_VENDORS } from '../../prices/infrastructure/vendors/priceVendors'
import { keyFieldRoute } from '../../prices/presentation/keyField'
import { words as pricesWords } from '../../prices/presentation/words'
import { findListingLink } from './holdingLinks'
import { words } from './words'
import { dayLabel } from '../../../../shared/calendar/dayLabel'
import { formatCurrencyAmount } from '../../../../shared/money/moneyFormat'
import { TONE_ICONS } from '../../../../shared/ui/toneText'

/**
 * Every held instrument whose price is missing, stale or refused, with why, the holdings valued at a price entered by
 * hand, and cash below zero, one line each. A line a listing at a price source would fix opens the holding's edit page
 * searching for it. The holdings a vendor gave nothing for without a key share one line, whose Add a key links to that
 * vendor's key field on the Prices settings.
 */
const props = defineProps<{
  book: InvestmentBook
  figures: PortfolioFigures
  gaps: readonly PriceGap[]
}>()

const notice = computed(() => pricesNotice(props.figures, props.gaps))
const prices = usePrices()

interface NoticeLine {
  readonly text: string
  /** The key field of the vendor that gave nothing without a key, with what a screen reader hears for its link, or null. */
  readonly addKey: { readonly label: string; readonly to: RouteLocationRaw } | null
  /** The holding a listing found at a price source would fix, or null. */
  readonly fix: Instrument | null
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

function why(gap: PriceGap): string {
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
      return words.notice.reason.notAsked(vendor)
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

/** A missing price a fetch under way may still bring is left to the header's line. */
function shown(gap: PriceGap): boolean {
  return gap.state !== 'missing' || gap.instrument.prices === 'manual' || prices.state.fetching === null
}

/** The Prices settings, landing on the key field of the vendor that gave nothing without one. */
function toKeyField(instrument: Instrument): NonNullable<NoticeLine['addKey']> {
  return { label: pricesWords.advice.addKeyFor(vendorOf(instrument)), to: keyFieldRoute(instrument.prices) }
}

function gapLine(gap: PriceGap): NoticeLine {
  return {
    text: [what(gap), why(gap)].filter((part) => part !== '').join(' '),
    addKey: gap.reason === 'no-key' ? toKeyField(gap.instrument) : null,
    fix: fixedByAListing(gap) ? gap.instrument : null,
  }
}

/** The holdings a vendor gave nothing for since its key is missing, one line per vendor in the vendors' order, which names the holding only when it is alone. */
function noKeyLines(gaps: readonly PriceGap[]): NoticeLine[] {
  return inVendorOrder(
    gaps.map((gap) => gap.instrument.prices),
    PRICE_VENDORS,
  ).flatMap((source): NoticeLine[] => {
    const ofVendor = gaps.filter((gap) => gap.instrument.prices === source)
    const [first] = ofVendor
    if (first === undefined || ofVendor.length === 1) {
      return ofVendor.map(gapLine)
    }
    return [{ text: pricesWords.failures.noKeyFor(vendorOf(first.instrument)), addKey: toKeyField(first.instrument), fix: null }]
  })
}

const plain = (text: string): NoticeLine => ({ text, addKey: null, fix: null })

const problems = computed((): NoticeLine[] => [
  ...notice.value.gaps.filter((gap) => shown(gap) && gap.reason !== 'no-key').map(gapLine),
  ...noKeyLines(notice.value.gaps.filter((gap) => shown(gap) && gap.reason === 'no-key')),
  ...notice.value.cashBelowZero.map((balance) =>
    plain(words.notice.cashBelowZero(props.book.accounts.find((account) => account.id === balance.account)?.name ?? '', formatCurrencyAmount(balance.balance, balance.currency))),
  ),
])
const byHand = computed(() => notice.value.byHand.map((holding) => plain(words.notice.byHand(named(holding.instrument), closeDay(holding)))))
const shownEmpty = computed(() => problems.value.length === 0 && byHand.value.length === 0)
</script>

<template>
  <UAlert
    v-if="!noticeIsEmpty(notice) && !shownEmpty"
    :icon="problems.length > 0 ? TONE_ICONS.warning : 'i-lucide-hand'"
    :color="problems.length > 0 ? 'warning' : 'neutral'"
    variant="subtle"
    :title="problems.length > 0 ? words.notice.toCheck : words.notice.byHandOnly"
    data-testid="investments-notice"
  >
    <template #description>
      <ul class="flex flex-col gap-0.5">
        <li v-for="line in [...problems, ...byHand]" :key="line.text">
          {{ line.text }}
          <UButton
            v-if="line.addKey !== null"
            :to="line.addKey.to"
            :label="pricesWords.advice.addKey"
            :aria-label="line.addKey.label"
            color="neutral"
            variant="link"
            class="inline-target px-0 py-0"
            data-testid="investments-notice-link"
          />
          <UButton
            v-if="line.fix !== null"
            :to="findListingLink(line.fix)"
            :label="words.notice.findListing"
            color="neutral"
            variant="link"
            class="inline-target px-0 py-0"
            data-testid="investments-notice-fix"
          />
        </li>
      </ul>
    </template>
  </UAlert>
</template>
