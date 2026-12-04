import type { RouteLocationRaw } from 'vue-router'

import type { RecordId } from '../../../../../../shared/storage/domain/recordId'
import { keyOfRecordId } from '../../../../../../shared/storage/domain/recordId'
import { TRIP_RECORDS } from '../../domain/hrDooKinds'
import type { TripFile } from '../../domain/trips/tripReading'

export const TRIPS_ROUTE = '/company/trips'

/** One travel order, named by the trip's bare id in `?trip=`. */
export const COMPANY_TRIP_ROUTE = '/company/trip'

/** The page that adds a travel order. */
export const COMPANY_TRIP_NEW_ROUTE = '/company/trip/new'

/** The page that edits the order of the travel order `?trip=` names. */
export const COMPANY_TRIP_EDIT_ROUTE = '/company/trip/edit'

/** The page that edits the settlement of the travel order `?trip=` names. */
export const COMPANY_TRIP_SETTLEMENT_ROUTE = '/company/trip/settlement'

/** The tab of a trip's page that holds its settlement. Its order is the first tab, which stays out of the address. */
export const SETTLEMENT_TAB = 'settlement'

/** A travel order's page, on its order or on its settlement. */
export function tripLink(trip: RecordId, tab: 'order' | typeof SETTLEMENT_TAB = 'order'): RouteLocationRaw {
  const key = keyOfRecordId(TRIP_RECORDS, trip)
  return { path: COMPANY_TRIP_ROUTE, query: tab === 'order' ? { trip: key } : { trip: key, tab } }
}

/** The page that adds a travel order. */
export function newTripLink(): RouteLocationRaw {
  return { path: COMPANY_TRIP_NEW_ROUTE }
}

/** The page that edits a travel order's order. */
export function editTripLink(trip: RecordId): RouteLocationRaw {
  return { path: COMPANY_TRIP_EDIT_ROUTE, query: { trip: keyOfRecordId(TRIP_RECORDS, trip) } }
}

/** The page that edits a travel order's settlement. */
export function settleTripLink(trip: RecordId): RouteLocationRaw {
  return { path: COMPANY_TRIP_SETTLEMENT_ROUTE, query: { trip: keyOfRecordId(TRIP_RECORDS, trip) } }
}

/** The travel order a page's `?trip=` names, or null when it names none the books hold. */
export function tripFileNamed(files: readonly TripFile[], key: unknown): TripFile | null {
  if (typeof key !== 'string' || key === '') return null
  return files.find((candidate) => keyOfRecordId(TRIP_RECORDS, candidate.trip.id) === key) ?? null
}
