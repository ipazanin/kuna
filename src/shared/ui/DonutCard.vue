<script lang="ts">
import type { RouteLocationRaw } from 'vue-router'

export interface DonutPart<Value extends number = Money> {
  /** Stays the same for the same thing on every screen, such as a bucket or a tax. */
  readonly key: string
  readonly label: string
  /** Above zero. A part of zero is listed and leaves no slice. */
  readonly value: Value
  /**
   * The colour token of the thing the part stands for, such as `--bucket-taxes`. Only an open list such as sectors
   * colours by size, through `foldOpenList`, and the rest is `--chart-deemphasis`.
   */
  readonly colour: string
  /** Where the part's rows open, or null when none are behind it. */
  readonly to: RouteLocationRaw | null
  /** Shown in place of the part's share of the ring, such as the owner share a benefit was counted at. */
  readonly note?: string
  /** A line under the part's row, such as what its figure includes or when its next payment is due. */
  readonly caption?: string | null
  /** What this part's link opens for a screen reader, when it differs from what the card's other parts open. */
  readonly opens?: string
}
</script>

<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import VChart from 'vue-echarts'

import '../charts/echarts'
import type { ChartOption } from '../charts/echarts'
import { buildChartTheme } from '../charts/chartTheme'
import { chartTokens, tokenColour } from '../charts/chartTokens'
import { usePhoneLayout } from '../layout/viewport'
import { formatChartMoney, formatPercent } from '../money/moneyFormat'
import AppCard from './AppCard.vue'
import DrillLink from './DrillLink.vue'
import { words } from './words'
import { pointsOfShare, shareFromPercent, shareOfScale } from '../money/percent'
import type { Money } from '../money/money'

/**
 * One snapshot of at most five parts as a ring, or six for a fixed list with a colour per entry, with the total in
 * its middle. The list beside it gives each part's value and share and opens its rows, so it is also the table of the
 * chart. The `beside` slot sets another chart next to the ring, the `aside` slot more content beside the list, and the
 * `actions` slot a control in the header, such as a select of what the ring splits.
 */
const props = withDefaults(
  defineProps<{
    title: string
    subtitle?: string
    definition?: string
    /** What the ring shows, in words and figures, for a screen reader. */
    description: string
    parts: readonly DonutPart<number>[]
    /** The figure in the middle of the ring, already written out, such as "€84,210.35". */
    total: string
    /** What the middle figure is, such as "income, last 12 months". */
    totalLabel: string
    formatValue?: (value: number) => string
    /** What a part's link opens, for a screen reader, such as "the statements". */
    opens?: string
    collapseId?: string
    summary?: string
    startCollapsed?: boolean
    reveal?: boolean
  }>(),
  { formatValue: formatChartMoney, opens: words.donut.rows, startCollapsed: false, reveal: false },
)

const router = useRouter()
const phone = usePhoneLayout()
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
const theme = computed(() => buildChartTheme(chartTokens()))

/** The hole holds a total of thirteen characters at text-xl, fourteen at text-lg and sixteen at text-base. */
const totalSize = computed(() => (props.total.length <= 13 ? 'text-xl' : props.total.length === 14 ? 'text-lg' : 'text-base'))

const whole = computed(() => props.parts.reduce((sum, part) => sum + Math.max(part.value, 0), 0))

/** A whole percent of the ring, so a label never claims more than it can show. A part too small to round to 1% says less than 1%. */
function share(value: number): string {
  if (whole.value <= 0 || value <= 0) return formatPercent(shareFromPercent(0))
  const points = pointsOfShare(shareOfScale(value, whole.value))
  return points < 0.5 ? `<${formatPercent(shareFromPercent(1))}` : formatPercent(shareFromPercent(Math.round(points)))
}

/** The parts that leave a slice, in the ring's order, so a slice's index finds its part even when two share a name. */
const slices = computed(() => props.parts.filter((part) => part.value > 0))

const option = computed<ChartOption>(() => {
  const tokens = chartTokens()
  return {
    aria: { enabled: true, label: { description: props.description } },
    animation: !reducedMotion,
    animationDuration: 450,
    tooltip: {
      trigger: 'item',
      confine: true,
      formatter: (point: unknown) => {
        const { name, value } = point as { name: string; value: number }
        return `${name}<br><b>${props.formatValue(value)}</b>, ${share(value)}`
      },
    },
    series: [
      {
        type: 'pie',
        radius: ['74%', '92%'],
        startAngle: 90,
        clockwise: true,
        avoidLabelOverlap: false,
        label: { show: false },
        labelLine: { show: false },
        itemStyle: { borderColor: tokens.surface, borderWidth: 2 },
        emphasis: { scale: true, scaleSize: 3 },
        data: slices.value.map((part) => ({ name: part.label, value: part.value, itemStyle: { color: tokenColour(part.colour) } })),
      },
    ],
  }
})

