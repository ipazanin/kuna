import type { ChartTokens } from './chartTokens'
import { formatChartMoney } from '../money/moneyFormat'
import { words } from './words'

interface TooltipPoint {
  readonly seriesName?: string
  readonly name?: string
  readonly axisValueLabel?: string
  readonly value?: unknown
  readonly color?: unknown
}

export interface ChartTooltipSettings {
  readonly tokens: ChartTokens
  /** Category labels (usually months) whose period is not over yet. */
  readonly incompleteCategories?: readonly string[]
  /** How the hovered category reads in the header, when the axis holds keys such as `2026-10`. */
  readonly categoryLabel?: (category: string) => string
  /** Plain lines under the figures for the hovered category, such as a note that it is an estimate. A section's tooltip also passes its series. */
  readonly footnotes?: (category: string, seriesName?: string) => readonly string[]
  readonly formatAmount?: (amount: number, seriesName: string) => string
}

/** One tooltip for every series at the hovered category, for a chart whose readout at a place is the point, such as a line over time. */
export function axisTooltip(settings: ChartTooltipSettings): (points: unknown) => string {
  return (points: unknown) => {
    const rows = (Array.isArray(points) ? points : [points]) as TooltipPoint[]
    const category = rows[0]?.axisValueLabel ?? rows[0]?.name ?? ''
    return tooltipHtml(category, rows, settings.footnotes?.(category) ?? [], settings)
  }
}

/**
 * The tooltip of a chart whose sections stand on their own, such as the parts of a stacked bar: hovering or tapping a section
 * shows only that section, with its period, as a donut shows only its slice. The table view still lists every section.
 * ChartCanvas finds the section of a stacked area under the pointer, since an area has no item of its own to hover.
 */
export function sectionTooltip(settings: ChartTooltipSettings): { trigger: 'item'; formatter: (point: unknown) => string } {
  return {
    trigger: 'item',
    formatter: (point: unknown) => {
      const section = point as TooltipPoint
      const category = section.name ?? ''
      return tooltipHtml(category, [section], settings.footnotes?.(category, section.seriesName) ?? [], settings)
    },
  }
}

/**
 * The value leads and the series name follows, keyed by a short stroke of the series colour. Series and category names come
 * from the user's Sheet, so they are escaped before they reach the tooltip's HTML. Words wrap and figures do not, so a tooltip
 * is never wider than its chart, which keeps it on a phone's screen.
 */
function tooltipHtml(category: string, rows: readonly TooltipPoint[], footnotes: readonly string[], settings: ChartTooltipSettings): string {
  const { tokens, incompleteCategories = [], formatAmount = (amount: number) => formatChartMoney(amount), categoryLabel = (shown: string) => shown } = settings
  const header = `<div style="font-weight:600;color:${tokens.ink};margin-bottom:4px">${escapeHtml(categoryLabel(category))}</div>`
  const incomplete = incompleteCategories.includes(category) ? `<div style="color:${tokens.inkMuted};margin:-2px 0 6px">${escapeHtml(words.incomplete)}</div>` : ''
  const body = rows
    .map((row) => {
      const amount = numericValue(row.value)
      const amountText = amount === null ? words.noData : formatAmount(amount, row.seriesName ?? '')
      const keyColour = typeof row.color === 'string' ? row.color : tokens.inkMuted
      return (
        `<span style="width:10px;height:2px;border-radius:1px;background:${keyColour}"></span>` +
        `<span style="justify-self:end;white-space:nowrap;font-weight:600;font-variant-numeric:tabular-nums;color:${tokens.ink}">${escapeHtml(amountText)}</span>` +
        `<span style="color:${tokens.inkSecondary}">${escapeHtml(row.seriesName ?? '')}</span>`
      )
    })
    .join('')
  const notes = footnotes.map((note) => `<div style="color:${tokens.inkMuted};margin-top:6px">${escapeHtml(note)}</div>`).join('')
  return `<div style="white-space:normal">${header}${incomplete}<div style="display:grid;grid-template-columns:10px auto auto;justify-content:start;align-items:center;column-gap:8px;row-gap:2px">${body}</div>${notes}</div>`
}

function numericValue(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw
  if (Array.isArray(raw)) return numericValue(raw[raw.length - 1])
  return null
}

/** A text as it may go into a tooltip's HTML, since names come from the user's file. */
export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`)
}
