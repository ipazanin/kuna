import type { DisplayNames } from '../../../workbook/domain/displayName'
import type { OwnerAdvance } from '../../../workbook/domain/workbook'

/** What a cost the owner paid is called on its page and in a link to it: its description, or its category's name without one. */
export function advanceName(advance: Pick<OwnerAdvance, 'description' | 'category'>, names: Pick<DisplayNames, 'category'>): string {
  return advance.description || names.category(advance.category)
}
