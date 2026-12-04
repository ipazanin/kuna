import { onScopeDispose } from 'vue'
import type { RouteLocationRaw } from 'vue-router'

import { words } from './words'

/** How long a finger rests on a row or a cut text, without moving, before it counts as a long press. */
export const LONG_PRESS = 500

/** How far a finger may drift during a long press before it counts as a scroll. */
export const PRESS_SLACK = 10

/** One action in a row's menu: a page it opens, or a step it runs in place. */
export interface RowAction {
  readonly label: string
  readonly icon: string
  readonly to?: RouteLocationRaw
  readonly run?: () => void
  readonly testid: string
}

export function openAction(to: RouteLocationRaw): RowAction {
  return { label: words.rowMenu.open, icon: 'i-lucide-arrow-right', to, testid: 'row-menu-open' }
}

/** Edit, or the record's own words for its edit page, such as Edit details. */
export function editAction(to: RouteLocationRaw, label: string = words.rowMenu.edit): RowAction {
  return { label, icon: 'i-lucide-pencil', to, testid: 'row-menu-edit' }
}

/** Pick, which starts picking with the row picked, since the list's pick makes a selection when none is open. */
export function pickAction(pick: () => void): RowAction {
  return { label: words.rowMenu.pick, icon: 'i-lucide-list-checks', run: pick, testid: 'row-menu-pick' }
}

/** What a row's menu shows: the row's name over its actions. */
export interface RowActions {
  readonly title: string
  readonly actions: readonly RowAction[]
}

/** The listeners a row, or a table whose rows another component draws, binds so a long press or a right click opens a menu. */
export interface MenuPress {
  onPointerdown(event: PointerEvent): void
  onPointermove(event: PointerEvent): void
  onPointerup(): void
  onPointercancel(): void
  onContextmenu(event: MouseEvent): void
  onClickCapture(event: MouseEvent): void
}

/**
 * Opens a row's menu on a long press of a finger or a pen, and on a right click or the keyboard's menu key, through `open`, which
 * says whether the press landed on a row that has a menu. A press ends when the finger lifts, drifts or the browser takes it to
 * scroll, so a long press never fights a scroll. iOS Safari fires no `contextmenu` for a long press, so the press keeps its own
 * timer, and on Android the first of the timer and the browser's own `contextmenu` opens the menu once. The click a lifted finger
 * may still send after the menu opened is swallowed, so the row does not also open its page.
 */
export function useMenuPress(open: (event: Event) => boolean): MenuPress {
  let timer: ReturnType<typeof setTimeout> | undefined
  let pressedAt: { readonly x: number; readonly y: number } | null = null
  /** Whether the press that is ending opened the menu. */
  let opened = false

  function release(): void {
    clearTimeout(timer)
    pressedAt = null
  }

  onScopeDispose(release)

  return {
    onPointerdown(event) {
      release()
      opened = false
      if (event.pointerType === 'mouse' || !event.isPrimary) return
      pressedAt = { x: event.clientX, y: event.clientY }
      timer = setTimeout(() => {
        pressedAt = null
        opened = open(event)
      }, LONG_PRESS)
    },
    onPointermove(event) {
      if (pressedAt !== null && Math.hypot(event.clientX - pressedAt.x, event.clientY - pressedAt.y) > PRESS_SLACK) release()
    },
    onPointerup: release,
    onPointercancel: release,
    onContextmenu(event) {
      if (opened) {
        event.preventDefault()
        return
      }
      const pressing = pressedAt !== null
      release()
      if (!open(event)) return
      event.preventDefault()
      opened = pressing
    },
    onClickCapture(event) {
      // A click from the keyboard has no pointer behind it, so Enter on a row still opens it.
      if (!opened || event.detail === 0) return
      opened = false
      event.preventDefault()
      event.stopPropagation()
    },
  }
}
