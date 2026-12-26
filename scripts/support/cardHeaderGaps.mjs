/**
 * The gap under a titled card's header. `AppCard` puts 12 px between the header and the body, so the first thing the body shows
 * starts 12 px under the header, whatever it is wrapped in. A row or a wrapper that brings its own top padding doubles the gap.
 */

/** Each expanded titled card on the page now whose body starts off 12 px under its header, as sentences. */
export function cardHeaderGapsOn(page) {
  return page.evaluate(cardHeaderGapsOnScreen)
}

/** Runs in the page through `page.evaluate`, so it names nothing outside itself. */
export function cardHeaderGapsOnScreen() {
  const GAP = 12
  const TOLERANCE = 1
  // A chart's frame keeps its height whether it draws or says it is empty, so it counts as drawn, unless it shows the chart as a
  // table, whose words start where they show. A button counts only by what it draws, since a ghost button's box is not seen.
  const DRAWN_ALONE = 'canvas, svg, img, input, select, textarea, .chart-body:not(:has(.data-table))'
  const ROW_LIGHTS = "[data-list-row], .focus-inset, [data-chat-tagged='row'], tr[data-chat-tagged='row'] > *"
  const band = Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sticky-band')) || 0
  /** Whether the element shows a box of its own, which a screen reader's hidden text of one pixel does not. */
  const seen = (element) => {
    if (element.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) === false) return false
    const box = element.getBoundingClientRect()
    return box.width > 1 && box.height > 1
  }
  const paints = (colour) => colour !== '' && colour !== 'transparent' && !/(?:,\s*|\/\s*)0\)$/.test(colour)
  /** Whether the element draws an edge or a fill of its own, such as an empty list's dashed box, an outlined button's ring or a tinted note, so its box shows before its text. */
  const drawsBox = (element) => {
    if (element.matches(DRAWN_ALONE)) return true
    // A row lights up across its padding when hovered, picked or named in the chat, so its light is not where its words start.
    if (element.matches(ROW_LIGHTS)) return false
    const style = getComputedStyle(element)
    return (parseFloat(style.borderTopWidth) > 0 && style.borderTopStyle !== 'none' && paints(style.borderTopColor)) || paints(style.backgroundColor) || !['', 'none'].includes(style.boxShadow)
  }

  /**
   * Whether the element shows away from where it lays out: fixed to the window, in a heading stuck at its offset while the page
   * scrolls, or scrolled up out of a box that scrolls inside the card, such as a long table under its stuck heading row.
   */
  const heldOutOfFlow = (element, body) => {
    const top = element.getBoundingClientRect().top
    for (let at = element; at !== null && at !== body; at = at.parentElement) {
      const style = getComputedStyle(at)
      if (style.position === 'fixed') return true
      if (style.position === 'sticky' && Math.abs(at.getBoundingClientRect().top - parseFloat(style.top)) < TOLERANCE) return true
      if (at !== element && style.overflowY !== 'visible' && top < at.getBoundingClientRect().top - TOLERANCE) return true
    }
    return false
  }

  /**
   * The top of the first line or box the body shows from `from` down. A line counts from its line box, so a 14 px line in 20 px of
   * line height starts 3 px above its glyphs. What shows above `from` or is held out of its place stands outside the body's flow.
   */
  function topOfFirstThing(body, from) {
    let top = Infinity
    const lines = document.createTreeWalker(body, NodeFilter.SHOW_TEXT)
    for (let text = lines.nextNode(); text !== null; text = lines.nextNode()) {
      if (text.textContent.trim() === '' || !seen(text.parentElement)) continue
      const range = document.createRange()
      range.selectNodeContents(text)
      const lineHeight = parseFloat(getComputedStyle(text.parentElement).lineHeight)
      for (const line of range.getClientRects()) {
        if (line.width < 1 || line.height < 1) continue
        const lineTop = line.top - (Number.isNaN(lineHeight) ? 0 : (lineHeight - line.height) / 2)
        if (lineTop >= from && lineTop < top && !heldOutOfFlow(text.parentElement, body)) top = lineTop
      }
    }
    for (const element of body.querySelectorAll('*')) {
      const box = element.getBoundingClientRect()
      if (box.top >= top || box.top < from || !seen(element) || !drawsBox(element) || heldOutOfFlow(element, body)) continue
      top = box.top
    }
    return top
  }

  const found = []
  for (const body of document.querySelectorAll('[data-app-card] > [data-card-body]')) {
    const card = body.parentElement
    const header = card.querySelector(':scope > header')
    if (header === null || card.dataset.collapsed === 'true' || body.getClientRects().length === 0) continue
    const headerBottom = header.getBoundingClientRect().bottom
    // A card scrolled past its header may hold a heading that sticks under the bars, and a header that sticks itself stands over its body.
    if (headerBottom < band || body.getBoundingClientRect().top < headerBottom - TOLERANCE) continue
    const first = topOfFirstThing(body, headerBottom - TOLERANCE)
    if (first === Infinity) continue
    const gap = Math.round(first - headerBottom)
    if (Math.abs(first - headerBottom - GAP) <= TOLERANCE) continue
    const title = ((header.querySelector(':is(h1, h2, h3)') ?? header).textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 48)
    found.push(`the card "${title}" starts its body ${gap} px under its header, not ${GAP} px`)
  }
  return { cardHeaderGaps: found }
}
