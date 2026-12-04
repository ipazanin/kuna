import { effectScope } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { LONG_PRESS, PRESS_SLACK, useMenuPress } from '../src/shared/ui/rowMenu'
import type { MenuPress } from '../src/shared/ui/rowMenu'

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

function pressed(pointerType: 'mouse' | 'touch' | 'pen', at = { x: 0, y: 0 }, isPrimary = true): PointerEvent {
  return { pointerType, clientX: at.x, clientY: at.y, isPrimary } as PointerEvent
}

function mouseEvent(detail = 1) {
  return { detail, preventDefault: vi.fn(), stopPropagation: vi.fn() }
}

function tracked(lands = true): { press: MenuPress; open: ReturnType<typeof vi.fn>; stop: () => void } {
  const open = vi.fn(() => lands)
  const scope = effectScope()
  const press = scope.run(() => useMenuPress(open))!
  return { press, open, stop: () => scope.stop() }
}

describe('a long press or a right click on a row', () => {
  it('opens the menu once a finger rests for a long press, and not before', () => {
    const { press, open } = tracked()

    press.onPointerdown(pressed('touch'))
    vi.advanceTimersByTime(LONG_PRESS - 1)
    expect(open).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)

    expect(open).toHaveBeenCalledTimes(1)
  })

  it('opens nothing for a finger lifted, drifted or taken by a scroll first', () => {
    const { press, open } = tracked()

    press.onPointerdown(pressed('touch'))
    press.onPointerup()
    press.onPointerdown(pressed('touch'))
    press.onPointermove(pressed('touch', { x: 0, y: PRESS_SLACK + 1 }))
    press.onPointerdown(pressed('pen'))
    press.onPointercancel()
    vi.advanceTimersByTime(LONG_PRESS * 2)

    expect(open).not.toHaveBeenCalled()
  })

  it('keeps a press whose finger trembles within the slack', () => {
    const { press, open } = tracked()

    press.onPointerdown(pressed('touch'))
    press.onPointermove(pressed('touch', { x: PRESS_SLACK - 2, y: 0 }))
    vi.advanceTimersByTime(LONG_PRESS)

    expect(open).toHaveBeenCalledTimes(1)
  })

  it('leaves a held mouse button and a second finger alone', () => {
    const { press, open } = tracked()

    press.onPointerdown(pressed('mouse'))
    vi.advanceTimersByTime(LONG_PRESS)
    press.onPointerdown(pressed('touch', { x: 0, y: 0 }, false))
    vi.advanceTimersByTime(LONG_PRESS)

    expect(open).not.toHaveBeenCalled()
  })

  it("opens on a right click in place of the browser's menu", () => {
    const { press, open } = tracked()
    const click = mouseEvent()

    press.onPointerdown(pressed('mouse'))
    press.onContextmenu(click as unknown as MouseEvent)

    expect(open).toHaveBeenCalledTimes(1)
    expect(click.preventDefault).toHaveBeenCalled()
  })

  it("leaves the browser's menu where the press lands on no row with a menu", () => {
    const { press } = tracked(false)
    const click = mouseEvent()

    press.onContextmenu(click as unknown as MouseEvent)

    expect(click.preventDefault).not.toHaveBeenCalled()
  })

  it("opens once when Android's own menu event follows the timer, and once when it comes first", () => {
    const late = tracked()
    late.press.onPointerdown(pressed('touch'))
    vi.advanceTimersByTime(LONG_PRESS)
    const after = mouseEvent()
    late.press.onContextmenu(after as unknown as MouseEvent)

    const early = tracked()
    early.press.onPointerdown(pressed('touch'))
    early.press.onContextmenu(mouseEvent() as unknown as MouseEvent)
    vi.advanceTimersByTime(LONG_PRESS)

    expect(late.open).toHaveBeenCalledTimes(1)
    expect(after.preventDefault).toHaveBeenCalled()
    expect(early.open).toHaveBeenCalledTimes(1)
  })

  it("swallows the click a lifted finger sends after the menu opened, so the row's page stays shut", () => {
    const { press } = tracked()
    press.onPointerdown(pressed('touch'))
    vi.advanceTimersByTime(LONG_PRESS)
    press.onPointerup()
    const lifted = mouseEvent()
    const next = mouseEvent()

    press.onClickCapture(lifted as unknown as MouseEvent)
    press.onClickCapture(next as unknown as MouseEvent)

    expect(lifted.stopPropagation).toHaveBeenCalled()
    expect(next.stopPropagation).not.toHaveBeenCalled()
  })

  it('lets a click from the keyboard through after a right click opened the menu', () => {
    const { press } = tracked()
    press.onContextmenu(mouseEvent() as unknown as MouseEvent)
    const enter = mouseEvent(0)

    press.onClickCapture(enter as unknown as MouseEvent)

    expect(enter.stopPropagation).not.toHaveBeenCalled()
  })

  it('drops a waiting press when its row goes away', () => {
    const { press, open, stop } = tracked()

    press.onPointerdown(pressed('touch'))
    stop()
    vi.advanceTimersByTime(LONG_PRESS)

    expect(open).not.toHaveBeenCalled()
  })
})
