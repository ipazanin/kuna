import { IBKR_FLEX_RECIPE } from '../domain/ibkrFlexRecipe'
import type { MailReaderFault, MailReaderField } from '../domain/mailReaderTexts'
import type { RecipeMisfit } from '../../../../shared/recipes/domain/recipe'
import { words as mailWords } from '../../../../shared/mail/domain/words'
import { language } from '../../../../shared/text/language'
import type { EnglishForms, Translation } from '../../../../shared/text/translation'

// Croatian addresses the reader as vi, written lowercase inside a sentence. Buttons take the short imperative: Spremi, Pregledaj.
// Mail is pošta and one mail poruka. IBKR's report is izvješće, a recipe recept, a file datoteka, and the Investments app is Ulaganja.

/** IBKR's own names of the sections its query offers, which it shows in English whatever the language. */
const SECTIONS = IBKR_FLEX_RECIPE.sections.map((section) => section.name).join(', ')

const RECIPE = IBKR_FLEX_RECIPE.name

export const en = {
  step: {
    label: 'IBKR report',
    searching: 'Looking for the IBKR report in your mail',
    beforeBooks: 'Waits for the Investments file',
    seeList: 'See what it read',
    misfit: (name: string, reason: string) => `${name} does not fit. ${reason}.`,
    filesMisfit: (count: number): EnglishForms => ({ one: `${count} file does not fit.`, other: `${count} files do not fit.` }),
    /** Why a count of files does not fit, with the files as the subject. What to tick is in `fixes`. */
    whyMisfit: (_count: number, misfit: RecipeMisfit): EnglishForms => {
      switch (misfit.kind) {
        case 'not-readable':
          return { one: `It cannot be read as ${RECIPE}`, other: `They cannot be read as ${RECIPE}` }
        case 'no-root':
          return { one: `It does not start with ${misfit.root}, as ${RECIPE} does`, other: `They do not start with ${misfit.root}, as ${RECIPE} does` }
        case 'no-section':
          return { one: `It has no section ${misfit.section}, which ${RECIPE} has`, other: `They have no section ${misfit.section}, which ${RECIPE} has` }
        case 'no-column':
          return {
            one: `Its section ${misfit.section} has no field ${misfit.column}, which ${RECIPE} has`,
            other: `Their section ${misfit.section} has no field ${misfit.column}, which ${RECIPE} has`,
          }
      }
    },
    fixes: { 'no-section': 'Tick that section in the Flex Query.', 'no-column': 'Tick that field in the Flex Query.' },
    accessRanOut: 'The access to your mail ran out. Sync again to allow it.',
    stopped: 'Google turned the mail step away. Sync again to allow it.',
    noAccount: 'No account takes its rows from IBKR report by mail yet. Pick it for an account under Accounts.',
    seeAccounts: 'See the accounts',
    stoppedTitle: "Stopped reading IBKR's report mail",
    imported: (count: number): EnglishForms => ({ one: `imported ${count} record`, other: `imported ${count} records` }),
    importedTitle: (count: number): EnglishForms => ({ one: `Imported ${count} record from the IBKR report`, other: `Imported ${count} records from the IBKR report` }),
    waitsFor: (actions: string) => `Waits for you: ${actions}.`,
    waits: {
      rates: (currencies: string) => `fetch the ECB rates of ${currencies} again`,
      account: 'pick an account',
      instrument: (symbols: string) => `pick a holding for ${symbols}`,
      split: 'answer a split',
      'spin-off': 'answer a spin-off',
      'look-alike': 'say whether a row is a record in Kuna',
      asked: 'look at a row Kuna has not seen',
      waiting: 'look at a row that waits on another',
      skipped: 'look at a row Kuna cannot read',
      'worth-a-look': 'check a row the review marks as worth a look',
    },
    undoneKept: 'The rows you undid stay out until you review them.',
    importedElsewhere: 'Another device imported this report first. The next sync shows its rows.',
    review: (count: number): EnglishForms => ({ one: `${count} record to review`, other: `${count} records to review` }),
    refused: (reason: string) => `Nothing was imported. ${reason}`,
  },
  card: {
    title: 'IBKR report by mail',
    subtitle: 'IBKR can mail its Activity Flex report each day. Kuna reads it here and imports it by itself when there is nothing to ask. Anything else waits until you accept it.',
    on: 'Read the report from mail',
    onHelp: 'Each sync searches your mail. Kuna only reads it, and never marks, moves or files a mail.',
    off: 'Off',
    readFrom: (senders: readonly string[]) => `Reads mail from ${senders.join(', ')}`,
    senders: 'Sender',
    sendersHelp: 'The address IBKR mails from. Separate more than one with a comma.',
    subject: 'Subject contains',
    subjectHelp: 'Blank takes any subject.',
    contents: 'Words in the mail',
    contentsHelp: 'Gmail looks for these words. Blank takes any mail.',
    startDays: 'Each account under Accounts says from which day IBKR report by mail brings its rows. Earlier days stay as you typed or imported them.',
    unconfirmed: 'These filters are not confirmed yet',
    unconfirmedWhy: 'Kuna has not seen a real IBKR mail, so the sender is its best guess. The first sync that finds one confirms it.',
    format: `In IBKR's Flex Query, set the format to XML for the last 7 to 14 days, with the sections ${SECTIONS}. The query mails nothing until you tick it under Performance & Reports, Flex Queries, Flex Queries Delivery, with Email as the method.`,
    saved: 'IBKR report settings saved',
    notSaved: 'IBKR report settings not saved',
    lastSync: 'What the last sync read',
    readOn: (moment: string) => `Last read ${moment}`,
    noReadYet: 'No sync has read the mail yet.',
    searchedFrom: { newest: 'a week before the newest record from this report', since: 'the earliest start day of the accounts it fills' },
    noMailFound: 'No mail fits these filters. Check the sender and the subject against a real mail.',
    rowsRead: (name: string, rows: number): EnglishForms => ({ one: `${name}: ${rows} row read`, other: `${name}: ${rows} rows read` }),
    noFile: (format: string) => `This mail holds no ${format} file, so it was passed over.`,
  },
  review: {
    fresh: (count: number): EnglishForms => ({ one: `${count} record from the IBKR report waits for you.`, other: `${count} records from the IBKR report wait for you.` }),
    changed: (count: number): EnglishForms => ({ one: `The report now gives other figures for ${count} record.`, other: `The report now gives other figures for ${count} records.` }),
    asked: (count: number): EnglishForms => ({ one: `${count} row to look at.`, other: `${count} rows to look at.` }),
    open: 'Review',
    title: 'Review the IBKR report',
    description: 'A row is in Kuna already when a record holds its IBKR id. Nothing goes in until Accept, and one Undo takes all of it back.',
    accept: 'Accept',
    accepted: 'IBKR report accepted',
    notAccepted: 'Nothing accepted',
  },
  upload: {
    title: 'Upload a report',
    intro:
      'Choose an Activity Flex report in XML that you saved from IBKR or from its mail. You check every row before anything goes in. A row is in Kuna already, and skipped, when a record holds its IBKR id. A row with the account, day and amounts of a record you typed or imported asks whether it is that record.',
    drop: 'Drop the IBKR report here',
    orChoose: 'or choose an XML file',
  },
  guide: {
    title: 'IBKR report by mail',
    body: `IBKR can mail its Activity Flex report each day, so trades, dividends, tax withheld, conversions, deposits, interest and fees reach Investments with no upload. In IBKR's Client Portal, make an Activity Flex Query in XML for the last 7 to 14 days with the sections ${SECTIONS}. Saving the query does not mail it. Under Performance & Reports, Flex Queries, open Flex Queries Delivery, choose Email and tick the query. In Investments, Settings, General, turn on IBKR report by mail. Each sync reads what arrived and imports it by itself when it asks nothing, with Undo on the sync's step. Anything else waits for a review with one tap to accept and an Undo. A row Kuna has not seen, such as a corporate action or a corrected trade, is asked about and never guessed. It helps most for someone adding broker trades by hand or importing a statement.`,
  },
}

