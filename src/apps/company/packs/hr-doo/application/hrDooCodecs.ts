import type { RecordCodec } from '../../../../../shared/storage/domain/recordCodec'
import type { CompanyBookProblem } from '../../../workbook/domain/companyBookProblem'
import { ASSET_CODEC } from '../domain/assets/assetsReading'
import { EMPLOYEE_CODEC } from '../domain/employees/employeesReading'
import { PLAN_CODEC } from '../domain/forecast/planReading'
import { GRANT_CODEC } from '../domain/grants/grantsReading'
import { OWNER_ADVANCE_CODEC } from '../domain/ownerAdvancesReading'
import { SCENARIO_CODEC } from '../domain/scenarios/scenariosReading'
import { tripCodecs } from '../domain/trips/tripReading'
import type { TripCodecs } from '../domain/trips/tripReading'
import { words } from '../domain/words'
import { YEAR_END_CODEC } from '../domain/yearEnd/yearEndReading'

/** How the three trip kinds are stored, a travel order, a leg or a cost that names nothing labelled in the app's language. */
export const TRIP_CODECS: TripCodecs = tripCodecs(words.tripReading)

/** How each of the pack's kinds is stored. */
export const HR_DOO_CODECS = [
  OWNER_ADVANCE_CODEC,
  ASSET_CODEC,
  GRANT_CODEC,
  YEAR_END_CODEC,
  PLAN_CODEC,
  SCENARIO_CODEC,
  EMPLOYEE_CODEC,
  TRIP_CODECS.trip,
  TRIP_CODECS.leg,
  TRIP_CODECS.cost,
] as readonly RecordCodec<unknown, CompanyBookProblem>[]
