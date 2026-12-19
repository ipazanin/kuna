import type { AssetGroup } from '../domain/assets/assets'
import { language } from '../../../../../shared/text/language'
import type { Translation } from '../../../../../shared/text/translation'

export const en = {
  /** What a planned purchase is, as the plan's editor and the chat's cards name it. */
  groups: { computers: 'Computers and phones', equipment: 'Other equipment', car: 'A car', building: 'A building', other: 'Anything else' } satisfies Record<AssetGroup, string>,
}

export const hr: Translation<typeof en> = {
  groups: { computers: 'Računala i telefoni', equipment: 'Ostala oprema', car: 'Automobil', building: 'Građevinski objekt', other: 'Nešto drugo' },
}

export const words = language === 'hr' ? hr : en
