import type { EventDay } from '../domain/eventTotals'
import type { Category } from '../../workbook/domain/category'
import { words as analyticsWords } from '../../analytics/presentation/words'
import { words } from './words'
import { parseCivilDate } from '../../../../shared/calendar/civilDate'
import type { CivilDate } from '../../../../shared/calendar/civilDate'
import { dayLabel, shortDayLabel } from '../../../../shared/calendar/dayLabel'
import { BAR_END_UP, markIncomplete, moneyAxisLabel, stackGap } from '../../../../shared/charts/chartTheme'
import { tokenColour } from '../../../../shared/charts/chartTokens'
import type { ChartTokens } from '../../../../shared/charts/chartTokens'
import { sectionTooltip } from '../../../../shared/charts/chartTooltip'
import { dayOfCategory } from '../../../../shared/charts/dayAxis'
import type { BarSeries, ChartOption } from '../../../../shared/charts/echarts'
import { ZERO } from '../../../../shared/money/money'
import type { Money } from '../../../../shared/money/money'
import { formatMoney } from '../../../../shared/money/moneyFormat'
import type { LegendEntry } from '../../../../shared/ui/ChartLegend.vue'

export interface EventDaysChart {
  readonly option: ChartOption
  readonly description: string
  readonly legend: readonly LegendEntry[]
}

/**
 * One stacked bar a day of the event, a part per spending group in the group's colour, lowest first in the groups' order,
 * with money received and saved to investments as bars of their own beside it on the days there is any. Today is hatched
 * while the event runs. A group, received or saved with nothing on any day is left out.
 */
export function eventDaysChart(days: readonly EventDay[], groups: readonly Category[], colourOf: (category: Category) => string, today: CivilDate, tokens: ChartTokens): EventDaysChart {
  const spentOn = (day: EventDay, group: Category): Money => day.groups.find((spent) => spent.group === group.id)?.spent ?? ZERO
  const shown = groups.filter((group) => days.some((day) => spentOn(day, group) !== 0))
  const incomplete = days.map((day) => day.day === today)
  const topOf = (day: EventDay): Category | undefined => shown.filter((group) => spentOn(day, group) > 0).at(-1)
  const spentBars = shown.map((group): BarSeries => ({
    type: 'bar',
    name: group.name,
    stack: 'spent',
    color: tokenColour(colourOf(group)),
    itemStyle: { ...stackGap(tokens), borderRadius: 0 },
    data: markIncomplete(
      days.map((day) => spentOn(day, group)),
      incomplete,
      tokens,
    ).map((point, index) => {
      const day = days[index]
      if (day === undefined || topOf(day) !== group) return point
      return typeof point === 'object' && point !== null ? { ...point, itemStyle: { ...point.itemStyle, borderRadius: BAR_END_UP } } : { value: point, itemStyle: { borderRadius: BAR_END_UP } }
    }),
  }))
  const flows = [
    { name: words.page.received, colour: tokens.positiveSoft, legendColour: 'var(--tone-positive-soft)', amountOf: (day: EventDay) => day.income },
    { name: analyticsWords.saved, colour: tokens.accent, legendColour: 'var(--accent)', amountOf: (day: EventDay) => day.saved },
  ].filter((flow) => days.some((day) => flow.amountOf(day) !== 0))
  const flowBars = flows.map((flow): BarSeries => ({
    type: 'bar',
    name: flow.name,
    color: flow.colour,
    itemStyle: { borderRadius: BAR_END_UP },
    data: markIncomplete(days.map(flow.amountOf), incomplete, tokens),
  }))
  return {
    option: {
      grid: { top: 16 },
      tooltip: sectionTooltip({ tokens, incompleteCategories: [today], categoryLabel: dayOfCategory }),
      xAxis: { type: 'category', data: days.map((day) => day.day), axisLabel: { color: tokens.inkMuted, hideOverlap: true, formatter: shortDayOfCategory } },
      yAxis: { type: 'value', axisLabel: moneyAxisLabel(tokens) },
      series: [...spentBars, ...flowBars],
    },
    description: describe(days),
    legend: [...shown.map((group) => ({ label: group.name, colour: `var(${colourOf(group)})` })), ...flows.map((flow) => ({ label: flow.name, colour: flow.legendColour }))],
  }
}

function shortDayOfCategory(category: string): string {
  const day = parseCivilDate(category)
  return day === null ? category : shortDayLabel(day)
}

function describe(days: readonly EventDay[]): string {
  const first = days[0]
  if (first === undefined) return words.page.byDay.nothing
  const most = days.reduce((largest, day) => (day.spent > largest.spent ? day : largest), first)
  return most.spent <= 0 ? words.page.byDay.nothing : words.page.byDay.description(dayLabel(most.day), formatMoney(most.spent))
}
