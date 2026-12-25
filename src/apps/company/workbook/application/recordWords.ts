import { dayLabel } from '../../../../shared/calendar/dayLabel'
import type { CivilDate } from '../../../../shared/calendar/civilDate'
import type { Money } from '../../../../shared/money/money'
import { formatMoney } from '../../../../shared/money/moneyFormat'
import { capitalised } from '../../../../shared/text/capitalised'
import { language } from '../../../../shared/text/language'
import { numbersInWords } from '../../../../shared/text/numbersInWords'
import type { Translation } from '../../../../shared/text/translation'
import { listInWords } from '../../../../shared/text/listInWords'
import type { DraftFieldProblem } from '../domain/recordDrafts'
import type { SlugNoun, SlugProblem, SlugRefusal } from '../domain/slug'

// Croatian addresses the reader as vi, written lowercase inside a sentence. Buttons take the short imperative: Spremi, Poništi, Obriši.
// A ledger row on screen is stavka and a row of a tab in the file redak. A field keeps its name as the file stores it, such as owner_share.

/** A Croatian noun alone and of one, as in "kategorija" and "naziv kategorije". */
const SLUG_NOUNS: Readonly<Record<SlugNoun, { readonly one: string; readonly of: string }>> = {
  category: { one: 'kategorija', of: 'kategorije' },
  account: { one: 'račun u banci', of: 'računa u banci' },
  client: { one: 'klijent', of: 'klijenta' },
  grant: { one: 'potpora', of: 'potpore' },
  scenario: { one: 'scenarij', of: 'scenarija' },
  employee: { one: 'zaposlenik', of: 'zaposlenika' },
}

/** "a category", "an account". */
function withArticle(noun: string): string {
  return `${/^[aeiou]/.test(noun) ? 'an' : 'a'} ${noun}`
}

/** A field problem of a tab editor in one language's words. */
function draftFieldIn(said: typeof en.fields, problem: DraftFieldProblem): string {
  switch (problem.kind) {
    case 'required':
      return said.required
    case 'used-above':
      return said.usedAbove
    case 'keeps-name':
      return said.keepsName(problem.name)
    case 'slug-format':
      return said.slugFormat
  }
}

export const en = {
  splits: {
    refusedKeptWhole: (account: string, date: CivilDate, amount: Money, why: string) => `The ${account} row of ${dayLabel(date)} for ${formatMoney(amount)} stays whole, since ${why}.`,
    refusedItemNamed: (account: string, date: CivilDate, amount: Money, why: string) => `The ${account} row of ${dayLabel(date)} for ${formatMoney(amount)} stays as ${why}.`,
    refusedPlacedMoney: (account: string, date: CivilDate, amount: Money, invoices: readonly string[]) =>
      `The ${account} row of ${dayLabel(date)} for ${formatMoney(amount)} pays ${invoices.length === 1 ? 'invoice' : 'invoices'} ${numbersInWords(invoices)}. Change what it puts on ${invoices.length === 1 ? 'it' : 'each'} on the invoice's edit page.`,
  },
  items: {
    noLabelsBeforeItems: 'Books from before items keep no labels. Update the file on Settings, Books file first.',
    fileTheSplit: (account: string, date: CivilDate, amount: Money) =>
      `The ${account} row of ${dayLabel(date)} for ${formatMoney(amount)} is split in parts, each in its own category. Change its split to file it otherwise.`,
  },
  labelRecords: {
    blankName: 'A label needs a name.',
    nameTaken: (name: string) => `Another label is called ${name} once case and accents are set aside, so use that one.`,
    stillCarried: (name: string) => `The label ${name} stays while a part of a row carries it. Delete it on Labels, which takes it off them too.`,
  },
  slugs: {
    needsName: (noun: SlugNoun) => `${capitalised(withArticle(noun))} needs a name`,
    notAName: (slug: string, noun: SlugNoun) => `"${slug}" is not ${withArticle(noun)} name the app can use: write it in lower-case letters and digits with single hyphens, such as ai-services`,
    addedTwice: (slug: string) => `"${slug}" is added twice.`,
    already: (slug: string, noun: SlugNoun) => `"${slug}" is already ${withArticle(noun)}.`,
    inUse: (slug: string, deleted: boolean, users: string) => `"${slug}" cannot be ${deleted ? 'deleted' : 'renamed'}, since it is used by ${users}.`,
  },
  slugProblem: (problem: SlugProblem): string => (problem.kind === 'blank' ? en.slugs.needsName(problem.noun) : en.slugs.notAName(problem.slug, problem.noun)),
  slugRefusal: (refusal: SlugRefusal): string => {
    switch (refusal.kind) {
      case 'blank':
      case 'not-a-slug':
        return `${en.slugProblem(refusal)}.`
      case 'added-twice':
        return en.slugs.addedTwice(refusal.slug)
      case 'already':
        return en.slugs.already(refusal.slug, refusal.noun)
      case 'in-use':
        return en.slugs.inUse(refusal.slug, refusal.deleted, listInWords(refusal.uses))
    }
  },
  /** Why a new IBAN on the accounts or the clients tab is refused. */
  notAnIban: (iban: string) => `"${iban}" is not a valid IBAN.`,
  /** What a tab editor says beside a field it cannot save. */
  fields: {
    required: 'Required',
    usedAbove: 'Already used above',
    keepsName: (name: string) => `${name} is in use, so it keeps its name`,
    slugFormat: 'Lower-case letters, digits and single hyphens',
  },
  draftField: (problem: DraftFieldProblem): string => draftFieldIn(en.fields, problem),
}

