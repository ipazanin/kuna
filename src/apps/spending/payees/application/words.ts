import type { PayeeParty } from '../../workbook/domain/payee'
import { language } from '../../../../shared/text/language'
import type { Translation } from '../../../../shared/text/translation'

export const en = {
  /** Whether a payee is a person or a business, as its pages and the chat's cards say it. */
  parties: { person: 'Person', business: 'Business' } satisfies Record<PayeeParty, string>,
}

export const hr: Translation<typeof en> = {
  parties: { person: 'Osoba', business: 'Tvrtka' },
}

export const words = language === 'hr' ? hr : en
