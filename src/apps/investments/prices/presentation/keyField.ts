import { INVESTMENTS_PRICES_ROUTE } from '../../overview/presentation/investmentLinks'

/** The id of a vendor's key field on the Prices tab, which a link's hash names to land on it. */
export function keyFieldId(vendorId: string): string {
  return `price-key-${vendorId}`
}

/** The Prices tab landing on a vendor's key field, for a link from another screen. */
export function keyFieldRoute(vendorId: string): string {
  return `${INVESTMENTS_PRICES_ROUTE}#${keyFieldId(vendorId)}`
}

/** Scrolls a vendor's key field into view once the fonts have moved the page, and puts the cursor in it. */
export async function landOnKeyField(vendorId: string): Promise<void> {
  await document.fonts.ready
  const field = document.getElementById(keyFieldId(vendorId))
  field?.scrollIntoView({ block: 'center' })
  field?.focus({ preventScroll: true })
}
