import { language } from '../../../../shared/text/language'
import type { Translation } from '../../../../shared/text/translation'

// Croatian addresses the reader as vi, written lowercase inside a sentence. A field keeps its name as the file stores it, such as opened_on.
// An entry is unos, and a limit ograničenje.

export const en = {
  /** A write refused because the file keeps rows as files did before items, by what the file cannot keep. */
  beforeItems: (keeps: KeptAfterItems) => `A file from before items keeps no ${{ labels: 'labels', 'shared-cost': 'shared cost', event: 'event chosen by hand' }[keeps]}. Move it to items first.`,
  /** Each setting by the label its screen shows, which a change to it and any sentence naming it read. */
  settingLabels: {
    application: 'Enable Banking application ID',
    personPayees: 'Payees who are people',
    notInKuna: 'Bank accounts not in Kuna',
    keepMine: 'Accounts that keep their own bank and kind',
    instalmentsPutOff: 'Past instalments put off',
    companyRolesPutOff: 'Where payments from Company file, put off',
    companyPaymentsPutOff: 'Payments with Company put off',
    payeesNotSame: 'Payees that are not the same',
    bankLink: (bank: string) => `${bank} link expiry`,
    bankFetched: (bank: string) => `Last answer from ${bank}`,
  },
}

export const hr: Translation<typeof en> = {
  beforeItems: (keeps) =>
    `Datoteka iz vremena prije dijelova unosa ne čuva ${{ labels: 'oznake', 'shared-cost': 'zajednički trošak', event: 'ručno odabran događaj' }[keeps]}. Najprije je prebacite na dijelove.`,
  settingLabels: {
    application: 'ID aplikacije Enable Banking',
    personPayees: 'Primatelji koji su osobe',
    notInKuna: 'Bankovni računi koji nisu u Kuni',
    keepMine: 'Računi koji zadržavaju svoju banku i vrstu',
    instalmentsPutOff: 'Odgođene prošle rate',
    companyRolesPutOff: 'Odgođeno pitanje kamo idu isplate iz Tvrtke',
    companyPaymentsPutOff: 'Odgođena plaćanja s Tvrtkom',
    payeesNotSame: 'Primatelji i platitelji koji nisu isti',
    bankLink: (bank) => `Istek veze s bankom ${bank}`,
    bankFetched: (bank) => `Zadnji odgovor banke ${bank}`,
  },
}

export const words = language === 'hr' ? hr : en

/** What a file from before items cannot keep until it moves to items. */
export type KeptAfterItems = 'labels' | 'shared-cost' | 'event'
