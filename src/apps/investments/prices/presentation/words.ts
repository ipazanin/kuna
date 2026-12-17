import type { FailureReason, PricesFileRefusal } from '../domain/pricesFile'
import { language } from '../../../../shared/text/language'
import { listInWords } from '../../../../shared/text/listInWords'
import type { EnglishForms, Translation } from '../../../../shared/text/translation'
import { withFullStop } from '../../../../shared/text/withFullStop'

// Croatian addresses the reader as vi, written lowercase inside a sentence. Buttons take the short imperative: Spremi, Ukloni, Provjeri.
// A vendor's name leads its Croatian line before a colon, so no verb has to agree with it.

type Reasons = Readonly<Record<FailureReason, (vendor: string) => string>>

const failureEn: Reasons = {
  'no-key': (vendor) => `No ${vendor} key in this browser.`,
  'no-answer': (vendor) => `${vendor} did not answer.`,
  refused: (vendor) => `${vendor} refused the request.`,
  'unknown-symbol': (vendor) => `${vendor} does not know the symbol.`,
  limit: (vendor) => `${vendor}'s limit was reached.`,
  'not-on-free-key': (vendor) => `${vendor} keeps it for paid keys.`,
  unreadable: (vendor) => `${vendor}'s answer could not be read.`,
  message: (vendor) => `${vendor} sent a message instead of closes.`,
}

const testEn: Reasons = {
  'no-key': () => 'Save a key first.',
  'no-answer': (vendor) => `${vendor} did not answer.`,
  refused: (vendor) => `${vendor} refused the key.`,
  'unknown-symbol': (vendor) => `${vendor} did not take the request. Check the key.`,
  limit: (vendor) => `${vendor}'s limit is reached for now. Try again later.`,
  'not-on-free-key': (vendor) => `${vendor} wants a paid key for this.`,
  unreadable: (vendor) => `${vendor}'s answer could not be read.`,
  message: (vendor) => `${vendor} sent a message instead of an answer. Try again later.`,
}

