import { language } from '../../../../shared/text/language'
import type { Translation } from '../../../../shared/text/translation'
import type { PartNotes } from '../domain/instalmentParts'

export const en = {
  /** The words a split gives its parts. */
  notes: { interest: 'Interest', difference: 'Difference from the plan' } satisfies PartNotes,
}

export const hr: Translation<typeof en> = {
  notes: { interest: 'Kamate', difference: 'Razlika prema planu' },
}

export const words = language === 'hr' ? hr : en
