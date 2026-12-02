import { definedCategories, definedCategorySlugs } from '../../../workbook/domain/categoriesReading'
import { CATEGORY_RECORDS, ITEM_RECORDS, LABEL_RECORDS, LEDGER_RECORDS, SPLIT_PART_RECORDS } from '../../../workbook/domain/coreKinds'
import { readLabels } from '../../../workbook/domain/labelReading'
import { ledgerOfRecords } from '../../../workbook/domain/readWorkbook'
import { storedFieldsOf } from '../../../../../shared/storage/domain/recordsRead'
import { countsBy, slugChangeRefusals, usesOf } from '../../../workbook/domain/slug'
import type { SlugEdit, SlugUses } from '../../../workbook/domain/slug'
import { idsOf, idsText, slugOf, textOf, wholeNumberOf } from '../../../../../shared/storage/domain/storedFields'
import type { StoredField, StoredFields } from '../../../../../shared/storage/domain/storedFields'
import { recordIdOf } from '../../../../../shared/storage/domain/recordId'
import type { RecordId } from '../../../../../shared/storage/domain/recordId'
import { pickedEdits, pickedUntouched } from '../../../../../shared/storage/domain/writeRules'
import type { FreshRecords, KindChange, RecordEdit, WriteRules } from '../../../../../shared/storage/domain/writeRules'
import { readAssets } from './assets/assetsReading'
import type { Asset } from './assets/assets'
import type { Employee } from './employees/employees'
import { readEmployees } from './employees/employeesReading'
import { planGuards } from './forecast/planGuards'
import type { PlanLine } from './forecast/plan'
import { readPlan } from './forecast/planReading'
import type { Grant } from './grants/grants'
import { readGrants } from './grants/grantsReading'
import {
  ASSET_RECORDS,
  EMPLOYEE_RECORDS,
  GRANT_RECORDS,
  OWNER_ADVANCE_RECORDS,
  PLAN_RECORDS,
  SCENARIO_RECORDS,
  TRIP_COST_RECORDS,
  TRIP_LEG_RECORDS,
  TRIP_RECORDS,
  YEAR_END_RECORDS,
} from './hrDooKinds'
import { packRefusal } from './hrDooWriteRefusal'
import { advanceItemProblemsOf, readOwnerAdvances } from './ownerAdvancesReading'
import type { CompanyBookProblem } from '../../../workbook/domain/companyBookProblem'
import type { CompanyWriteRefusal } from '../../../workbook/domain/companyWriteRefusal'
import { storesItems } from '../../../workbook/domain/rowItems'
import type { OwnerAdvanceEntry } from './ownerAdvancesReading'
import { scenarioGuards } from './scenarios/scenarioGuards'
import { readScenarios } from './scenarios/scenariosReading'
import type { ScenarioRow } from './scenarios/scenariosReading'
import type { YearEndLine } from './yearEnd/yearEnd'
import { readYearEndLines } from './yearEnd/yearEndReading'
import type { Trip, TripCost, TripLeg } from './trips/trip'
import { TRIP_FIELD, readTrips } from './trips/tripReading'
import { TRIP_ITEM_FIELDS, TRIP_ROW_FIELDS, TRIP_ROW_LINKS, tripRowProblem } from './trips/tripBankRows'
import type { TripRowLink } from './trips/tripBankRows'
import type { TripRecords, TripsReading } from './trips/tripReading'
import type { RecordKind } from '../../../../../shared/storage/domain/recordKind'
import type { RecordsRead } from '../../../../../shared/storage/domain/recordsRead'

const SCENARIO_ON_PLAN = 'owner_pay_scenario'

/** A name field of each record an edit touches, before and after, as the slug rules take it. */
function slugEdits<R>(change: KindChange<R, CompanyBookProblem>, field: string): SlugEdit[] {
  return pickedEdits(change, (fields) => slugOf(fields[field])).map((edit) => ({ from: edit.before, to: edit.after }))
}

/** The names the records a change leaves alone hold, blank ones aside. */
function untouchedSlugs<R>(change: KindChange<R, CompanyBookProblem>, field: string): { readonly slug: string }[] {
  return pickedUntouched(change, (fields) => ({ slug: slugOf(fields[field]) })).filter((row) => row.slug !== '')
}

/** The ledger rows filed as their items, as the records a check reads hold them. */
function ledgerOf(records: FreshRecords): ReturnType<typeof ledgerOfRecords> {
  return ledgerOfRecords({ ledger: records.of(LEDGER_RECORDS), splits: records.of(SPLIT_PART_RECORDS), items: records.of(ITEM_RECORDS) }, definedCategories(records.of(CATEGORY_RECORDS)))
}

