import { language } from '../../../../shared/text/language'
import type { Translation } from '../../../../shared/text/translation'

// Croatian addresses the reader as vi, written lowercase inside a sentence.

export const en = {
  /** How often a vendor was asked today, as its card and the chat's card say it. */
  usedToday: (count: number, perDay: number | null) => (perDay === null ? `Asked ${count} times today from this browser.` : `Asked ${count} of ${perDay} times today from this browser.`),
}

export const hr: Translation<typeof en> = {
  usedToday: (count, perDay) => (perDay === null ? `Danas zatraženo ${count} puta iz ovog preglednika.` : `Danas zatraženo ${count} od ${perDay} puta iz ovog preglednika.`),
}

export const words = language === 'hr' ? hr : en
