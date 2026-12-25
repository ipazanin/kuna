import { dayLabel } from '../../calendar/dayLabel'
import { parseMonthKey } from '../../calendar/monthKey'
import { monthLabel } from '../../calendar/monthLabel'
import { decimalOfText } from '../../money/decimal'
import { formatMoney, formatPlainAmount, formatQuantity, formatRate } from '../../money/moneyFormat'
import { language } from '../../text/language'
import type { EnglishForms, Translation } from '../../text/translation'
import { withFullStop } from '../../text/withFullStop'
import { dayText } from '../domain/recordCodec'
import type { RecordNoun } from '../domain/recordKind'
import type { LabelName, LabelPart, LabelRate, RecordLabel } from '../domain/recordLabel'
import { textOf } from '../domain/storedFields'
import type { BookFault, StoredField } from '../domain/storedFields'
import type { DependentRefusal } from '../domain/writeRules'
import { agreeing, en as domainEnglish, hr as domainCroatian } from '../domain/words'

// Croatian addresses the reader as vi, written lowercase inside a sentence. Buttons take the short imperative: Spremi, Poništi, Obriši.
// The books file is datoteka in Croatian, so that knjige keeps its legal sense.

const { named: enNamed, namedFirst: enFirst } = domainEnglish
const { named: hrNamed, namedFirst: hrFirst } = domainCroatian

/** The most places a label or a sentence writes a quantity, a price or a percent with, as many as a file keeps. */
export const LABEL_PLACES = 12

/** A date field as the language on screen writes the day, anything else as its text. */
function shownDay(field: StoredField | undefined): string {
  const day = field?.date ?? null
  return day === null ? textOf(field) : dayLabel(day)
}

/** A number field as the shortest text of its number, so `1200.50` and a cell holding 1200.5 both read `1200.5`. Anything else as its text. */
function numberText(field: StoredField | undefined): string {
  return field?.number === null || field === undefined ? textOf(field) : String(field.number)
}

/** A number with its sign after it, or blank when the number is blank. */
function withSign(number: string, sign: string): string {
  return number === '' ? '' : `${number}${sign}`
}

