import { language } from '../../../../shared/text/language'
import type { Translation } from '../../../../shared/text/translation'

export const en = {
  movementMissing: 'This movement is not in the Loans file. It may have been deleted.',
}

export const hr: Translation<typeof en> = {
  movementMissing: 'Ove promjene nema u datoteci kredita. Možda je obrisana.',
}

export const words = language === 'hr' ? hr : en