/** The advances as the records hold them, read against the categories and the shape the books keep. */
function advancesOf(read: RecordsRead<OwnerAdvanceEntry, CompanyBookProblem>, records: FreshRecords): ReturnType<typeof readOwnerAdvances> {
  const labels = new Set(readLabels(records.of(LABEL_RECORDS)).facts.map((label) => label.id))
  return readOwnerAdvances(read, definedCategories(records.of(CATEGORY_RECORDS)), storesItems({ ledger: records.of(LEDGER_RECORDS), items: records.of(ITEM_RECORDS) }), labels)
}

/** An advance a write adds or changes names as what paid it back only payments to the owner that no older advance names, and no more than the owner paid. */
function advanceItemRefusals(change: KindChange<OwnerAdvanceEntry, CompanyBookProblem>, after: FreshRecords): CompanyWriteRefusal[] {
  if (change.undoing) return []
  const written = new Set(change.edits.flatMap((edit) => (edit.after !== null && edit.after.id !== null ? [edit.after.id] : [])))
  if (written.size === 0) return []
  return advanceItemProblemsOf(change.after, advancesOf(change.after, after), ledgerOf(after))
    .filter((problem) => problem.id !== null && written.has(problem.id))
    .map((problem) => packRefusal({ kind: 'advance-item', advance: problem.label, problem: problem.reason }))
}

/**
 * A cost the owner paid, checked by its reader against the categories: an amount above zero, in an operating or taxes category,
 * and against the ledger for the items that paid it back.
 */
export const OWNER_ADVANCE_WRITES: WriteRules<OwnerAdvanceEntry, CompanyBookProblem, CompanyWriteRefusal> = {
  kind: OWNER_ADVANCE_RECORDS,
  reads: [CATEGORY_RECORDS, LEDGER_RECORDS, SPLIT_PART_RECORDS, ITEM_RECORDS, LABEL_RECORDS],
  undoable: true,
  read: advancesOf,
  refusals: (change, _fresh, after) => advanceItemRefusals(change, after),
}

function grantSlugs(records: FreshRecords): ReadonlySet<string> {
  return new Set(readGrants(records.of(GRANT_RECORDS)).facts.map((grant) => grant.slug))
}

export const ASSET_WRITES: WriteRules<Asset, CompanyBookProblem, CompanyWriteRefusal> = {
  kind: ASSET_RECORDS,
  reads: [GRANT_RECORDS],
  undoable: true,
  read: (read, records) => readAssets(read, grantSlugs(records)),
  refusals: () => [],
}

/** How many records of a kind name each slug in a field, as a name still in use counts them. */
function countedUses(records: RecordsRead<unknown, unknown>, field: string): SlugUses<number> {
  return usesOf([countsBy(storedFieldsOf(records), (fields) => [slugOf(fields[field])])])
}

/** A grant keeps to the slug format, once on its tab, and keeps its name while an asset is funded by it. */
export const GRANT_WRITES: WriteRules<Grant, CompanyBookProblem, CompanyWriteRefusal> = {
  kind: GRANT_RECORDS,
  reads: [ASSET_RECORDS],
  undoable: true,
  read: (read) => readGrants(read),
  refusals: (change, fresh) =>
    slugChangeRefusals('grant', { edits: slugEdits(change, 'grant'), untouched: untouchedSlugs(change, 'grant') }, countedUses(fresh.of(ASSET_RECORDS), 'funded_by'), true).map((refusal) =>
      packRefusal({ kind: 'grant-name', refusal }),
    ),
}

export const YEAR_END_WRITES: WriteRules<YearEndLine, CompanyBookProblem, CompanyWriteRefusal> = {
  kind: YEAR_END_RECORDS,
  reads: [CATEGORY_RECORDS],
  undoable: true,
  read: (read, records) => readYearEndLines(read, definedCategorySlugs(records.of(CATEGORY_RECORDS))),
  refusals: () => [],
}

function scenarioSlugs(records: FreshRecords): ReadonlySet<string> {
  return new Set(readScenarios(records.of(SCENARIO_RECORDS)).scenarios.map((scenario) => scenario.slug))
}

function readPlanLines(read: KindChange<PlanLine, CompanyBookProblem>['after'], records: FreshRecords) {
  return readPlan(read, definedCategorySlugs(records.of(CATEGORY_RECORDS)), scenarioSlugs(records))
}

function yearOf(field: StoredField | undefined): number | null {
  return field === undefined ? null : wholeNumberOf(field)
}

