import type { RecordNoun } from '../storage/domain/recordKind'
import { capitalised } from '../text/capitalised'
import { language } from '../text/language'
import type { Translation } from '../text/translation'

// Croatian addresses the reader as vi, written lowercase inside a sentence. Buttons take the short imperative: Spremi, Poništi, Obriši.

export const en = {
  homeLink: 'Kuna, Home',
  loadingScreen: 'Loading the screen',
  privacy: 'Privacy',
  terms: 'Terms',
  saving: 'Saving…',
  /** A flag on a card, such as a category hidden from the pickers. */
  yes: 'yes',
  no: 'no',
  confirmedRowMoves: 'You confirmed this row. This change files it under another category.',
  proposalUndoEnded: 'Undo ended, as something else was changed since.',
  proposalChangedOnAccept: 'The change would no longer be the one on this card. Ask the chat again.',
  importCardAlone: (operations: string) =>
    `An import card holds only the rows it imports. Propose ${operations} on a card of its own first, and the import on the next card once that one is accepted.`,
  nothingWouldChange: 'Nothing would change.',
  tooManyChanges: (changeCount: number, mostCount: number) => `That is ${changeCount} changes. A card holds ${mostCount}.`,
  proposeFewer: 'Propose fewer, and then the rest.',
  /** Why a step every app's operations read the same way is refused. */
  stepRefusals: {
    notADay: (text: string) => `${text} does not read as a day such as 2026-10-31.`,
    notOneOf: (field: string, choices: string) => `${field} is one of ${choices}.`,
    recordGone: 'That record is no longer in the file.',
    notAnAmount: (amount: number) => `${amount} is not an amount in euros of zero or more, with at most two decimals.`,
    kindNotOnCard: (noun: RecordNoun) => `The chat writes no ${noun.en.many} from this card.`,
    oneToACard: (operation: string) => `${operation} goes one to a card. Propose the first, and the next once it is answered.`,
    otherCurrency: (ref: string, figureCurrency: string, bookedCurrency: string) =>
      `${ref} is in ${figureCurrency} and this amount is booked in ${bookedCurrency}. Use a figure in ${bookedCurrency}, or ask the person for the amount in ${bookedCurrency}.`,
  },
  /** Why the chat's work_out did not work out a sum. None repeats what the model wrote. */
  sumRefusals: {
    noAmounts: 'Give at least one amount.',
    notARef: 'That is not a figure ref Kuna handed out in this chat. Read the figure first and use its ref.',
    notAnAmount: 'An amount is a figure ref such as f3, or decimal text of zero or more with at most two decimals, such as 300.00.',
    notRead: 'That amount was neither read in this chat nor typed by the person. Read it first and use its ref.',
    noCurrency: 'An amount written as text needs its currency code, such as EUR.',
    twoCurrencies: 'Those amounts are in more than one currency. Kuna works out a sum in one currency only.',
    notAPlainNumber: 'Multiply or divide an amount only by a plain number above zero, such as 2 for a half.',
  },
  fileMade: (app: string) => `Kuna makes the ${app} file in this browser.`,
  fileRemovedAgain: 'The chat can remove it again while this page is open. Later, Delete on the app’s Settings removes it.',
  fileRemoved: (app: string) => `Kuna deletes the ${app} file from this browser, with all it holds.`,
  fileNotMade: 'Kuna could not make the file.',
  fileNotRemoved: 'Kuna could not remove the file, so it stays.',
  fileThereAlready: (app: string) => `${app} has a file on this device already, so nothing was made.`,
  fileNotOpen: (app: string) => `The ${app} file is not open on this device.`,
  /** The line for a run of days that changes source, by the days and the names of the sources. */
  sourceDays: {
    always: 'Every day',
    onwards: (from: string) => `From ${from} on`,
    upTo: (to: string) => `Up to ${to}`,
    handed: (days: string, before: string, after: string) => `${days}: “${before}” gives way to “${after}”.`,
    given: (days: string, after: string) => `${days}: “${after}” brings its rows.`,
  },
  outsideServices:
    "The outside services the app uses, each with whether Kuna holds a key for it here and how it stands: a price vendor, a bank link, the Google sign-in, the mail reader or the AI company. A key, a token or a session never leaves. Only whether it is there does. Nothing here says a key was tested and works, as a Test's answer is not kept.",
}

