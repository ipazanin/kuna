import { effectScope, ref, shallowRef, watch } from 'vue'
import type { Ref } from 'vue'
import { useRoute } from 'vue-router'

import { heldForBooks } from '../../../../shared/recipes/presentation/heldFileLifecycle'
import type { ReportReview } from './reportReview'
import { useWorkbookImport } from './useWorkbookImport'
import type { WorkbookImport } from './useWorkbookImport'
import type { ImportStep } from './words'
import type { AskedRowStart } from '../../mail/domain/askedRowStart'
import { useInvestmentsBooks } from '../../workbook/application/investmentsStore'

/** The places that open the import: the Overview's Import, the review of a mailed report, and a report uploaded on Settings. */
export type ImportHost = 'workbook' | 'mail-review' | 'mail-upload'

/** A row of IBKR's report the import asks about, booked as a new record on the transaction's add page. */
export interface Booking {
  /** The key the new record keeps, so the row's question goes once it is saved. */
  readonly importKey: string
  /** The row as the report writes it, which the add page shows above the form it filled. */
  readonly row: string
  readonly start: AskedRowStart
}

/** An import left open on its screen while Book adds a record for one of its rows. */
export interface WaitingImport {
  /** The address of the screen the import is open on, which the add page goes back to. */
  readonly page: string
  readonly host: ImportHost
  readonly step: ImportStep
  readonly report: ReportReview | null
  readonly booking: Booking
}

/**
 * The one import of a workbook or a report running in this page, with the file read, the answers and the lookups it made, held in page
 * memory. It lives outside any screen, so a trip to the transaction's add page and back keeps it, and a reload drops it.
 */
let running: WorkbookImport | null = null
/** Reactive, so the add page booking its row sees it go when other books come on screen. */
const waiting = shallowRef<WaitingImport | null>(null)

const holdFor = heldForBooks(() => {
  waiting.value = null
  running?.forget()
})

/** The running import, which follows the books on screen: other books drop what it held, so their import never opens against these. */
export function heldWorkbookImport(): WorkbookImport {
  running ??=
    effectScope(true).run(() => {
      const store = useInvestmentsBooks()
      watch(() => JSON.stringify(store.state.choice), holdFor, { immediate: true })
      return useWorkbookImport()
    }) ?? null
  if (running === null) throw new Error('The workbook import could not start.')
  return running
}

/** Leaves the import open on its screen while Book adds the row's record. */
export function waitWhileBooking(paused: WaitingImport): void {
  waiting.value = paused
}

/** The import waiting for the add page to book its row by this key, with the row and the screen to go back to. */
export function importBooking(importKey: string | null): WaitingImport | null {
  const held = waiting.value
  return held !== null && held.booking.importKey === importKey ? held : null
}

/** The import waiting on this screen of this host, left in page memory. */
export function importWaitingOn(page: string, host: ImportHost): WaitingImport | null {
  const held = waiting.value
  return held !== null && held.page === page && held.host === host ? held : null
}

/** Whether the import of this host shows on this screen: closed, or open from the start when it waits here for a booking. */
export function useImportOpen(host: ImportHost): Ref<boolean> {
  const route = useRoute()
  return ref(importWaitingOn(route.fullPath, host) !== null)
}

/** The import waiting on this screen of this host, taken out of page memory as its dialog opens again. */
export function resumeImport(page: string, host: ImportHost): WaitingImport | null {
  const resumed = importWaitingOn(page, host)
  if (resumed !== null) waiting.value = null
  return resumed
}
