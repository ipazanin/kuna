import type { CheckName } from '../../workbook/domain/checkSetting'
import { language } from '../../../../shared/text/language'
import type { Translation } from '../../../../shared/text/translation'

// Croatian addresses the reader as vi, written lowercase inside a sentence. A holding is pozicija in Croatian.

export const en = {
  /** Each check by name, as its settings, its lines and the chat's cards call it. */
  labels: {
    holding: 'Largest holding',
    currency: 'Largest currency',
    sector: 'Largest sector',
    country: 'Largest country or region',
    account: 'Largest account',
    cash: 'Cash',
    costs: 'Costs of the last 12 months',
    'target-gap': 'Gap to the target mix',
  } satisfies Record<CheckName, string>,
}

export const hr: Translation<typeof en> = {
  labels: {
    holding: 'Najveća pozicija',
    currency: 'Najveća valuta',
    sector: 'Najveći sektor',
    country: 'Najveća država ili regija',
    account: 'Najveći račun',
    cash: 'Novac',
    costs: 'Troškovi u zadnjih 12 mjeseci',
    'target-gap': 'Odstupanje od ciljne raspodjele',
  },
}

export const words = language === 'hr' ? hr : en
