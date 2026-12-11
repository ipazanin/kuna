import { watch } from 'vue'
import { useToast } from '@nuxt/ui/composables/useToast'

/**
 * Keeps the height the toasts take at the bottom of the window in `--toast-room`, which app.css adds under the page and to its
 * scroll padding. The end of any page then scrolls clear of a toast, and a control the browser scrolls into view stops above one.
 */
export function keepRoomForToasts(): () => void {
  const root = document.documentElement.style
  let list: HTMLElement | null = null
  const observer = new ResizeObserver(() => {
    const height = list?.offsetHeight ?? 0
    root.setProperty('--toast-room', list === null || height === 0 ? '0px' : `${height + parseFloat(getComputedStyle(list).bottom)}px`)
  })
  const { toasts } = useToast()
  // The toaster draws its list a tick after it mounts, so the list is looked for once a toast shows.
  const stopWatching = watch(
    () => toasts.value.length > 0,
    (shown) => {
      if (!shown || list !== null) return
      list = document.querySelector<HTMLElement>('[role="region"] > ol[data-slot="viewport"]')
      if (list !== null) observer.observe(list)
    },
    { flush: 'post' },
  )
  return () => {
    stopWatching()
    observer.disconnect()
    root.removeProperty('--toast-room')
  }
}