export const hr: Translation<typeof en> = {
  homeLink: 'Kuna, Početna',
  loadingScreen: 'Učitavanje zaslona',
  privacy: 'Privatnost',
  terms: 'Uvjeti',
  saving: 'Spremanje…',
  yes: 'da',
  no: 'ne',
  confirmedRowMoves: 'Ovaj ste redak potvrdili. Ova ga promjena razvrstava u drugu kategoriju.',
  proposalUndoEnded: 'Poništavanje je isteklo jer je u međuvremenu promijenjeno nešto drugo.',
  proposalChangedOnAccept: 'Promjena više ne bi bila ona s ove kartice. Pitajte ponovno u razgovoru.',
  importCardAlone: (operations) => `Kartica uvoza sadrži samo retke koje uvozi. Najprije predložite ${operations} na vlastitoj kartici, a uvoz na sljedećoj kad se ta prihvati.`,
  nothingWouldChange: 'Ništa se ne bi promijenilo.',
  tooManyChanges: (changeCount, mostCount) => `Broj promjena: ${changeCount}. Kartica ih sadrži najviše ${mostCount}.`,
  proposeFewer: 'Predložite manje promjena, a zatim ostatak.',
  stepRefusals: {
    notADay: (text) => `${text} nije dan u obliku 2026-10-31.`,
    notOneOf: (field, choices) => `Polje ${field} prima jedno od: ${choices}.`,
    recordGone: 'Taj zapis više nije u datoteci.',
    notAnAmount: (amount) => `${amount} nije iznos u eurima od nula ili više, s najviše dvije decimale.`,
    kindNotOnCard: (noun) => `Razgovor s ove kartice ne zapisuje ${noun.hr.other}.`,
    oneToACard: (operation) => `Kartica drži samo jednu operaciju ${operation}. Predložite prvu, a sljedeću kad se na nju odgovori.`,
    otherCurrency: (ref, figureCurrency, bookedCurrency) =>
      `${ref} je u valuti ${figureCurrency}, a ovaj se iznos knjiži u valuti ${bookedCurrency}. Upotrijebite iznos u valuti ${bookedCurrency} ili pitajte osobu za iznos u valuti ${bookedCurrency}.`,
  },
  sumRefusals: {
    noAmounts: 'Navedite barem jedan iznos.',
    notARef: 'To nije oznaka iznosa koju je Kuna dala u ovom razgovoru. Najprije pročitajte iznos i upotrijebite njegovu oznaku.',
    notAnAmount: 'Iznos je oznaka iznosa poput f3 ili decimalni tekst od nula ili više s najviše dvije decimale, poput 300.00.',
    notRead: 'Taj iznos nije pročitan u ovom razgovoru niti ga je osoba upisala. Najprije ga pročitajte i upotrijebite njegovu oznaku.',
    noCurrency: 'Iznos napisan kao tekst treba oznaku valute, poput EUR.',
    twoCurrencies: 'Ti su iznosi u više valuta. Kuna izračunava zbroj samo u jednoj valuti.',
    notAPlainNumber: 'Iznos množite ili dijelite samo običnim brojem većim od nule, poput 2 za polovinu.',
  },
  fileMade: (app) => `Kuna izrađuje datoteku aplikacije ${app} u ovom pregledniku.`,
  fileRemovedAgain: 'Razgovor je može ponovno ukloniti dok je ova stranica otvorena. Kasnije je uklanja Obriši u postavkama aplikacije.',
  fileRemoved: (app) => `Kuna briše datoteku aplikacije ${app} iz ovog preglednika, sa svime što drži.`,
  fileNotMade: 'Kuna nije mogla izraditi datoteku.',
  fileNotRemoved: 'Kuna nije mogla ukloniti datoteku, pa ostaje.',
  fileThereAlready: (app) => `${app} već ima datoteku na ovom uređaju, pa ništa nije izrađeno.`,
  fileNotOpen: (app) => `Datoteka aplikacije ${app} nije otvorena na ovom uređaju.`,
  sourceDays: {
    always: 'svih dana',
    onwards: (from) => `od ${from} nadalje`,
    upTo: (to) => `do ${to}`,
    handed: (days, before, after) => `${capitalised(days)} izvor „${before}” ustupa mjesto izvoru „${after}”.`,
    given: (days, after) => `${capitalised(days)} dane puni izvor „${after}”.`,
  },
  outsideServices:
    'Vanjske usluge koje aplikacija koristi, svaka s time drži li Kuna ključ za nju ovdje i kako stoji: dobavljač cijena, veza s bankom, prijava u Google, čitanje pošte ili AI tvrtka. Ključ, token ili sesija nikad ne odlaze. Odlazi samo je li ih ima. Ništa ovdje ne kaže da je ključ provjeren i da radi jer se odgovor testa ne čuva.',
}

/** The maker's name and contact read the same in both languages. */
export const companyFooter = { name: 'Domain Software Solutions d.o.o.', email: 'ivan.pazanin1996@gmail.com' }

export const words = language === 'hr' ? hr : en
