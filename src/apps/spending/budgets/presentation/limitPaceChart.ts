import type { LimitPace } from '../domain/limitPace'
import { words } from './words'
import { dayOfMonth, parseCivilDate } from '../../../../shared/calendar/civilDate'
import type { CivilDate } from '../../../../shared/calendar/civilDate'
import { dayLabel } from '../../../../shared/calendar/dayLabel'
import { monthOf } from '../../../../shared/calendar/monthKey'
import { monthLabel } from '../../../../shared/calendar/monthLabel'
import { moneyAxisLabel } from '../../../../shared/charts/chartTheme'
import type { ChartTokens } from '../../../../shared/charts/chartTokens'
import { axisTooltip } from '../../../../shared/charts/chartTooltip'
import type { ChartOption, LineSeries } from '../../../../shared/charts/echarts'
import { shownPoints } from '../../../../shared/charts/monthAxis'
import { formatMoney } from '../../../../shared/money/moneyFormat'
import type { LegendEntry } from '../../../../shared/ui/ChartLegend.vue'

export interface LimitPaceChart {
  readonly option: ChartOption
  /** The line under the title: what is spent against where the pace stands. */
  readonly summary: string
  readonly description: string
  readonly legend: readonly LegendEntry[]
  /** How a day of the axis reads in the table view. */
  readonly categoryLabel: (category: string) => string
}

/** Days 1, 8, 15, 22 and 29 carry a label, so a phone's axis keeps clear. */
const LABEL_EVERY = 7

const dayName = (category: string): string => {
  const day = parseCivilDate(category)
  return day === null ? category : dayLabel(day)
}

/**
 * What the monthly limits have spent by each day as a solid line in ink, against the even pace as a dashed line in muted ink.
 * In this month a dashed rule marks today, with a dot on what is spent by then, and the line stops there. A month gone by
 * shows every day and no rule. Limits with nothing available draw no pace. The rule and the dot stay still while the lines
 * draw in, so the Today label does not climb.
 */
export function limitPaceChart(pace: LimitPace, today: CivilDate, tokens: ChartTokens): LimitPaceChart {
  const categories: string[] = pace.days.map((entry) => entry.day)
  const month = monthOf(pace.through)
  const running = month === monthOf(today)
  const spentText = formatMoney(pace.spent)
  const availableText = formatMoney(pace.available)
  const spent: LineSeries = {
    type: 'line',
    name: words.pace.spent,
    color: tokens.ink,
    showSymbol: false,
    lineStyle: { width: 2 },
    data: pace.days.map((entry) => entry.spent),
    z: 3,
    markLine: {
      silent: true,
      animation: false,
      symbol: 'none',
      lineStyle: { color: tokens.inkMuted, type: 'dashed', width: 1 },
      label: { formatter: words.pace.today, position: 'end', color: tokens.inkSecondary, fontSize: 11 },
      data: running ? [{ xAxis: today }] : [],
    },
    markPoint: {
      silent: true,
      animation: false,
      symbol: 'circle',
      label: { show: false },
      data: running ? [{ name: '', coord: [today, pace.spent], symbolSize: 8, itemStyle: { color: tokens.ink, borderColor: tokens.surface, borderWidth: 2 } }] : [],
    },
  }
  const even: LineSeries = {
    type: 'line',
    name: words.pace.evenPace,
    color: tokens.inkMuted,
    showSymbol: false,
    lineStyle: { width: 1.5, type: [5, 4] },
    data: pace.days.map((entry) => entry.pace),
  }
  return {
    option: {
      grid: { top: 24, right: 16 },
      tooltip: {
        trigger: 'axis',
        formatter: (points: unknown) => axisTooltip({ tokens, categoryLabel: dayName })(shownPoints(points)),
      },
      xAxis: {
        type: 'category',
        boundaryGap: false,
        data: categories,
        axisLabel: {
          color: tokens.inkMuted,
          interval: (index: number) => index % LABEL_EVERY === 0,
          formatter: (category: string) => {
            const day = parseCivilDate(category)
            return day === null ? category : String(dayOfMonth(day))
          },
        },
      },
      yAxis: { type: 'value', axisLabel: moneyAxisLabel(tokens) },
      series: pace.pace === null ? [spent] : [spent, even],
    },
    summary: pace.pace === null ? words.pace.summaryNothingLeft(spentText) : running ? words.pace.summary(spentText, formatMoney(pace.pace)) : words.pace.summaryWhole(spentText, availableText),
    description:
      pace.pace === null
        ? words.pace.describeNothingLeft(monthLabel(month), spentText)
        : running
          ? words.pace.describe(monthLabel(month), spentText, formatMoney(pace.pace), availableText)
          : words.pace.describeWhole(monthLabel(month), spentText, availableText),
    legend: [
      { label: words.pace.spent, colour: 'var(--chart-ink)', mark: 'line' },
      ...(pace.pace === null ? [] : [{ label: words.pace.evenPace, colour: 'var(--chart-ink-muted)', mark: 'dashed' as const }]),
      ...(running ? [{ label: words.pace.today, colour: 'var(--chart-ink-muted)', mark: 'rule' as const }] : []),
    ],
    categoryLabel: dayName,
  }
}
