import { describe, expect, it } from 'vitest'

import { sectionNear, sectionsAt, stacksAreas } from '../src/shared/charts/chartSections'
import type { ChartSection } from '../src/shared/charts/chartSections'
import type { ChartTokens } from '../src/shared/charts/chartTokens'
import { axisTooltip, sectionTooltip } from '../src/shared/charts/chartTooltip'
import type { ChartOption } from '../src/shared/charts/echarts'
import { formatChartMoney } from '../src/shared/money/moneyFormat'

const TOKENS = new Proxy({}, { get: (_target, name) => String(name) }) as unknown as ChartTokens

/** The text a tooltip shows, without its markup. */
function textOf(html: string): string {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

describe('the tooltip of a chart of sections', () => {
  const tooltip = sectionTooltip({ tokens: TOKENS, incompleteCategories: ['2026-11'], categoryLabel: (month) => `month ${month}`, footnotes: (month) => [`note of ${month}`] })

  it('shows on a hovered or tapped item, not on the whole column', () => {
    expect(tooltip.trigger).toBe('item')
  })

  it("names the section, its amount and the period it belongs to, with the period's notes", () => {
    const shown = textOf(tooltip.formatter({ seriesName: 'Food', name: '2026-10', value: 8740, color: '#0a0' }))

    expect(shown).toBe(`month 2026-10 ${formatChartMoney(8740)} Food note of 2026-10`)
  })

  it('says a period is not over yet, and reads a hatched bar by its value', () => {
    const shown = textOf(tooltip.formatter({ seriesName: 'Home', name: '2026-11', value: 60000, color: '#a00' }))

    expect(shown).toContain('Incomplete month')
    expect(shown).toContain(formatChartMoney(60000))
  })

  it('escapes a name from the books before it reaches the HTML', () => {
    expect(tooltip.formatter({ seriesName: '<b>Fees</b>', name: '2026-10', value: 1, color: '#a00' })).not.toContain('<b>Fees')
  })

  it('keeps one line per series in the tooltip of a whole column', () => {
    const shown = textOf(
      axisTooltip({ tokens: TOKENS })([
        { seriesName: 'Value', axisValueLabel: 'Oct', value: 100 },
        { seriesName: 'Put in', axisValueLabel: 'Oct', value: 50 },
      ]),
    )

    expect(shown).toBe(`Oct ${formatChartMoney(100)} Value ${formatChartMoney(50)} Put in`)
  })
})

/** The sections a value falls in, exactly, as a pointer on them finds them. */
function sectionAt(option: ChartOption, place: number, value: number): ChartSection | null {
  return sectionNear(sectionsAt(option, place), value, (amount) => amount, 0)
}

describe('the sections of a stacked chart in a column', () => {
  const areas: ChartOption = {
    series: [
      { type: 'line', name: 'Home', stack: 'owed', areaStyle: {}, color: 'blue', data: [100, 100, null] },
      { type: 'line', name: 'Car', stack: 'owed', areaStyle: {}, color: 'pink', data: [50, { value: 40 }, 30] },
      { type: 'line', name: 'Refunds', stack: 'back', areaStyle: {}, data: [-20, -20, -20] },
      { type: 'line', name: 'Total', data: [150, 140, 30] },
    ],
  }

  it('finds the band of an area that holds the value, stacked in the series order, with its colour', () => {
    expect(sectionAt(areas, 0.2, 80)).toEqual({ series: 0, dataIndex: 0, value: 100, bottom: 0, top: 100, colour: 'blue' })
    expect(sectionAt(areas, 1, 120)).toMatchObject({ series: 1, dataIndex: 1, value: 40, bottom: 100, top: 140, colour: 'pink' })
  })

  it('finds a band where it is drawn between two places, and names the nearest place where it has a value', () => {
    const sloped: ChartOption = {
      series: [
        { type: 'line', name: 'Legacy', stack: 'cash', areaStyle: {}, data: [100, 0] },
        { type: 'line', name: 'Main', stack: 'cash', areaStyle: {}, data: [0, 100] },
      ],
    }

    // At 0.6, Legacy is drawn from 0 to 40 and Main from 40 to 100. Legacy is nothing at the nearer second place, so it names the first.
    expect(sectionAt(sloped, 0.6, 30)).toMatchObject({ series: 0, dataIndex: 0, value: 100 })
    expect(sectionAt(sloped, 0.6, 70)).toMatchObject({ series: 1, dataIndex: 1, value: 100 })
  })

  it('stacks a band that has no value at a place on zero there, and finds no band in a gap', () => {
    expect(sectionAt(areas, 2, 20)).toMatchObject({ series: 1, dataIndex: 2, value: 30 })
    expect(sectionAt(areas, 1.6, 90)).toBeNull()
  })

  it('stacks values below zero down from zero, each stack on its own, and leaves out a line that is no area', () => {
    expect(sectionAt(areas, 1, -10)).toMatchObject({ series: 2, dataIndex: 1, value: -20 })
    expect(sectionAt(areas, 1, 145)).toBeNull()
  })

  it('reads a stepped band at the place before, since a step holds its value until the next place', () => {
    const stepped: ChartOption = { series: [{ type: 'line', name: 'Home', stack: 'out', step: 'end', areaStyle: {}, data: [10, 20] }] }

    expect(sectionAt(stepped, 0.9, 15)).toBeNull()
    expect(sectionAt(stepped, 0.9, 5)).toMatchObject({ series: 0, dataIndex: 0, value: 10 })
  })

  it('stacks the bars of the nearest place, keys each by its own colour, and counts an unnamed base without showing it', () => {
    const bridge: ChartOption = {
      series: [
        { type: 'bar', stack: 'bridge', stackStrategy: 'all', silent: true, data: [0, 100] },
        {
          type: 'bar',
          name: 'Amount',
          stack: 'bridge',
          stackStrategy: 'all',
          data: [
            { value: 100, itemStyle: { color: 'green' } },
            { value: -30, itemStyle: { color: 'red' } },
          ],
        },
      ],
    }

    expect(sectionsAt(bridge, 1.3)).toEqual([{ series: 1, dataIndex: 1, value: -30, bottom: 70, top: 100, colour: 'red' }])
  })

  it('lets a bar outside any stack stand on zero alone', () => {
    const overlaid: ChartOption = {
      series: [
        { type: 'bar', name: 'Income', stack: 'income', data: [500] },
        { type: 'bar', name: 'Costs', stack: 'costs', data: [-200] },
        { type: 'bar', name: 'Other', data: [50] },
      ],
    }

    expect(sectionsAt(overlaid, 0).map((section) => [section.bottom, section.top])).toEqual([
      [0, 500],
      [-200, 0],
      [0, 50],
    ])
  })

  it('tells a chart of stacked areas from one of lines', () => {
    expect(stacksAreas(areas)).toBe(true)
    expect(stacksAreas({ series: [{ type: 'line', name: 'Total', data: [1] }] })).toBe(false)
  })
})

describe('the section a pointer off every section snaps to', () => {
  const sections: ChartSection[] = [
    { series: 0, dataIndex: 0, value: 100, bottom: 0, top: 100, colour: 'green' },
    { series: 1, dataIndex: 0, value: 2, bottom: 100, top: 102, colour: 'red' },
  ]
  // Two pixels a euro, with zero at pixel 300 and up the screen as the value grows, as on a chart.
  const pixelOf = (value: number) => 300 - value * 2

  it('takes the section under the pointer', () => {
    expect(sectionNear(sections, 150, pixelOf, 22)?.series).toBe(0)
  })

  it('snaps to the thin section on top when the pointer is just above it, within reach', () => {
    // The sliver spans pixels 96 to 100, so a tap at 80 is 16 pixels off it.
    expect(sectionNear(sections, 80, pixelOf, 22)?.series).toBe(1)
    expect(sectionNear(sections, 80, pixelOf, 12)).toBeNull()
  })

  it('snaps to the nearer of two sections', () => {
    // 4 pixels below the base of the bar, nearer it than the sliver.
    expect(sectionNear(sections, 304, pixelOf, 22)?.series).toBe(0)
  })
})
