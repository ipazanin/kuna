<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import VChart from 'vue-echarts'

import '../charts/echarts'
import type { ChartOption } from '../charts/echarts'
import { categoryData, isCategoryAxis } from '../charts/chartAxes'
import { sectionNear, sectionsAt, stacksAreas } from '../charts/chartSections'
import { pointerReach, scatterDots, snappedDot } from '../charts/chartDots'
import { buildChartTheme } from '../charts/chartTheme'
import { chartTokens } from '../charts/chartTokens'
import { usePhoneLayout } from '../layout/viewport'
import type { ChartPointSelection, ChartZoomWindow } from './ChartCard.vue'

/** One ECharts chart in the app's theme. A click on a mark, or between marks, selects the category under it. */
const props = defineProps<{
  option: ChartOption
  /** What the chart shows, in words and euros, for a screen reader. */
  description: string
}>()

const emit = defineEmits<{
  select: [selection: ChartPointSelection]
  zoom: [window: ChartZoomWindow]
}>()

const theme = computed(() => buildChartTheme(chartTokens()))
const chart = useTemplateRef('chart')
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
const phone = usePhoneLayout()

const renderedOption = computed<ChartOption>(() => ({
  aria: { enabled: true, label: { description: props.description } },
  animation: !reducedMotion,
  animationDuration: 450,
  animationDurationUpdate: 300,
  ...(phone.value ? forPhone(props.option) : props.option),
}))

type AxisOption = Record<string, unknown>

/**
 * A phone has a third of the width, so a month axis labels about four months, a value axis three
 * steps, and the tooltip stays inside the chart instead of widening the page. ECharts shows a tooltip
 * once where the tap was before it confines it, so a phone also clips the chart, or a wide first
 * tooltip near the right edge would widen the page for good.
 */
function forPhone(option: ChartOption): ChartOption {
  const tooltip = option.tooltip
  return {
    ...option,
    ...(tooltip === undefined || Array.isArray(tooltip) ? {} : { tooltip: { ...tooltip, confine: true, className: 'chart-tooltip' } }),
    xAxis: thinned(option.xAxis, true),
    yAxis: thinned(option.yAxis, false),
  } as ChartOption
}

function thinned(axis: unknown, horizontal: boolean): unknown {
  if (Array.isArray(axis)) {
    return axis.map((single) => thinned(single, horizontal))
  }
  if (typeof axis !== 'object' || axis === null) {
    return axis
  }
  const shown = axis as AxisOption
  if (shown.type === 'value') {
    return { ...shown, splitNumber: 3 }
  }
  // A category axis down the side names every bar, so only one along the bottom is thinned, unless its chart picks its own labels.
  const label = shown.axisLabel as AxisOption | undefined
  if (shown.type === 'category' && horizontal && Array.isArray(shown.data) && shown.data.length > 6 && label?.interval === undefined) {
    return { ...shown, axisLabel: { ...label, interval: Math.ceil(shown.data.length / 4) - 1 } }
  }
  return shown
}

function onChartClick(event: { seriesName?: string; name?: string; dataIndex?: number }): void {
  emit('select', {
    seriesName: event.seriesName ?? '',
    category: event.name ?? '',
    dataIndex: event.dataIndex ?? -1,
  })
}

/**
 * A click between marks still means the month or row under it. The pointer is turned into the
 * index of the category axis band that holds it, so a thin bar is not the only target.
 */
function onBandClick(event: { target?: unknown; offsetX: number; offsetY: number }): void {
  snapTooltip(event)
  const section = showSection(event)
  if (section !== null) {
    emit('select', section)
    return
  }
  const instance = chart.value
  const pixel = [event.offsetX, event.offsetY]
  if (event.target || instance === null || !instance.containPixel({ gridIndex: 0 }, pixel)) {
    return
  }
  const alongX = isCategoryAxis(props.option.xAxis)
  const categories = categoryData(alongX ? props.option.xAxis : props.option.yAxis)
  const point = instance.convertFromPixel({ gridIndex: 0 }, pixel) as number[]
  const dataIndex = Math.round(point[alongX ? 0 : 1] ?? -1)
  const category = categories[dataIndex]
  if (category !== undefined) {
    emit('select', { seriesName: '', category: String(category), dataIndex })
  }
}

const dotted = computed(() => (isCategoryAxis(props.option.xAxis) ? scatterDots(props.option) : []))

/**
 * A pointer or a tap near a dot moves the tooltip onto the dot's place, so a dot is as easy to hit with a cursor or a
 * finger on a long line, where a place is narrower than a pixel, as on a short one. A pointer away from every dot,
 * such as above or below the line, keeps the place under it.
 */