export const en = {
  noBooks: 'There is no workbook on screen to change.',
  newerFile: 'This file was saved by a newer version of Kuna. Reload to update before you change anything.',
  busy: 'Changes are still saving or a sync is running. Try again when they finish.',
  moveRefused: (reason: string) => `Google would not move the file out of its folder, so nothing moved and it keeps working where it is. Google said: ${reason}`,
  savedElsewhere: 'Another device kept saving the workbook during this change. Sync and try again.',
  madeOnFailedWrite: 'The change before this one was not saved, and this one was made on top of it.',
  notUndoable: 'This change cannot be undone from here.',
  undone: 'Undone',
  alreadyOnDrive: (fileName: string) => `Drive already holds ${fileName}, so the app does not make a second one. Open that file, or trash it in Drive first.`,
  copyLeft: (reason: string) => `This browser's copy was not deleted, so the app still shows it. ${reason}`,
  binnedCopyLeft: (reason: string) => `The file is in the Drive bin, but this browser's copy was not deleted, so the app still shows it. ${reason}`,
  inBin: 'The file is in the Drive bin, so Kuna no longer reads or saves it. Restore it from the bin in Drive and sync, or switch to another file.',
  goneFromDrive: 'Drive no longer has the file, or no longer lets Kuna open it, so Kuna no longer reads or saves it. Switch to another file.',
  refusals: {
    noLongerAsRead: (noun: RecordNoun, label: string | null) => `${enFirst(noun, label)} is no longer in the workbook as the app read it. Sync and look again.`,
    heldBy: (count: number, noun: RecordNoun, label: string | null): EnglishForms => ({
      one: `${count} records hold ${enNamed(noun, label)}, so the app cannot tell which one is meant. Change it in the workbook.`,
      other: `${count} records hold ${enNamed(noun, label)}, so the app cannot tell which one is meant. Change it in the workbook.`,
    }),
    nothingToFindBy: (noun: RecordNoun, label: string | null) => `${enFirst(noun, label)} has nothing to find it by, so the app cannot change it.`,
    gone: (noun: RecordNoun, label: string | null) => `${enFirst(noun, label)} is no longer in the workbook. Sync and look again.`,
    changedSince: (noun: RecordNoun, label: string | null) => `${enFirst(noun, label)} changed since the app read it. Sync and look again.`,
    newLeftOut: (noun: RecordNoun, label: string, reasons: string) => `The new ${noun.en.one} "${label}" would be left out: ${reasons}.`,
    leftOut: (noun: RecordNoun, label: string, reasons: string) => `The ${noun.en.one} "${label}" would be left out: ${reasons}.`,
    newProblem: (noun: RecordNoun, label: string, reasons: string) => `The new ${noun.en.one} "${label}" would read with a problem: ${reasons}.`,
    problem: (noun: RecordNoun, label: string, reasons: string) => `The ${noun.en.one} "${label}" would read with a problem: ${reasons}.`,
    leftOutThen: (noun: RecordNoun, label: string, reasons: string) => `The ${noun.en.one} "${label}" would then be left out: ${reasons}.`,
    problemThen: (noun: RecordNoun, label: string, reasons: string) => `The ${noun.en.one} "${label}" would then read with a problem: ${reasons}.`,
    twice: (noun: RecordNoun, label: string | null) => `${enFirst(noun, label)} is asked to change twice in one write.`,
    newWithoutKey: (noun: RecordNoun) => `The new ${noun.en.one} has nothing to find it by, such as its name or id.`,
    alreadyThere: (noun: RecordNoun, label: string | null) => `${enFirst(noun, label)} is in the workbook already, so it is not added again.`,
    fixedInFile: (noun: RecordNoun, label: string, changeable: string) =>
      `The app changes only ${changeable} of ${noun.en.article} ${noun.en.one}, so ${enNamed(noun, label)} is fixed in the workbook itself.`,
    otherFields: (noun: RecordNoun, label: string, changeable: string, others: string) => `Of ${enNamed(noun, label)} the app changes only ${changeable}, and this change also alters ${others}.`,
    stillHeld: (noun: RecordNoun, label: string | null) => `The write reached the workbook, but it still holds ${enNamed(noun, label)}. Check it in the workbook.`,
    notReadBack: (noun: RecordNoun, label: string | null) => `The write reached the workbook, but ${enNamed(noun, label)} does not read back as written. Check it in the workbook.`,
  },
  /** What the shared readers find with a stored record. A field keeps its name as the file stores it, such as first_instalment, since that is what the file shows. */
  faults: {
    notADateCell: (name: string, text: string) => `${name} "${text}" is not a date cell`,
    noDate: (name: string) => `no ${name} date`,
    goTogether: (first: string, second: string) => `${first} and ${second} go together, and only one is filled`,
    before: (laterName: string, later: string, earlierName: string, earlier: string) => `${laterName} ${later} is before ${earlierName} ${earlier}`,
    notANumber: (name: string, text: string) => `${name} "${text}" is not a number`,
    /** A blank field, named as the reader names what it holds. */
    none: (name: string, what: string) => `no ${what === '' ? name : what}`,
    notAboveZero: (name: string) => `${name} must be more than zero`,
    notAPart: (name: string, text: string) => `${name} "${text}" is not a part above 0 and at most 100, with two decimals at most, such as 50 or 33.33`,
    notAYear: (name: string, text: string) => `${name} "${text}" is not a year`,
    notAChoice: (word: string, name: string, what: string, choices: string) => `"${word}" is not a ${what === '' ? name : what}. Use ${choices}`,
    notReadable: (name: string) => `${name} cannot be read`,
    noId: 'no id, so it is left out. Give it an id in the workbook that no other row holds, or delete the row and add it in the app',
    sharedId: 'the same id as another row, so it is left out. Give the copied row an id of its own in the workbook, or delete it and add it in the app',
    settingUnknown: (key: string) => `this Kuna knows no setting ${key}`,
  },
  /** How the parts of a record's label read. English keeps a day, an amount and a decimal as the file writes them. */
  label: {
    unnamed: domainEnglish.unnamed,
    day: dayText,
    money: numberText,
    decimal: textOf,
    percent: (field: StoredField | undefined) => withSign(textOf(field), '%'),
    month: textOf,
    rate: (text: string, rate: LabelRate | null) => (rate === null ? text : `${rate.percent}%`),
    /** A rate and the day it holds from, either of them blank. */
    rateFrom: (rate: string, from: string) => [rate, from].filter((part) => part !== '').join(', '),
    names: { from: 'from', into: 'into', month: 'month', balance: 'balance', due: 'due', paid: 'paid' } satisfies Record<LabelName, string>,
    ratio: (newer: string, older: string) => `${newer} for ${older}`,
  },
}

