// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'

import { disabledFadesOnScreen } from '../scripts/support/disabledFades.mjs'

/** jsdom lays nothing out, so every element gets a box and counts as shown. */
function showAll(): void {
  const rect = { left: 0, top: 0, width: 100, height: 40, right: 100, bottom: 40, x: 0, y: 0, toJSON: () => ({}) }
  for (const element of document.body.querySelectorAll('*')) element.getClientRects = () => [rect] as unknown as DOMRectList
}

function faults(html: string): string[] {
  document.body.innerHTML = html
  showAll()
  return disabledFadesOnScreen().disabledOffFade
}

afterEach(() => {
  document.body.innerHTML = ''
})

describe('a disabled button', () => {
  it('fails at full colour', () => {
    expect(faults('<button disabled>Save</button>')).toEqual(['the disabled control "Save" shows at 100% colour, so it looks pressable'])
  })

  it('fails when it fades only to 0.9', () => {
    expect(faults('<button disabled style="opacity: 0.9">Save</button>')).toEqual(['the disabled control "Save" shows at 90% colour, so it looks pressable'])
  })

  it("fails at Nuxt UI's own 0.75 fade, as a tab or menu item would show", () => {
    expect(faults('<a aria-disabled="true" style="opacity: 0.75">Payments</a>')).toEqual(['the disabled control "Payments" shows at 75% colour, so it looks pressable'])
  })

  it('passes at half and at 0.55', () => {
    expect(faults('<button disabled style="opacity: 0.5">Save</button><button disabled style="opacity: 0.55">Delete</button>')).toEqual([])
  })

  it('passes fainter than half inside a faded group', () => {
    expect(faults('<div style="opacity: 0.5"><button disabled style="opacity: 0.5">Save</button></div>')).toEqual([])
  })

  it('counts the fade of the group it sits in', () => {
    expect(faults('<div style="opacity: 0.8"><button disabled style="opacity: 0.8">Save</button></div>')).toEqual(['the disabled control "Save" shows at 64% colour, so it looks pressable'])
  })

  it('passes at full colour while its spinner says it is busy', () => {
    expect(faults('<button disabled><span class="animate-spin"></span>Save</button>')).toEqual([])
  })
})

describe('a disabled field', () => {
  it('passes at half', () => {
    expect(faults('<input disabled aria-label="Amount" style="opacity: 0.5">')).toEqual([])
  })

  it('fails at a quarter fade and when too faint to read', () => {
    expect(faults('<input disabled aria-label="Amount" style="opacity: 0.75"><input disabled aria-label="Note" style="opacity: 0.25">')).toEqual([
      'the disabled field "Amount" does not fade by half, so it looks editable or too faint to read',
      'the disabled field "Note" does not fade by half, so it looks editable or too faint to read',
    ])
  })
})
