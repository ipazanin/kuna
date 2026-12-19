import { onScopeDispose, readonly, ref, watch } from 'vue'
import type { Ref } from 'vue'

/** Tailwind's `sm` breakpoint. Below it is the phone layout, with its top app bar, drawer, sheets and cards. */
export const PHONE_BELOW = 640

/** Below this width the phone top bar's sync beside an export shows its icon alone, so the screen's name keeps its room. */
export const TOP_BAR_SYNC_WORDS_FROM = 400

/** The narrowest a page ever gets. A sidebar or a docked chat shows only where it leaves the page this much. */
export const PAGE_LEAST_WIDTH = 640

const PHONE_QUERY = `(max-width: ${PHONE_BELOW - 1}px)`

/** Whether a media query matches, kept current until the calling component or scope goes away. */
export function useMediaQuery(query: string): Readonly<Ref<boolean>> {
  const list = window.matchMedia(query)
  const matches = ref(list.matches)
  const follow = (change: MediaQueryListEvent): void => {
    matches.value = change.matches
  }
  list.addEventListener('change', follow)
  onScopeDispose(() => list.removeEventListener('change', follow))
  return readonly(matches)
}

/**
 * The width the shell is laid out in: the body's, after the gutter a classic scrollbar keeps. The viewport's own width can
 * count a scrollbar that is hidden but still keeps its gutter, so it is not read here.
 */
export function windowWidthNow(): number {
  return document.body.clientWidth
}

/** The width `windowWidthNow` reads, kept current as the window or a classic scrollbar changes it, until the calling component or scope goes away. */
export function useWindowWidth(): Readonly<Ref<number>> {
  const width = ref(windowWidthNow())
  const observer = new ResizeObserver(() => {
    width.value = windowWidthNow()
  })
  observer.observe(document.body)
  onScopeDispose(() => observer.disconnect())
  return readonly(width)
}

export function usePhoneLayout(): Readonly<Ref<boolean>> {
  return useMediaQuery(PHONE_QUERY)
}

/**
 * The height from an element's place on the page down to what a phone's keyboard leaves showing, in pixels, or null where
 * the browser cannot say, while the element shows. It holds the page at its top meanwhile, since iOS Safari scrolls the page
 * to keep a focused field above its keyboard, which carries a sticky top bar out of sight. `dvh` does not follow the
 * keyboard, and `interactive-widget` would change every screen. Where the page stays short of its top, the height still
 * ends at the keyboard. A page zoomed in by a pinch is left to pan.
 */
export function useHeightAboveKeyboardAtPageTop(element: Readonly<Ref<HTMLElement | null>>): Readonly<Ref<number | null>> {
  const height = ref<number | null>(null)
  const viewport = window.visualViewport
  if (viewport === null) return readonly(height)
  watch(
    element,
    (shown, _left, onCleanup) => {
      height.value = null
      if (shown === null) return
      const measure = (): void => {
        if (Math.abs(viewport.scale - 1) > 0.01) {
          height.value = null
          return
        }
        const top = shown.getBoundingClientRect().top + window.scrollY
        if (window.scrollY !== 0 || viewport.offsetTop !== 0) window.scrollTo(0, 0)
        height.value = window.scrollY + viewport.offsetTop + viewport.height - top
      }
      measure()
      viewport.addEventListener('resize', measure)
      viewport.addEventListener('scroll', measure)
      window.addEventListener('scroll', measure)
      onCleanup(() => {
        viewport.removeEventListener('resize', measure)
        viewport.removeEventListener('scroll', measure)
        window.removeEventListener('scroll', measure)
      })
    },
    { flush: 'post', immediate: true },
  )
  return readonly(height)
}