export const hr: Translation<typeof en> = {
  noBooks: 'Na zaslonu nema datoteke koja bi se mogla promijeniti.',
  newerFile: 'Ovu je datoteku spremila novija verzija Kune. Ponovno učitajte stranicu da se aplikacija ažurira prije bilo kakve promjene.',
  busy: 'Promjene se još spremaju ili traje sinkronizacija. Pokušajte ponovno kad završe.',
  moveRefused: (reason) => `Google nije htio premjestiti datoteku iz njezine mape, pa se ništa nije pomaknulo i datoteka i dalje radi tamo gdje jest. Google je rekao: ${reason}`,
  savedElsewhere: 'Drugi je uređaj tijekom ove promjene stalno spremao datoteku. Sinkronizirajte i pokušajte ponovno.',
  madeOnFailedWrite: 'Promjena prije ove nije spremljena, a ova je napravljena na temelju nje.',
  notUndoable: 'Ova se promjena ne može poništiti odavde.',
  undone: 'Poništeno',
  alreadyOnDrive: (fileName) => `Na Driveu već postoji „${fileName}”, pa aplikacija ne stvara drugu. Otvorite tu datoteku ili je najprije bacite u otpad na Driveu.`,
  copyLeft: (reason) => `Kopija u ovom pregledniku nije obrisana, pa je aplikacija i dalje prikazuje. ${reason}`,
  binnedCopyLeft: (reason) => `Datoteka je u otpadu na Driveu, ali kopija u ovom pregledniku nije obrisana, pa je aplikacija i dalje prikazuje. ${reason}`,
  inBin: 'Datoteka je u otpadu na Driveu, pa je Kuna više ne čita i ne sprema. Vratite je iz otpada na Driveu i sinkronizirajte ili prijeđite na drugu datoteku.',
  goneFromDrive: 'Drive više nema datoteku ili Kuni više ne dopušta da je otvori, pa je Kuna više ne čita i ne sprema. Prijeđite na drugu datoteku.',
  refusals: {
    noLongerAsRead: (noun, label) => `${hrFirst(noun, label)} više nije u datoteci kakvu je aplikacija pročitala. Sinkronizirajte i pogledajte ponovno.`,
    heldBy: (count, noun, label) => ({
      one: `${hrFirst(noun, label)} nalazi se u ${count} zapisu, pa aplikacija ne zna na koji se misli. Promijenite to u datoteci.`,
      few: `${hrFirst(noun, label)} nalazi se u ${count} zapisa, pa aplikacija ne zna na koji se misli. Promijenite to u datoteci.`,
      other: `${hrFirst(noun, label)} nalazi se u ${count} zapisa, pa aplikacija ne zna na koji se misli. Promijenite to u datoteci.`,
    }),
    nothingToFindBy: (noun, label) =>
      `${hrFirst(noun, label)} nema ništa po čemu bi se ${agreeing(noun.hr, 'pronašao', 'pronašla', 'pronašlo')}, pa ${agreeing(noun.hr, 'ga', 'je', 'ga')} aplikacija ne može promijeniti.`,
    gone: (noun, label) => `${hrFirst(noun, label)} više nije u datoteci. Sinkronizirajte i pogledajte ponovno.`,
    changedSince: (noun, label) =>
      `${hrFirst(noun, label)} ${agreeing(noun.hr, 'promijenio', 'promijenila', 'promijenilo')} se otkad ${agreeing(noun.hr, 'ga', 'ju', 'ga')} je aplikacija pročitala. Sinkronizirajte i pogledajte ponovno.`,
    newLeftOut: (noun, label, reasons) =>
      `${agreeing(noun.hr, 'Novi', 'Nova', 'Novo')} ${noun.hr.one} „${label}” ${agreeing(noun.hr, 'bio bi izostavljen', 'bila bi izostavljena', 'bilo bi izostavljeno')}: ${withFullStop(reasons)}`,
    leftOut: (noun, label, reasons) => `${hrFirst(noun, label)} ${agreeing(noun.hr, 'bio bi izostavljen', 'bila bi izostavljena', 'bilo bi izostavljeno')}: ${withFullStop(reasons)}`,
    newProblem: (noun, label, reasons) => `Kod ${agreeing(noun.hr, 'novog', 'nove', 'novog')} ${noun.hr.of} „${label}” pojavio bi se problem: ${withFullStop(reasons)}`,
    problem: (noun, label, reasons) => `Kod ${noun.hr.of} „${label}” pojavio bi se problem: ${withFullStop(reasons)}`,
    leftOutThen: (noun, label, reasons) => `${hrFirst(noun, label)} tada bi ${agreeing(noun.hr, 'bio izostavljen', 'bila izostavljena', 'bilo izostavljeno')}: ${withFullStop(reasons)}`,
    problemThen: (noun, label, reasons) => `Kod ${noun.hr.of} „${label}” tada bi se pojavio problem: ${withFullStop(reasons)}`,
    twice: (noun, label) => `${hrFirst(noun, label)} ${agreeing(noun.hr, 'trebao', 'trebala', 'trebalo')} bi se promijeniti dvaput u jednom upisu.`,
    newWithoutKey: (noun) => `${agreeing(noun.hr, 'Novi', 'Nova', 'Novo')} ${noun.hr.one} nema ništa po čemu bi se ${agreeing(noun.hr, 'pronašao', 'pronašla', 'pronašlo')}, poput naziva ili id-a.`,
    alreadyThere: (noun, label) => `${hrFirst(noun, label)} već je u datoteci, pa se ne dodaje ponovno.`,
    fixedInFile: (noun, label, changeable) => `Kod ${noun.hr.of} aplikacija mijenja samo ${changeable}, pa se ${hrNamed(noun, label)} ispravlja u samoj datoteci.`,
    otherFields: (noun, label, changeable, others) => `Kod ${noun.hr.of} „${label}” aplikacija mijenja samo ${changeable}, a ova promjena mijenja i ${others}.`,
    stillHeld: (noun, label) => `Upis je stigao u datoteku, ali u njoj je još ${hrNamed(noun, label)}. Provjerite to u datoteci.`,
    notReadBack: (noun, label) => `Upis je stigao u datoteku, ali se ${hrNamed(noun, label)} ne čita onako kako je ${agreeing(noun.hr, 'upisan', 'upisana', 'upisano')}. Provjerite to u datoteci.`,
  },
  faults: {
    notADateCell: (name, text) => `${name} „${text}” nije ćelija s datumom`,
    noDate: (name) => `nema datuma ${name}`,
    goTogether: (first, second) => `${first} i ${second} idu zajedno, a popunjeno je samo jedno`,
    before: (laterName, later, earlierName, earlier) => `${laterName} ${later} je prije ${earlierName} ${earlier}`,
    notANumber: (name, text) => `${name} „${text}” nije broj`,
    none: (name) => `polje ${name} je prazno`,
    notAboveZero: (name) => `polje ${name} mora biti veće od nule`,
    notAPart: (name, text) => `${name} „${text}” nije dio veći od 0 i najviše 100, s najviše dvije decimale, poput 50 ili 33.33`,
    notAYear: (name, text) => `${name} „${text}” nije godina`,
    notAChoice: (word, name, _what, choices) => `„${word}” nije dopuštena vrijednost polja ${name}. Upotrijebite ${choices}`,
    notReadable: (name) => `polje ${name} ne može se pročitati`,
    noId: 'nema id-a, pa je redak izostavljen. U datoteci mu dajte id koji nema nijedan drugi redak ili obrišite redak i dodajte ga u aplikaciji',
    sharedId: 'ima isti id kao drugi redak, pa je redak izostavljen. U datoteci kopiranom retku dajte vlastiti id ili ga obrišite i dodajte u aplikaciji',
    settingUnknown: (key) => `ova Kuna ne poznaje postavku ${key}`,
  },
  label: {
    unnamed: domainCroatian.unnamed,
    day: shownDay,
    money: (field) => {
      const money = field?.money ?? null
      return money === null ? textOf(field) : formatMoney(money)
    },
    decimal: (field) => {
      const decimal = decimalOfText(textOf(field))
      return decimal === null ? textOf(field) : formatQuantity(decimal, LABEL_PLACES)
    },
    percent: (field) => withSign(hr.label.decimal(field), ' %'),
    month: (field) => {
      const month = parseMonthKey(textOf(field))
      return month === null ? textOf(field) : monthLabel(month)
    },
    rate: (text, rate) => (rate === null ? text : formatRate(rate.share)),
    rateFrom: (rate, from) => [rate, from].filter((part) => part !== '').join(' '),
    names: { from: 'od', into: 'u', month: 'mjesec', balance: 'saldo', due: 'dospijeće', paid: 'plaćeno' },
    ratio: (newer, older) => `${newer} za ${older}`,
  },
}

