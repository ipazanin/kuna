import { language } from '../../../../shared/text/language'
import { numbersInWords } from '../../../../shared/text/numbersInWords'
import type { Translation } from '../../../../shared/text/translation'

// Croatian addresses the reader as vi, written lowercase inside a sentence.
// A ledger row is stavka. A person files a row (razvrstava stavku), and a rule settles it.

export const en = {
  changeDialog: {
    ruleAgainst: {
      before: 'The rule',
      after: (ruleCategory: string, picked: string) =>
        `files rows like this one as ${ruleCategory}. Once this row says ${picked}, Sorting lists it under Rules among the rows the rule files differently.`,
    },
    filedAs: (category: string, offInvoices: readonly string[] = []) =>
      offInvoices.length === 0 ? `Filed as ${category}` : `Filed as ${category} and taken off ${offInvoices.length === 1 ? 'invoice' : 'invoices'} ${numbersInWords(offInvoices)}`,
  },
}

export const hr: Translation<typeof en> = {
  changeDialog: {
    ruleAgainst: {
      before: 'Pravilo',
      after: (ruleCategory, picked) =>
        `razvrstava ovakve stavke kao „${ruleCategory}”. Kad ova stavka bude u kategoriji „${picked}”, zaslon Razvrstavanje navest će je ispod kartice Pravila među stavkama koje pravilo razvrstava drukčije.`,
    },
    filedAs: (category, offInvoices = []) => (offInvoices.length === 0 ? `Razvrstano: ${category}` : `Razvrstano: ${category}, uplata skinuta s računa br. ${numbersInWords(offInvoices)}`),
  },
}

export const words = language === 'hr' ? hr : en
