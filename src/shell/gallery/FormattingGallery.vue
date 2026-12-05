<script setup lang="ts">
import { civilDate } from '../../shared/calendar/civilDate'
import { dayLabel, recentDayLabel, shortDayLabel } from '../../shared/calendar/dayLabel'
import { monthKey } from '../../shared/calendar/monthKey'
import { monthLabel, monthName, shortMonthLabel } from '../../shared/calendar/monthLabel'
import { currencyUnitName, formatCompactMoney, formatDays, formatDecimal, formatMoney, formatPercent } from '../../shared/money/moneyFormat'
import { countryName } from '../../shared/text/countryName'
import AppCard from '../../shared/ui/AppCard.vue'
import DrillLink from '../../shared/ui/DrillLink.vue'
import MoneyText from '../../shared/ui/MoneyText.vue'
import GallerySection from './GallerySection.vue'
import { moneyFromCents } from '../../shared/money/money'
import { shareFromRatio } from '../../shared/money/percent'

const SAMPLE_DAY = civilDate(2026, 11, 20)
const SAMPLE_MONTH = monthKey(2026, 10)
const galleryLink = { path: '/gallery', hash: '#formatting' }

/** Each formatter of shared/money, shared/calendar and shared/text, with what it is for. */
const FORMATTED = [
  { name: 'formatMoney', use: 'An amount to the cent', text: formatMoney(moneyFromCents(1234567)) },
  { name: 'formatMoney, negative', use: 'A true minus, so columns keep their width', text: formatMoney(moneyFromCents(-98765)) },
  { name: 'formatMoney, always', use: 'A change, with its sign either way', text: formatMoney(moneyFromCents(31000), 'always') },
  { name: 'formatCompactMoney', use: 'Axis ticks and tight labels', text: `${formatCompactMoney(moneyFromCents(4821049))}, ${formatCompactMoney(moneyFromCents(90700))}` },
  { name: 'formatPercent', use: 'A share', text: `${formatPercent(shareFromRatio(0.284))}, ${formatPercent(shareFromRatio(-0.031), 'always')}` },
  { name: 'formatDecimal', use: 'A plain number with one decimal', text: formatDecimal(7.4) },
  { name: 'formatDays', use: 'A number of days', text: formatDays(12.5) },
  { name: 'currencyUnitName', use: 'One unit of the currency in running text', text: currencyUnitName() },
  { name: 'dayLabel', use: 'A day', text: dayLabel(SAMPLE_DAY) },
  { name: 'shortDayLabel', use: 'A day where the year is plain', text: shortDayLabel(SAMPLE_DAY) },
  {
    name: 'recentDayLabel',
    use: 'A day in a list of the newest, with its year only before this one',
    text: `${recentDayLabel(SAMPLE_DAY, SAMPLE_DAY)}, ${recentDayLabel(civilDate(2025, 12, 30), SAMPLE_DAY)}`,
  },
  { name: 'monthLabel', use: 'A month in tooltips and text', text: monthLabel(SAMPLE_MONTH) },
  { name: 'shortMonthLabel', use: 'A month on a tight axis', text: shortMonthLabel(SAMPLE_MONTH) },
  { name: 'monthName', use: 'A month where the year is plain', text: monthName(SAMPLE_MONTH) },
  { name: 'countryName', use: 'A country from its ISO code', text: `${countryName('IE')}, ${countryName('US')}` },
] as const

const MONEY_TEXTS = [
  { label: 'Plain', cents: moneyFromCents(1234567), props: {} },
  { label: 'Money in, as a flow', cents: moneyFromCents(120000), props: { tone: 'flow' } },
  { label: 'Money out, as a flow', cents: moneyFromCents(-98765), props: { tone: 'flow' } },
  { label: 'A gain, as an outcome', cents: moneyFromCents(31000), props: { tone: 'outcome' } },
  { label: 'A loss, as an outcome', cents: moneyFromCents(-31000), props: { tone: 'outcome' } },
  { label: 'A balance', cents: moneyFromCents(254300), props: { tone: 'balance' } },
  { label: 'A balance below zero', cents: moneyFromCents(-18250), props: { tone: 'balance' } },
  { label: 'A move between your own accounts', cents: moneyFromCents(50000), props: { tone: 'move' } },
  { label: 'A change in ink, sign always', cents: moneyFromCents(30000), props: { sign: 'always' } },
  { label: 'Cost as magnitude', cents: moneyFromCents(-412050), props: { sign: 'magnitude' } },
  { label: 'Compact', cents: moneyFromCents(4821049), props: { precision: 'compact' } },
] as const
</script>

<template>
  <GallerySection
    id="formatting"
    title="Formatting"
    description="Money, shares, days, months and countries in the language and number format on screen. Add ?lang=hr to the address for Croatian. Only these modules format figures."
  >
    <AppCard as="div" class="p-5">
      <dl class="grid gap-x-8 gap-y-3 type-body sm:grid-cols-2">
        <div v-for="entry in FORMATTED" :key="entry.name" class="flex items-baseline justify-between gap-4">
          <dt class="min-w-0">
            <span class="identifier block text-toned">{{ entry.name }}</span>
            <span class="block type-caption">{{ entry.use }}</span>
          </dt>
          <dd class="figure shrink-0 text-highlighted">{{ entry.text }}</dd>
        </div>
      </dl>
    </AppCard>
  </GallerySection>

  <GallerySection
    id="money"
    title="MoneyText and DrillLink"
    description="Cents in, and the tone by the kind of figure, never its size: full green or red for a gain or a loss, the soft depth for money in and out, ink for an amount with no direction, and a balance in ink that turns full red below zero. A tone shows the sign. Every figure that has rows behind it opens them, and a link inside running text or a label carries a faint underline at rest."
  >
    <AppCard as="div" class="p-5">
      <div class="grid gap-x-8 gap-y-2 sm:grid-cols-2">
        <p v-for="entry in MONEY_TEXTS" :key="entry.label" class="flex justify-between gap-4">
          <span class="text-muted">{{ entry.label }}</span
          ><MoneyText :cents="entry.cents" v-bind="entry.props" />
        </p>
        <p class="flex justify-between gap-4">
          <span class="text-muted">Drill link</span>
          <DrillLink kind="rows" :to="galleryLink" label="Open the 14 travel transactions"><MoneyText :cents="moneyFromCents(-391000)" sign="magnitude" /></DrillLink>
        </p>
      </div>
    </AppCard>
    <p class="max-w-prose type-body">
      Travel cost <DrillLink kind="rows" :to="galleryLink" in-prose><MoneyText :cents="moneyFromCents(391000)" /></DrillLink> over the last 12 months, down from
      <DrillLink kind="rows" :to="galleryLink" in-prose><MoneyText :cents="moneyFromCents(512000)" /></DrillLink>. Every figure opens the rows behind it.
    </p>
    <p class="type-label"><DrillLink kind="record" :to="galleryLink" in-prose>Corner market</DrillLink> · 4 entries</p>
  </GallerySection>
</template>