export const words = language === 'hr' ? hr : en

/** A problem the shared readers find, in one language's words. */
export function bookFaultIn(said: typeof en.faults, fault: BookFault): string {
  switch (fault.kind) {
    case 'field-not-a-date-cell':
      return said.notADateCell(fault.field, fault.text)
    case 'field-no-date':
      return said.noDate(fault.field)
    case 'fields-go-together':
      return said.goTogether(fault.first, fault.second)
    case 'field-before':
      return said.before(fault.later, fault.laterDay, fault.earlier, fault.earlierDay)
    case 'field-not-a-number':
      return said.notANumber(fault.field, fault.text)
    case 'field-blank':
      return said.none(fault.field, fault.noun ?? '')
    case 'field-not-above-zero':
      return said.notAboveZero(fault.field)
    case 'field-not-a-part':
      return said.notAPart(fault.field, fault.text)
    case 'field-not-a-year':
      return said.notAYear(fault.field, fault.text)
    case 'field-not-a-choice':
      return said.notAChoice(fault.word, fault.field, fault.noun ?? '', fault.choices.join(', '))
    case 'field-not-readable':
      return said.notReadable(fault.field)
    case 'no-id':
      return said.noId
    case 'shared-id':
      return said.sharedId
    case 'setting-unknown':
      return said.settingUnknown(fault.key)
  }
}

