import type { CurrencyCode } from '../../../../shared/money/currencyCode'
import type { Mix } from '../../workbook/domain/mixGroup'
import type { PeriodsChangeRefusal } from '../../../../shared/app/accountSource'
import { yearOf } from '../../../../shared/calendar/civilDate'
import type { CivilDate } from '../../../../shared/calendar/civilDate'
import { dayLabel } from '../../../../shared/calendar/dayLabel'
import { language } from '../../../../shared/text/language'
import { plural } from '../../../../shared/text/translation'
import type { Translation } from '../../../../shared/text/translation'
import { withFullStop } from '../../../../shared/text/withFullStop'

// Croatian addresses the reader as vi, written lowercase inside a sentence. Buttons take the short imperative: Spremi, Poništi, Obriši.
// A lot is partija in Croatian, the units bought on one day at one cost.

export const en = {
  saleBeyond: (instrument: string, date: CivilDate) => `The sale of "${instrument}" on ${dayLabel(date)} would sell more than its account holds that day.`,
  transferBeyond: (instrument: string, date: CivilDate) => `The transfer of "${instrument}" on ${dayLabel(date)} would move more units than its account holds that day.`,
  splitEmpties: (instrument: string, date: CivilDate) => `The split of "${instrument}" on ${dayLabel(date)} would leave a lot with no units.`,
  quoteCurrencyKept: (instrument: string, currency: CurrencyCode) => `"${instrument}" stays quoted in ${currency} while records name it, since they are all in that currency.`,
  byMix: { sector: 'by sector', currency: 'by currency', country: 'by country', class: 'by class', account: 'by account' } satisfies Record<Mix, string>,
  targetsOfTwoMixes: (added: string, kept: string) => `Targets are set for one mix at a time, so targets ${added} cannot stay beside targets ${kept}.`,
  mailOwnsAccount: (account: string) => `Another source brings the rows of "${account}" on that day, so a row typed, copied or imported does not go on it. You can still fix a row it holds.`,
  startInFiledYear: (year: number, firstOpen: CivilDate) => `${year} is a filed tax year. Pick ${dayLabel(firstOpen)} or later.`,
  rowsOfAnotherSource: (count: number) =>
    `${count === 1 ? 'One row' : `${count} rows`} of the old source would stay on days the new source fills. Save from the account's dialog, which takes them out.`,
  importKeyHeld: 'Kuna holds this row of the file already, so it is not booked a second time. Sync to see it.',
  undoAfterHandover: "The new source has brought rows on those days since, so Undo would keep both. Move the day back in the account's dialog instead.",
}

export const hr: Translation<typeof en> = {
  saleBeyond: (instrument, date) => `Prodaja instrumenta „${instrument}” ${dayLabel(date)} prodala bi više nego što račun toga dana ima.`,
  transferBeyond: (instrument, date) => `Prijenos instrumenta „${instrument}” ${dayLabel(date)} prenio bi više jedinica nego što račun toga dana ima.`,
  splitEmpties: (instrument, date) => `Podjela instrumenta „${instrument}” ${dayLabel(date)} ostavila bi partiju bez ijedne jedinice.`,
  quoteCurrencyKept: (instrument, currency) => `„${instrument}” i dalje kotira u ${currency} dok ga zapisi navode, jer su svi u toj valuti.`,
  byMix: { sector: 'po sektoru', currency: 'po valuti', country: 'po državi', class: 'po klasi', account: 'po računu' },
  targetsOfTwoMixes: (added, kept) => `Ciljevi se postavljaju za jednu raspodjelu odjednom, pa ciljevi ${added} ne mogu stajati uz ciljeve ${kept}.`,
  mailOwnsAccount: (account) =>
    `${withFullStop(`Drugi izvor donosi retke računa „${account}” za taj dan, pa upisani, prepisani ili uvezeni redak ne ide na njega`)} Redak koji već ima i dalje možete ispraviti.`,
  startInFiledYear: (year, firstOpen) => withFullStop(`Porez za ${year}. je prijavljen. Odaberite od ${dayLabel(firstOpen)}`),
  rowsOfAnotherSource: (count) =>
    `${plural({ one: `${count} redak starog izvora ostao bi`, few: `${count} retka starog izvora ostala bi`, other: `${count} redaka starog izvora ostalo bi` }, count)} na danima koje puni novi izvor. Spremite u dijalogu računa, koji ih uklanja.`,
  importKeyHeld: 'Kuna već ima ovaj redak datoteke, pa se ne upisuje drugi put. Sinkronizirajte da ga vidite.',
  undoAfterHandover: 'Novi izvor od tada je donio retke za te dane, pa bi poništavanje zadržalo oba. Umjesto toga vratite dan u dijalogu računa.',
}

export const words = language === 'hr' ? hr : en

/** A refused change of an account's periods, in one language's words. */
export function sourcesRefusalIn(said: typeof en, refusal: PeriodsChangeRefusal, undoing: boolean): string {
  if (refusal.kind === 'filed') return said.startInFiledYear(yearOf(refusal.day ?? refusal.firstOpen), refusal.firstOpen)
  return undoing ? said.undoAfterHandover : said.rowsOfAnotherSource(refusal.count)
}
