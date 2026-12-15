import type { CivilDate } from '../../../shared/calendar/civilDate'
import { dayLabel } from '../../../shared/calendar/dayLabel'
import { language } from '../../../shared/text/language'
import { listInWords } from '../../../shared/text/listInWords'
import type { CroatianForms, EnglishForms, Translation } from '../../../shared/text/translation'

// Croatian addresses the reader as vi, written lowercase inside a sentence. IBKR's report is izvješće, and the Investments app is Ulaganja.

/** The words on the screens an automation names, passed in so it calls each thing what the screen calls it. */
export interface AutomationLabels {
  readonly settings: string
  readonly general: string
  readonly prices: string
  readonly mail: string
}

export const en = {
  guides: {
    setUp: {
      label: 'Set up Investments',
      title: 'Set up Investments with the chat',
      body: [
        "Have ready each broker's statements. Every statement, an IBKR Flex report and the portfolio workbook included, goes to the AI company as text cell by cell, as a PDF or as a photo.",
        'The cards, in this order:',
        '1. The accounts, one for each broker account, each with whether IBKR report by mail brings its rows or the person does, and with mail the day it brings them from.',
        '2. The import, in parts. Opening positions go as holdings when the person says the history is not complete. A mail account takes only the rows before its start day, as the report brings the rest.',
        "Turning on IBKR report by mail asks Google's consent, so it stays with the person, on Settings, General. Tax treatment, split ratios, exchange rates, whether two accounts are one person's and whether the history is complete stay with the person too.",
      ].join('\n'),
    },
  },
  settings: {
    surtaxCity2023:
      "Porezna's code of the city or municipality the owner lived in during 2023, or none for one with no surtax. Its city surtax goes on the 2023 capital gains tax. Look the place up by name with find_records in surtax-city-2023 first, and propose its code with set-setting. Two places of one name differ by their office, so ask which when both match.",
  },
  automations: {
    dailyCloses: {
      title: 'Daily closes',
      what: (labels: AutomationLabels) =>
        `Kuna fetches the closing prices itself once a day, with your own free keys, for the instruments that name a vendor. Add the keys and pick each instrument's vendor on ${labels.settings}, ${labels.prices}.`,
    },
    ibkrMail: {
      title: 'IBKR report from mail',
      what: (labels: AutomationLabels) =>
        `Each sync reads IBKR's daily Activity Flex report from Gmail, so trades, dividends, tax withheld, conversions and fees reach Investments with no upload. New records wait for a review with one tap to accept. It is set up on ${labels.settings}, ${labels.general}, on the ${labels.mail} card.`,
    },
  },
  quickActions: {
    doing: { label: 'How is my portfolio doing?', prompt: 'How is my portfolio doing: its value, what I put in, the total gain and what drove it?' },
    income: { label: 'What did I earn this year?', prompt: 'What income did my holdings pay this year, and how much tax was withheld?' },
  },
  reads: {
    account: 'Accounts at brokers, each holding units and cash in any currency.',
    instrument: 'What the owner buys and sells: shares, funds, bonds, gold and crypto, with where their prices come from.',
    trade: 'Buys and sales of units in an account.',
    income: 'Dividends, coupons, interest and other income paid into an account, with the tax withheld.',
    cashMovement: 'Deposits, withdrawals, fees and fee refunds of an account.',
    exchange: 'Cash of one currency changed into another in an account.',
    transfer: 'Units or cash moved between two of the owner’s accounts.',
    split: 'Splits of an instrument’s units.',
    spinOff: 'Units of a new instrument received for holding another.',
    price: 'Closes typed by hand, such as a fund’s price from its statement.',
    fundMix: 'A fund’s own split by sector or country, typed from its factsheet.',
    target: 'The share of the value each group of one mix should hold.',
    check: 'The portfolio checks whose threshold or switch differs from the default.',
    setting: 'The Investments settings.',
    surtaxCity2023: "Porezna's table of surtax rates for 2023, each place with its code, its office and its rate. Search it by the place's name.",
    waitingRow: "The rows of IBKR's last mailed report that wait for an answer, numbered as an add's askedRow takes them. Empty until a sync reads the mail.",
    priceGap:
      'Each held instrument whose price is missing, late or refused, with why, as the prices notice on the Overview lists them. fixedByListing says whether another listing at a vendor fixes it, which change-price-listing proposes. The other reasons wait for a key, a rate or the next fetch.',
  },
  reports: {
    portfolio: {
      title: 'the portfolio',
      about:
        "The value, what was put in, cost, gains, income, fees, the yearly return and the day's change on a day, as the Overview shows them. Null is today, with Fetch today's quotes once pressed. A past day counts the records up to it.",
    },
    holdings: {
      title: 'the holdings',
      about: "Each held instrument's value, cost, gains, income, weight and day's change, and each account's cash in euros, on a day, as the Holdings screen shows them. Null is today.",
    },
    income: { title: "a year's income", about: 'Dividends, interest and other income of a year, gross, withheld and received, in euros. Any month of the year names it.' },
    tax: {
      title: "a year's tax",
      about:
        'The capital gains tax and the tax on income from abroad of a year, as the Tax screen shows them. Any month of the year names it. Empty until the owner confirms on the Tax screen that the file holds every buy, and for a year the screen does not offer.',
    },
  },
  proposals: {
    units: (quantity: string, instrument: string) => `${quantity} of ${instrument}`,
    percent: (value: string) => `${value}%`,
    bondQuoting: (quoting: string, coupon: string, maturity: string) => `${quoting}, coupon ${coupon} a year, matures ${maturity}`,
    pricesFetched: (instruments: readonly string[]) => `Kuna fetches the prices of ${listInWords(instruments)} after Accept. Undo leaves the prices it fetched.`,
    ratesMissing: (currencies: string, from: CivilDate, place: string) =>
      `The prices file lacks the ECB rates of ${currencies} from ${dayLabel(from)}, which the rows need. Import with ${place}, which fetches them first.`,
    holdingsAsked: (holdings: string, place: string) =>
      `The import asks about the split or spin-off of ${holdings}, whose answer sets the cost and so the tax. Link ${place} and leave the answer to the person.`,
    rowsWaiting: (count: number, place: string): EnglishForms => ({
      one: `1 row waits. Answer it in ${place}.`,
      other: `${count} rows wait. Answer them in ${place}.`,
    }),
    rowsSkipped: (count: number, place: string): EnglishForms => ({
      one: `1 row Kuna cannot read stays out, and ${place} lists it.`,
      other: `${count} rows Kuna cannot read stay out, and ${place} lists them.`,
    }),
    rowsAsked: (count: number): EnglishForms => ({ one: '1 row the report asks about stays waiting.', other: `${count} rows the report asks about stay waiting.` }),
    rowsLeftOut: (count: number): EnglishForms => ({ one: '1 row left out', other: `${count} rows left out` }),
    mailReport: { label: 'IBKR report by mail', place: 'the review on Settings, General' },
    bookedRow: (row: string) => `Books this row of the report: ${row}.`,
    transcribed: 'Rows read by the AI',
    lookAlike: {
      one: 'a record Kuna has from another file, of the same account, day and amounts',
      many: 'records Kuna has from another file, each of the same account, day and amounts',
      another: 'the same record or another one',
    },
    transcribedRead: (count: number, source: string): EnglishForms => ({
      one: `The AI read 1 row ${source}. Kuna could not check that the file adds up, so check it against the file.`,
      other: `The AI read ${count} rows ${source}. Kuna could not check that the file adds up, so check them against the file.`,
    }),
    transcribedTied: (count: number, source: string): EnglishForms => ({
      one: `The AI read 1 row ${source}. Its cash adds up to the balances the file prints, but check the rest against the file.`,
      other: `The AI read ${count} rows ${source}. Their cash adds up to the balances the file prints, but check the rest against the file.`,
    }),
    transcribedWaiting: (count: number, reasons: string): EnglishForms => ({
      one: `1 row waits and is not imported. ${reasons}.`,
      other: `${count} rows wait and are not imported. ${reasons}.`,
    }),
    forTheModel: {
      lookAlikesWait: (rows: readonly number[], nothingElse: boolean) => {
        const named = rows.length === 1 ? `Row ${rows[0]} looks like a record Kuna has from another file` : `Rows ${rows.join(', ')} look like records Kuna has from another file`
        const ask = 'Ask the person whether each is the same record or another one, and propose the same rows again with lookAlikeAnswers giving each answer'
        return nothingElse ? `${named} and nothing else is new. ${ask}.` : `${named} and ${rows.length === 1 ? 'waits' : 'wait'}. ${ask} once this card is answered.`
      },
      rowsWait: (count: number, reasons: string): EnglishForms => ({ one: `1 row waits and is not imported: ${reasons}.`, other: `${count} rows wait and are not imported: ${reasons}.` }),
      copiedRowsWait: (rows: readonly number[], why: string) =>
        rows.length === 1 ? `Row ${rows[0]} waits and is not imported: ${why}.` : `Rows ${rows.join(', ')} wait and are not imported: ${why}.`,
      inKuna: (count: number): EnglishForms => ({ one: '1 row is in Kuna already and skipped.', other: `${count} rows are in Kuna already and skipped.` }),
      unreadable: (count: number): EnglishForms => ({ one: '1 row Kuna cannot read stays out.', other: `${count} rows Kuna cannot read stay out.` }),
    },
    transcribedRatesMissing: (currencies: string, from: CivilDate) =>
      `The prices file lacks the ECB rates of ${currencies} from ${dayLabel(from)}, which the rows need. Propose fetch-prices on a card of its own, then these rows again.`,
    transcribedHoldingsAsked: (holdings: string) =>
      `The rows hold a split or a spin-off of ${holdings}, whose answer sets the cost and so the tax. Propose the rows without it, and add-split or add-spin-off once the person gives the ratio or the share of the cost.`,
    fields: {
      name: 'Name',
      note: 'Note',
      account: 'Account',
      instrument: 'Holding',
      side: 'Buy or sell',
      date: 'Date',
      quantity: 'Units',
      price: 'Price',
      brokerWorth: 'Worth the broker booked',
      fees: 'Fees',
      rate: 'Rate per EUR',
      accrued: 'Accrued interest',
      kind: 'Kind',
      currency: 'Currency',
      quoted: 'Price is',
      gross: 'Gross',
      withheld: 'Tax withheld',
      amount: 'Amount',
      sold: 'Sold',
      soldCurrency: 'Sold currency',
      bought: 'Bought',
      boughtCurrency: 'Bought currency',
      from: 'From',
      to: 'To',
      moved: 'Moved',
      newUnits: 'New units',
      oldUnits: 'Old units',
      received: 'Received',
      costShare: 'Cost moved',
      type: 'Type',
      class: 'Class',
      isin: 'ISIN',
      symbol: 'Symbol',
      exchange: 'Exchange',
      prices: 'Price source',
      sourceSymbol: 'Symbol at the source',
      sector: 'Sector',
      country: 'Country or region',
      ter: 'Yearly cost',
      distribution: 'Dividends',
      slice: 'Group',
      percent: 'Percent',
      check: 'Check',
      threshold: 'Threshold',
      off: 'Switched off',
      benchmark: 'Benchmark',
      typedFactsOnly: 'Don’t fetch facts',
      leftOut: 'Rows asked about',
      since: 'Start day',
      key: 'Setting',
      value: 'Value',
    },
  },
  cards: {
    historyComplete: 'The file holds every buy and sale since the first, so tax shows',
    everyHolding: "The day's closes and ECB rates of every holding",
    vendorsOutside: 'Kuna asks the price vendors with the keys of this browser and writes what they send to the prices file beside the books.',
    todaysQuotes: "Today's prices of the holdings held",
    quotesOutside: 'Kuna asks the price vendors with the keys of this browser and keeps what they send in this page alone, for today.',
    failuresListed: 'Each is listed there with what to do.',
    requestsToday: 'Requests today',
    countChanged: 'Nothing was changed. Kuna asked the vendor again since the card was made.',
    otherFile: 'Another Investments file is on screen now, and the answer belongs to the one the card was for.',
    foundWhere: 'Where it was found',
    foundBySearch: (vendors: readonly string[], asked: string) => `The symbol search of ${listInWords(vendors)} finds it for ${asked}.`,
    foundOnWeb: (address: string) => `The AI found it on ${address} by searching the web. Check it there before you accept.`,
  },
  refusals: {
    noSuchOperation: 'There is no such operation.',
    reportTooLarge: (sharedCard: boolean) =>
      sharedCard
        ? 'A report cannot shrink. If other changes share its card, propose them on a card of their own first, and if the import alone is too large, link the review on Settings, General, which accepts a report this size in one write.'
        : 'A report cannot shrink. So link the review on Settings, General, which accepts a report this size in one write.',
    copiedTooLarge: (sharedCard: boolean) =>
      `Rows copied from a file go in parts.${sharedCard ? ' If other changes share its card, propose them on a card of their own first.' : ''} Put the rows of fewer days on this card, keeping a dividend with its tax and both sides of a transfer together, and propose the rest on the next card once this one is accepted. A day that alone makes more changes than a card holds goes in parts too: put its first rows on this card, and give the next card every row of that day again from its first, since Kuna skips the rows it has.`,
    sources: (sources: string) => `Write sources as ${sources} in order, each later one followed by the day it takes over, and mail first with its day, such as by-hand, mail 2026-03-01.`,
    countryCode: (field: string, regions: string) => `${field} is a country code such as US, or a region: ${regions}.`,
    decimal: (field: string) => `${field} is a decimal with a point and no grouping, such as 12.5.`,
    hasListing: 'It has that listing already.',
    pricesBeingRead: 'The prices file is still being read. Try again in a moment.',
    priceCurrent: 'Its price is current, so there is no listing to change.',
    notByAListing: {
      'no-key': 'Its vendor needs a key that this browser does not keep. The person adds it on Settings, Prices.',
      limit: "Its vendor's daily limit was reached, so the next fetch asks again.",
      'no-rate': 'Its close has no ECB rate for its day yet, which the next fetch brings.',
      'not-asked': 'No fetch asked for it since its close turned late. Propose fetch-prices.',
    },
    passingVendorError: 'The vendor answered with an error that clears when Kuna asks again. Propose a listing only if a later fetch fails for it again.',
    pricesWithSymbol: 'Give prices and sourceSymbol together, or both null for the search to pick.',
    foundAtAddress: 'foundAt is the web address of the page that shows the symbol, starting with https.',
    noSymbolSearch: "No vendor's symbol search can be asked in this browser, since none has its key. Search the web for its symbol at a vendor and propose it with foundAt.",
    searchFindsNone: (asked: string) => `The vendors' symbol search finds no other listing with free closes for ${asked}. Search the web for its symbol at a vendor and propose it with foundAt.`,
    searchFindsSeveral: (asked: string, listings: string) =>
      `The vendors' symbol search finds several listings for ${asked}: ${listings}. Propose the one that is this instrument by prices and sourceSymbol.`,
    searchMisses: (symbol: string, prices: string, found: string | null) =>
      `The vendors' symbol search does not find ${symbol} at ${prices}.${found === null ? '' : ` It finds ${found}.`} Propose a listing it finds, or give foundAt, the page that shows ${symbol} at ${prices}.`,
    pageNotCited: (address: string, symbol: string, prices: string) =>
      `Your web search in this message cited no page at ${address}. Search the web for ${symbol} at ${prices}, cite the page that shows it, and give its address as foundAt.`,
    surtaxCity: (value: string, none: string) => `${value} is no code of Porezna's 2023 table. Look the place up in surtax-city-2023, or write ${none} for a place the table leaves out.`,
    accountMixNamesAccount: (field: string) => `${field}: the account mix names an account by its ref in account, with group null.`,
    currencyGroup: (field: string) => `${field}.group is a currency code such as USD.`,
    oneTargetEach: 'Each group has one target.',
    noTargets: 'The file holds no targets.',
    benchmarkOnLaterCard: 'Set the benchmark on a card after the one that adds the instrument.',
    noBenchmarkToClear: 'There is no benchmark to clear.',
    benchmarkAlready: 'That is the benchmark already.',
    instrumentGone: 'That instrument is no longer in the file.',
    noFactToAskAgain: 'Its page warns of no missing fact, so there is nothing to ask again.',
    vendorIsOneOf: (vendors: string) => `vendor is one of ${vendors}.`,
    nothingAskedToday: 'Nothing would change, as this browser asked that vendor nothing today.',
    answeredAlready: 'That is answered on this device already.',
    historyNotConfirmed: 'The history is not confirmed on this device.',
    goesAlone: (operation: string) => `${operation} goes alone on a card.`,
    noMailedReportToAccept: 'No mailed report waits. A sync reads it from Gmail while the IBKR report reader is on.',
    noBookedRow: (asked: string, waiting: readonly number[]) =>
      `askedRow ${asked} names no row of IBKR's mailed report that waits to be booked. ${waiting.length === 0 ? 'None does.' : waiting.length === 1 ? `Row ${waiting[0]} does.` : `Rows ${waiting.join(', ')} do.`}`,
    rowNotBookable: (rowNumber: number) =>
      `Row ${rowNumber} of IBKR's mailed report cannot be booked. A cancelled trade, or a changed row Kuna holds, takes only hold or leave-out on accept-mail-report.`,
    rowBookedTwice: (rowNumber: string) => `Row ${rowNumber} of IBKR's mailed report is booked by two steps. Book it once.`,
    notABuy: 'That is not a buy.',
    recordGone: (noun: string) => `That ${noun} is no longer in the file.`,
    answeredTwice: (rowNumber: number) => `lookAlikeAnswers answers row ${rowNumber} twice. Give each row one answer.`,
    notAsked: (rows: readonly number[]) =>
      `${rows.length === 1 ? `Row ${rows[0]} does not look` : `Rows ${rows.join(', ')} do not look`} like a record Kuna has, so lookAlikeAnswers takes no answer for it. Answer only the rows a card listed as waiting.`,
    accountOfBroker: (name: string) =>
      `Kuna has an account called ${name}. If the rows are on it, name it in account. If the person says they are on another account, give broker a name no account has.`,
    noRows: 'rows is empty. Copy the rows of the file onto the card.',
    brokerNotBlank: 'A new account is named after its broker, so broker is not blank.',
    importAsksNothing: 'lookAlikes import imports every row without asking, so lookAlikeAnswers is [].',
    balanceUnread: (field: string) => `${field} cannot be read.`,
    partOfDays: (days: string) =>
      `Kuna has rows of ${days} from this file that this card does not give, so the card holds only part of those days. Give every row of a day on one card, the ones Kuna has too, since Kuna skips them.`,
    noMailedReport: 'No mailed report waits.',
    readerConsent: "Turning the reader on asks Google's consent. Link Settings, General and leave it to the person.",
    copiedRow: (rowNumber: number, problem: string) => `Row ${rowNumber}: ${problem}.`,
    copied: {
      unreadable: (field: string) => `${field} cannot be read`,
      missing: (field: string) => `${field} is missing`,
      commissionBelowZero: 'commission is below zero, and a commission is copied above zero',
      commissionCurrency: "commissionCurrency is neither the row's currency nor, for an FX row, its counterCurrency, so copy the commission as a FEE row of its own",
      againstSign: 'its amount is signed against its type, and Kuna has no record for that',
      belowACent: 'it exchanges less than a cent',
      unknownType: 'type is not one Kuna reads',
      mailOwns: (account: string) => `IBKR report by mail brings the rows of ${account}, so a copied row does not go on it`,
      holding: (fields: string) => `the new holding it names cannot take its ${fields}`,
      or: ' or ',
    },
    cashOff: (currency: string, opening: string, reached: string, closing: string, gap: string) =>
      `Cash in ${currency} does not add up: from the opening ${opening} the rows reach ${reached}, but the closing is ${closing}, a gap of ${gap}.`,
    copyCashAgain: "Copy the rows of that currency again, or give the balances the file prints before this card's first row and after its last.",
  },
}

