// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'

import { cardHeaderGapsOnScreen } from '../scripts/support/cardHeaderGaps.mjs'

type Box = { top: number; height: number }

/**
 * jsdom lays nothing out, so each element takes the box its `data-box` names as top and height, and a text takes its parent's
 * `data-line` as the glyph box of its one line. An element without a box does not show.
 */
function layOut(): void {
  const boxOf = (element: Element): Box | null => {
    const [top, height] = (element.getAttribute('data-box') ?? '').split(',').map(Number)
    return top === undefined || height === undefined || Number.isNaN(height) ? null : { top, height }
  }
  const rect = (box: Box | null): DOMRect => {
    const { top, height } = box ?? { top: 0, height: 0 }
    const width = box === null ? 0 : 200
    return { left: 0, top, width, height, right: width, bottom: top + height, x: 0, y: top, toJSON: () => ({}) } as DOMRect
  }
  for (const element of document.body.querySelectorAll('*')) {
    const box = boxOf(element)
    element.getBoundingClientRect = () => rect(box)
    element.getClientRects = () => (box === null ? [] : [rect(box)]) as unknown as DOMRectList
  }
  Range.prototype.getClientRects = function (this: Range) {
    const line = this.startContainer.parentElement?.getAttribute('data-line')
    if (line === null || line === undefined) return [] as unknown as DOMRectList
    const [top, height] = line.split(',').map(Number)
    return [rect({ top: top ?? 0, height: height ?? 0 })] as unknown as DOMRectList
  }
}

function faults(body: string, header = '<header data-box="0,40"><h2>Accounts</h2></header>'): string[] {
  document.body.innerHTML = `<section data-app-card data-box="0,400">${header}<div data-card-body data-box="40,360">${body}</div></section>`
  layOut()
  return cardHeaderGapsOnScreen().cardHeaderGaps
}

afterEach(() => {
  document.body.innerHTML = ''
})

describe('the gap under a titled card header', () => {
  it('passes a line whose line box starts 12 px under the header', () => {
    // A 17 px glyph box in 20 px of line height starts 1.5 px under its line box, so its line box starts at 52.
    expect(faults('<p data-box="52,20" data-line="53.5,17" style="line-height: 20px">Main account</p>')).toEqual([])
  })

  it('fails a padded row whose words start 24 px under the header', () => {
    expect(faults('<ul data-box="52,44"><li data-box="52,44"><span data-box="64,20" data-line="65.5,17" style="line-height: 20px">Main account</span></li></ul>')).toEqual([
      'the card "Accounts" starts its body 24 px under its header, not 12 px',
    ])
  })

  it('takes a box that draws a top border before the words inside it', () => {
    expect(faults('<div data-box="52,80" style="border-top: 1px dashed rgb(120, 120, 120)"><p data-box="76,20" data-line="77.5,17" style="line-height: 20px">Nothing yet</p></div>')).toEqual([])
  })

  it('takes a chart as drawn, without its own text', () => {
    expect(faults('<canvas data-box="52,200"></canvas><p data-box="260,20" data-line="261.5,17" style="line-height: 20px">Legend</p>')).toEqual([])
  })

  it('skips a wrapper that draws nothing of its own', () => {
    expect(faults('<div data-box="52,60" style="background-color: rgba(0, 0, 0, 0)"><p data-box="64,20" data-line="65.5,17" style="line-height: 20px">Main account</p></div>')).toEqual([
      'the card "Accounts" starts its body 24 px under its header, not 12 px',
    ])
  })

  it('takes an empty chart by its frame, not by the line in its middle', () => {
    expect(faults('<div class="chart-body" data-box="52,200"><p data-box="140,20" data-line="141.5,17" style="line-height: 20px">No rows</p></div>')).toEqual([])
  })

  it('takes a ghost button by its label, since its box is not drawn, and an outlined one by its ring', () => {
    expect(faults('<button data-box="52,44"><span data-box="64,20" data-line="65.5,17" style="line-height: 20px">Delete</span></button>')).toEqual([
      'the card "Accounts" starts its body 24 px under its header, not 12 px',
    ])
    expect(
      faults('<button data-box="52,44" style="box-shadow: inset 0 0 0 1px rgb(120, 120, 120)"><span data-box="64,20" data-line="65.5,17" style="line-height: 20px">Delete</span></button>'),
    ).toEqual([])
  })

  it('takes a lit row by its words, since a row lights up across its padding', () => {
    expect(
      faults(
        '<ul data-box="40,44"><li data-list-row data-box="40,44" style="background-color: rgb(240, 240, 240)"><span data-box="52,20" data-line="53.5,17" style="line-height: 20px">Main account</span></li></ul>',
      ),
    ).toEqual([])
  })

  it('leaves out a bar held to the window above the header', () => {
    expect(faults('<div data-box="-400,48" style="background-color: rgb(240, 240, 240)">2 picked</div><p data-box="52,20" data-line="53.5,17" style="line-height: 20px">Groceries</p>')).toEqual([])
  })

  it('leaves out a row scrolled up out of a box that scrolls inside the card', () => {
    expect(
      faults(
        '<div data-box="52,300" style="overflow-y: auto"><div data-box="44,20" style="background-color: rgb(240, 240, 240)">Bank fees</div><p data-box="52,20" data-line="53.5,17" style="line-height: 20px">Groceries</p></div>',
      ),
    ).toEqual([])
  })

  it('skips a card whose header sticks over its body scrolled under it', () => {
    document.body.innerHTML =
      '<section data-app-card data-box="0,400"><header data-box="0,40"><h2>Categories</h2></header><div data-card-body data-box="-500,900"><p data-box="-400,20" data-line="-398.5,17" style="line-height: 20px">Groceries</p></div></section>'
    layOut()
    expect(cardHeaderGapsOnScreen().cardHeaderGaps).toEqual([])
  })

  it("skips a screen reader's one-pixel text", () => {
    expect(faults('<span data-box="40,1" data-line="40,1">Hidden</span><p data-box="52,20" data-line="53.5,17" style="line-height: 20px">Shown</p>')).toEqual([])
  })

  it('skips a collapsed card and a card without a body that shows', () => {
    document.body.innerHTML =
      '<section data-app-card data-collapsed="true" data-box="0,40"><header data-box="0,40"><h2>Folded</h2></header><div data-card-body><p>Row</p></div></section>' +
      '<section data-app-card data-box="0,400"><header data-box="0,40"><h2>Empty</h2></header><div data-card-body data-box="40,0"></div></section>'
    layOut()
    expect(cardHeaderGapsOnScreen().cardHeaderGaps).toEqual([])
  })

  it('names a card with a header slot and no title by its header', () => {
    expect(faults('<p data-box="70,20" data-line="71.5,17" style="line-height: 20px">Row</p>', '<header data-box="0,40"><div>Filters</div></header>')).toEqual([
      'the card "Filters" starts its body 30 px under its header, not 12 px',
    ])
  })
})
