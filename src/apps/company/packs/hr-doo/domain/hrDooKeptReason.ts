import type { CivilDate } from '../../../../../shared/calendar/civilDate'

/**
 * Why the pack keeps a ledger row whole or an item as it is. Assets name the row they claim as their payment, a travel order
 * names the items it files, and an owner advance names the items that paid it back.
 */
export type HrDooKeptReason =
  | { readonly kind: 'assets-claim'; readonly assets: readonly string[] }
  | { readonly kind: 'trip-files'; readonly trip: string }
  | { readonly kind: 'advance-repaid'; readonly description: string; readonly date: CivilDate }