function snapTooltip(event: { offsetX: number; offsetY: number }): void {
  const instance = chart.value
  const pixel = [event.offsetX, event.offsetY]
  if (dotted.value.length === 0 || instance === null || !instance.containPixel({ gridIndex: 0 }, pixel)) {
    return
  }
  const centres = dotted.value.map((dot) => {
    const [x = 0, y = 0] = instance.convertToPixel({ seriesIndex: dot.series }, [dot.place, dot.value]) as number[]
    return { place: dot.place, x: x + dot.offset[0], y: y + dot.offset[1] }
  })
  const snapped = snappedDot({ x: event.offsetX, y: event.offsetY }, centres, phone.value)
  // The chart's own pointer handling runs after this listener and shows the place under the pointer, so the dot's place follows it.
  if (snapped !== null) {
    const across = instance.convertToPixel({ xAxisIndex: 0 }, snapped.place) as number
    queueMicrotask(() => instance.dispatchAction({ type: 'showTip', x: across, y: event.offsetY }))
  }
}

function onPointerMove(event: { target?: unknown; offsetX: number; offsetY: number }): void {
  snapTooltip(event)
  showSection(event)
}

/** The section a snap or an area's band shows, lit on the chart as a hovered bar is, so the chart says which section and month the tooltip is about. */
let litSection: { readonly seriesIndex: number; readonly dataIndex: number } | null = null

function lightSection(section: { readonly seriesIndex: number; readonly dataIndex: number } | null): void {
  const instance = chart.value
  if (instance === null || (section?.seriesIndex === litSection?.seriesIndex && section?.dataIndex === litSection?.dataIndex)) return
  if (litSection !== null) instance.dispatchAction({ type: 'downplay', ...litSection })
  if (section !== null) instance.dispatchAction({ type: 'highlight', ...section })
  litSection = section
}

const areas = computed(() => stacksAreas(props.option))

function sectionFormatter(option: ChartOption): ((point: unknown) => string) | null {
  const tooltip = option.tooltip as { trigger?: unknown; formatter?: unknown } | undefined
  return tooltip?.trigger === 'item' && typeof tooltip.formatter === 'function' ? (tooltip.formatter as (point: unknown) => string) : null
}

/**
 * On a chart of sections, a pointer or a tap off every section shows the section nearest it in its column, within the reach a
 * dot has, so a thin section is easy to hit with a finger. A stacked area has no item of its own to hover, so its band under
 * the pointer shows the same way. The section shown is the one a tap selects. A bar under the pointer shows through the
 * chart's own handling. Null when no section is near.
 */
function showSection(event: { target?: unknown; offsetX: number; offsetY: number }): ChartPointSelection | null {
  const instance = chart.value
  const formatter = sectionFormatter(props.option)
  const pixel = [event.offsetX, event.offsetY]
  if (formatter === null || instance === null || (event.target && !areas.value) || !instance.containPixel({ gridIndex: 0 }, pixel)) {
    lightSection(null)
    return null
  }
  const alongX = isCategoryAxis(props.option.xAxis)
  const categoryAxis = alongX ? { xAxisIndex: 0 } : { yAxisIndex: 0 }
  const valueAxis = alongX ? { yAxisIndex: 0 } : { xAxisIndex: 0 }
  const [across, up] = alongX ? [event.offsetX, event.offsetY] : [event.offsetY, event.offsetX]
  const categories = categoryData(alongX ? props.option.xAxis : props.option.yAxis)
  const first = instance.convertToPixel(categoryAxis, String(categories[0])) as number
  const second = categories.length > 1 ? (instance.convertToPixel(categoryAxis, String(categories[1])) as number) : first
  const place = second === first ? 0 : (across - first) / (second - first)
  const section = sectionNear(sectionsAt(props.option, place), up, (value) => instance.convertToPixel(valueAxis, value) as number, pointerReach(phone.value))
  const series = section === null ? undefined : (Array.isArray(props.option.series) ? props.option.series : [])[section.series]
  if (section === null || series === undefined) {
    lightSection(null)
    return null
  }
  lightSection({ seriesIndex: section.series, dataIndex: section.dataIndex })
  const seriesName = String(series.name ?? '')
  const category = String(categories[section.dataIndex] ?? '')
  const html = formatter({ seriesName, name: category, value: section.value, color: section.colour })
  // The chart's own pointer handling finds no item here and hides the tooltip, so the section's tooltip follows it.
  queueMicrotask(() => instance.dispatchAction({ type: 'showTip', x: event.offsetX, y: event.offsetY, tooltip: { formatter: () => html } }))
  return { seriesName, category, dataIndex: section.dataIndex }
}

/** The slider reports percentages. The axis indexes it settled on are read back from the chart. */
function onDataZoom(): void {
  const [zoom] = (chart.value?.getOption() as { dataZoom?: { startValue?: number; endValue?: number }[] } | undefined)?.dataZoom ?? []
  if (zoom?.startValue !== undefined && zoom.endValue !== undefined) {
    emit('zoom', { startIndex: zoom.startValue, endIndex: zoom.endValue })
  }
}
</script>

<template>
  <VChart
    ref="chart"
    :option="renderedOption"
    :theme="theme"
    :class="{ 'overflow-clip': phone }"
    autoresize
    @click="onChartClick"
    @zr:click="onBandClick"
    @zr:mousemove="onPointerMove"
    @zr:globalout="lightSection(null)"
    @datazoom="onDataZoom"
  />
</template>
