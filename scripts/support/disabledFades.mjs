/**
 * How far a control that cannot be pressed fades. A disabled button fades by half, the native button through `app.css` and
 * UButton through its theme, so one drawn above 55% looks pressable. A fainter one passes, since a disabled button inside a
 * faded group still reads as off. A disabled field fades by half through its theme, since Nuxt UI's own quarter fade leaves it
 * looking editable, and one that fades further is too faint to read.
 */

/** Each disabled control or field on the page now that fades off its rule, as sentences. */
export function disabledFadesOn(page) {
  return page.evaluate(disabledFadesOnScreen)
}

/** Runs in the page through `page.evaluate`, so it names nothing outside itself. */
export function disabledFadesOnScreen() {
  const MOST_SHOWN = 0.55
  const shownOpacity = (element) => {
    let opacity = 1
    for (let at = element; at !== null; at = at.parentElement) opacity *= parseFloat(getComputedStyle(at).opacity)
    return opacity
  }
  const nameOf = (control) => (control.getAttribute('aria-label') ?? control.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 32)
  const found = []
  // A loading button keeps its colour, since its spinner says it is busy.
  for (const control of document.querySelectorAll('button:disabled, [aria-disabled="true"]')) {
    if (control.getClientRects().length === 0 || control.querySelector('.animate-spin') !== null) continue
    const shown = shownOpacity(control)
    if (shown <= MOST_SHOWN) continue
    found.push(`the disabled control "${nameOf(control)}" shows at ${Math.round(shown * 100)}% colour, so it looks pressable`)
  }
  // A day field's day and calendar button are measured, since Nuxt fades them again inside the faded group.
  for (const field of document.querySelectorAll('input:disabled:not([aria-hidden="true"]), textarea:disabled, [role="group"][aria-disabled="true"]')) {
    if (field.getClientRects().length === 0) continue
    const parts = field.matches('[role="group"]') ? [...field.querySelectorAll('[data-segment], button')] : [field]
    if (parts.every((part) => Math.abs(shownOpacity(part) - 0.5) < 0.05)) continue
    const label = field.labels?.[0] ?? (field.id === '' ? null : document.querySelector(`label[for="${CSS.escape(field.id)}"]`))
    const name = field.getAttribute('aria-label') || (label === null ? field.id : nameOf(label))
    found.push(`the disabled field "${name}" does not fade by half, so it looks editable or too faint to read`)
  }
  return { disabledOffFade: found }
}
