import { language } from '../../../../shared/text/language'
import type { EnglishForms, Translation } from '../../../../shared/text/translation'

// Croatian addresses the reader as vi, written lowercase inside a sentence.

export const en = {
  /** How often a vendor was asked today, as its card and the chat's card say it. */
  usedToday: (count: number, perDay: number | null) => (perDay === null ? `Asked ${count} times today from this browser.` : `Asked ${count} of ${perDay} times today from this browser.`),
  today: {
    failed: (count: number): EnglishForms => ({ one: '1 holding got no price for today.', other: `${count} holdings got no price for today.` }),
  },
  failures: {
    title: (count: number): EnglishForms => ({ one: 'The last fetch got nothing for 1 series', other: `The last fetch got nothing for ${count} series` }),
  },
  run: {
    failed: 'Prices not fetched',
    running: 'A fetch is under way',
    runningNote: 'Its count shows on this card.',
  },
}

export const hr: Translation<typeof en> = {
  usedToday: (count, perDay) => (perDay === null ? `Danas zatraženo ${count} puta iz ovog preglednika.` : `Danas zatraženo ${count} od ${perDay} puta iz ovog preglednika.`),
  today: {
    failed: (count) => ({
      one: `${count} pozicija nije dobila današnju cijenu.`,
      few: `${count} pozicije nisu dobile današnju cijenu.`,
      other: `${count} pozicija nije dobilo današnju cijenu.`,
    }),
  },
  failures: {
    title: (count) => ({
      one: `Zadnje dohvaćanje nije dobilo ništa za ${count} niz`,
      few: `Zadnje dohvaćanje nije dobilo ništa za ${count} niza`,
      other: `Zadnje dohvaćanje nije dobilo ništa za ${count} nizova`,
    }),
  },
  run: {
    failed: 'Cijene nisu dohvaćene',
    running: 'Dohvaćanje je u tijeku',
    runningNote: 'Broj se vidi na ovoj kartici.',
  },
}

export const words = language === 'hr' ? hr : en