/** A click on a slice opens its rows. A phone's tap only shows the tooltip, and the list right below holds the links. */
function onSliceClick(event: { dataIndex?: number }): void {
  if (phone.value || event.dataIndex === undefined) return
  const part = slices.value[event.dataIndex]
  if (part?.to) void router.push(part.to)
}
</script>

<template>
  <AppCard data-testid="donut-card" :title="title" :subtitle="subtitle" :definition="definition" v-bind="collapseId === undefined ? {} : { collapseId, summary, startCollapsed, reveal }">
    <template v-if="$slots.actions" #actions>
      <slot name="actions" />
    </template>
    <div class="donut px-4 pb-4 sm:px-5 sm:pb-5" :class="{ 'has-beside': $slots.beside }">
      <div class="donut-ring">
        <VChart :option="option" :theme="theme" autoresize class="ring-chart" @click="onSliceClick" />
        <p class="ring-middle" aria-hidden="true">
          <span class="figure font-semibold text-highlighted" :class="totalSize">{{ total }}</span>
          <span class="type-caption">{{ totalLabel }}</span>
        </p>
      </div>
      <div v-if="$slots.beside" class="donut-beside">
        <slot name="beside" />
      </div>
      <div class="donut-table">
        <div class="legend">
          <p class="sr-only">{{ totalLabel }}: {{ total }}</p>
          <ul class="flex flex-col" data-testid="donut-legend">
            <li v-for="part in parts" :key="part.key" class="legend-row">
              <span class="swatch" :style="{ background: `var(${part.colour})` }" aria-hidden="true" />
              <DrillLink kind="rows" :to="part.to" :label="words.donut.open(part.label, formatValue(part.value), part.opens ?? opens)" class="min-w-0 text-toned">
                {{ part.label }}
              </DrillLink>
              <span class="figure text-end text-highlighted">{{ formatValue(part.value) }}</span>
              <span class="figure text-end type-caption">{{ part.note ?? share(part.value) }}</span>
              <span v-if="part.caption" class="col-span-3 col-start-2 pb-2 type-caption" data-testid="donut-caption">{{ part.caption }}</span>
            </li>
          </ul>
          <slot name="below" />
        </div>
        <div v-if="$slots.aside" class="donut-aside">
          <slot name="aside" />
        </div>
      </div>
    </div>
  </AppCard>
</template>

<style scoped>
/* The ring and its list start under the header together, so a list taller than the ring does not push the ring down past the card's gap. */
.donut {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 1.25rem 2rem;
}

.donut-ring {
  position: relative;
  flex: none;
  width: 224px;
  height: 224px;
}

.ring-chart {
  width: 100%;
  height: 100%;
}

/* The middle is text on the page, so it keeps the app's type and stays crisp at any zoom. */
.ring-middle {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.125rem;
  padding: 0 2.5rem;
  text-align: center;
  pointer-events: none;
}

/* A chart beside the ring takes the rest of its row, so the list and the aside start a row below. */
.donut-beside {
  flex: 1;
  min-width: min(100%, 12rem);
}

/* The list and the aside share one top, so their rows line up across the card. */
.donut-table {
  display: flex;
  flex: 1;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 1.25rem 2rem;
  min-width: min(100%, 16rem);
}

.donut.has-beside .donut-table {
  flex-basis: 100%;
}

.legend,
.donut-aside {
  flex: 1;
  min-width: min(100%, 16rem);
}

/* A row of the aside, such as a figure beside the ring's parts, keeps the height and divider of a legend row. */
.legend-row,
.donut-aside :slotted(.donut-row) {
  min-height: 2.25rem;
  border-bottom: 1px solid var(--border-default);
  font-size: 0.875rem;
}

.legend-row {
  display: grid;
  grid-template-columns: 10px minmax(0, 1fr) auto 3rem;
  /* A caption takes a second grid row, so the row of the label keeps the height every other legend row has. */
  grid-template-rows: minmax(2.25rem, auto);
  grid-auto-rows: auto;
  align-items: center;
  column-gap: 0.625rem;
}

.legend-row:last-child {
  border-bottom: 0;
}

.swatch {
  width: 10px;
  height: 10px;
  border-radius: 2px;
}

/* A phone sets the ring above the chart beside it and its list, which then take the card's whole width. */
@media (max-width: 639px) {
  .donut {
    flex-direction: column;
    flex-wrap: nowrap;
    align-items: stretch;
  }

  .donut-ring {
    margin-inline: auto;
  }
}
</style>