/** The reader checks each line against the categories and scenarios, then the plan guards check every year the change touches. */
export const PLAN_WRITES: WriteRules<PlanLine, CompanyBookProblem, CompanyWriteRefusal> = {
  kind: PLAN_RECORDS,
  reads: [CATEGORY_RECORDS, SCENARIO_RECORDS],
  undoable: true,
  read: readPlanLines,
  refusals: (change, fresh) => {
    const years = new Set(
      change.edits.flatMap((edit) => [edit.before, edit.after].flatMap((touched) => (touched === null ? [] : [yearOf(touched.fields.year)]))).filter((year): year is number => year !== null),
    )
    const lines = readPlanLines(change.after, fresh).facts.filter((line) => years.has(line.year))
    return planGuards(lines, readScenarios(fresh.of(SCENARIO_RECORDS)).scenarios).map((guard) => packRefusal({ kind: 'plan-guard', reason: guard.reason }))
  },
}

/** How many plan rows name each scenario. */
function planUses(fresh: FreshRecords): SlugUses<number> {
  return usesOf([
    countsBy(
      storedFieldsOf(fresh.of(PLAN_RECORDS)).filter((fields) => slugOf(fields.item) === SCENARIO_ON_PLAN),
      (fields) => [slugOf(fields.amount)],
    ),
  ])
}

/**
 * A scenario's name keeps to the slug format, is never moved onto the rows of another scenario,
 * and is kept while plan rows name it. Each scenario the change touches must then pass its guards,
 * and so must the owner pay of every plan year that names one of them.
 */
function scenarioRefusals(change: KindChange<ScenarioRow, CompanyBookProblem>, fresh: FreshRecords): CompanyWriteRefusal[] {
  const edits = slugEdits(change, 'scenario')
  const untouched = untouchedSlugs(change, 'scenario')
  const refusals = slugChangeRefusals('scenario', { edits, untouched }, planUses(fresh), false).map((refusal) => packRefusal({ kind: 'scenario-name', refusal }))
  for (const edit of edits) {
    if (edit.from !== null && edit.to !== null && edit.from !== edit.to && untouched.some((row) => row.slug === edit.to)) {
      refusals.push(packRefusal({ kind: 'already-a-scenario', scenario: edit.to }))
    }
  }
  if (refusals.length > 0) {
    return refusals
  }
  const touched = new Set(edits.flatMap((edit) => [edit.from, edit.to]).filter((slug): slug is string => slug !== null))
  const after = readScenarios(change.after).scenarios
  const stopped = after
    .filter((scenario) => touched.has(scenario.slug))
    .flatMap((scenario) => scenarioGuards(scenario).map((guard) => packRefusal({ kind: 'scenario-stopped', scenario: { slug: scenario.slug, label: scenario.label }, reason: guard.reason })))
  if (stopped.length > 0) {
    return stopped
  }
  const plan = readPlan(fresh.of(PLAN_RECORDS), definedCategorySlugs(fresh.of(CATEGORY_RECORDS)), new Set(after.map((scenario) => scenario.slug))).facts
  const years = new Set(plan.filter((line) => line.kind === 'owner-pay-scenario' && touched.has(line.scenario)).map((line) => line.year))
  return planGuards(
    plan.filter((line) => years.has(line.year)),
    after,
  ).map((guard) => packRefusal({ kind: 'plan-tab', reason: guard.reason }))
}

/** The reader checks each row, then the scenario guards check each scenario the change touches. */
export const SCENARIO_WRITES: WriteRules<ScenarioRow, CompanyBookProblem, CompanyWriteRefusal> = {
  kind: SCENARIO_RECORDS,
  reads: [PLAN_RECORDS, CATEGORY_RECORDS],
  undoable: true,
  read: (read) => {
    const { scenarios, problems } = readScenarios(read)
    return { facts: scenarios.flatMap((scenario) => scenario.components), problems }
  },
  refusals: scenarioRefusals,
}

/** An employee keeps to the slug format, is on its tab once, and keeps the name travel orders give as their traveller. */
export const EMPLOYEE_WRITES: WriteRules<Employee, CompanyBookProblem, CompanyWriteRefusal> = {
  kind: EMPLOYEE_RECORDS,
  reads: [TRIP_RECORDS],
  undoable: true,
  read: (read) => readEmployees(read),
  refusals: (change, fresh) =>
    slugChangeRefusals('employee', { edits: slugEdits(change, 'employee'), untouched: untouchedSlugs(change, 'employee') }, countedUses(fresh.of(TRIP_RECORDS), 'traveller'), true).map((refusal) =>
      packRefusal({ kind: 'employee-name', refusal }),
    ),
}

const TRIP_KINDS = [TRIP_RECORDS, TRIP_LEG_RECORDS, TRIP_COST_RECORDS, EMPLOYEE_RECORDS]

/** The trips the records make, against the employees they name. */
export function tripsOf(records: TripRecords, employees: ReadonlySet<string>): TripsReading {
  return readTrips(records, employees)
}

