import { capitalised } from '../../text/capitalised'
import { language } from '../../text/language'
import type { Translation } from '../../text/translation'
import type { CroatianNoun, RecordNoun } from './recordKind'

// Croatian addresses the reader as vi, written lowercase inside a sentence. Buttons take the short imperative: Spremi, Poništi, Obriši.

/** The Croatian word that agrees with a noun of this gender, such as novi, nova or novo. */
export function agreeing(noun: CroatianNoun, masculine: string, feminine: string, neuter: string): string {
  return noun.gender === 'masculine' ? masculine : noun.gender === 'feminine' ? feminine : neuter
}

export const en = {
  /** What names a record that gives nothing to name it by. */
  unnamed: 'unnamed',
  /** "the invoice "1-1-26"", or "an invoice" for a record nothing names yet. */
  named: (noun: RecordNoun, label: string | null) => (label === null ? `${noun.en.article} ${noun.en.one}` : `the ${noun.en.one} "${label}"`),
  /** The same, starting a sentence. */
  namedFirst: (noun: RecordNoun, label: string | null) => capitalised(en.named(noun, label)),
}

export const hr: Translation<typeof en> = {
  unnamed: 'bez naziva',
  named: (noun, label) => (label === null ? noun.hr.one : `${noun.hr.one} „${label}”`),
  namedFirst: (noun, label) => capitalised(hr.named(noun, label)),
}

export const words = language === 'hr' ? hr : en
