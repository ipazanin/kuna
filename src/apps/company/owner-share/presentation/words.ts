import { language } from '../../../../shared/text/language'
import type { EnglishForms, Translation } from '../../../../shared/text/translation'
import { formatPercent } from '../../../../shared/money/moneyFormat'
import { shareFromPercent } from '../../../../shared/money/percent'

// Croatian addresses the reader as vi, written lowercase inside a sentence. Buttons take the short imperative: Spremi, Poništi, Obriši.

export const en = {
  /** A cost's owner share as a percentage, or None for a cost without one. */
  shareInWords: (share: number | null): string => (share === null ? en.shareField.none : formatPercent(shareFromPercent(share))),
  shareField: {
    share: 'Owner share',
    noDefault: (category: string) => `${category} has no default share.`,
    defaultIs: (category: string, share: string) => `The default of ${category} is ${share}.`,
    shareError: 'A whole number from 0 to 100, or blank for none',
    none: 'None',
    shareLabel: 'Owner share, in percent',
    useDefault: "Use the category's default",
    companyKeeps: 'The company keeps',
    youTake: 'You take',
  },
  shareDialog: {
    title: 'Owner share',
    description: (counterparty: string, day: string) => `${counterparty || 'No counterparty'}, ${day}`,
    cleared: 'Owner share cleared',
    setTo: (share: string) => `Owner share set to ${share}`,
    notSaved: 'Not saved',
    noCounterpartyRow: 'A row with no counterparty',
    note: "Changing the category later sets the new category's default. A blank share counts as none.",
    cancel: 'Cancel',
  },
  fillDialog: {
    title: 'Fill the rows without a share?',
    rows: (count: number): EnglishForms => ({ one: `${count} row`, other: `${count} rows` }),
    keepTheirs: 'Rows that already have a share keep it, a share of 0 included.',
    cancel: 'Cancel',
    defaultOnly: 'Save the default only',
    saveAndFill: (count: number): EnglishForms => ({ one: `Save and fill ${count} row`, other: `Save and fill ${count} rows` }),
  },
}

export const hr: Translation<typeof en> = {
  shareInWords: (share) => (share === null ? hr.shareField.none : formatPercent(shareFromPercent(share))),
  shareField: {
    share: 'Udio vlasnika',
    noDefault: (category) => `„${category}” nema zadani udio.`,
    defaultIs: (category, share) => `Zadani udio za „${category}” je ${share}.`,
    shareError: 'Cijeli broj od 0 do 100 ili prazno ako udjela nema',
    none: 'Nema',
    shareLabel: 'Udio vlasnika, u postocima',
    useDefault: 'Koristi zadani udio kategorije',
    companyKeeps: 'Tvrtka zadržava',
    youTake: 'Vi uzimate',
  },
  shareDialog: {
    title: 'Udio vlasnika',
    description: (counterparty, day) => `${counterparty || 'Bez partnera'}, ${day}`,
    cleared: 'Udio vlasnika je uklonjen',
    setTo: (share) => `Udio vlasnika postavljen je na ${share}`,
    notSaved: 'Nije spremljeno',
    noCounterpartyRow: 'Stavka bez partnera',
    note: 'Kasnija promjena kategorije postavlja zadani udio nove kategorije. Prazan udio znači da ga nema.',
    cancel: 'Odustani',
  },
  fillDialog: {
    title: 'Popuniti stavke bez udjela?',
    rows: (count) => ({ one: `${count} stavka`, few: `${count} stavke`, other: `${count} stavki` }),
    keepTheirs: 'Stavke koje već imaju udio zadržavaju ga, uključujući udio 0.',
    cancel: 'Odustani',
    defaultOnly: 'Spremi samo zadani udio',
    saveAndFill: (count) => ({ one: `Spremi i popuni ${count} stavku`, few: `Spremi i popuni ${count} stavke`, other: `Spremi i popuni ${count} stavki` }),
  },
}

export const words = language === 'hr' ? hr : en
