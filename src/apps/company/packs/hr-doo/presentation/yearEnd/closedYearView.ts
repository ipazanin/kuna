import type { RouteLocationRaw } from 'vue-router'

import { percentText } from '../../../../../../shared/money/percent'
import { dayLabel } from '../../../../../../shared/calendar/dayLabel'
import { bridgeChart } from '../../../../../../shared/charts/bridgeChart'
import type { BridgeBar } from '../../../../../../shared/charts/bridgeChart'
import { chartTokens } from '../../../../../../shared/charts/chartTokens'
import type { DonutPart } from '../../../../../../shared/ui/DonutCard.vue'
import type { DrillTarget } from '../../../../filters/domain/drillTarget'
import type { HrDooWorkbook } from '../../domain/hrDooPart'
import type { YearEndFigure } from '../../domain/yearEnd/yearEnd'
import type { TracedFigure } from '../../ruleset/tracedFigure'
import type { AccrualAdjustment } from '../../domain/accrual/accrualAdjustment'
import type { AccrualLine } from '../../domain/accrual/accrualLines'
import { accrualYear, isBucketFigure } from '../../domain/accrual/accrualYear'
import { bucketLabel } from '../../../../workbook/presentation/bucketWords'
import { amountOnLine } from '../../domain/accrual/closedYear'
import { compareYearEnd } from '../../domain/yearEnd/yearEndComparison'
import type { ComparedLine, ComparedStatement, LineStatus } from '../../domain/yearEnd/yearEndComparison'
import { yearEndOpenItems } from '../../domain/yearEnd/yearEndOpenItems'
import { paysBesidesOwner } from '../../domain/employees/employees'
import { chipsOf, figureDetail, figureLabel, ruleChips, stepsOf } from '../tracedFigureView'
import { PROFIT_BRIDGE } from '../profitBridge'
import type { BridgeStepView } from './BridgeSteps.vue'
import type { ComparisonRow, ShownValue } from './ComparisonTable.vue'
import { ADJUSTMENT_LABELS, STATUSES, STATUS_WORDING, lineLabel } from './yearEndWording'
import { plural } from '../../../../../../shared/text/translation'
import { words } from './words'
import { uncapitalised } from '../../../../../../shared/text/capitalised'
import { ZERO } from '../../../../../../shared/money/money'

type Link = (drill: DrillTarget | null) => RouteLocationRaw | null

const TABLES: readonly { readonly key: string; readonly title: string; readonly description: string; readonly statements: readonly ComparedStatement[] }[] = [
  { key: 'pl', ...words.tables.pl, statements: ['pl', 'grant'] },
  { key: 'balance', ...words.tables.balance, statements: ['balance', 'grant'] },
  { key: 'tax', ...words.tables.tax, statements: ['tax'] },
]

const GRANT_LINES: Readonly<Record<string, string>> = { 'released-in-year': 'pl', 'deferred-at-year-end': 'balance' }

/** The colour of each status on the ring, its badge's tone. */
const STATUS_TONES: Readonly<Record<LineStatus, string>> = {
  matched: '--tone-positive',
  explained: '--tone-info',
  judgement: '--tone-warning',
  open: '--tone-negative',
}

export type ClosedYearView = ReturnType<typeof closedYearView>

/**
 * A year the accountant has closed, set beside ours: the lines by status, the bridge from the cash
 * net to profit, the open items, the statements line by line and the konto lines. `statements` is
 * where a status on the ring opens the lines.
 */
