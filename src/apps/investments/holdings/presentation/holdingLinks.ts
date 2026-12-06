import type { LocationQuery, RouteLocationRaw } from 'vue-router'

import type { HoldingFigures } from '../domain/holding'
import type { PortfolioFigures } from '../domain/portfolioFigures'
import type { InstrumentFocus } from './instrumentForm'
import { PICKED_FOR } from '../../transactions/presentation/heldTransaction'
import type { PickedField } from '../../transactions/presentation/heldTransaction'
import type { Instrument } from '../../workbook/domain/instrument'
import { INSTRUMENT_RECORDS } from '../../workbook/domain/investmentKinds'
import { keyOfRecordId, recordIdOf } from '../../../../shared/storage/domain/recordId'

export const HOLDINGS_ROUTE = '/investments/holdings'
export const HOLDING_ROUTE = '/investments/holding'
/** The page that adds a holding, as a benchmark with `?benchmark=1` or for a transaction's field with `?for=`. */
export const HOLDING_NEW_ROUTE = '/investments/holding/new'
/** The page that edits the holding its bare UUID names in `?instrument=`, opened at a field with `?field=` and searching with `?search=`. */
export const HOLDING_EDIT_ROUTE = '/investments/holding/edit'

const FOCUSES: readonly InstrumentFocus[] = ['typed-facts-only', 'search']

/** A holding's page as a path with its query, which names the instrument by its bare UUID in `?instrument=`, so a sync step's link takes it too. */
export function holdingLink(instrument: Pick<Instrument, 'id'>): string {
  return `${HOLDING_ROUTE}?instrument=${keyOfRecordId(INSTRUMENT_RECORDS, instrument.id)}`
}

/** The page that adds a holding: the benchmark Performance compares with, or one picked into a transaction's field on the way back. */
export function newHoldingLink(adding: { readonly benchmark?: boolean; readonly pick?: PickedField } = {}): RouteLocationRaw {
  return { path: HOLDING_NEW_ROUTE, query: { ...(adding.benchmark === true ? { benchmark: '1' } : {}), ...(adding.pick === undefined ? {} : { [PICKED_FOR]: adding.pick }) } }
}

/** Whether the add page adds the benchmark. */
export function addsBenchmark(query: LocationQuery): boolean {
  return query.benchmark === '1'
}

/** The page that edits a holding, opened at a field for a Change about it, and searching the price sources for a text, such as its ISIN. */
export function editHoldingLink(instrument: Pick<Instrument, 'id'>, focus?: InstrumentFocus, search?: string): RouteLocationRaw {
  return {
    path: HOLDING_EDIT_ROUTE,
    query: { instrument: keyOfRecordId(INSTRUMENT_RECORDS, instrument.id), ...(focus === undefined ? {} : { field: focus }), ...(search === undefined ? {} : { search }) },
  }
}

/** The holding's edit page, searching the price sources for its ISIN or else its name. */
export function findListingLink(instrument: Pick<Instrument, 'id' | 'isin' | 'name'>): RouteLocationRaw {
  return editHoldingLink(instrument, 'search', instrument.isin ?? instrument.name)
}

/** The field the edit page's `?field=` opens at, if any. */
export function holdingFocusOf(query: LocationQuery): InstrumentFocus | undefined {
  return FOCUSES.find((focus) => focus === query.field)
}

/** The text the edit page's `?search=` asks the price sources for, if any. */
export function holdingSearchOf(query: LocationQuery): string | undefined {
  return typeof query.search === 'string' && query.search !== '' ? query.search : undefined
}

/** The holding the page's `?instrument=` names, or null when the file has no instrument by that id. */
export function holdingNamed(figures: PortfolioFigures, key: unknown): HoldingFigures | null {
  return typeof key === 'string' ? (figures.holdings.find((holding) => holding.instrument.id === recordIdOf(INSTRUMENT_RECORDS, key)) ?? null) : null
}

/** The instrument the edit page's `?instrument=` names, or null when the file has none by that id. */
export function instrumentNamed(instruments: readonly Instrument[], key: unknown): Instrument | null {
  return typeof key === 'string' && key !== '' ? (instruments.find((instrument) => instrument.id === recordIdOf(INSTRUMENT_RECORDS, key)) ?? null) : null
}