export const hr: Translation<typeof en> = {
  guides: {
    setUp: {
      label: 'Postavi Ulaganja',
      title: 'Postavi Ulaganja kroz razgovor',
      body: [
        'Pripremite izvode svakog brokera. Svaki izvod, i IBKR-ovo izvješće Flex i radna knjiga portfelja, ide AI tvrtki kao tekst ćeliju po ćeliju, kao PDF ili kao fotografija.',
        'Kartice, ovim redom:',
        '1. Računi, po jedan za svaki račun kod brokera, za svaki donosi li mu retke izvješće IBKR-a poštom ili ih unosi osoba, a uz poštu i dan od kojeg ih izvješće donosi.',
        '2. Uvoz, u dijelovima. Početne pozicije idu kao pozicije kad osoba kaže da povijest nije cijela. Račun s poštom prima samo retke prije svog početnog dana jer ostale donosi izvješće.',
        'Uključivanje izvješća IBKR-a poštom traži Googleovu privolu, pa ostaje osobi, u Postavkama, na kartici Općenito. Porezni tretman, omjeri podjele dionica, tečajevi, jesu li dva računa iste osobe i je li povijest cijela također ostaju osobi.',
      ].join('\n'),
    },
  },
  settings: {
    surtaxCity2023:
      'Šifra Porezne za grad ili općinu u kojoj je vlasnik živio 2023., ili none za onu bez prireza. Njezin prirez ide na porez na kapitalne dobitke za 2023. Najprije potražite mjesto po imenu s find_records u surtax-city-2023, a zatim predložite njegovu šifru sa set-setting. Dva mjesta istog imena razlikuju se po ispostavi, pa pitajte koje kad se oba podudaraju.',
  },
  automations: {
    dailyCloses: {
      title: 'Dnevne zaključne cijene',
      what: (labels) =>
        `Kuna sama jednom dnevno dohvaća zaključne cijene, vašim besplatnim ključevima, za instrumente kojima je odabran izvor. Dodajte ključeve i odaberite izvor svakog instrumenta na zaslonu ${labels.settings}, na kartici ${labels.prices}.`,
    },
    ibkrMail: {
      title: 'Izvješće IBKR-a iz pošte',
      what: (labels) =>
        `Svaka sinkronizacija iz Gmaila čita IBKR-ovo dnevno izvješće Activity Flex, pa transakcije, dividende, obustavljeni porez, konverzije i naknade stižu u Ulaganja bez učitavanja. Novi zapisi čekaju pregled s prihvaćanjem jednim dodirom. Postavlja se na zaslonu ${labels.settings}, na kartici ${labels.general}, u kartici ${labels.mail}.`,
    },
  },
  quickActions: {
    doing: { label: 'Kako stoji moj portfelj?', prompt: 'Kako stoji moj portfelj: vrijednost, koliko sam uložio, ukupna dobit i što ju je pokrenulo?' },
    income: { label: 'Koliko sam zaradio ove godine?', prompt: 'Koliki su prihod moje pozicije isplatile ove godine i koliko je poreza obustavljeno?' },
  },
  reads: {
    account: 'Računi kod brokera, svaki s jedinicama i novcem u bilo kojoj valuti.',
    instrument: 'Ono što vlasnik kupuje i prodaje: dionice, fondovi, obveznice, zlato i kripto, s izvorom njihovih cijena.',
    trade: 'Kupnje i prodaje jedinica na računu.',
    income: 'Dividende, kuponi, kamate i drugi prihodi uplaćeni na račun, s obustavljenim porezom.',
    cashMovement: 'Uplate, isplate, naknade i povrati naknada računa.',
    exchange: 'Novac jedne valute zamijenjen za drugu na računu.',
    transfer: 'Jedinice ili novac preneseni između dvaju vlasnikovih računa.',
    split: 'Podjele jedinica instrumenta.',
    spinOff: 'Jedinice novog instrumenta primljene zbog držanja drugog.',
    price: 'Ručno upisane zaključne cijene, na primjer cijena fonda s njegova izvoda.',
    fundMix: 'Raspodjela fonda po sektoru ili državi, upisana s njegova informativnog lista.',
    target: 'Udio vrijednosti koji bi svaka skupina jedne raspodjele trebala imati.',
    check: 'Provjere portfelja čiji se prag ili uključenost razlikuju od zadanih.',
    setting: 'Postavke Ulaganja.',
    surtaxCity2023: 'Tablica stopa prireza Porezne za 2023., svako mjesto sa šifrom, ispostavom i stopom. Pretražite je po imenu mjesta.',
    waitingRow: 'Redci zadnjeg IBKR-ova izvješća poštom koji čekaju odgovor, s brojem koji askedRow pri dodavanju uzima. Prazno dok sinkronizacija ne pročita poštu.',
    priceGap:
      'Svaki instrument koji držite, a cijena mu nedostaje, kasni ili je odbijena, s razlogom, kako ih navodi obavijest o cijenama na zaslonu Pregled. fixedByListing kaže popravlja li to druga kotacija kod izvora, koju predlaže change-price-listing. Ostali razlozi čekaju ključ, tečaj ili sljedeće dohvaćanje.',
  },
  reports: {
    portfolio: {
      title: 'portfelj',
      about:
        'Vrijednost, uloženo, trošak, dobit, prihod, naknade, godišnji prinos i promjenu dana na dan, kako ih prikazuje Pregled. Null je danas, s cijenama gumba Dohvati danas kad je pritisnut. Raniji dan broji zapise do njega.',
    },
    holdings: {
      title: 'pozicije',
      about: 'Vrijednost, trošak, dobit, prihod, udio i promjenu dana svakog instrumenta koji se drži te novac svakog računa u eurima na dan, kako ih prikazuje zaslon Pozicije. Null je danas.',
    },
    income: { title: 'prihod godine', about: 'Dividende, kamate i drugi prihod godine, bruto, obustavljeno i primljeno, u eurima. Bilo koji mjesec godine je imenuje.' },
    tax: {
      title: 'porez godine',
      about:
        'Porez na kapitalne dobitke i porez na prihod iz inozemstva u godini, kako ih prikazuje zaslon Porez. Bilo koji mjesec godine je imenuje. Prazno dok vlasnik na zaslonu Porez ne potvrdi da datoteka ima svaku kupnju, i za godinu koju zaslon ne nudi.',
    },
  },
  proposals: {
    units: (quantity, instrument) => `${quantity} instrumenta ${instrument}`,
    percent: (value) => `${value}\u00a0%`,
    bondQuoting: (quoting, coupon, maturity) => `${quoting}, kupon ${coupon} godišnje, dospijeva ${maturity}`,
    pricesFetched: (instruments) =>
      `Kuna nakon prihvaćanja dohvaća cijene ${instruments.length === 1 ? 'instrumenta' : 'instrumenata'} ${listInWords(instruments)}. Poništavanje ostavlja dohvaćene cijene.`,
    ratesMissing: (currencies, from, place) =>
      `Datoteci cijena nedostaju tečajevi ESB-a za ${currencies} od ${dayLabel(from)}, a trebaju ih redci. Uvezite ondje, putem: ${place}, što ih najprije dohvati.`,
    holdingsAsked: (holdings, place) => `Uvoz pita o podjeli ili izdvajanju za ${holdings}, a odgovor određuje trošak, pa time i porez. Povežite ovo mjesto: ${place}, i odgovor prepustite osobi.`,
    rowsWaiting: (count, place): CroatianForms => ({
      one: `${count} redak čeka. Odgovorite na njega: ${place}.`,
      few: `${count} retka čekaju. Odgovorite na njih: ${place}.`,
      other: `${count} redaka čeka. Odgovorite na njih: ${place}.`,
    }),
    rowsSkipped: (count, place): CroatianForms => ({
      one: `${count} redak koji Kuna ne može pročitati ostaje izvan, a popis je ovdje: ${place}.`,
      few: `${count} retka koja Kuna ne može pročitati ostaju izvan, a popis je ovdje: ${place}.`,
      other: `${count} redaka koje Kuna ne može pročitati ostaje izvan, a popis je ovdje: ${place}.`,
    }),
    rowsAsked: (count): CroatianForms => ({
      one: `${count} redak o kojem izvješće pita i dalje čeka.`,
      few: `${count} retka o kojima izvješće pita i dalje čekaju.`,
      other: `${count} redaka o kojima izvješće pita i dalje čeka.`,
    }),
    rowsLeftOut: (count): CroatianForms => ({ one: `${count} izostavljen redak`, few: `${count} izostavljena retka`, other: `${count} izostavljenih redaka` }),
    mailReport: { label: 'Izvješće IBKR-a poštom', place: 'pregled u Postavkama, Općenito' },
    bookedRow: (row) => `Knjiži ovaj redak izvješća: ${row}.`,
    transcribed: 'Retci koje je pročitao AI',
    lookAlike: {
      one: 'zapisu koji Kuna ima iz druge datoteke, s istim računom, danom i iznosima',
      many: 'zapisima koje Kuna ima iz druge datoteke, svaki s istim računom, danom i iznosima',
      another: 'isti zapis ili drugi',
    },
    transcribedRead: (count, source): CroatianForms => ({
      one: `AI je ${source} pročitao ${count} redak. Kuna nije mogla provjeriti zbraja li se datoteka, pa ga usporedite s njom.`,
      few: `AI je ${source} pročitao ${count} retka. Kuna nije mogla provjeriti zbraja li se datoteka, pa ih usporedite s njom.`,
      other: `AI je ${source} pročitao ${count} redaka. Kuna nije mogla provjeriti zbraja li se datoteka, pa ih usporedite s njom.`,
    }),
    transcribedTied: (count, source): CroatianForms => ({
      one: `AI je ${source} pročitao ${count} redak. Novac u njemu zbraja se do stanja koja datoteka ispisuje, ali ostalo usporedite s datotekom.`,
      few: `AI je ${source} pročitao ${count} retka. Novac u njima zbraja se do stanja koja datoteka ispisuje, ali ostalo usporedite s datotekom.`,
      other: `AI je ${source} pročitao ${count} redaka. Novac u njima zbraja se do stanja koja datoteka ispisuje, ali ostalo usporedite s datotekom.`,
    }),
    transcribedWaiting: (count, reasons): CroatianForms => ({
      one: `${count} redak čeka i nije uvezen. ${reasons}.`,
      few: `${count} retka čekaju i nisu uvezena. ${reasons}.`,
      other: `${count} redaka čeka i nije uvezeno. ${reasons}.`,
    }),
    forTheModel: {
      lookAlikesWait: (rows, nothingElse) => {
        const named = rows.length === 1 ? `Redak ${rows[0]} nalikuje zapisu koji Kuna ima iz druge datoteke` : `Retci ${rows.join(', ')} nalikuju zapisima koje Kuna ima iz druge datoteke`
        const ask = 'Pitajte osobu je li svaki od njih isti zapis ili drugi, i ponovno predložite iste retke s lookAlikeAnswers koji daje svaki odgovor'
        return nothingElse ? `${named}, a ništa drugo nije novo. ${ask}.` : `${named} i ${rows.length === 1 ? 'čeka' : 'čekaju'}. ${ask} kad se odgovori na ovu karticu.`
      },
      rowsWait: (count, reasons): CroatianForms => ({
        one: `${count} redak čeka i nije uvezen: ${reasons}.`,
        few: `${count} retka čekaju i nisu uvezena: ${reasons}.`,
        other: `${count} redaka čeka i nije uvezeno: ${reasons}.`,
      }),
      copiedRowsWait: (rows, why) => (rows.length === 1 ? `Redak ${rows[0]} čeka i nije uvezen: ${why}.` : `Retci ${rows.join(', ')} čekaju i nisu uvezeni: ${why}.`),
      inKuna: (count): CroatianForms => ({
        one: `${count} redak već je u Kuni i preskočen je.`,
        few: `${count} retka već su u Kuni i preskočena su.`,
        other: `${count} redaka već je u Kuni i preskočeno je.`,
      }),
      unreadable: (count): CroatianForms => ({
        one: `${count} redak koji Kuna ne može pročitati ostaje izvan.`,
        few: `${count} retka koja Kuna ne može pročitati ostaju izvan.`,
        other: `${count} redaka koje Kuna ne može pročitati ostaje izvan.`,
      }),
    },
    transcribedRatesMissing: (currencies, from) =>
      `Datoteci cijena nedostaju tečajevi ESB-a za ${currencies} od ${dayLabel(from)}, a trebaju ih redci. Predložite fetch-prices na zasebnoj kartici, a zatim ponovno ove retke.`,
    transcribedHoldingsAsked: (holdings) =>
      `Retci sadrže podjelu ili izdvajanje za ${holdings}, a odgovor određuje trošak, pa time i porez. Predložite retke bez toga, a add-split ili add-spin-off kad osoba navede omjer ili udio troška.`,
    fields: {
      name: 'Naziv',
      note: 'Bilješka',
      account: 'Račun',
      instrument: 'Pozicija',
      side: 'Kupnja ili prodaja',
      date: 'Datum',
      quantity: 'Jedinice',
      price: 'Cijena',
      brokerWorth: 'Vrijednost koju je knjižio broker',
      fees: 'Naknade',
      rate: 'Tečaj za 1 EUR',
      accrued: 'Stečena kamata',
      kind: 'Vrsta',
      currency: 'Valuta',
      quoted: 'Cijena je',
      gross: 'Bruto',
      withheld: 'Obustavljeni porez',
      amount: 'Iznos',
      sold: 'Prodano',
      soldCurrency: 'Prodana valuta',
      bought: 'Kupljeno',
      boughtCurrency: 'Kupljena valuta',
      from: 'S računa',
      to: 'Na račun',
      moved: 'Preneseno',
      newUnits: 'Novih jedinica',
      oldUnits: 'Starih jedinica',
      received: 'Primljeno',
      costShare: 'Preneseni trošak',
      type: 'Vrsta',
      class: 'Klasa',
      isin: 'ISIN',
      symbol: 'Oznaka',
      exchange: 'Burza',
      prices: 'Izvor cijena',
      sourceSymbol: 'Oznaka na izvoru',
      sector: 'Sektor',
      country: 'Država ili regija',
      ter: 'Godišnji trošak',
      distribution: 'Dividende',
      slice: 'Skupina',
      percent: 'Postotak',
      check: 'Provjera',
      threshold: 'Prag',
      off: 'Isključena',
      benchmark: 'Referentni indeks',
      typedFactsOnly: 'Ne dohvaćaj podatke',
      leftOut: 'Retci o kojima se pita',
      since: 'Početni dan',
      key: 'Postavka',
      value: 'Vrijednost',
    },
  },
  cards: {
    historyComplete: 'Datoteka ima svaku kupnju i prodaju od prve, pa se porez prikazuje',
    everyHolding: 'Današnje zaključne cijene i tečajevi ESB-a svih pozicija',
    vendorsOutside: 'Kuna pita izvore cijena ključevima ovog preglednika i ono što pošalju zapisuje u datoteku cijena pokraj knjiga.',
    todaysQuotes: 'Današnje cijene pozicija koje držite',
    quotesOutside: 'Kuna pita izvore cijena ključevima ovog preglednika i ono što pošalju čuva samo na ovoj stranici, za danas.',
    failuresListed: 'Ondje je svaki niz naveden sa savjetom što učiniti.',
    requestsToday: 'Današnji zahtjevi',
    countChanged: 'Ništa nije promijenjeno. Kuna je ponovno pitala izvor nakon što je kartica napravljena.',
    otherFile: 'Sada je otvorena druga datoteka ulaganja, a odgovor pripada onoj za koju je kartica napravljena.',
    foundWhere: 'Gdje je pronađeno',
    foundBySearch: (vendors, asked) => `Pretraga oznaka izvora ${listInWords(vendors)} pronalazi ga za ${asked}.`,
    foundOnWeb: (address) => `AI ga je pronašao na ${address} pretraživanjem weba. Provjerite ondje prije nego što prihvatite.`,
  },
  refusals: {
    noSuchOperation: 'Takva operacija ne postoji.',
    reportTooLarge: (sharedCard) =>
      sharedCard
        ? 'Izvješće se ne može smanjiti. Ako druge promjene dijele njegovu karticu, najprije ih predložite na vlastitoj kartici, a ako je i sam uvoz prevelik, uputite osobu na pregled u Postavkama, na kartici Općenito, koji izvješće ove veličine prihvaća jednim zapisom.'
        : 'Izvješće se ne može smanjiti. Zato uputite osobu na pregled u Postavkama, na kartici Općenito, koji izvješće ove veličine prihvaća jednim zapisom.',
    copiedTooLarge: (sharedCard) =>
      `Retci prepisani iz datoteke idu u dijelovima.${sharedCard ? ' Ako druge promjene dijele njegovu karticu, najprije ih predložite na vlastitoj kartici.' : ''} Na ovu karticu stavite retke manjeg broja dana, s dividendom uz njezin porez i objema stranama prijenosa zajedno, a ostatak predložite na sljedećoj kartici kad se ova prihvati. Dan koji sam napravi više promjena nego što kartica sadrži također ide u dijelovima: njegove prve retke stavite na ovu karticu, a sljedećoj kartici dajte ponovno sve retke tog dana od prvog, jer Kuna preskače retke koje ima.`,
    sources: (sources) => `Upišite „sources” redom kao ${sources}, a iza svakog kasnijeg dan od kojeg preuzima, s „mail” na prvom mjestu uz njegov dan, primjerice „by-hand, mail 2026-03-01”.`,
    countryCode: (field, regions) => `„${field}” je oznaka države, kao US, ili regija: ${regions}.`,
    decimal: (field) => `„${field}” je decimalni broj s točkom i bez grupiranja znamenki, kao 12.5.`,
    hasListing: 'To već ima tu kotaciju.',
    pricesBeingRead: 'Datoteka cijena još se čita. Pokušajte ponovno za trenutak.',
    priceCurrent: 'Njegova je cijena ažurna, pa nema kotacije koju bi trebalo promijeniti.',
    notByAListing: {
      'no-key': 'Njegov izvor traži ključ koji ovaj preglednik nema. Osoba ga dodaje u Postavkama, na kartici Cijene.',
      limit: 'Dnevno ograničenje njegova izvora je dosegnuto, pa ga sljedeće dohvaćanje pita ponovno.',
      'no-rate': 'Za dan njegove zaključne cijene još nema tečaja ECB-a, a donosi ga sljedeće dohvaćanje.',
      'not-asked': 'Otkako mu je zaključna cijena zakasnila, nijedno dohvaćanje je nije tražilo. Predložite „fetch-prices”.',
    },
    passingVendorError: 'Izvor je odgovorio pogreškom koja nestaje kad Kuna ponovno pita. Kotaciju predložite samo ako mu kasnije dohvaćanje opet ne uspije.',
    pricesWithSymbol: 'Navedite „prices” i „sourceSymbol” zajedno, ili oba kao „null” da ih odabere pretraga.',
    foundAtAddress: '„foundAt” je web-adresa stranice koja prikazuje oznaku i počinje s https.',
    noSymbolSearch: 'U ovom pregledniku ne može se pitati nijedna pretraga oznaka izvora jer nijedan izvor nema ključ. Potražite njegovu oznaku kod nekog izvora na webu i predložite je uz „foundAt”.',
    searchFindsNone: (asked) =>
      `Pretraga oznaka izvora za ${asked} ne pronalazi nijednu drugu kotaciju s besplatnim zaključnim cijenama. Potražite njegovu oznaku kod nekog izvora na webu i predložite je uz „foundAt”.`,
    searchFindsSeveral: (asked, listings) => `Pretraga oznaka izvora za ${asked} pronalazi više kotacija: ${listings}. Predložite onu koja je ovaj instrument, uz „prices” i „sourceSymbol”.`,
    searchMisses: (symbol, prices, found) =>
      `Pretraga oznaka izvora ne pronalazi ${symbol} kod ${prices}.${found === null ? '' : ` Pronalazi ${found}.`} Predložite kotaciju koju pronalazi ili navedite „foundAt”, stranicu koja prikazuje ${symbol} kod ${prices}.`,
    pageNotCited: (address, symbol, prices) =>
      `Vaše pretraživanje weba u ovoj poruci nije navelo nijednu stranicu na ${address}. Potražite na webu ${symbol} kod ${prices}, navedite stranicu koja ga prikazuje i dajte njezinu adresu kao „foundAt”.`,
    surtaxCity: (value, none) => `${value} nije oznaka iz tablice Porezne uprave za 2023. Potražite mjesto u „surtax-city-2023” ili upišite ${none} za mjesto koje tablica izostavlja.`,
    accountMixNamesAccount: (field) => `„${field}”: raspodjela po računima navodi račun po njegovoj oznaci u „account”, uz „group” „null”.`,
    currencyGroup: (field) => `„${field}.group” je oznaka valute, kao USD.`,
    oneTargetEach: 'Svaka skupina ima jedan cilj.',
    noTargets: 'Datoteka nema ciljeva.',
    benchmarkOnLaterCard: 'Referentni indeks postavite na kartici nakon one koja dodaje instrument.',
    noBenchmarkToClear: 'Nema referentnog indeksa koji bi se uklonio.',
    benchmarkAlready: 'To je već referentni indeks.',
    instrumentGone: 'Taj instrument više nije u datoteci.',
    noFactToAskAgain: 'Njegova stranica ne upozorava ni na jedan podatak koji nedostaje, pa nema što ponovno pitati.',
    vendorIsOneOf: (vendors) => `„vendor” je jedno od: ${vendors}.`,
    nothingAskedToday: 'Ništa se ne bi promijenilo, jer ovaj preglednik danas tom izvoru nije poslao nijedan zahtjev.',
    answeredAlready: 'Na to je već odgovoreno na ovom uređaju.',
    historyNotConfirmed: 'Povijest nije potvrđena na ovom uređaju.',
    goesAlone: (operation) => `„${operation}” ide sam na karticu.`,
    noMailedReportToAccept: 'Nijedno izvješće poštom ne čeka. Sinkronizacija ga čita iz Gmaila dok je uključen čitač izvješća IBKR-a.',
    noBookedRow: (asked, waiting) =>
      `„askedRow” ${asked} ne navodi redak izvješća IBKR-a poštom koji čeka knjiženje. ${waiting.length === 0 ? 'Nijedan ne čeka.' : `Čekaju retci: ${waiting.join(', ')}.`}`,
    rowNotBookable: (rowNumber) =>
      `Redak ${rowNumber} izvješća IBKR-a poštom ne može se proknjižiti. Otkazana trgovina ili promijenjen redak koji Kuna ima prima samo „hold” ili „leave-out” u „accept-mail-report”.`,
    rowBookedTwice: (rowNumber) => `Redak ${rowNumber} izvješća IBKR-a poštom knjiže dva koraka. Proknjižite ga jednom.`,
    notABuy: 'To nije kupnja.',
    recordGone: (noun) => `„${noun}” više nije u datoteci.`,
    answeredTwice: (rowNumber) => `„lookAlikeAnswers” dvaput odgovara na redak ${rowNumber}. Na svaki redak dajte jedan odgovor.`,
    notAsked: (rows) =>
      `Retci koji ne nalikuju zapisu koji Kuna ima: ${rows.join(', ')}, pa „lookAlikeAnswers” za njih ne prima odgovor. Odgovorite samo na retke koje je kartica navela kao one koji čekaju.`,
    accountOfBroker: (name) =>
      `Kuna ima račun koji se zove ${name}. Ako su retci na njemu, navedite ga u „account”. Ako osoba kaže da su na drugom računu, dajte „broker” naziv koji nema nijedan račun.`,
    noRows: '„rows” je prazan. Prepišite retke datoteke na karticu.',
    brokerNotBlank: 'Novi račun dobiva naziv po brokeru, pa „broker” nije prazan.',
    importAsksNothing: '„lookAlikes” „import” uvozi svaki redak bez pitanja, pa je „lookAlikeAnswers” [].',
    balanceUnread: (field) => `„${field}” se ne može pročitati.`,
    partOfDays: (days) =>
      `Kuna ima retke ove datoteke za dane ${days} koje ova kartica ne daje, pa kartica sadrži samo dio tih dana. Sve retke jednog dana dajte na jednoj kartici, i one koje Kuna već ima, jer ih Kuna preskače.`,
    noMailedReport: 'Nijedno izvješće poštom ne čeka.',
    readerConsent: 'Uključivanje čitača traži Googleovu privolu. Uputite osobu u Postavke, na karticu Općenito, i to prepustite njoj.',
    copiedRow: (rowNumber, problem) => `Redak ${rowNumber}: ${problem}.`,
    copied: {
      unreadable: (field) => `„${field}” se ne može pročitati`,
      missing: (field) => `„${field}” nedostaje`,
      commissionBelowZero: '„commission” je manja od nule, a provizija se prepisuje kao iznos veći od nule',
      commissionCurrency: '„commissionCurrency” nije ni valuta retka ni, za redak „FX”, njegov „counterCurrency”, pa proviziju prepišite kao zaseban redak „FEE”',
      againstSign: 'predznak iznosa ne odgovara vrsti retka, a Kuna za to nema zapis',
      belowACent: 'mijenja manje od jednog centa',
      unknownType: '„type” nije vrsta koju Kuna čita',
      mailOwns: (account) => `Retke računa ${account} donosi izvješće IBKR-a poštom, pa prepisani redak ne ide na njega`,
      holding: (fields) => `nova pozicija koju navodi ne može primiti svoj ${fields}`,
      or: ' ili ',
    },
    cashOff: (currency, opening, reached, closing, gap) =>
      `Novac u valuti ${currency} se ne zbraja: od početnog stanja ${opening} retci dosežu ${reached}, a završno stanje je ${closing}, razlika ${gap}.`,
    copyCashAgain: 'Ponovno prepišite retke te valute ili navedite stanja koja datoteka ispisuje prije prvog i nakon zadnjeg retka ove kartice.',
  },
}

export const words = language === 'hr' ? hr : en
