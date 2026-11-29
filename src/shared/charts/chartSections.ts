import type { ChartOption } from './echarts'

/** One section of a stacked chart in one column: its series, the category it names, its value and where it is drawn up the value axis. */
export interface ChartSection {
  readonly series: number
  readonly dataIndex: number
  readonly value: number
  readonly bottom: number
  readonly top: number
  /** The colour that keys the section in its tooltip, from its own style or its series'. */
  readonly colour: unknown
}

interface DrawnSeries {
  readonly type?: unknown
  readonly name?: unknown
  readonly silent?: unknown
  readonly stack?: unknown
  readonly stackStrategy?: unknown
  readonly areaStyle?: unknown
  readonly step?: unknown
  readonly color?: unknown
  readonly itemStyle?: { readonly color?: unknown }
  readonly data?: unknown
}

function seriesOf(option: ChartOption): readonly DrawnSeries[] {
  const series: unknown = option.series
  return (Array.isArray(series) ? series : series === undefined ? [] : [series]) as DrawnSeries[]
}

function isArea(series: DrawnSeries): boolean {
  return series.type === 'line' && typeof series.stack === 'string' && series.areaStyle !== undefined
}

/** Whether the chart stacks areas, which have no item of their own to hover. */
export function stacksAreas(option: ChartOption): boolean {
  return seriesOf(option).some(isArea)
}

function entryAt(series: DrawnSeries, index: number): { readonly value?: unknown; readonly itemStyle?: { readonly color?: unknown } } {
  const entry: unknown = Array.isArray(series.data) ? series.data[index] : undefined
  return typeof entry === 'object' && entry !== null && !Array.isArray(entry) ? entry : { value: entry }
}

function valueAt(series: DrawnSeries, index: number): number | null {
  const raw = entryAt(series, index).value
  return typeof raw === 'number' && Number.isFinite(raw) ? raw : null
}

/**
 * The height a series is drawn at a place along the category axis. A bar stands on its nearest place. An area runs straight
 * from one place to the next, and a stepped one holds its value until the next place, or takes the next one at once. Null
 * where the series has a gap.
 */
function drawnAt(series: DrawnSeries, place: number): number | null {
  if (series.type === 'bar') return valueAt(series, Math.round(place))
  if (series.step === 'end' || series.step === 'start') return valueAt(series, series.step === 'end' ? Math.floor(place) : Math.ceil(place))
  const before = valueAt(series, Math.floor(place))
  const after = valueAt(series, Math.ceil(place))
  return before === null || after === null ? null : before + (after - before) * (place - Math.floor(place))
}

/** The category a section names: the nearest place where it has a value, or the place a stepped area holds. */
function namedPlace(series: DrawnSeries, place: number): number {
  if (series.step === 'end') return Math.floor(place)
  if (series.step === 'start') return Math.ceil(place)
  const nearest = Math.round(place)
  // An area that fades to nothing at the nearer place is named by the place it comes from.
  return series.type === 'line' && (valueAt(series, nearest) ?? 0) === 0 ? (nearest === Math.floor(place) ? Math.ceil(place) : Math.floor(place)) : nearest
}

/**
 * Every named section drawn in the column at a place along the category axis, where 1.5 lies halfway between the second and
 * the third category. Bars and areas stack as ECharts draws them: each stack starts at zero, with values above zero stacked
 * up and those below stacked down, or all on one running total for a stack of the `all` strategy, such as a bridge. A series
 * outside any stack stands on zero alone. A silent or unnamed series, such as a bridge's transparent base, still lifts the
 * ones above it but is no section.
 */
export function sectionsAt(option: ChartOption, place: number): ChartSection[] {
  const stacks = new Map<string, { above: number; below: number }>()
  return seriesOf(option).flatMap((drawn, series): ChartSection[] => {
    if (drawn.type !== 'bar' && !isArea(drawn)) return []
    const height = drawnAt(drawn, place)
    const stack = typeof drawn.stack === 'string' ? drawn.stack : `series ${series}`
    const reached = stacks.get(stack) ?? { above: 0, below: 0 }
    stacks.set(stack, reached)
    if (height === null || height === 0) return []
    const upward = height > 0 || drawn.stackStrategy === 'all'
    const start = upward ? reached.above : reached.below
    const end = start + height
    if (upward) reached.above = end
    else reached.below = end
    if (drawn.silent === true || typeof drawn.name !== 'string' || drawn.name === '') return []
    const dataIndex = namedPlace(drawn, place)
    const value = valueAt(drawn, dataIndex)
    const colour = entryAt(drawn, dataIndex).itemStyle?.color ?? drawn.itemStyle?.color ?? drawn.color
    return value === null ? [] : [{ series, dataIndex, value, bottom: Math.min(start, end), top: Math.max(start, end), colour }]
  })
}

/**
 * The section under the pointer, or the nearest one within reach when the pointer is off every section in its column, so a
 * thin section is as easy to hit as a dot. Distances are in pixels along the value axis, through the chart's own conversion.
 */
export function sectionNear(sections: readonly ChartSection[], pointer: number, pixelOf: (value: number) => number, reach: number): ChartSection | null {
  const distance = (section: ChartSection): number => {
    const [from, to] = [pixelOf(section.bottom), pixelOf(section.top)].sort((one, other) => one - other) as [number, number]
    return pointer < from ? from - pointer : pointer > to ? pointer - to : 0
  }
  return sections.filter((section) => distance(section) <= reach).sort((one, other) => distance(one) - distance(other))[0] ?? null
}