export const hr: Translation<typeof en> = {
  step: {
    label: 'Izvješće IBKR-a',
    searching: 'U pošti traži izvješće IBKR-a',
    beforeBooks: 'Čeka datoteku ulaganja',
    seeList: 'Pogledaj što je pročitano',
    misfit: (name, reason) => `${name} ne odgovara. ${reason}.`,
    filesMisfit: (count) => ({ one: `${count} datoteka ne odgovara.`, few: `${count} datoteke ne odgovaraju.`, other: `${count} datoteka ne odgovara.` }),
    whyMisfit: (_count, misfit) => {
      switch (misfit.kind) {
        case 'not-readable':
          return { one: `Ne može se pročitati kao ${RECIPE}`, few: `Ne mogu se pročitati kao ${RECIPE}`, other: `Ne mogu se pročitati kao ${RECIPE}` }
        case 'no-root':
          return { one: `Ne počinje s ${misfit.root}, kao ${RECIPE}`, few: `Ne počinju s ${misfit.root}, kao ${RECIPE}`, other: `Ne počinju s ${misfit.root}, kao ${RECIPE}` }
        case 'no-section':
          return {
            one: `Nema odjeljka ${misfit.section}, koji ${RECIPE} ima`,
            few: `Nemaju odjeljka ${misfit.section}, koji ${RECIPE} ima`,
            other: `Nemaju odjeljka ${misfit.section}, koji ${RECIPE} ima`,
          }
        case 'no-column':
          return {
            one: `Odjeljak ${misfit.section} nema polja ${misfit.column}, koje ${RECIPE} ima`,
            few: `Odjeljak ${misfit.section} u njima nema polja ${misfit.column}, koje ${RECIPE} ima`,
            other: `Odjeljak ${misfit.section} u njima nema polja ${misfit.column}, koje ${RECIPE} ima`,
          }
      }
    },
    fixes: { 'no-section': 'Označite taj odjeljak u upitu Flex Query.', 'no-column': 'Označite to polje u upitu Flex Query.' },
    accessRanOut: 'Pristup pošti je istekao. Sinkronizirajte ponovno da ga dopustite.',
    stopped: 'Google je odbio korak pošte. Sinkronizirajte ponovno da ga dopustite.',
    noAccount: 'Nijedan račun još ne dobiva retke iz izvješća IBKR-a poštom. Odaberite ga za račun pod Računi.',
    seeAccounts: 'Pogledaj račune',
    stoppedTitle: 'Pošta s izvješćem IBKR-a više se ne čita',
    imported: (count) => ({ one: `uvezen je ${count} zapis`, few: `uvezena su ${count} zapisa`, other: `uvezeno je ${count} zapisa` }),
    importedTitle: (count) => ({
      one: `Iz izvješća IBKR-a uvezen je ${count} zapis`,
      few: `Iz izvješća IBKR-a uvezena su ${count} zapisa`,
      other: `Iz izvješća IBKR-a uvezeno je ${count} zapisa`,
    }),
    waitsFor: (actions) => `Čeka vas: ${actions}.`,
    waits: {
      rates: (currencies) => `ponovno dohvatiti tečajeve ESB-a za ${currencies}`,
      account: 'odabrati račun',
      instrument: (symbols) => `odabrati poziciju za ${symbols}`,
      split: 'odgovoriti na podjelu dionica',
      'spin-off': 'odgovoriti na izdvajanje',
      'look-alike': 'reći je li redak zapis u Kuni',
      asked: 'pogledati redak koji Kuna još nije vidjela',
      waiting: 'pogledati redak koji čeka drugi redak',
      skipped: 'pogledati redak koji Kuna ne može pročitati',
      'worth-a-look': 'provjeriti redak koji pregled označava kao vrijedan pogleda',
    },
    undoneKept: 'Retci koje ste poništili ostaju izvan dok ih ne pregledate.',
    importedElsewhere: 'Drugi je uređaj prvi uvezao ovo izvješće. Sljedeća sinkronizacija pokazuje njegove retke.',
    review: (count) => ({ one: `Za pregled: ${count}`, few: `Za pregled: ${count}`, other: `Za pregled: ${count}` }),
    refused: (reason) => `Ništa nije uvezeno. ${reason}`,
  },
  card: {
    title: 'Izvješće IBKR-a poštom',
    subtitle: 'IBKR svaki dan može poslati svoje izvješće Activity Flex. Kuna ga čita ovdje i sama ga uvozi kad nema što pitati. Sve ostalo čeka da ga prihvatite.',
    on: 'Čitaj izvješće iz pošte',
    onHelp: 'Svaka sinkronizacija pretražuje poštu. Kuna je samo čita i nikad ne označava, ne premješta ni ne sprema poruke.',
    off: 'Isključeno',
    readFrom: (senders) => `Čita poštu od ${senders.join(', ')}`,
    senders: 'Pošiljatelj',
    sendersHelp: 'Adresa s koje IBKR šalje. Više adresa odvojite zarezom.',
    subject: 'Predmet sadrži',
    subjectHelp: 'Prazno prihvaća svaki predmet.',
    contents: 'Riječi u poruci',
    contentsHelp: 'Gmail traži te riječi. Prazno prihvaća svaku poruku.',
    startDays: 'Svaki račun pod Računi kaže od kojeg dana izvješće IBKR-a poštom donosi njegove retke. Raniji dani ostaju kako ste ih upisali ili uvezli.',
    unconfirmed: 'Ovi filtri još nisu potvrđeni',
    unconfirmedWhy: 'Kuna još nije vidjela pravu poruku IBKR-a, pa je pošiljatelj njezina najbolja procjena. Prva sinkronizacija koja je pronađe to potvrđuje.',
    format: `U IBKR-ovu upitu Flex Query postavite format XML za zadnjih 7 do 14 dana, s odjeljcima: ${SECTIONS}. Upit ne stiže poštom dok ga ne označite pod Performance & Reports, Flex Queries, Flex Queries Delivery, s načinom Email.`,
    saved: 'Postavke izvješća IBKR-a su spremljene',
    notSaved: 'Postavke izvješća IBKR-a nisu spremljene',
    lastSync: 'Što je pročitala zadnja sinkronizacija',
    readOn: (moment) => `Zadnje čitanje: ${moment}`,
    noReadYet: 'Nijedna sinkronizacija još nije pročitala poštu.',
    searchedFrom: { newest: 'tjedan dana prije najnovijeg zapisa iz ovog izvješća', since: 'najranijeg početnog dana računa koje puni' },
    noMailFound: 'Nijedna poruka ne odgovara ovim filtrima. Provjerite pošiljatelja i predmet prema pravoj poruci.',
    rowsRead: (name, rows) => ({ one: `${name}: pročitan je ${rows} redak`, few: `${name}: pročitana su ${rows} retka`, other: `${name}: pročitano je ${rows} redaka` }),
    noFile: (format) => `Ova poruka nema datoteke ${format}, pa je preskočena.`,
  },
  review: {
    fresh: (count) => ({
      one: `Iz izvješća IBKR-a čeka vas ${count} novi zapis.`,
      few: `Iz izvješća IBKR-a čekaju vas ${count} nova zapisa.`,
      other: `Iz izvješća IBKR-a čeka vas ${count} novih zapisa.`,
    }),
    changed: (count) => ({
      one: `Izvješće sada daje druge iznose za ${count} zapis.`,
      few: `Izvješće sada daje druge iznose za ${count} zapisa.`,
      other: `Izvješće sada daje druge iznose za ${count} zapisa.`,
    }),
    asked: (count) => ({ one: `${count} redak za pregled.`, few: `${count} retka za pregled.`, other: `${count} redaka za pregled.` }),
    open: 'Pregledaj',
    title: 'Pregled izvješća IBKR-a',
    description: 'Redak je već u Kuni kad neki zapis ima njegovu oznaku iz IBKR-a. Ništa ne ulazi prije nego što prihvatite, a jedno poništavanje vraća sve.',
    accept: 'Prihvati',
    accepted: 'Izvješće IBKR-a je prihvaćeno',
    notAccepted: 'Ništa nije prihvaćeno',
  },
  upload: {
    title: 'Učitaj izvješće',
    intro:
      'Odaberite izvješće Activity Flex u formatu XML koje ste spremili iz IBKR-a ili iz njegove poruke. Svaki redak provjerite prije nego što išta uđe. Redak je već u Kuni, pa se preskače, kad neki zapis ima njegovu oznaku iz IBKR-a. Redak s računom, danom i iznosima zapisa koji ste upisali ili uvezli pita je li to taj zapis.',
    drop: 'Ispusti izvješće IBKR-a ovdje',
    orChoose: 'ili odaberi datoteku XML',
  },
  guide: {
    title: 'Izvješće IBKR-a poštom',
    body: `IBKR svaki dan može poslati svoje izvješće Activity Flex, pa transakcije, dividende, obustavljeni porez, konverzije, uplate, kamate i naknade stižu u Ulaganja bez ručnog učitavanja. U IBKR-ovu Client Portalu napravite Activity Flex Query u formatu XML za zadnjih 7 do 14 dana, s odjeljcima: ${SECTIONS}. Spremljen upit još ne stiže poštom. Pod Performance & Reports, Flex Queries otvorite Flex Queries Delivery, odaberite Email i označite upit. U Ulaganjima, Postavke, Općenito, uključite Izvješće IBKR-a poštom. Svaka sinkronizacija pročita što je stiglo i sama to uvozi kad ništa ne pita, s poništavanjem na koraku sinkronizacije. Sve ostalo čeka pregled, s prihvaćanjem jednim dodirom i poništavanjem. Redak kakav Kuna još nije vidjela ide vama na pitanje i nikad se ne nagađa, primjerice korporativna akcija ili ispravljena transakcija. Najviše pomaže onome tko transakcije brokera upisuje ručno ili učitava izvod.`,
  },
}

export const words = language === 'hr' ? hr : en

/** What each field of the mail card says it lacks: senders their help, and a phrase Gmail cannot search for the mail search's wording of its fault. */
export function mailReaderErrors(faults: Readonly<Record<MailReaderField, MailReaderFault | null>>): Readonly<Record<MailReaderField, string | null>> {
  const text = (field: MailReaderField): string | null => {
    const fault = faults[field]
    if (fault === null) return null
    return fault.kind === 'unsearchable' ? mailWords.searchFault(fault.search) : words.card.sendersHelp
  }
  return { senders: text('senders'), subject: text('subject'), contents: text('contents') }
}
