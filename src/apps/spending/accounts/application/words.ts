import type { CivilDate } from '../../../../shared/calendar/civilDate'
import { dayLabel } from '../../../../shared/calendar/dayLabel'
import { language } from '../../../../shared/text/language'
import type { CroatianForms, EnglishForms, Translation } from '../../../../shared/text/translation'
import type { DraftName } from '../domain/accountDraft'

// Croatian addresses the reader as vi, written lowercase inside a sentence. Buttons take the short imperative: Spremi, Poništi, Obriši.
// An account is račun, masculine, and an entry unos.

export const en = {
  draftName: ((bank, currency, savings) => `${bank} ${currency}${savings ? ' savings' : ''}`) satisfies DraftName,
  kinds: { bank: 'Bank account', cash: 'Cash', savings: 'Savings' },
  rowsFrom: { 'bank-link': 'From the bank', 'provider-file': 'Statement file', 'by-hand': 'By hand' },
  rowsFromChoice: {
    fromDay: (day: string) => `from ${day}`,
  },
  form: {
    earlierStart: 'The bank sync brings only about the last 90 days, so older rows come from a statement file.',
    cutover: {
      title: (day: CivilDate) => `Moving the opening balance day to ${dayLabel(day)} deletes what came before it`,
      rows: (count: number): EnglishForms => ({ one: '1 entry', other: `${count} entries` }),
      receipts: (count: number): EnglishForms => ({ one: '1 receipt', other: `${count} receipts` }),
      parts: (count: number): EnglishForms => ({ one: '1 split part', other: `${count} split parts` }),
      held: (count: number): EnglishForms => ({ one: '1 bank row on hold', other: `${count} bank rows on hold` }),
      loneLegs: (count: number, accounts: string, category: string): EnglishForms => ({
        one: `The other leg of 1 transfer stays on ${accounts} as a lone row under ${category}.`,
        other: `The other legs of ${count} transfers stay on ${accounts} as lone rows under ${category}.`,
      }),
      opening: (amount: string) => `The opening balance becomes ${amount}, so today's balance stays. You can change it.`,
      save: 'Delete and save',
    },
    handover: {
      title: (count: number): EnglishForms => ({
        one: 'Giving these days to another source deletes 1 row',
        other: `Giving these days to another source deletes ${count} rows`,
      }),
      heldTitle: (count: number): EnglishForms => ({
        one: 'Giving these days to another source deletes 1 bank row on hold',
        other: `Giving these days to another source deletes ${count} bank rows on hold`,
      }),
      more: (count: number) => `And ${count} more.`,
      receipts: (count: number): EnglishForms => ({
        one: "1 receipt on them waits again for the new source's row.",
        other: `${count} receipts on them wait again for the new source's rows.`,
      }),
      linked: (count: number): EnglishForms => ({
        one: '1 of them is linked to Loans, Company or Investments, which shows it unpaid until the new row is linked.',
        other: `${count} of them are linked to Loans, Company or Investments, which shows them unpaid until the new rows are linked.`,
      }),
      held: (count: number): EnglishForms => ({ one: '1 bank row on hold goes too.', other: `${count} bank rows on hold go too.` }),
      brings: 'The new source then brings its own rows. Undo puts these back until it does.',
      oldBankDays: 'A bank gives rows older than 90 days only right after you approve a link.',
    },
  },
}

export const hr: Translation<typeof en> = {
  draftName: (bank, currency, savings) => `${bank} ${currency}${savings ? ' štednja' : ''}`,
  kinds: { bank: 'Bankovni račun', cash: 'Gotovina', savings: 'Štednja' },
  rowsFrom: { 'bank-link': 'Iz banke', 'provider-file': 'Datoteka izvoda', 'by-hand': 'Ručno' },
  rowsFromChoice: {
    fromDay: (day) => `od ${day}`,
  },
  form: {
    earlierStart: 'Sinkronizacija s bankom donosi samo otprilike zadnjih 90 dana, pa stariji unosi dolaze iz datoteke izvoda.',
    cutover: {
      title: (day) => `Pomicanjem dana početnog stanja na ${dayLabel(day)} briše se sve što je bilo prije`,
      rows: (count): CroatianForms => ({ one: `${count} unos`, few: `${count} unosa`, other: `${count} unosa` }),
      receipts: (count): CroatianForms => ({ one: `${count} fiskalni račun`, few: `${count} fiskalna računa`, other: `${count} fiskalnih računa` }),
      parts: (count): CroatianForms => ({ one: `${count} dio podjele`, few: `${count} dijela podjele`, other: `${count} dijelova podjele` }),
      held: (count): CroatianForms => ({ one: `${count} redak iz banke na čekanju`, few: `${count} retka iz banke na čekanju`, other: `${count} redaka iz banke na čekanju` }),
      loneLegs: (count, accounts, category): CroatianForms => ({
        one: `Druga strana ${count} prijenosa ostaje na računu ${accounts} kao samostalan unos pod kategorijom ${category}.`,
        few: `Druge strane ${count} prijenosa ostaju na računu ${accounts} kao samostalni unosi pod kategorijom ${category}.`,
        other: `Druge strane ${count} prijenosa ostaju na računu ${accounts} kao samostalni unosi pod kategorijom ${category}.`,
      }),
      opening: (amount) => `Početno stanje postaje ${amount}, pa današnje stanje ostaje isto. Možete ga promijeniti.`,
      save: 'Obriši i spremi',
    },
    handover: {
      title: (count): CroatianForms => ({
        one: `Davanjem ovih dana drugom izvoru briše se ${count} redak`,
        few: `Davanjem ovih dana drugom izvoru brišu se ${count} retka`,
        other: `Davanjem ovih dana drugom izvoru briše se ${count} redaka`,
      }),
      heldTitle: (count): CroatianForms => ({
        one: `Davanjem ovih dana drugom izvoru briše se ${count} bankovni redak na čekanju`,
        few: `Davanjem ovih dana drugom izvoru brišu se ${count} bankovna retka na čekanju`,
        other: `Davanjem ovih dana drugom izvoru briše se ${count} bankovnih redaka na čekanju`,
      }),
      more: (count) => `I još ${count}.`,
      receipts: (count): CroatianForms => ({
        one: `${count} fiskalni račun na njima ponovno čeka redak novog izvora.`,
        few: `${count} fiskalna računa na njima ponovno čekaju retke novog izvora.`,
        other: `${count} fiskalnih računa na njima ponovno čeka retke novog izvora.`,
      }),
      linked: (count): CroatianForms => ({
        one: `${count} od njih povezan je s Kreditima, Tvrtkom ili Ulaganjima, gdje se prikazuje neplaćenim dok se novi redak ne poveže.`,
        few: `${count} od njih povezana su s Kreditima, Tvrtkom ili Ulaganjima, gdje se prikazuju neplaćenima dok se novi retci ne povežu.`,
        other: `${count} od njih povezano je s Kreditima, Tvrtkom ili Ulaganjima, gdje se prikazuju neplaćenima dok se novi retci ne povežu.`,
      }),
      held: (count): CroatianForms => ({
        one: `Briše se i ${count} redak iz banke na čekanju.`,
        few: `Brišu se i ${count} retka iz banke na čekanju.`,
        other: `Briše se i ${count} redaka iz banke na čekanju.`,
      }),
      brings: 'Novi izvor zatim donosi svoje retke. Poništi ih vraća dok ih ne donese.',
      oldBankDays: 'Banka daje retke starije od 90 dana samo odmah nakon što odobrite vezu.',
    },
  },
}

export const words = language === 'hr' ? hr : en
