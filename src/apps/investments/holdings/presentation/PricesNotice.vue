<script setup lang="ts">
import { computed } from 'vue'
import UAlert from '@nuxt/ui/components/Alert.vue'
import UButton from '@nuxt/ui/components/Button.vue'

import type { PortfolioFigures } from '../domain/portfolioFigures'
import type { PriceGap } from '../domain/priceGaps'
import { noticeIsEmpty, pricesNotice } from '../domain/pricesNotice'
import type { InvestmentBook } from '../../workbook/domain/investmentBook'
import { usePrices } from '../../prices/presentation/usePrices'
import { words as pricesWords } from '../../prices/presentation/words'
import { findListingLink } from './holdingLinks'
import { noticeLines } from './pricesNoticeLines'
import { words } from './words'
import { storedSecret } from '../../../../shared/secrets/infrastructure/browserSecrets'
import { useSecretsChanged } from '../../../../shared/secrets/presentation/pageSecrets'
import { TONE_ICONS } from '../../../../shared/ui/toneText'

/**
 * Every held instrument whose price is missing, stale or refused, with why, the holdings valued at a price entered by
 * hand, and cash below zero. A line a listing at a price source would fix opens the holding's edit page searching for
 * it. The holdings a vendor gave nothing for without a key share one line per vendor, and those a vendor was not asked
 * for since share one per vendor and per late or missing price. Such a line's Add a key links to that vendor's key
 * field on the Prices settings while this browser keeps no key for it.
 */
const props = defineProps<{
  book: InvestmentBook
  figures: PortfolioFigures
  gaps: readonly PriceGap[]
}>()

const notice = computed(() => pricesNotice(props.figures, props.gaps))
const prices = usePrices()
const keysChanged = useSecretsChanged()

const lines = computed(() => {
  void keysChanged.value
  return noticeLines(notice.value, {
    fetching: prices.state.fetching !== null,
    hasKey: (vendorId) => storedSecret(vendorId) !== null,
    accountName: (account) => props.book.accounts.find((candidate) => candidate.id === account)?.name ?? '',
  })
})
const shownEmpty = computed(() => lines.value.problems.length === 0 && lines.value.byHand.length === 0)
</script>

<template>
  <UAlert
    v-if="!noticeIsEmpty(notice) && !shownEmpty"
    :icon="lines.problems.length > 0 ? TONE_ICONS.warning : 'i-lucide-hand'"
    :color="lines.problems.length > 0 ? 'warning' : 'neutral'"
    variant="subtle"
    :title="lines.problems.length > 0 ? words.notice.toCheck : words.notice.byHandOnly"
    data-testid="investments-notice"
  >
    <template #description>
      <ul class="flex flex-col gap-0.5">
        <li v-for="line in [...lines.problems, ...lines.byHand]" :key="line.text">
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