export const hr: Translation<typeof en> = {
  splits: {
    refusedKeptWhole: (account, date, amount, why) => `Stavka računa „${account}” od ${dayLabel(date)} na ${formatMoney(amount)} ostaje cijela jer ${why}.`,
    refusedItemNamed: (account, date, amount, why) => `Stavka računa „${account}” od ${dayLabel(date)} na ${formatMoney(amount)} ostaje kako ${why}.`,
    refusedPlacedMoney: (account, date, amount, invoices) =>
      `Stavka računa „${account}” od ${dayLabel(date)} na ${formatMoney(amount)} plaća ${invoices.length === 1 ? 'račun' : 'račune'} ${numbersInWords(invoices)}. Iznos ${invoices.length === 1 ? 'na njemu' : 'na svakome'} promijenite pri uređivanju računa.`,
  },
  items: {
    noLabelsBeforeItems: 'Datoteke iz vremena prije dijelova ne vode oznake. Najprije ažurirajte datoteku u Postavkama, Datoteka.',
    fileTheSplit: (account, date, amount) =>
      `Stavka računa „${account}” od ${dayLabel(date)} na ${formatMoney(amount)} podijeljena je na dijelove, svaki u svojoj kategoriji. Da biste je razvrstali drukčije, promijenite podjelu.`,
  },
  labelRecords: {
    blankName: 'Oznaka treba naziv.',
    nameTaken: (name) => `Već postoji oznaka ${name}, bez obzira na velika slova i kvačice, pa upotrijebite nju.`,
    stillCarried: (name) => `Oznaka ${name} ostaje dok je nosi neki dio stavke. Izbrišite je u Oznakama, što je skida i s njih.`,
  },
  slugs: {
    needsName: (noun) => `${capitalised(SLUG_NOUNS[noun].one)} mora imati naziv`,
    notAName: (slug, noun) => `„${slug}” nije naziv ${SLUG_NOUNS[noun].of} koji aplikacija može koristiti: napišite ga malim slovima i znamenkama s pojedinačnim crticama, na primjer ai-services`,
    addedTwice: (slug) => `Naziv „${slug}” dodan je dvaput.`,
    already: (slug, noun) => `„${slug}” već postoji kao ${SLUG_NOUNS[noun].one}.`,
    inUse: (slug, deleted, users) => `„${slug}” ne može se ${deleted ? 'obrisati' : 'preimenovati'} jer je u upotrebi (${users}).`,
  },
  slugProblem: (problem) => (problem.kind === 'blank' ? hr.slugs.needsName(problem.noun) : hr.slugs.notAName(problem.slug, problem.noun)),
  slugRefusal: (refusal) => {
    switch (refusal.kind) {
      case 'blank':
      case 'not-a-slug':
        return `${hr.slugProblem(refusal)}.`
      case 'added-twice':
        return hr.slugs.addedTwice(refusal.slug)
      case 'already':
        return hr.slugs.already(refusal.slug, refusal.noun)
      case 'in-use':
        return hr.slugs.inUse(refusal.slug, refusal.deleted, listInWords(refusal.uses))
    }
  },
  notAnIban: (iban) => `„${iban}” nije ispravan IBAN.`,
  fields: {
    required: 'Obavezno',
    usedAbove: 'Već se koristi iznad',
    keepsName: (name) => `„${name}” je u upotrebi, pa zadržava naziv`,
    slugFormat: 'Mala slova, znamenke i pojedinačne crtice',
  },
  draftField: (problem) => draftFieldIn(hr.fields, problem),
}

export const words = language === 'hr' ? hr : en