export const en = {
  card: {
    title: 'Prices',
    subtitle: 'Kuna fetches the closes once a day. A source that needs a free key of your own has it here, and the keys stay in this browser while no file of yours is on Drive.',
    subtitleOnDrive:
      'Kuna fetches the closes once a day. A source that needs a free key of your own has it here. Each sync saves them to your Google account, hidden from Drive, so every browser you sign in to gets them. They never go into the Investments file or the prices file.',
  },
  closesImport: {
    title: 'Import closes',
    subtitle:
      "A CSV of daily closes for each holding, named after its symbol, such as SXR8.DE.csv, with Date and Close columns. Yahoo's history download works as it is. Kuna takes Close, the close as traded, and fetches only the days after the last one.",
    drop: 'Drop CSV files of closes here',
    dropMore: 'or click to choose them, one or many',
    holding: 'Holding',
    notSet: 'Not set',
    leftOut: 'A file that matches no holding is left out.',
    noMatch: 'No holding has this symbol. Pick the one it is for.',
    twoMatch: 'More than one holding has this symbol. Pick the one it is for.',
    adds: (added: number, days: string, replaced: number) => `Adds ${added} ${added === 1 ? 'day' : 'days'} ${days}${replaced === 0 ? '' : `, in place of ${replaced} already there`}.`,
    currency: (currency: string) => `Read as closes in ${currency}, the holding's quote currency.`,
    gap: (days: string) => `The file starts after the first buy, so it has no close for the days ${days}.`,
    refused: {
      empty: 'The file holds no closes.',
      'no-columns': 'The file has no Date or no Close column.',
      'ambiguous-dates': 'Its dates read both day first and month first. Save them as yyyy-mm-dd.',
      unreadable: (line: number) => `Line ${line} cannot be read.`,
      'repeated-day': (day: string) => `${day} comes twice.`,
    },
    import: (count: number): EnglishForms => ({ one: 'Import closes of 1 holding', other: `Import closes of ${count} holdings` }),
    imported: (count: number): EnglishForms => ({ one: 'Closes of 1 holding imported', other: `Closes of ${count} holdings imported` }),
    importedNote: 'Kuna fetches only the days after the last close.',
    notImported: 'Closes not imported',
    clear: 'Clear',
  },
  lastFetchTitle: 'Last fetch',
  lastFetchSubtitle: 'Kuna asks only for the closes it does not have yet, once a day and again for what is missing.',
  offers: 'Gives',
  capabilities: {
    closes: 'daily closes',
    rates: 'euro exchange rates',
    splits: 'splits',
    profiles: 'company profiles',
    fundProfiles: 'fund profiles',
    dividends: 'announced dividends',
    search: 'symbol search',
  },
  freeLimits: (perMinute: number | null, perDay: number | null, needsKey: boolean) =>
    perMinute === null && perDay === null
      ? 'States no limits.'
      : `${needsKey ? 'A free key takes' : 'It takes'} ${listInWords([perMinute === null ? null : `${perMinute} requests a minute`, perDay === null ? null : `${perDay} a day`].filter((part) => part !== null))}.`,
  usedToday: (count: number, perDay: number | null) => (perDay === null ? `Asked ${count} times today from this browser.` : `Asked ${count} of ${perDay} times today from this browser.`),
  lastFetched: 'Fetched',
  neverFetched: 'Not yet',
  fetching: 'Fetching prices',
  today: {
    fetch: 'Fetch today',
    noKey: "Today's prices need a free price key.",
    nothingQuoted: 'No holding has a price during the day on a free key.',
    beforeClose: (hour: number) => `Today's closes come after ${hour}:00. Fetch again then.`,
    allIn: "Today's closes are in. The rest come with tomorrow's fetch.",
    failed: (count: number): EnglishForms => ({ one: '1 holding got no price for today.', other: `${count} holdings got no price for today.` }),
  },
  fetchingCount: (asked: number, of: number) => `Fetching prices: ${asked} of ${of}`,
  minutesLeft: (minutes: number): EnglishForms => ({ one: 'about a minute left', other: `about ${minutes} minutes left` }),
  waiting: (seconds: number, vendor: string, perMinute: number | null): EnglishForms =>
    perMinute === null
      ? { one: `${vendor} asks Kuna to slow down, waiting 1 second`, other: `${vendor} asks Kuna to slow down, waiting ${seconds} seconds` }
      : { one: `${vendor} allows ${perMinute} a minute, waiting 1 second`, other: `${vendor} allows ${perMinute} a minute, waiting ${seconds} seconds` },
  lastCounts: (asked: number, alreadyCurrent: number) => (asked === 0 ? `Every series was up to date, ${alreadyCurrent} in all.` : `Asked for ${asked} series, ${alreadyCurrent} already up to date.`),
  lastFacts: (asked: number): EnglishForms => ({ one: 'Asked for 1 fact about the holdings.', other: `Asked for ${asked} facts about the holdings.` }),
  factsLeft: (left: number): EnglishForms => ({ one: "1 is left for tomorrow by a vendor's daily limit.", other: `${left} are left for tomorrow by a vendor's daily limit.` }),
  fetchNow: 'Fetch now',
  failures: {
    title: (count: number): EnglishForms => ({ one: 'The last fetch got nothing for 1 series', other: `The last fetch got nothing for ${count} series` }),
    rates: (currency: string) => `${currency} rates`,
    series: (count: number): EnglishForms => ({ one: '1 series', other: `${count} series` }),
    reason: failureEn,
  },
  advice: {
    'no-key': (vendor: string) => `Add your ${vendor} key in the Prices settings.`,
    'no-answer': () => 'Kuna asks again later today.',
    refused: () => 'Kuna asks again on the next fetch.',
    'unknown-symbol': () => 'Check its symbol and price source on the holding.',
    limit: () => 'Kuna asks again later today.',
    'not-on-free-key': () => 'Enter its prices by hand on the holding, or pick another source.',
    unreadable: () => 'Kuna asks again on the next fetch.',
    message: () => 'Kuna asks again later today.',
    toSettings: 'Prices settings',
    keyBelow: (vendor: string) => `Add your ${vendor} key below.`,
    addKey: 'Add a key',
    addKeyFor: (vendor: string) => `Add a key for ${vendor}`,
  },
  vendors: 'Where prices come from',
  needsNoKey: 'Needs no key.',
  key: (vendor: string) => `${vendor} key`,
  claim: 'Get a free key',
  answers: 'It answers.',
  testFailed: testEn,
  run: {
    written: 'Prices fetched',
    allFetched: 'Every series is up to date.',
    busy: 'Another tab is fetching prices',
    current: 'The prices are already fetched',
    currentNote: 'Another browser wrote them today.',
    busyNote: 'This tab shows them once that fetch has written them and the next sync reads them.',
    failed: 'Prices not fetched',
    running: 'A fetch is under way',
    runningNote: 'Its count shows on this card.',
  },
  step: {
    label: 'Prices',
    reading: 'Reading the prices file',
    unchanged: 'Up to date',
    read: 'Read the latest prices',
    settings: 'Settings',
    checks: 'Portfolio checks',
  },
  refused: {
    'not-json': 'The prices file is not JSON, so Kuna left it as it is.',
    'not-prices': 'The prices file holds something else, so Kuna left it as it is.',
    newer: 'A newer version of Kuna wrote the prices file. Reload Kuna to read it.',
    'not-in-shape': 'The prices file is not in the shape Kuna writes, so Kuna left it as it is.',
  } satisfies Record<PricesFileRefusal, string>,
  status: {
    behind: 'Prices are behind',
    behindNote: (day: string) => `The newest close is from ${day}.`,
    none: 'No prices yet. Add a free key in Settings to fetch them.',
    noCloses: 'No closes yet. The next fetch brings them.',
    fetchProblem: 'The last fetch did not work',
    settings: 'Prices in Settings',
  },
}

