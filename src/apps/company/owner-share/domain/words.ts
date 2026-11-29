import { language } from '../../../../shared/text/language'
import type { Translation } from '../../../../shared/text/translation'

// Croatian addresses the reader as vi, written lowercase inside a sentence. Buttons take the short imperative: Spremi, Poništi, Obriši.

export const en = {
  origin: (share: number, category: string) => `${share}% to owner, from ${category}`,
  originWithVat: (share: number, vat: string, category: string) => `${share}% to owner, with ${vat} VAT, from ${category}`,
  rowGone: 'The row is no longer in the workbook as the app read it. Sync and look again.',
  noAdvances: 'No pack keeps owner advances in this workbook.',
}

export const hr: Translation<typeof en> = {
  origin: (share, category) => `${share}\u00a0% vlasniku, iz kategorije „${category}”`,
  originWithVat: (share, vat, category) => `${share}\u00a0% vlasniku, s ${vat} PDV-a, iz kategorije „${category}”`,
  rowGone: 'Stavka više nije u datoteci onakva kakvu ju je aplikacija pročitala. Sinkronizirajte i pogledajte ponovno.',
  noAdvances: 'Nijedan paket u ovoj datoteci ne čuva predujmove vlasnika.',
}

export const words = language === 'hr' ? hr : en
