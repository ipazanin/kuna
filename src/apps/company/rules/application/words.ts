import { language } from '../../../../shared/text/language'
import type { Translation } from '../../../../shared/text/translation'

// Croatian addresses the reader as vi, written lowercase inside a sentence.
// A rule is tried (isprobava se) in its order and files a row (razvrstava stavku).

export const en = {
  form: {
    tried: 'Tried',
    before: (id: string) => `Before ${id}`,
    /** Where a rule tried before every other stands, and where one tried after every other stands. */
    first: 'First',
    last: 'After every rule',
  },
}

export const hr: Translation<typeof en> = {
  form: {
    tried: 'Isprobava se',
    before: (id) => `Prije „${id}”`,
    first: 'Prvo',
    last: 'Nakon svih pravila',
  },
}

export const words = language === 'hr' ? hr : en
