import { describe, expect, it } from 'vitest'

import { WHOLE_UP_TO, renderedIndexes } from '../src/shared/ui/virtualRows'

function range(count: number, startIndex: number, endIndex: number) {
  return { count, startIndex, endIndex, overscan: 2 }
}

describe('renderedIndexes', () => {
  it('renders every item of a short list, wherever the window is', () => {
    expect(renderedIndexes(range(WHOLE_UP_TO, 40, 45), null)).toHaveLength(WHOLE_UP_TO)
  })

  it('renders the items in the window of a long list with a few beyond each edge', () => {
    expect(renderedIndexes(range(1000, 500, 505), null)).toEqual([498, 499, 500, 501, 502, 503, 504, 505, 506, 507])
  })

  it('stretches the items rendered to reach the focused one, so it stays in the page', () => {
    expect(renderedIndexes(range(1000, 500, 502), 495)).toEqual([495, 496, 497, 498, 499, 500, 501, 502, 503, 504])
    expect(renderedIndexes(range(1000, 500, 502), 506)).toEqual([498, 499, 500, 501, 502, 503, 504, 505, 506])
  })

  it('forgets a focused item the list no longer holds', () => {
    expect(renderedIndexes(range(200, 0, 1), 500)).toEqual([0, 1, 2, 3])
  })

  it('keeps the heading of the group the window starts in, so a sticky heading stays through its whole group', () => {
    const headingOf = (index: number) => (index < 400 ? 0 : 400)
    expect(renderedIndexes(range(1000, 500, 502), null, headingOf)).toEqual([400, 498, 499, 500, 501, 502, 503, 504])
    expect(renderedIndexes(range(1000, 401, 403), null, headingOf)).toEqual([399, 400, 401, 402, 403, 404, 405])
    expect(renderedIndexes(range(1000, 500, 502), 495, headingOf)).toEqual([400, 495, 496, 497, 498, 499, 500, 501, 502, 503, 504])
  })
})
