<script setup lang="ts">
import { computed, ref } from 'vue'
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
import { PRICE_VENDORS } from '../../prices/infrastructure/vendors/priceVendors'
import { INVESTMENTS_PRICES_ROUTE } from '../../overview/presentation/investmentLinks'
import { words as pricesWords } from '../../prices/presentation/words'
import InstrumentDialog from './InstrumentDialog.vue'
import { words } from './words'
import { dayLabel } from '../../../../shared/calendar/dayLabel'
import { formatCurrencyAmount } from '../../../../shared/money/moneyFormat'
import { TONE_ICONS } from '../../../../shared/ui/toneText'

/**
 * Every held instrument whose price is missing, stale or refused, with why, the holdings valued at a price entered by
 * hand, and cash below zero, one line each. A line a listing at a price source would fix opens the holding's dialog
 * with a search for it, and a missing key links to the Prices settings. A missing price a fetch under way may still
 * bring is left to the header's line.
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
  readonly link: { readonly label: string; readonly to: RouteLocationRaw } | null
  /** The holding whose dialog a listing found at a price source would fix, or null. */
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
    default:
      return `${pricesWords.failures.reason[gap.reason](vendor)} ${pricesWords.advice[gap.reason](vendor)}`
  }
}

function what(gap: PriceGap): string {
  const day = gap.close === null ? '' : dayLabel(gap.close.date)
  if (gap.state === 'missing') return words.notice.missing(named(gap.instrument))
  if (gap.state === 'refused') return words.notice.refused(named(gap.instrument), day)
  return gap.close?.byHand === true ? words.notice.lateByHand(named(gap.instrument), day) : words.notice.lateClose(named(gap.instrument), day)
}

function gapLine(gap: PriceGap): NoticeLine | null {
  if (gap.state === 'missing' && gap.instrument.prices !== 'manual' && prices.state.fetching !== null) {
    return null
  }
  return {
    text: [what(gap), why(gap)].filter((part) => part !== '').join(' '),
    link: gap.reason === 'no-key' ? { label: pricesWords.advice.toSettings, to: INVESTMENTS_PRICES_ROUTE } : null,
    fix: fixedByAListing(gap) ? gap.instrument : null,
  }
}

const plain = (text: string): NoticeLine => ({ text, link: null, fix: null })

const problems = computed((): NoticeLine[] => [
  ...notice.value.gaps.flatMap((gap) => gapLine(gap) ?? []),
  ...notice.value.cashBelowZero.map((balance) =>
    plain(words.notice.cashBelowZero(props.book.accounts.find((account) => account.id === balance.account)?.name ?? '', formatCurrencyAmount(balance.balance, balance.currency))),
  ),
])
const byHand = computed(() => notice.value.byHand.map((holding) => plain(words.notice.byHand(named(holding.instrument), closeDay(holding)))))
const shownEmpty = computed(() => problems.value.length === 0 && byHand.value.length === 0)

const fixing = ref<Instrument | null>(null)
const dialogOpen = ref(false)

function fix(instrument: Instrument): void {
  fixing.value = instrument
  dialogOpen.value = true
}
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
          <UButton v-if="line.link !== null" :to="line.link.to" :label="line.link.label" color="neutral" variant="link" size="sm" class="inline-target px-0" data-testid="investments-notice-link" />
          <UButton
            v-if="line.fix !== null"
            :label="words.notice.findListing"
            icon="i-lucide-search"
            color="neutral"
            variant="link"
            size="sm"
            class="inline-target px-0"
            data-testid="investments-notice-fix"
            @click="fix(line.fix)"
          />
        </li>
      </ul>
    </template>
  </UAlert>
  <InstrumentDialog v-if="fixing !== null" v-model:open="dialogOpen" :instrument="fixing" :book="book" focus="search" :search-for="fixing.isin ?? fixing.name" />
</template>
