import { civilDate } from '../../../../shared/calendar/civilDate'
import type { PartChangeFaults } from '../../../../shared/money/yourPart'
import { words as assetsWords } from '../../words'
import { language } from '../../../../shared/text/language'
import type { Translation } from '../../../../shared/text/translation'

// Croatian addresses the reader as vi, written lowercase inside a sentence.

export const en = {
  asset: 'Asset',
  /** What each field of an asset, a valuation and a change of your part is called, on its page and on the chat's cards. */
  fields: {
    name: 'Name',
    kind: 'Kind',
    bought: 'Bought on',
    price: 'Price paid',
    region: 'Region for the house price index',
    firstRegistration: 'First registration',
    loan: 'The bank loan on it',
    share: 'Your part',
    from: 'From',
    date: 'Date',
    value: 'Value',
  },
  shareChange: {
    notBeforeBought: 'Not before the day it was bought',
    sharesDay: 'Another change is from this day',
  },
}

export const hr: Translation<typeof en> = {
  asset: 'Imovina',
  fields: {
    name: 'Naziv',
    kind: 'Vrsta',
    bought: 'Datum kupnje',
    price: 'Plaćena cijena',
    region: 'Područje za indeks cijena stambenih objekata',
    firstRegistration: 'Prva registracija',
    loan: 'Kredit na ovoj imovini',
    share: 'Vaš dio',
    from: 'Od',
    date: 'Datum',
    value: 'Vrijednost',
  },
  shareChange: {
    notBeforeBought: 'Ne prije datuma kupnje',
    sharesDay: 'Od tog dana već postoji promjena',
  },
}

export const words = language === 'hr' ? hr : en

/** What each field of a change of your part says is wrong with it, null for a field that is fine. */
export function shareChangeErrors(faults: PartChangeFaults): Readonly<Record<keyof PartChangeFaults, string | null>> {
  const from = { 'no-date': assetsWords.form.aDate(civilDate(2026, 3, 1)), 'before-start': words.shareChange.notBeforeBought, 'same-day': words.shareChange.sharesDay } as const
  return { from: faults.from === null ? null : from[faults.from], share: faults.share === null ? null : assetsWords.form.aPart }
}
