/**
 * Text that runs under a field's trailing control, such as a year under the calendar button of a DayField. It measures the
 * field's text with `Range.getClientRects`, since a field's box says nothing about text that spills into its padding.
 */

/** Each field on the page whose text reaches its trailing control, as a sentence. */
export function textBesideTrailingIconsOn(page) {
  return page.evaluate(textBesideTrailingIconsOnScreen)
}

/** Runs in the page through `page.evaluate`, so it names nothing outside itself. */
export function textBesideTrailingIconsOnScreen() {
  const shown = (element) => element.getClientRects().length > 0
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
      for (const rect of range.getClientRects()) {
        const sharesLine = rect.top < controlBox.bottom && rect.bottom > controlBox.top
        if (sharesLine && rect.width > 0 && rect.right > reach) {
          reach = rect.right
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