/** The trips the records make, with one kind's records as `read` gives them. */
function tripsWith<R>(kind: RecordKind<R, CompanyBookProblem>, read: RecordsRead<R, CompanyBookProblem>, records: FreshRecords): TripsReading {
  const of = <K, Q>(other: RecordKind<K, Q>): RecordsRead<K, Q> => (other.name === kind.name ? (read as RecordsRead<unknown, unknown> as RecordsRead<K, Q>) : records.of(other))
  const tripRecords: TripRecords = { trips: of(TRIP_RECORDS), legs: of(TRIP_LEG_RECORDS), costs: of(TRIP_COST_RECORDS) }
  return tripsOf(tripRecords, new Set(readEmployees(records.of(EMPLOYEE_RECORDS)).facts.map((employee) => employee.slug)))
}

/** A travel order the write removes keeps no leg or cost that names it, which goes in the same write. */
function tripsStillNamed(change: KindChange<Trip, CompanyBookProblem>, after: FreshRecords): CompanyWriteRefusal[] {
  const removed = change.edits.flatMap((edit) => (edit.before !== null && edit.after === null && edit.before.id !== null ? [{ id: edit.before.id, label: edit.before.label }] : []))
  return removed.flatMap(({ id, label }) => {
    const named = [...storedFieldsOf(after.of(TRIP_LEG_RECORDS)), ...storedFieldsOf(after.of(TRIP_COST_RECORDS))].filter((fields) => keyOfTrip(fields) === id)
    return named.length === 0 ? [] : [packRefusal({ kind: 'trip-still-named', trip: label, count: named.length })]
  })
}

function keyOfTrip(fields: StoredFields): RecordId {
  return recordIdOf(TRIP_RECORDS, textOf(fields[TRIP_FIELD]))
}

/** A link the write sets or changes holds against the ledger and the other trips' links. */
function linkRefusals(change: KindChange<Trip, CompanyBookProblem>, after: FreshRecords): CompanyWriteRefusal[] {
  const named = (edit: RecordEdit<Trip, CompanyBookProblem>, link: TripRowLink, stored: 'before' | 'after') => {
    const fields = edit[stored]?.fields
    return `${textOf(fields?.[TRIP_ROW_FIELDS[link]])} ${idsText(idsOf(fields?.[TRIP_ITEM_FIELDS[link]], ITEM_RECORDS), ITEM_RECORDS)}`
  }
  const linked = (edit: RecordEdit<Trip, CompanyBookProblem>, link: TripRowLink) => named(edit, link, 'after').trim() !== '' && named(edit, link, 'after') !== named(edit, link, 'before')
  const set = change.edits.flatMap((edit) => {
    const changed = edit.after
    return changed !== null && 'record' in changed ? TRIP_ROW_LINKS.filter((link) => linked(edit, link)).map((link) => ({ trip: changed.record, link })) : []
  })
  if (set.length === 0) return []
  const books = ledgerOfRecords({ ledger: after.of(LEDGER_RECORDS), splits: after.of(SPLIT_PART_RECORDS), items: after.of(ITEM_RECORDS) }, definedCategories(after.of(CATEGORY_RECORDS)))
  const trips = change.after.records.map((stored) => stored.record)
  return set.flatMap(({ trip, link }) => {
    const problem = tripRowProblem(trip, link, trips, books)
    return problem === null ? [] : [packRefusal({ kind: 'trip-row', trip: trip.number, problem })]
  })
}

/** A travel order is checked by the trips reader against the employees and its legs, is removed only with its legs and costs, and links only a bank row that can be its. */
export const TRIP_WRITES: WriteRules<Trip, CompanyBookProblem, CompanyWriteRefusal> = {
  kind: TRIP_RECORDS,
  reads: [...TRIP_KINDS, LEDGER_RECORDS, CATEGORY_RECORDS, SPLIT_PART_RECORDS, ITEM_RECORDS],
  undoable: true,
  read: (read, records) => tripsWith(TRIP_RECORDS, read, records).trips,
  refusals: (change, _fresh, after) => [...tripsStillNamed(change, after), ...linkRefusals(change, after)],
}

/** A leg names a travel order that counts, and the legs of a trip by private car fit its odometer. */
export const TRIP_LEG_WRITES: WriteRules<TripLeg, CompanyBookProblem, CompanyWriteRefusal> = {
  kind: TRIP_LEG_RECORDS,
  reads: TRIP_KINDS,
  undoable: true,
  read: (read, records) => tripsWith(TRIP_LEG_RECORDS, read, records).legs,
  refusals: () => [],
}

/** A cost names a travel order that counts. */
export const TRIP_COST_WRITES: WriteRules<TripCost, CompanyBookProblem, CompanyWriteRefusal> = {
  kind: TRIP_COST_RECORDS,
  reads: TRIP_KINDS,
  undoable: true,
  read: (read, records) => tripsWith(TRIP_COST_RECORDS, read, records).costs,
  refusals: () => [],
}
