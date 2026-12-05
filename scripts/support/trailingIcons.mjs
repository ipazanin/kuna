/**
 * Text that runs under a field's trailing control, such as a year under the calendar button of a DayField. It measures the
 * field's text with `Range.getClientRects`, since a field's box says nothing about text that spills into its padding. Text cut
 * short by a box that clips it, such as a select's truncated value, counts only up to that box's edge.
 */

/** Each field on the page whose text reaches its trailing control, as a sentence. */
export function textBesideTrailingIconsOn(page) {
  return page.evaluate(textBesideTrailingIconsOnScreen)
}

/** Runs in the page through `page.evaluate`, so it names nothing outside itself. */
export function textBesideTrailingIconsOnScreen() {
  const shown = (element) => element.getClientRects().length > 0
  const clipEdge = (node, field, trailing) => {
    let edge = Infinity
    for (let box = node.parentElement; box !== null && box !== field; box = box.parentElement) {
      if (box.contains(trailing) || getComputedStyle(box).overflowX === 'visible') continue
      edge = Math.min(edge, box.getBoundingClientRect().right)
    }
    return edge
  }
  const found = []
  for (const trailing of document.querySelectorAll('[data-slot="trailing"]')) {
    const field = trailing.parentElement
    const control = [...trailing.children].find(shown)
    if (field === null || control === undefined) continue
    const controlBox = control.getBoundingClientRect()
    const walker = document.createTreeWalker(field, NodeFilter.SHOW_TEXT)
    let reach = -Infinity
    let reached = ''
    for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
      const text = node.textContent.trim()
      if (text === '' || trailing.contains(node)) continue
      const range = document.createRange()
      range.selectNodeContents(node)
      const edge = clipEdge(node, field, trailing)
      for (const rect of range.getClientRects()) {
        const sharesLine = rect.top < controlBox.bottom && rect.bottom > controlBox.top
        const right = Math.min(rect.right, edge)
        if (sharesLine && rect.width > 0 && right > reach) {
          reach = right
          reached = text
        }
      }
    }
    if (reach > controlBox.left + 0.5) {
      found.push(`a field shows "${reached}" ${Math.round(reach - controlBox.left)} px under its trailing control`)
    }
  }
  return found
}
