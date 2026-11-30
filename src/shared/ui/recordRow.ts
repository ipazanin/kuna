/** What a click on a row presses itself rather than the row, such as a button, a field or a cell's own link. */
const CONTROLS =
  'a, button, input, select, textarea, label, summary, [contenteditable], [role="button"], [role="checkbox"], [role="combobox"], [role="link"], [role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"], [role="option"], [role="radio"], [role="slider"], [role="spinbutton"], [role="switch"], [role="tab"], [role="textbox"]'

/**
 * Whether a click on a row that stands for a record opens the record: a plain left click that lands on no control inside the
 * row and ends no text selection. A modified click is left to the browser, such as Ctrl and a click on the row's link.
 */
export function clickOpensRecord(event: MouseEvent, row: EventTarget): boolean {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return false
  // The path kept at dispatch still holds a control whose pressed part re-rendered away, such as a button's icon swapped for its spinner.
  const path = event.composedPath()
  const inside = path.slice(0, path.indexOf(row))
  if (inside.some((node) => node instanceof Element && node.matches(CONTROLS))) return false
  return (window.getSelection()?.toString() ?? '') === ''
}
