import { computed, ref, shallowRef, watch } from 'vue'
import type { ComputedRef } from 'vue'
import type { RouteLocationRaw, Router } from 'vue-router'
import { useRouter } from 'vue-router'

import type { DetailsState } from './DetailsPage.vue'

/** The record a details page shows, and how the page leaves once its dialog deleted the record. */
export interface HeldRecord<Shown> {
  readonly record: ComputedRef<Shown | null>
  /** Leaves through `leaveDetailsPage`, still showing the record until the screen it goes to replaces the page. */
  readonly leave: (list: RouteLocationRaw) => void
}

/**
 * The record a details page shows: the one its address names, or the last one it showed while `holding` is true, such as while
 * its edit dialog is open, and while the page leaves after a delete. A delete from that dialog then shows no not-found state
 * between the write and the leave.
 */
export function useHeldRecord<Shown>(named: () => Shown | null, holding: () => boolean): HeldRecord<Shown> {
  const router = useRouter()
  const last = shallowRef<Shown | null>(null)
  const leaving = ref(false)
  watch(
    named,
    (now) => {
      if (now !== null) last.value = now
    },
    { immediate: true },
  )
  return {
    record: computed(() => named() ?? (holding() || leaving.value ? last.value : null)),
    leave: (list) => {
      leaving.value = true
      leaveDetailsPage(router, list)
    },
  }
}

/**
 * Leaves a details page whose record was just deleted: back to the screen the person came from, or to the record's list when
 * the page was opened from outside Kuna. The delete's toast stays, so its Undo brings the record back on that screen.
 */
export function leaveDetailsPage(router: Router, list: RouteLocationRaw): void {
  if (typeof window.history.state?.back === 'string') router.back()
  else void router.replace(list)
}

/** The books a details page reads, as an app's store holds them. */
export interface BooksRead {
  readonly workbook: object | null
  readonly status: string
}

/** What a details page shows: a skeleton while the books open, only the way back when they failed, and the record or its not-found state once they are read. */
export function detailsStateOf(books: BooksRead, found: boolean): DetailsState {
  if (books.workbook === null) return books.status === 'error' ? 'failed' : 'opening'
  return found ? 'found' : 'missing'
}
