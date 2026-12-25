import type { PartsRefusal } from './partsOfWhole'
import { language } from '../text/language'
import type { Translation } from '../text/translation'

// Croatian addresses the reader as vi, written lowercase inside a sentence.

/** Why parts cannot be placed in the whole, for the person on a screen and, in English, for the chat's model. */
export const en = {
  'one-rest': 'Exactly one part takes the rest.',
  'zero-part': 'Every part needs an amount above zero.',
  'wrong-sign': 'Type each amount above zero. Every part takes the sign of the whole.',
  over: 'The parts with amounts already make up the whole, so nothing is left for the rest.',
} satisfies Record<PartsRefusal, string>

export const hr: Translation<typeof en> = {
  'one-rest': 'Točno jedan dio uzima ostatak.',
  'zero-part': 'Svaki dio treba iznos veći od nule.',
  'wrong-sign': 'Upišite svaki iznos veći od nule. Svaki dio dobiva predznak cjeline.',
  over: 'Dijelovi s iznosima već čine cjelinu, pa za ostatak ne ostaje ništa.',
}

export const words = language === 'hr' ? hr : en
