// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'

import { textBesideTrailingIconsOnScreen } from '../scripts/support/trailingIcons.mjs'

function box(left: number, right: number): DOMRect {
  return { left, right, top: 0, bottom: 30, width: right - left, height: 30, x: left, y: 0, toJSON: () => ({}) } as DOMRect
}

/** jsdom lays nothing out, so the year's text and the button each get a box. A button left without one counts as hidden. */
function field(yearRight: number, buttonLeft: number): void {
  document.body.innerHTML = '<div data-slot="base"><span data-slot="segment">2026</span><span data-slot="trailing"><button>c</button></span></div>'
  const button = document.querySelector('button') as HTMLElement
  button.getBoundingClientRect = () => box(buttonLeft, buttonLeft + 44)
  button.getClientRects = () => [box(buttonLeft, buttonLeft + 44)] as unknown as DOMRectList
  Range.prototype.getClientRects = () => [box(yearRight - 30, yearRight)] as unknown as DOMRectList
}

/** A select whose value is cut short by a span that clips it at clipRight, while the text itself runs on to textRight. */
function truncatedSelect(textRight: number, clipRight: number, buttonLeft: number): void {
  document.body.innerHTML = '<div data-slot="base"><span data-slot="value" style="overflow-x: hidden">United States (US)</span><span data-slot="trailing"><button>c</button></span></div>'
  const value = document.querySelector('[data-slot="value"]') as HTMLElement
  value.getBoundingClientRect = () => box(16, clipRight)
  const button = document.querySelector('button') as HTMLElement
  button.getBoundingClientRect = () => box(buttonLeft, buttonLeft + 44)
  button.getClientRects = () => [box(buttonLeft, buttonLeft + 44)] as unknown as DOMRectList
  Range.prototype.getClientRects = () => [box(16, textRight)] as unknown as DOMRectList
}

afterEach(() => {
  document.body.innerHTML = ''
})

describe('text beside a field trailing control', () => {
  it('fails when the year runs under the button', () => {
    field(156, 151)

    expect(textBesideTrailingIconsOnScreen()).toEqual(['a field shows "2026" 5 px under its trailing control'])
  })

  it('passes while the year stops short of the button', () => {
    field(149, 151)

    expect(textBesideTrailingIconsOnScreen()).toEqual([])
  })

  it('passes a truncated value whose clipping box stops short of the button', () => {
    truncatedSelect(209, 120, 151)

    expect(textBesideTrailingIconsOnScreen()).toEqual([])
  })

  it('fails a truncated value whose clipping box itself reaches under the button', () => {
    truncatedSelect(209, 160, 151)

    expect(textBesideTrailingIconsOnScreen()).toEqual(['a field shows "United States (US)" 9 px under its trailing control'])
  })
})
