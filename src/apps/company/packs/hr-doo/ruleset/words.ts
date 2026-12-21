import { language } from '../../../../../shared/text/language'
import { listInWords } from '../../../../../shared/text/listInWords'
import type { Translation } from '../../../../../shared/text/translation'
import type { LocalUnitProblem } from './localUnits'

// Croatian addresses the reader as vi, written lowercase inside a sentence. Buttons take the short imperative: Spremi, Poništi, Obriši.
// A city or municipality keeps its official name, such as Grad Zagreb, as the Porezna uprava tables write it.

export const en = {
  /** Why a typed place names no single city or municipality. */
  localUnit: {
    blank: 'name the city or municipality',
    unknown: (typed: string) => `"${typed}" is not a Croatian city or municipality`,
    several: (typed: string, choices: readonly string[]) => `"${typed}" could be ${listInWords(choices, 'or')}, so choose one`,
  },
}

export const hr: Translation<typeof en> = {
  localUnit: {
    blank: 'navedite grad ili općinu',
    unknown: (typed) => `„${typed}” nije hrvatski grad ni općina`,
    several: (typed, choices) => `„${typed}” može biti ${listInWords(choices, 'or')}, pa odaberite jedno`,
  },
}

export const words = language === 'hr' ? hr : en

/** Why a typed place names no single city or municipality, in one language's words. */
export function localUnitProblemIn(said: typeof en.localUnit, problem: LocalUnitProblem): string {
  switch (problem.kind) {
    case 'blank':
      return said.blank
    case 'unknown':
      return said.unknown(problem.typed)
    case 'several':
      return said.several(problem.typed, problem.choices)
  }
}