/** How each value of a list of choices reads in a label, by the list a part names, such as a trade's sides. A value worded as null reads as stored. */
export type LabelChoices = Readonly<Record<string, (text: string) => string | null>>

/** The word a table of choices gives a value, or null for a value the table lacks. */
export function choiceIn<Choice extends string>(table: Readonly<Record<Choice, string>>, text: string): string | null {
  return Object.hasOwn(table, text) ? table[text as Choice] : null
}

/** A record's label in the language on screen: the parts that are not blank, comma separated, or unnamed when none is left. */
export function labelInWords(label: RecordLabel, choices: LabelChoices = {}): string {
  const said = words.label
  const partInWords = (part: LabelPart): string => {
    if (typeof part === 'string') return part
    switch (part.kind) {
      case 'day':
        return said.day(part.field)
      case 'shown-day':
        return shownDay(part.field)
      case 'money':
        return said.money(part.field)
      case 'shown-amount': {
        const money = part.field?.money ?? null
        return money === null ? textOf(part.field) : formatPlainAmount(money)
      }
      case 'decimal': {
        const amount = said.decimal(part.field)
        return amount === '' ? '' : [amount, textOf(part.currency)].filter((text) => text !== '').join(' ')
      }
      case 'percent':
        return said.percent(part.field)
      case 'month':
        return said.month(part.field)
      case 'choice':
        return part.text === '' ? '' : (choices[part.among]?.(part.text) ?? part.text)
      case 'named': {
        const named = partInWords(part.part)
        return named === '' ? '' : `${said.names[part.name]} ${named}`
      }
      case 'ratio':
        return part.newer === '' && part.older === '' ? '' : said.ratio(part.newer, part.older)
      case 'rate':
        return said.rateFrom(said.rate(part.text, part.rate), partInWords({ kind: 'named', name: 'from', part: { kind: 'day', field: part.from } }))
    }
  }
  const shown = label.map(partInWords).filter((text) => text !== '')
  return shown.length === 0 ? said.unnamed : shown.join(', ')
}

/** Why a write would harm a record of another kind, in one language's words, each problem and the record's label as the app words them. */
export function dependentRefusalIn<P>(said: typeof en.refusals, refusal: DependentRefusal<P>, problemInWords: (problem: P) => string, recordLabelInWords: (label: RecordLabel) => string): string {
  const reasons = refusal.reasons.map(problemInWords).join(', ')
  const label = recordLabelInWords(refusal.label)
  return refusal.kind === 'dependent-left-out' ? said.leftOutThen(refusal.noun, label, reasons) : said.problemThen(refusal.noun, label, reasons)
}
