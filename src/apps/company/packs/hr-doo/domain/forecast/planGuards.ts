import type { OwnerPayScenario } from '../scenarios/ownerPayScenarios'
import type { PlanLine } from './plan'
import type { RecordId } from '../../../../../../shared/storage/domain/recordId'
import { civilDate } from '../../../../../../shared/calendar/civilDate'
import type { CivilDate } from '../../../../../../shared/calendar/civilDate'
import { ruleValue } from '../../ruleset/ruleset'
import type { RuleSource } from '../payroll/payrollArithmetic'
import { scenarioGuards } from '../scenarios/scenarioGuards'
import type { ScenarioGuard } from '../scenarios/scenarioGuards'
import { payOnly, switchedScenario } from '../scenarios/switchedScenario'

/** Why lines of the plan tab cannot be planned with as they stand, and which lines. */
export type PlanGuard = { readonly ids: readonly RecordId[]; readonly year: number } & (
  | { readonly kind: 'one-dividend'; readonly months: readonly number[] }
  | { readonly kind: 'switches-once'; readonly days: readonly CivilDate[] }
  | { readonly kind: 'switch-on-new-year'; readonly scenario: string }
  | { readonly kind: 'no-opening'; readonly scenario: string; readonly day: CivilDate }
  | { readonly kind: 'not-on-tab'; readonly scenario: string }
  | { readonly kind: 'other-year'; readonly scenario: string; readonly scenarioYear: number }
  /** The owner pay the year's rows add up to is a scenario its own guard stops. */
  | { readonly kind: 'scenario-stopped'; readonly guard: ScenarioGuard }
)

type OwnerPayLine = Extract<PlanLine, { readonly kind: 'owner-pay-scenario' }>
type DatedOwnerPayLine = OwnerPayLine & { readonly from: CivilDate }

/** The owner pay a year's plan sets: one scenario for the year, or two with the day the second takes over. */
export interface PlannedOwnerPay {
  readonly year: number
  /** The pay of the year as one scenario, without its dividend. */
  readonly scenario: OwnerPayScenario
  readonly first: OwnerPayScenario
  readonly second: OwnerPayScenario | null
  /** The day the second scenario takes over, or null with one scenario. */
  readonly switchOn: CivilDate | null
  readonly lines: readonly OwnerPayLine[]
}

export type OwnerPayPlan =
  { readonly kind: 'none' } | { readonly kind: 'refused'; readonly lines: readonly OwnerPayLine[]; readonly guards: readonly PlanGuard[] } | { readonly kind: 'planned'; readonly pay: PlannedOwnerPay }

/**
 * What stops the plan tab from being planned with, year by year: an owner pay that switches more
 * than once, switches with no scenario before it, switches on 1 January, names a scenario of
 * another year or adds up to a scenario its guards stop, and more than one dividend in a year. The
 * reader has checked each row on its own already.
 */
export function planGuards(lines: readonly PlanLine[], scenarios: readonly OwnerPayScenario[], rules: RuleSource = ruleValue): PlanGuard[] {
  const years = [...new Set(lines.map((line) => line.year))].sort((earlier, later) => earlier - later)
  return years.flatMap((year) => {
    const inYear = lines.filter((line) => line.year === year)
    const ownerPay = ownerPayPlan(inYear, scenarios, rules)
    const dividends = inYear.filter((line) => line.kind === 'amount' && line.item === 'dividend')
    const months = dividends.flatMap((line) => (line.kind === 'amount' && line.month !== null ? [line.month] : []))
    const oneDividend: PlanGuard[] = dividends.length > 1 ? [{ ids: dividends.map((line) => line.id), year, kind: 'one-dividend', months }] : []
    return [...(ownerPay.kind === 'refused' ? ownerPay.guards : []), ...oneDividend]
  })
}

/** The owner pay one year's plan rows set, or why they cannot set it. */
export function ownerPayPlan(yearLines: readonly PlanLine[], scenarios: readonly OwnerPayScenario[], rules: RuleSource = ruleValue): OwnerPayPlan {
  const lines = yearLines.filter((line): line is OwnerPayLine => line.kind === 'owner-pay-scenario')
  const [any] = lines
  if (any === undefined) {
    return { kind: 'none' }
  }
  const { year } = any
  const refused = (guards: readonly PlanGuard[]): OwnerPayPlan => ({ kind: 'refused', lines, guards })
  const ids = lines.map((line) => line.id)
  const undated = lines.filter((line) => line.from === null)
  const dated = lines.filter((line): line is DatedOwnerPayLine => line.from !== null)
  if (dated.length > 1) {
    return refused([{ ids: dated.map((line) => line.id), year, kind: 'switches-once', days: dated.map((line) => line.from) }])
  }
  const [switching] = dated
  if (switching !== undefined && switching.from === civilDate(year, 1, 1)) {
    return refused([{ ids: [switching.id], year, kind: 'switch-on-new-year', scenario: switching.scenario }])
  }
  const [opening] = undated
  if (opening === undefined) {
    // With no undated row every row is dated, and the check above leaves exactly one.
    return refused(dated.map((line) => ({ ids, year, kind: 'no-opening', scenario: line.scenario, day: line.from })))
  }
  const named = lines.map((line) => ({ line, scenario: scenarios.find((candidate) => candidate.slug === line.scenario) }))
  const wrongYear = named.flatMap(({ line, scenario }): PlanGuard[] =>
    scenario === undefined
      ? [{ ids: [line.id], year, kind: 'not-on-tab', scenario: line.scenario }]
      : scenario.year === year
        ? []
        : [{ ids: [line.id], year, kind: 'other-year', scenario: line.scenario, scenarioYear: scenario.year }],
  )
  if (wrongYear.length > 0) {
    return refused(wrongYear)
  }
  const first = named.find(({ line }) => line === opening)?.scenario as OwnerPayScenario
  const second = switching === undefined ? null : (named.find(({ line }) => line === switching)?.scenario as OwnerPayScenario)
  const scenario = second === null || switching === undefined ? payOnly(first) : switchedScenario(first, second, switching.from)
  const stopped = scenarioGuards(scenario, rules)
  if (stopped.length > 0) {
    return refused(stopped.map((guard) => ({ ids, year, kind: 'scenario-stopped', guard })))
  }
  return { kind: 'planned', pay: { year, scenario, first, second, switchOn: switching?.from ?? null, lines } }
}
