/**
 * How wide a screen's cards are against what they hold. A tab's lone card of words and fields keeps to 42rem, straight in its
 * panel or in one wrapper with no box of its own, as `PageTabs` sets it. From a 1024 px window a card of figures alone in its
 * row spans the page, so a list or a table is never held to a narrow column beside an empty half.
 */

/** Each card that breaks either rule on the page now, as sentences by rule. */
export function cardWidthsOn(page) {
  return page.evaluate(cardWidthsOnScreen)
}

/** Runs in the page through `page.evaluate`, so it names nothing outside itself. */
export function cardWidthsOnScreen() {
  const shown = (element) => element.getClientRects().length > 0
  const shownChildren = (parent) => [...parent.children].filter(shown)
  const titleOf = (card) => (card.querySelector(':scope > header :is(h1, h2, h3)')?.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 48)
  /**
   * What makes a card one of figures rather than of words and fields, as `PageTabs` reads it: a table, a chart, a ListRow or an
   * empty list's line. A step of a set-up, which carries `data-step`, is words and fields whatever rows it lists.
   */
  const holdsFigures = (card) => !card.matches('[data-step]') && card.querySelector('table, canvas, [data-list-row], [data-empty-state]') !== null

  /** The one card a tab shows, straight in its panel or in one wrapper with no box of its own, or null. */
  function loneCardOf(panel) {
    const [only, ...rest] = shownChildren(panel)
    if (only === undefined || rest.length > 0) return null
    if (only.matches('[data-app-card]')) return only
    const style = getComputedStyle(only)
    const boxed =
      ['Top', 'Right', 'Bottom', 'Left'].some((side) => parseFloat(style[`border${side}Width`]) > 0 || parseFloat(style[`padding${side}`]) > 0) ||
      !['', 'transparent', 'rgba(0, 0, 0, 0)'].includes(style.backgroundColor) ||
      !['', 'none'].includes(style.boxShadow)
    if (boxed) return null
    const [inner, ...others] = shownChildren(only)
    return inner?.matches('[data-app-card]') && others.length === 0 ? inner : null
  }

  function wideLoneCards() {
    const measure = 42 * parseFloat(getComputedStyle(document.documentElement).fontSize)
    const found = []
    for (const panel of document.querySelectorAll('[role="tabpanel"]')) {
      const card = loneCardOf(panel)
      if (card === null || holdsFigures(card)) continue
      const width = card.getBoundingClientRect().width
      if (width > measure + 1) found.push(`"${titleOf(card)}", the one card of its tab, is ${Math.round(width)} px wide, past the 42rem measure`)
    }
    return found
  }

  /** Cards in a dashboard grid answer to the grid's own check instead, and the gallery is left out. */
  function narrowFigureCards() {
    if (window.innerWidth < 1024 || location.hash.startsWith('#/gallery')) return []
    const header = document.querySelector('main [data-testid="screen-title"]')?.closest('header')
    if (header === null || header === undefined || header.closest('[data-app-card]') !== null || !shown(header)) return []
    const pageWidth = header.getBoundingClientRect().width
    const cards = [...header.parentElement.querySelectorAll('[data-app-card]')].filter((card) => shown(card) && card.parentElement.closest('[data-app-card], [role="dialog"]') === null)
    const found = []
    for (const card of cards) {
      if (card.closest('[data-layout]') !== null || !holdsFigures(card)) continue
      const placed = card.getBoundingClientRect()
      const sharesRow = cards.some((other) => {
        const beside = other.getBoundingClientRect()
        return other !== card && beside.top < placed.bottom - 1 && beside.bottom > placed.top + 1
      })
      if (sharesRow || pageWidth - placed.width <= 16) continue
      const name = titleOf(card) || card.dataset.testid || ''
      found.push(`"${name}", a card of figures alone in its row, is ${Math.round(placed.width)} px wide on a page ${Math.round(pageWidth)} px wide`)
    }
    return found
  }

  return { wideLoneCards: wideLoneCards(), narrowFigureCards: narrowFigureCards() }
}