export function closedYearView(workbook: HrDooWorkbook, year: number, link: Link, statements: RouteLocationRaw) {
  const accrual = accrualYear(workbook, year, { depreciation: workbook.companyFacts, citAdvancesPaid: null })
  const comparison = compareYearEnd(workbook, accrual)
  const { bridge } = accrual
  const drillOf = (figure: TracedFigure | null) => link(figure?.drill ?? null)
  const withBucketsNamed = (figure: TracedFigure | null): TracedFigure | null =>
    figure === null ? null : { ...figure, steps: figure.steps.map((step) => (isBucketFigure(step) ? { ...step, label: bucketLabel(workbook.settings, step.bucket) } : step)) }

  const bars: BridgeBar<DrillTarget>[] = [
    { label: words.bridge.cashNet, kind: 'total', amount: bridge.cashNet.amount, drill: bridge.cashNet.drill },
    ...bridge.steps.map((step): BridgeBar<DrillTarget> => ({ label: ADJUSTMENT_LABELS[step.id], kind: 'step', amount: step.figure.amount, drill: step.figure.drill })),
    { label: words.bridge.profitBeforeTax, kind: 'total', amount: bridge.profitBeforeTax.amount, drill: null },
    { label: ADJUSTMENT_LABELS['corporate-income-tax'], kind: 'step', amount: bridge.corporateIncomeTax.figure.amount, drill: null },
    { label: words.bridge.profitAfterTax, kind: 'total', amount: bridge.profitAfterTax.amount, drill: null },
    { label: words.bridge.notExplained, kind: 'residual', amount: bridge.unexplainedAfterTax?.figure.amount ?? ZERO, drill: null },
  ]
  const total = (key: string, figure: TracedFigure): BridgeStepView => ({ key, label: figureLabel(figure), cents: figure.amount, to: drillOf(figure), kind: null, rules: [] })
  const adjustment = (entry: AccrualAdjustment): BridgeStepView => ({
    key: entry.id,
    label: figureLabel(entry.figure),
    cents: entry.figure.amount,
    to: drillOf(entry.figure),
    kind: entry.kind,
    rules: ruleChips(entry.figure.rules),
  })
  const residual = (id: string, label: string, entry: AccrualAdjustment | null): BridgeStepView => ({
    key: id,
    label,
    cents: entry?.figure.amount ?? ZERO,
    to: null,
    kind: entry === null ? 'matched' : 'open',
    rules: [],
  })
  const openItems = yearEndOpenItems(workbook, accrual)
  // An open item's build-up can count the year's personnel costs, which hold the pay of anyone else the company pays.
  const staffPay = paysBesidesOwner(workbook)
  const openItemDetail = (title: string, figure: TracedFigure) => {
    const sameTitle = title === figureLabel(figure)
    return figureDetail(figure, sameTitle ? words.openItemOf(year) : title, sameTitle ? [String(year)] : [title, String(year)], link, staffPay)
  }
  const statusCounts = STATUSES.map((status) => ({ status, count: comparison.lines.filter((line) => line.status === status).length }))

  function rowOf(compared: ComparedLine): ComparisonRow {
    const { ours, cash } = compared
    return {
      key: `${compared.statement}-${compared.line}`,
      label: lineLabel(compared.statement, compared.line),
      printed: compared.accountant.label,
      accountant: shownOf(compared.accountant.figure),
      ours: ours === null ? null : oursValue(ours),
      oursTo: ours?.kind === 'money' ? drillOf(ours.figure) : null,
      cash: cash?.amount ?? null,
      cashTo: drillOf(cash),
      difference: compared.difference,
      residual: compared.residual,
      status: compared.status,
      explainedBy: compared.explainedBy.map((entry) => ({
        key: entry.id,
        label: ADJUSTMENT_LABELS[entry.id],
        cents: amountOnLine(entry, compared.line),
        to: drillOf(entry.figure),
        depth: 0,
      })),
      oursSteps: ours?.kind === 'money' ? stepsOf(ours.figure, drillOf) : [],
      cashSteps: stepsOf(withBucketsNamed(cash), drillOf),
      rules: ruleChips(ours === null ? [] : ours.kind === 'money' ? ours.figure.rules : ours.kind === 'rate' ? ours.rate.rules : []),
    }
  }

  /** What the balance sheet's other lines leave beside the filed share capital, as an open line of its own under it. */
  function withBalanceGap(rows: readonly ComparisonRow[]): readonly ComparisonRow[] {
    const gap = accrual.balanceGap
    if (gap === null) return rows
    const gapRow: ComparisonRow = {
      key: 'balance-unexplained',
      label: words.comparison.unexplainedDifference,
      printed: words.comparison.unexplainedPrinted,
      accountant: { cents: ZERO },
      ours: { cents: gap.amount },
      oursTo: drillOf(gap),
      cash: null,
      cashTo: null,
      difference: null,
      residual: gap.amount,
      status: 'open',
      explainedBy: [],
      oursSteps: stepsOf(gap, drillOf),
      cashSteps: [],
      rules: ruleChips(gap.rules),
    }
    const capital = rows.findIndex((row) => row.key === 'balance-share-capital')
    return capital === -1 ? [...rows, gapRow] : [...rows.slice(0, capital + 1), gapRow, ...rows.slice(capital + 1)]
  }

  return {
    lines: {
      parts: statusCounts.map(({ status, count }): DonutPart<number> => ({ key: status, label: STATUS_WORDING[status].label, value: count, colour: STATUS_TONES[status], to: statements })),
      total: comparison.lines.length,
      description: words.linesDescription(comparison.lines.length, year, statusCounts.map(({ status, count }) => `${count} ${uncapitalised(STATUS_WORDING[status].label)}`).join(', ')),
    },
    chart: bridgeChart(bars, chartTokens(), PROFIT_BRIDGE),
    chartHeight: bars.length * 28 + 48,
    steps: [
      total('cash-net', bridge.cashNet),
      ...bridge.steps.map(adjustment),
      total('profit-before-tax', bridge.profitBeforeTax),
      residual('unexplained-before-tax', words.bridge.notExplainedBeforeTax, bridge.unexplainedBeforeTax),
      adjustment(bridge.corporateIncomeTax),
      total('profit-after-tax', bridge.profitAfterTax),
      residual('unexplained-after-tax', words.bridge.notExplainedAfterTax, bridge.unexplainedAfterTax),
    ],
    tables: TABLES.map((table) => {
      const compared = comparison.lines.filter((line) => table.statements.includes(line.statement) && (line.statement !== 'grant' || GRANT_LINES[line.line] === table.key)).map(rowOf)
      const rows = table.key === 'balance' ? withBalanceGap(compared) : compared
      return { ...table, rows, summary: statusesInWords(rows) }
    }),
    recorded: comparison.recorded.map((entry) => ({
      key: `${entry.accountant.statement}-${entry.accountant.line}`,
      label: lineLabel(entry.accountant.statement, entry.accountant.line),
      value: shownOf(entry.accountant.figure),
      check: entry.check === null ? null : { status: (entry.check.holds ? 'matched' : 'open') as LineStatus, finding: entry.check.finding, to: link(entry.check.drill) },
    })),
    distribution: comparison.distribution,
    konto: comparison.konto.map((group) => ({
      key: group.konto.map((line) => line.line).join('-'),
      konto: group.konto.map((line) => ({ line: line.line, label: line.label, cents: line.figure.kind === 'money' ? line.figure.amount : ZERO })),
      categories: group.categories.map((figure, index) => ({ key: `${index}-${figure.label}`, label: figureLabel(figure), cents: figure.amount, to: drillOf(figure) })),
      accountant: group.accountant,
      ours: group.ours,
      difference: group.difference,
    })),
    unnamedKonto: comparison.unnamedKonto.map((line) => ({ line: line.line, label: line.label, cents: line.figure.kind === 'money' ? line.figure.amount : ZERO })),
    kontoSummary: words.kontoSummary(comparison.konto.length, comparison.konto.filter((group) => group.difference !== 0).length),
    openItems: openItems.map((item) => ({
      key: item.key,
      group: item.group,
      title: figureLabel({ label: item.title, on: item.on }),
      settledBy: item.settledBy,
      settled: item.settled,
      cents: item.figure?.amount ?? null,
      to: drillOf(item.figure),
      detail: item.figure !== null && item.figure.drill === null && item.figure.steps.length > 0 ? openItemDetail(item.title, item.figure) : null,
      rules: chipsOf(item.rules),
    })),
    openItemsSummary: words.openItemsSummary(openItems.filter((item) => !item.settled).length, openItems.filter((item) => item.settled).length),
    noVat: workbook.categories.every((category) => category.vat === 'none'),
    unregistered: workbook.companyFacts.companyRegistered === null,
  }
}

/** "8 lines: 5 matched, 2 explained, 1 open", in the order of the statuses. */
function statusesInWords(rows: readonly ComparisonRow[]): string {
  if (rows.length === 0) return words.noLines
  const counts = STATUSES.map((status) => ({ status, count: rows.filter((row) => row.status === status).length })).filter((entry) => entry.count > 0)
  return plural(words.linesOf(rows.length, counts.map((entry) => `${entry.count} ${uncapitalised(STATUS_WORDING[entry.status].label)}`).join(', ')), rows.length)
}

function shownOf(figure: YearEndFigure): ShownValue {
  return figure.kind === 'money' ? { cents: figure.amount } : { text: shownText(figure) }
}

function shownText(figure: YearEndFigure): string {
  switch (figure.kind) {
    case 'money':
      return ''
    case 'rate':
      return percentText(figure.basisPoints)
    case 'count':
      return String(figure.count)
    case 'date':
      return dayLabel(figure.date)
  }
}

function oursValue(line: AccrualLine): ShownValue {
  if (line.kind === 'money') return { cents: line.figure.amount }
  if (line.kind === 'rate') return { text: percentText(line.rate.basisPoints) }
  return { text: String(line.count) }
}