export const hr: Translation<typeof en> = {
  card: {
    title: 'Cijene',
    subtitle: 'Kuna jednom dnevno dohvaća zaključne cijene. Izvor kojem treba vaš besplatni ključ ima ga ovdje, a ključevi ostaju u ovom pregledniku dok nijedna vaša datoteka nije na Driveu.',
    subtitleOnDrive:
      'Kuna jednom dnevno dohvaća zaključne cijene. Izvor kojem treba vaš besplatni ključ ima ga ovdje. Svaka ih sinkronizacija sprema na vaš Google račun, u skrivenu mapu koju Drive ne prikazuje, pa ih dobiva svaki preglednik u kojem ste prijavljeni. Nikad ne idu u datoteku ulaganja ni u datoteku cijena.',
  },
  closesImport: {
    title: 'Uvoz zaključnih cijena',
    subtitle:
      'CSV dnevnih zaključnih cijena za svaku poziciju, nazvan po njezinoj oznaci, npr. SXR8.DE.csv, sa stupcima Date i Close. Yahoova preuzeta povijest radi takva kakva jest. Kuna uzima Close, cijenu kako se trgovalo, i dohvaća samo dane nakon zadnje.',
    drop: 'Ovdje ispustite CSV datoteke zaključnih cijena',
    dropMore: 'ili klikni i odaberi jednu ili više',
    holding: 'Pozicija',
    notSet: 'Nije postavljeno',
    leftOut: 'Datoteka koja ne odgovara nijednoj poziciji ne uvozi se.',
    noMatch: 'Nijedna pozicija nema ovu oznaku. Odaberite onu za koju je.',
    twoMatch: 'Ovu oznaku ima više pozicija. Odaberite onu za koju je.',
    adds: (added, days, replaced) => withFullStop(`Dodaje dana: ${added}, ${days}${replaced === 0 ? '' : `, umjesto ${replaced} već unesenih`}`),
    currency: (currency) => `Čita se kao zaključne cijene u valuti ${currency}, valuti kotacije pozicije.`,
    gap: (days) => withFullStop(`Datoteka počinje nakon prve kupnje, pa za dane ${days} nema njezine cijene`),
    refused: {
      empty: 'Datoteka nema zaključnih cijena.',
      'no-columns': 'Datoteka nema stupac Date ili Close.',
      'ambiguous-dates': 'Datumi se čitaju i s danom i s mjesecom na prvom mjestu. Spremite ih kao gggg-mm-dd.',
      unreadable: (line) => `Redak ${line} ne može se pročitati.`,
      'repeated-day': (day) => `${day} se pojavljuje dvaput.`,
    },
    import: (count) => ({ one: `Uvezi cijene ${count} pozicije`, few: `Uvezi cijene ${count} pozicije`, other: `Uvezi cijene ${count} pozicija` }),
    imported: (count) => ({ one: `Uvezene su cijene ${count} pozicije`, few: `Uvezene su cijene ${count} pozicije`, other: `Uvezene su cijene ${count} pozicija` }),
    importedNote: 'Kuna dohvaća samo dane nakon zadnje zaključne cijene.',
    notImported: 'Cijene nisu uvezene',
    clear: 'Očisti',
  },
  lastFetchTitle: 'Zadnje dohvaćanje',
  lastFetchSubtitle: 'Kuna traži samo zaključne cijene koje još nema, jednom dnevno i ponovno za ono što nedostaje.',
  offers: 'Daje',
  capabilities: {
    closes: 'dnevne zaključne cijene',
    rates: 'tečajeve eura',
    splits: 'podjele dionica',
    profiles: 'profile tvrtki',
    fundProfiles: 'profile fondova',
    dividends: 'najavljene dividende',
    search: 'pretragu simbola',
  },
  freeLimits: (perMinute, perDay, needsKey) =>
    perMinute === null && perDay === null
      ? 'Ne navodi ograničenja.'
      : `${needsKey ? 'Besplatni ključ prima' : 'Prima'} ${listInWords([perMinute === null ? null : `${perMinute} zahtjeva u minuti`, perDay === null ? null : `${perDay} dnevno`].filter((part) => part !== null))}.`,
  usedToday: (count, perDay) => (perDay === null ? `Danas zatraženo ${count} puta iz ovog preglednika.` : `Danas zatraženo ${count} od ${perDay} puta iz ovog preglednika.`),
  lastFetched: 'Dohvaćeno',
  neverFetched: 'Još nije',
  fetching: 'Dohvaćanje cijena',
  today: {
    fetch: 'Dohvati danas',
    noKey: 'Današnje cijene trebaju besplatni ključ za cijene.',
    nothingQuoted: 'Nijedna pozicija nema cijenu tijekom dana uz besplatni ključ.',
    beforeClose: (hour) => `Današnja zatvaranja stižu nakon ${hour}:00. Tada dohvatite ponovno.`,
    allIn: 'Današnja zatvaranja su tu. Ostalo stiže sa sutrašnjim dohvatom.',
    failed: (count) => ({
      one: `${count} pozicija nije dobila današnju cijenu.`,
      few: `${count} pozicije nisu dobile današnju cijenu.`,
      other: `${count} pozicija nije dobilo današnju cijenu.`,
    }),
  },
  fetchingCount: (asked, of) => `Dohvaćanje cijena: ${asked} od ${of}`,
  minutesLeft: (minutes) => ({ one: minutes === 1 ? 'još otprilike minutu' : `još otprilike ${minutes} minutu`, few: `još otprilike ${minutes} minute`, other: `još otprilike ${minutes} minuta` }),
  waiting: (seconds, vendor, perMinute) => {
    const said = perMinute === null ? `${vendor}: traži sporije slanje` : `${vendor}: dopušta ${perMinute} u minuti`
    return { one: `${said}, čeka se ${seconds} sekundu`, few: `${said}, čeka se ${seconds} sekunde`, other: `${said}, čeka se ${seconds} sekundi` }
  },
  lastCounts: (asked, alreadyCurrent) => (asked === 0 ? `Svi nizovi bili su ažurni, njih ${alreadyCurrent}.` : `Zatraženo nizova: ${asked}, već ažurnih: ${alreadyCurrent}.`),
  lastFacts: (asked) => ({
    one: `Zatražen je ${asked} podatak o pozicijama.`,
    few: `Zatražena su ${asked} podatka o pozicijama.`,
    other: `Zatraženo je ${asked} podataka o pozicijama.`,
  }),
  factsLeft: (left) => ({
    one: `${left} podatak ostaje za sutra zbog dnevnog ograničenja izvora.`,
    few: `${left} podatka ostaju za sutra zbog dnevnog ograničenja izvora.`,
    other: `${left} podataka ostaje za sutra zbog dnevnog ograničenja izvora.`,
  }),
  fetchNow: 'Dohvati sada',
  failures: {
    title: (count) => ({
      one: `Zadnje dohvaćanje nije dobilo ništa za ${count} niz`,
      few: `Zadnje dohvaćanje nije dobilo ništa za ${count} niza`,
      other: `Zadnje dohvaćanje nije dobilo ništa za ${count} nizova`,
    }),
    rates: (currency) => `Tečajevi ${currency}`,
    series: (count) => ({ one: `${count} niz`, few: `${count} niza`, other: `${count} nizova` }),
    reason: {
      'no-key': (vendor) => `${vendor}: u ovom pregledniku nema ključa.`,
      'no-answer': (vendor) => `${vendor}: nema odgovora.`,
      refused: (vendor) => `${vendor}: zahtjev je odbijen.`,
      'unknown-symbol': (vendor) => `${vendor}: oznaka nije poznata.`,
      limit: (vendor) => `${vendor}: dosegnuto je ograničenje.`,
      'not-on-free-key': (vendor) => `${vendor}: samo uz plaćeni ključ.`,
      unreadable: (vendor) => `${vendor}: odgovor nije čitljiv.`,
      message: (vendor) => `${vendor}: umjesto cijena stigla je poruka.`,
    },
  },
  advice: {
    'no-key': (vendor) => `Dodajte ključ za ${vendor} u postavkama cijena.`,
    'no-answer': () => 'Kuna pita ponovno kasnije danas.',
    refused: () => 'Kuna pita ponovno pri sljedećem dohvaćanju.',
    'unknown-symbol': () => 'Provjerite oznaku i izvor cijena na poziciji.',
    limit: () => 'Kuna pita ponovno kasnije danas.',
    'not-on-free-key': () => 'Unesite cijene ručno na poziciji ili odaberite drugi izvor.',
    unreadable: () => 'Kuna pita ponovno pri sljedećem dohvaćanju.',
    message: () => 'Kuna pita ponovno kasnije danas.',
    toSettings: 'Postavke cijena',
    keyBelow: (vendor) => `Dodajte ključ za ${vendor} u nastavku.`,
    addKey: 'Dodaj ključ',
    addKeyFor: (vendor) => `Dodaj ključ za ${vendor}`,
  },
  vendors: 'Odakle dolaze cijene',
  needsNoKey: 'Ne treba ključ.',
  key: (vendor) => `Ključ za ${vendor}`,
  claim: 'Besplatan ključ',
  answers: 'Odgovara.',
  testFailed: {
    'no-key': () => 'Najprije spremite ključ.',
    'no-answer': (vendor) => `${vendor}: nema odgovora.`,
    refused: (vendor) => `${vendor}: ključ je odbijen.`,
    'unknown-symbol': (vendor) => `${vendor}: zahtjev nije prihvaćen. Provjerite ključ.`,
    limit: (vendor) => `${vendor}: ograničenje je zasad dosegnuto. Pokušajte kasnije.`,
    'not-on-free-key': (vendor) => `${vendor}: za ovo treba plaćeni ključ.`,
    unreadable: (vendor) => `${vendor}: odgovor nije čitljiv.`,
    message: (vendor) => `${vendor}: umjesto odgovora stigla je poruka. Pokušajte kasnije.`,
  },
  run: {
    written: 'Cijene su dohvaćene',
    allFetched: 'Svi nizovi su ažurni.',
    busy: 'Druga kartica dohvaća cijene',
    current: 'Cijene su već dohvaćene',
    currentNote: 'Drugi preglednik ih je danas zapisao.',
    busyNote: 'Ova kartica ih prikazuje kad ih to dohvaćanje zapiše i sljedeća sinkronizacija pročita.',
    failed: 'Cijene nisu dohvaćene',
    running: 'Dohvaćanje je u tijeku',
    runningNote: 'Broj se vidi na ovoj kartici.',
  },
  step: {
    label: 'Cijene',
    reading: 'Čitanje datoteke cijena',
    unchanged: 'Ažurno',
    read: 'Pročitane su najnovije cijene',
    settings: 'Postavke',
    checks: 'Provjere portfelja',
  },
  refused: {
    'not-json': 'Datoteka cijena nije JSON, pa ju je Kuna ostavila kakva jest.',
    'not-prices': 'Datoteka cijena sadrži nešto drugo, pa ju je Kuna ostavila kakva jest.',
    newer: 'Datoteku cijena zapisala je novija Kuna. Ponovno učitajte Kunu da je pročitate.',
    'not-in-shape': 'Datoteka cijena nije u obliku koji Kuna zapisuje, pa ju je Kuna ostavila kakva jest.',
  },
  status: {
    behind: 'Cijene kasne',
    behindNote: (day) => `Najnovija zaključna cijena je od ${day}`,
    none: 'Još nema cijena. Dodajte besplatan ključ u postavkama da ih dohvatite.',
    noCloses: 'Još nema zaključnih cijena. Sljedeće dohvaćanje ih donosi.',
    fetchProblem: 'Zadnje dohvaćanje nije uspjelo',
    settings: 'Cijene u postavkama',
  },
}

export const words = language === 'hr' ? hr : en
