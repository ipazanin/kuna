import type { AssetUse } from '../links/domain/linkTarget'
import { en as budgetEn, hr as budgetHr } from '../budgets/presentation/words'
import { en as linkEn, hr as linkHr } from '../links/presentation/words'
import { en as shortcutEn, hr as shortcutHr } from '../shortcuts/presentation/words'
import { language } from '../../../shared/text/language'
import type { CroatianForms, EnglishForms, Translation } from '../../../shared/text/translation'
import { en as statementsEnglish, hr as statementsCroatian } from '../statements/presentation/words'
import { en as workbookEn, hr as workbookHr } from '../workbook/domain/words'

/** The words on the screens a guide names, passed in so a guide calls each thing what the screen calls it. */
export interface GuideLabels {
  readonly entries: string
  readonly review: string
  readonly import: string
  readonly always: string
  readonly settings: string
  readonly sorting: string
  readonly bankSync: string
  readonly limits: string
  readonly application: string
  readonly addReceipt: string
}

export const en = {
  automations: {
    bankSync: {
      title: 'Bank sync',
      what: (labels: GuideLabels) =>
        `While a bank is linked, every sync brings its new booked rows from OTP or Revolut into ${labels.entries}, ${labels.review}, with no file to upload. It is set up on ${labels.settings}, ${labels.bankSync}.`,
    },
  },
  settings: {
    bankSyncApplication: `${workbookEn.settingLabels.application}, the person's own Enable Banking application, whose key stays in their browser and their Google account. Blank leaves the whole sync off.`,
  },
  proposals: {
    withdrawalTo: (account: string) => `Cash taken out, into ${account}`,
    withdrawalByCurrency: 'Cash taken out, into the cash account in the same currency',
    byDays: (event: string | null) => (event === null ? 'By date' : `By date: ${event}`),
    noEvent: 'Kept out of events',
    rowsLeftOut: (count: number): EnglishForms => ({ one: '1 row of the statement is left out.', other: `${count} rows of the statement are left out.` }),
    membersBackToReview: (count: number): EnglishForms => ({
      one: '1 part of an entry goes back to To review and counts nowhere until it is filed again.',
      other: `${count} parts of entries go back to To review and count nowhere until each is filed again.`,
    }),
    leavePayee: (count: number, payee: string): EnglishForms => ({
      one: `1 entry stops counting under ${payee}.`,
      other: `${count} entries stop counting under ${payee}.`,
    }),
    keepPayee: (payee: string) => `Every entry still counts under ${payee}.`,
    fields: {
      name: 'Name',
      kind: 'Type',
      parent: 'Group',
      bank: 'Bank',
      currency: 'Currency',
      opening: 'Opening',
      openedOn: 'Opened',
      iban: 'IBAN',
      cards: 'Cards',
      counterpartyIban: 'IBAN',
      account: 'Account',
      date: 'Date',
      amount: 'Amount',
      payee: 'Payee',
      category: 'Category',
      note: 'Note',
      labels: 'Labels',
      event: 'Event',
      days: 'Days',
      day: 'Day',
      settled: 'Settled',
      sharedCost: 'Shared cost',
      link: linkEn.label,
      from: 'From',
      conditions: 'Looks for',
      stop: 'Stop here',
      closed: 'Closed',
      sources: 'Rows from',
      hidden: 'Hidden',
      key: 'Setting',
      value: 'Value',
      colour: 'Colour',
      order: 'Place',
      merchant: 'Merchant',
      names: 'Names',
      ibans: 'IBANs',
      party: 'Person or business',
      taxId: 'Tax number',
      website: 'Website',
      merchantOib: "Merchant's OIB",
      buyerOib: "Buyer's OIB",
      issuedOn: 'Issued',
      issuedTime: 'Time',
      total: 'Total',
      jir: 'JIR',
      zki: 'ZKI',
      readBy: 'Read by',
      latitude: 'Latitude',
      longitude: 'Longitude',
      printed: 'Printed',
      text: 'Note',
      withdrawal: 'Where the money goes',
      recipe: 'How it reads',
      photo: 'Photo',
      like: 'Looks like',
      role: 'Role',
      due: budgetEn.dialog.due,
      filing: 'Filed as',
      shortcut: shortcutEn.title,
    },
  },
  receipts: {
    keepNoAccess: 'Kuna cannot reach Drive on this device now, so nothing was kept or saved. Add the receipt on Entries after a sync.',
    photoStays: 'The photo stays in the Receipts folder on Drive after Undo.',
    otherDay: (entry: string, receipt: string) => `The entry is from ${entry} and the receipt from ${receipt}`,
    otherAmount: (entry: string, receipt: string) => `The entry is ${entry} and the receipt ${receipt}, so a Difference line makes up the rest`,
    otherPayee: (entry: string, receipt: string) => `The entry is paid to ${entry} and the receipt is from ${receipt}`,
    payment: (amount: string, day: string) => `${amount} on ${day}`,
    passedOver: (payments: string) => `This makes a new entry, so the same money counts twice if this receipt is a payment already on the file: ${payments}`,
    replacesSplit: (parts: string) => `The receipt's lines replace your split: ${parts}`,
    waits: (account: string) => `The bank fills ${account} and has not brought this payment yet, so the receipt waits on To review and goes on the bank's row when it comes.`,
  },
  startingAccount: {
    thisDevice: 'This device',
    field: 'New entries start on',
    changedSince: 'The account new entries start on changed in this browser since the card was made, so nothing was set.',
  },
  quickActions: {
    sort: { label: 'Sort what is waiting', prompt: statementsEnglish.review.suggestCategoriesTask },
    rules: { label: 'Check my rules', prompt: 'Read my rules and rows, and propose fixing or deleting any rule that files rows wrongly.' },
    higher: { label: 'Why was this month higher?', prompt: 'Why was my spending this month higher or lower than last month?' },
  },
  reads: {
    transaction: 'Money in or out of one account: each row of a statement and each typed entry.',
    account: 'Your own accounts, one per currency.',
    category: 'Groups and their categories.',
    label: 'Names that group money across categories and months, such as a trip or a renovation. A part of an entry carries the labels put on it.',
    event:
      'Stretches of days, such as a trip, from the first day to the last. Money out on spending categories on those days joins the shortest event over its day, unless a part was put in an event or taken out of every event by hand.',
    budget: 'Monthly limits on spending categories.',
    rule: 'What files a bank row by itself.',
    shortcut: 'A Quick add button on Overview and Entries, which writes the same entry for today in one tap.',
    recipe: "The recipes Import reads a bank's statement files with, besides Revolut's export, which Kuna brings.",
    shortcutPart: 'A part of the entry a quick add writes: its amount, category, note and labels.',
    receipt: "Fiscal receipts and the entry each split. A receipt for a card payment the bank has not brought yet has no entry and waits on its account until the bank's row comes.",
    waitingReceipt: "Receipts with no entry yet, waiting for the bank's row of their payment, which To review lists. They count nowhere until then.",
    line: 'The parts of every entry. A whole entry is one part, and one a receipt or a person split has its lines or parts. The figures count the parts.',
    sharedCost:
      'Money several entries make together, such as a gift paid in three shops that two friends paid back their share of. It counts what its parts add up to on its own day, under its own payee, category, labels and event, and its parts count nowhere else.',
    waiting: 'The rows waiting on To review for a category, which count nowhere until filed.',
    linkInstalment: (loan: string, due: string) => `the instalment of the bank loan ${loan} due ${due}, in Loans`,
    linkInterim: (loan: string, due: string) => `the interim interest of the bank loan ${loan} due ${due}, in Loans`,
    linkInformalLoan: (name: string) => `the informal loan ${name}, in Loans`,
    linkMovement: (loan: string, kind: string, day: string) => `the movement ${kind} on ${day} of the informal loan ${loan}, in Loans`,
    linkExtraPayment: (loan: string, day: string) => `the extra payment on ${day} of the bank loan ${loan}, in Loans`,
    linkBankLoan: (loan: string) => `the bank loan ${loan}, in Loans`,
    linkGone: 'a record Loans no longer has',
    linkUnknown: 'a record of Loans, which cannot be read now',
    linkNotSetUp: 'a record of Loans, but Loans is not set up',
    linkCompanyPayment: (kinds: string, day: string, toYou: boolean) =>
      toYou ? `the payment from your company on ${day}, of ${kinds}, in Company` : `the payment to your company on ${day}, of ${kinds}, in Company`,
    linkCompanyAdvance: (category: string, day: string) => `the cost you paid for your company on ${day}, under ${category}, in Company`,
    linkCompanyGone: 'a payment Company no longer has',
    linkCompanyUnknown: 'a payment of Company, which cannot be read now',
    linkCompanyNotSetUp: 'a payment of Company, but Company is not set up or keeps no owner pay',
    linkCashMovement: (account: string, day: string, deposit: boolean) =>
      deposit ? `the deposit into ${account} on ${day}, in Investments` : `the withdrawal from ${account} on ${day}, in Investments`,
    linkInvestmentsGone: 'a deposit or withdrawal Investments no longer has',
    linkInvestmentsUnknown: 'a deposit or withdrawal of Investments, which cannot be read now',
    linkInvestmentsNotSetUp: 'a deposit or withdrawal of Investments, but Investments is not set up',
    linkAsset: {
      bought: (asset: string) => `the purchase of ${asset}, in Assets`,
      cost: (asset: string) => `a cost of ${asset}, in Assets`,
      income: (asset: string) => `income from ${asset}, in Assets`,
    } satisfies Record<AssetUse, (asset: string) => string>,
    linkRuleAsset: (asset: string) => `${asset} in Assets, each row linked to it whole`,
    linkAssetsGone: 'an asset Assets no longer has',
    linkAssetsUnknown: 'an asset of Assets, which cannot be read now',
    linkAssetsNotSetUp: 'an asset of Assets, but Assets is not set up',
    bankSync: 'Whether the bank sync can bring a new account its rows, which needs an Enable Banking key brought on Settings, Bank sync.',
    payee:
      'Each payee of every entry filed under a spending or an income category, once however its case and accents differ, with the IBANs its bank rows carry and the category its entries usually go under, as the Payees tab lists them, and each payee you keep details of. A payee you keep details of gathers every spelling and IBAN it holds, and the payee operations change those details. No entry changes with them.',
    bankAccount:
      "Each currency of each account the linked banks gave at this page's last bank sync, against your Spending accounts, as Settings, Bank sync lists them. A new sync or a reload changes them, and after a reload no rows are held.",
  },
  reports: {
    month: {
      title: "a month's totals",
      about: "A month's spending, income, money saved and savings rate, as the Overview shows them, and what was kept, split as Analysis, Savings and trends splits it.",
    },
    trends: {
      title: 'the growing and shrinking categories',
      about: 'The categories whose last 3 whole months before the month moved from the 12 before by 10 percent and 25 EUR a month, as Analysis lists them.',
    },
    year: { title: 'the year against last year', about: "The month's year so far against the same days a year before, for all spending and each group, as Analysis shows it." },
    categories: { title: 'spending by category', about: 'What each group and category counted in a month, the month before and the change, for asking why a month was higher.' },
    limits: { title: 'the monthly limits', about: 'Each limited category in a month: its limit, what carried in, what it spent and what is left.' },
    balances: { title: 'the account balances', about: 'What each account holds at the end of a day, and all of them in euros.' },
    labels: {
      title: 'what each label counts',
      about:
        "What each label counted up to the end of a day, as Spending counts its months: spent, by group, received and saved, with how many entries carry it. A transfer between the owner's accounts lists under a label and counts nowhere.",
    },
    payees: {
      title: 'whom money went to and came from',
      about:
        'What each payee was paid and paid you over the twelve months up to the month of a day, as Overview counts: the twenty largest on each side and the rest as one line, with how many entries each has. Money between your accounts, savings, the company and loans leaves no figure.',
    },
    events: {
      title: 'what each event counts',
      about:
        'What each event counted over the parts in it up to the end of a day, as Spending counts its months: spent, by group, received and saved, with how many entries have a part in it. An event changes no month total or limit.',
    },
  },
  guides: {
    setUp: {
      label: 'Set up Spending',
      title: 'Set up Spending with the chat',
      body: [
        'Have a statement of each account ready. Every statement, a Revolut export included, goes to the AI company as text cell by cell, as a PDF or as a photo.',
        'The cards, in this order:',
        '1. The accounts, on one card, each with the opening balance, the day the statement prints and whether its rows come from a linked bank or by hand. A linked bank needs the IBAN and an Enable Banking key brought on Settings, Bank sync.',
        '2. Each new category, on a card of its own.',
        '3. The rules and the import together, in parts of 150 rows.',
        'Linking a bank stays with the person, on Settings, Bank sync. Limits wait until a month of entries is in.',
      ].join('\n'),
    },
    rules: {
      title: 'Set up rules for your bank',
      body: (labels: GuideLabels) =>
        [
          'A rule files a statement row by itself. It looks at the payee, or at the IBAN on the other side, so it works the same for every bank that brings rows into Kuna.',
          `1. Bring in some rows, through ${labels.entries}, ${labels.import} or ${labels.settings}, ${labels.bankSync}. Rows no rule files wait on ${labels.entries}, ${labels.review}.`,
          `2. On ${labels.review}, pick a category for a row and choose ${labels.always}. Kuna shows how many rows the rule files before you save it.`,
          `3. Every rule is listed on ${labels.sorting}, under the categories and labels it files by, where you can delete one.`,
          'A row you filed yourself stays as it is, whatever a rule says.',
        ].join('\n'),
    },
    import: {
      title: 'Import a statement',
      body: (labels: GuideLabels) =>
        [
          `On ${labels.entries}, ${labels.import}, drop a Revolut export, as its .xlsx or .csv file. Other banks have no file reader here yet, and their rows come through the bank sync.`,
          "In the chat, attach any bank's file, the Revolut export included, or paste a statement or attach it as a PDF or photo. Its rows go to the AI company, which copies them as printed. Kuna checks that they add up when the statement prints its balances, and asks about rows that look like ones it has.",
          'Kuna first shows what the file would do, and writes nothing until you import it. An import can be undone from the message that follows it.',
          `Rows no rule files then wait on ${labels.review}.`,
        ].join('\n'),
    },
    bankSync: {
      title: 'Link a bank',
      body: (labels: GuideLabels) =>
        [
          `The bank sync brings booked rows from OTP and Revolut through an Enable Banking application of your own, into the same review as a statement. It lives on ${labels.settings}, ${labels.bankSync}.`,
          `1. Open your own Enable Banking application and bring its key there, which also saves its ${labels.application}. Without it the sync stays off. The chat never takes the key.`,
          '2. Link each bank. Its approval runs out on a date the card shows, and then you link it again.',
          "3. After a sync, Bank accounts there lists every account the banks give. Add each, update it, keep yours or leave it out there, or ask the chat, which can also fix an opening the bank's balance disagrees with.",
        ].join('\n'),
    },
    limits: {
      title: 'Set a monthly limit',
      body: (labels: GuideLabels) =>
        `On ${labels.limits}, set a monthly limit in euros on a group such as Food, or on one of its categories. What a month leaves unspent carries into the next, and an overspent month lowers the next.`,
    },
    categories: {
      title: 'Change your categories',
      body: (labels: GuideLabels) => `Groups and categories are on ${labels.sorting}, with the labels and the rules that file under them. A hidden category keeps its entries.`,
    },
    receipts: {
      title: 'Add a receipt with the chat',
      body: (labels: GuideLabels) =>
        [
          `Attach a photo of a fiscal receipt in the chat, or take one from ${labels.entries}, ${labels.addReceipt}, or with the camera on an entry, which tags that entry. The chat copies its lines, and Kuna reads the QR code's date and total itself.`,
          '1. With an entry tagged, the card puts the receipt on it. Otherwise the chat asks Kuna which payments the receipt may be, with match_records and kind receipt.',
          '2. With one payment ready, the card puts the receipt on it. When several may be, the chat asks you which one. Any other payment you name goes too, and the card warns when its day, amount or payee differ. When you say none of them is this receipt, the card makes a new entry, names the payments it passed over and warns that the same money may then count twice.',
          "3. When none is, the chat asks whether you paid in cash. Cash becomes a new entry on your cash account in euros, and the chat asks which one when you keep several. With none, it asks how much cash you had before paying, and the card adds a cash account with that opening from the receipt's day, so its balance is right from the start. A card payment on an account the bank fills waits on To review until the bank's row comes, and then goes on it.",
          '4. A receipt on an entry you split by hand replaces your parts with its lines, and the card lists the parts that go.',
          "5. A receipt whose buyer is your company files every line under For the company. Kuna knows the company by the OIB on Company's billing and invoice terms, so set it there. Without Company on this device, Kuna recognises no receipt as the company's.",
        ].join('\n'),
    },
  },
}

export const hr: Translation<typeof en> = {
  automations: {
    bankSync: {
      title: 'Sinkronizacija s bankom',
      what: (labels) =>
        `Dok je banka povezana, svaka sinkronizacija donosi nove proknjižene retke iz OTP-a ili Revoluta na zaslon ${labels.entries}, na karticu ${labels.review}, bez datoteke za učitavanje. Postavlja se na zaslonu ${labels.settings}, na kartici ${labels.bankSync}.`,
    },
  },
  settings: {
    bankSyncApplication: `${workbookHr.settingLabels.application}, vlastite aplikacije Enable Banking, čiji ključ ostaje u pregledniku i Google računu. Ako je prazno, sinkronizacija je isključena.`,
  },
  proposals: {
    withdrawalTo: (account) => `Podignuta gotovina, na račun ${account}`,
    withdrawalByCurrency: 'Podignuta gotovina, na račun gotovine u istoj valuti',
    byDays: (event) => (event === null ? 'Po datumu' : `Po datumu: ${event}`),
    noEvent: 'Izvan događaja',
    rowsLeftOut: (count): CroatianForms => ({
      one: `Izostavljen je ${count} redak izvoda.`,
      few: `Izostavljena su ${count} retka izvoda.`,
      other: `Izostavljeno je ${count} redaka izvoda.`,
    }),
    membersBackToReview: (count): CroatianForms => ({
      one: `${count} dio unosa vraća se pod Za pregled i ne broji se nigdje dok se ponovno ne razvrsta.`,
      few: `${count} dijela unosa vraćaju se pod Za pregled i ne broje se nigdje dok se svaki ponovno ne razvrsta.`,
      other: `${count} dijelova unosa vraća se pod Za pregled i ne broji se nigdje dok se svaki ponovno ne razvrsta.`,
    }),
    leavePayee: (count, payee): CroatianForms => ({
      one: `${count} unos više se ne vodi pod ${payee}.`,
      few: `${count} unosa više se ne vode pod ${payee}.`,
      other: `${count} unosa više se ne vodi pod ${payee}.`,
    }),
    keepPayee: (payee) => `Svi se unosi i dalje vode pod ${payee}.`,
    fields: {
      name: 'Naziv',
      kind: 'Vrsta',
      parent: 'Skupina',
      bank: 'Banka',
      currency: 'Valuta',
      opening: 'Početno stanje',
      openedOn: 'Otvoren',
      iban: 'IBAN',
      cards: 'Kartice',
      counterpartyIban: 'IBAN',
      account: 'Račun',
      date: 'Datum',
      amount: 'Iznos',
      payee: 'Primatelj',
      category: 'Kategorija',
      note: 'Bilješka',
      labels: 'Oznake',
      event: 'Događaj',
      days: 'Dani',
      day: 'Dan',
      settled: 'Podmireno',
      sharedCost: 'Zajednički trošak',
      link: linkHr.label,
      from: 'Od',
      conditions: 'Uvjeti',
      stop: 'Stani ovdje',
      closed: 'Zatvoren',
      sources: 'Retci iz',
      hidden: 'Skrivena',
      key: 'Postavka',
      value: 'Vrijednost',
      colour: 'Boja',
      order: 'Mjesto',
      merchant: 'Trgovac',
      names: 'Nazivi',
      ibans: 'IBAN-i',
      party: 'Osoba ili tvrtka',
      taxId: 'Porezni broj',
      website: 'Web stranica',
      merchantOib: 'OIB trgovca',
      buyerOib: 'OIB kupca',
      issuedOn: 'Izdan',
      issuedTime: 'Vrijeme',
      total: 'Ukupno',
      jir: 'JIR',
      zki: 'ZKI',
      readBy: 'Pročitao',
      latitude: 'Geografska širina',
      longitude: 'Geografska dužina',
      printed: 'Ispisano',
      text: 'Bilješka',
      withdrawal: 'Kamo ide novac',
      recipe: 'Kako čita',
      photo: 'Fotografija',
      like: 'Nalik na',
      role: 'Uloga',
      due: budgetHr.dialog.due,
      filing: 'Razvrstano kao',
      shortcut: shortcutHr.title,
    },
  },
  receipts: {
    keepNoAccess: 'Kuna sada na ovom uređaju ne može doći do Drivea, pa ništa nije spremljeno. Dodajte fiskalni račun na zaslonu Unosi nakon sinkronizacije.',
    photoStays: 'Fotografija ostaje u mapi Receipts na Driveu i nakon poništavanja.',
    otherDay: (entry, receipt) => `Unos je od ${entry}, a fiskalni račun od ${receipt}`,
    otherAmount: (entry, receipt) => `Unos iznosi ${entry}, a fiskalni račun ${receipt}, pa ostatak pokriva stavka Razlika`,
    otherPayee: (entry, receipt) => `Unos je plaćen primatelju ${entry}, a fiskalni račun izdao je ${receipt}`,
    payment: (amount, day) => `${amount} dana ${day}`,
    passedOver: (payments) => `Ovo dodaje novi unos, pa se isti novac broji dvaput ako je ovaj fiskalni račun plaćanje koje je već u datoteci: ${payments}`,
    replacesSplit: (parts) => `Stavke fiskalnog računa zamjenjuju vašu podjelu: ${parts}`,
    waits: (account) => `Račun ${account} puni banka, a ovo plaćanje još nije stiglo, pa fiskalni račun čeka pod Za pregled i ide na redak iz banke kad stigne.`,
  },
  startingAccount: {
    thisDevice: 'Ovaj uređaj',
    field: 'Novi unosi počinju na',
    changedSince: 'Račun na kojem počinju novi unosi promijenio se u ovom pregledniku otkako je kartica napravljena, pa ništa nije postavljeno.',
  },
  quickActions: {
    sort: { label: 'Razvrstaj ono što čeka', prompt: statementsCroatian.review.suggestCategoriesTask },
    rules: { label: 'Provjeri moja pravila', prompt: 'Pročitaj moja pravila i retke te predloži ispravak ili brisanje pravila koje pogrešno razvrstava.' },
    higher: { label: 'Zašto je ovaj mjesec viši?', prompt: 'Zašto mi je potrošnja ovaj mjesec viša ili niža nego prošli mjesec?' },
  },
  reads: {
    transaction: 'Novac koji ulazi na račun ili izlazi s njega: svaki redak izvoda i svaki upisani unos.',
    account: 'Vaši računi, po jedan za svaku valutu.',
    category: 'Skupine i njihove kategorije.',
    label: 'Nazivi koji grupiraju novac preko kategorija i mjeseci, kao putovanje ili obnova. Dio unosa nosi oznake koje su mu stavljene.',
    event:
      'Razdoblja dana, kao putovanje, od prvog do zadnjeg dana. Novac potrošen na kategorije potrošnje tih dana pridružuje se najkraćem događaju preko svog dana, osim ako je dio ručno stavljen u događaj ili izvađen iz svih događaja.',
    budget: 'Mjesečna ograničenja na kategorije potrošnje.',
    rule: 'Ono što sâmo razvrstava bankovni redak.',
    shortcut: 'Gumb Brzog unosa u Pregledu i Unosima, koji jednim dodirom upisuje isti unos za danas.',
    recipe: 'Recepti kojima Uvoz čita datoteke izvoda banke, uz Revolutov izvoz, koji Kuna donosi.',
    shortcutPart: 'Dio unosa koji brzi unos upisuje: iznos, kategorija, bilješka i oznake.',
    receipt: 'Fiskalni računi i unos koji je svaki podijelio. Fiskalni račun za plaćanje karticom koje banka još nije donijela nema unos i čeka na svom računu dok ne stigne redak iz banke.',
    waitingReceipt: 'Fiskalni računi još bez unosa, koji čekaju redak iz banke za svoje plaćanje i navedeni su pod Za pregled. Do tada se ne broje nigdje.',
    line: 'Dijelovi svakog unosa. Cijeli unos je jedan dio, a unos podijeljen fiskalnim računom ili ručno ima svoje stavke ili dijelove. Iznosi broje dijelove.',
    sharedCost:
      'Novac koji čini više unosa zajedno, kao poklon plaćen u tri trgovine za koji su dva prijatelja vratila svoj dio. Broji zbroj svojih dijelova na svoj dan, pod svojim primateljem, kategorijom, oznakama i događajem, a njegovi se dijelovi drugdje ne broje.',
    waiting: 'Retci koji pod Za pregled čekaju kategoriju i ne broje se nigdje dok se ne razvrstaju.',
    linkInstalment: (loan, due) => `rata kredita ${loan} s dospijećem ${due}, u Kreditima`,
    linkInterim: (loan, due) => `interkalarna kamata kredita ${loan} s dospijećem ${due}, u Kreditima`,
    linkInformalLoan: (name) => `pozajmica ${name}, u Kreditima`,
    linkMovement: (loan, kind, day) => `promjena ${kind} na dan ${day} pozajmice ${loan}, u Kreditima`,
    linkExtraPayment: (loan, day) => `prijevremena otplata na dan ${day} kredita ${loan}, u Kreditima`,
    linkBankLoan: (loan) => `kredit ${loan}, u Kreditima`,
    linkGone: 'zapis kojeg Krediti više nemaju',
    linkUnknown: 'zapis iz Kredita koji se sada ne može pročitati',
    linkNotSetUp: 'zapis iz Kredita, ali Krediti nisu postavljeni',
    linkCompanyAdvance: (category, day) => `trošak koji ste platili za svoju tvrtku na dan ${day}, pod ${category}, u Tvrtki`,
    linkCompanyPayment: (kinds, day, toYou) => (toYou ? `isplata vaše tvrtke na dan ${day}, ${kinds}, u Tvrtki` : `uplata vašoj tvrtki na dan ${day}, ${kinds}, u Tvrtki`),
    linkCompanyGone: 'isplata koju Tvrtka više nema',
    linkCompanyUnknown: 'isplata iz Tvrtke koja se sada ne može pročitati',
    linkCompanyNotSetUp: 'isplata iz Tvrtke, ali Tvrtka nije postavljena ili ne vodi plaću vlasnika',
    linkCashMovement: (account, day, deposit) => (deposit ? `uplata na račun ${account} na dan ${day}, u Ulaganjima` : `isplata s računa ${account} na dan ${day}, u Ulaganjima`),
    linkInvestmentsGone: 'uplata ili isplata koju Ulaganja više nemaju',
    linkInvestmentsUnknown: 'uplata ili isplata iz Ulaganja koja se sada ne može pročitati',
    linkInvestmentsNotSetUp: 'uplata ili isplata iz Ulaganja, ali Ulaganja nisu postavljena',
    linkAsset: {
      bought: (asset) => `kupnja: ${asset}, u Imovini`,
      cost: (asset) => `trošak: ${asset}, u Imovini`,
      income: (asset) => `prihod: ${asset}, u Imovini`,
    },
    linkRuleAsset: (asset) => `${asset} u Imovini, svaka stavka povezana s njom cijela`,
    linkAssetsGone: 'stavka imovine koju Imovina više nema',
    linkAssetsUnknown: 'stavka imovine iz Imovine koja se sada ne može pročitati',
    linkAssetsNotSetUp: 'stavka imovine iz Imovine, ali Imovina nije postavljena',
    bankSync: 'Može li sinkronizacija s bankom donositi retke novom računu, za što treba spremiti implementaciju sinkronizacije u Postavkama, na kartici Banke.',
    payee:
      'Svaki primatelj ili platitelj unosa pod kategorijom potrošnje ili prihoda, jednom bez obzira na velika slova i kvačice, s IBAN-ima koje nose njegovi bankovni redovi i kategorijom pod koju mu unosi obično idu, kako ih navodi kartica Primatelji i platitelji, te svaki čije pojedinosti vodite. Takav okuplja svaki svoj način pisanja i IBAN, a operacije primatelja mijenjaju te pojedinosti. Nijedan se unos s njima ne mijenja.',
    bankAccount:
      'Svaka valuta svakog računa koji su povezane banke dale pri zadnjoj sinkronizaciji na ovoj stranici, uz vaše račune u Potrošnji, kako ih navodi Postavke, Sinkronizacija s bankom. Nova sinkronizacija ili ponovno učitavanje ih mijenja, a nakon ponovnog učitavanja nijedan redak nije zadržan.',
  },
  reports: {
    month: {
      title: 'zbroj mjeseca',
      about: 'Potrošnja, prihodi, ušteđeni novac i stopa štednje u mjesecu, kako ih prikazuje Pregled, i što je ostalo, podijeljeno kao u Analizi, Štednja i trendovi.',
    },
    trends: {
      title: 'kategorije koje rastu i padaju',
      about: 'Kategorije čija su se zadnja 3 cijela mjeseca prije mjeseca pomaknula od 12 prije njih za 10 posto i 25 EUR mjesečno, kako ih navodi Analiza.',
    },
    year: { title: 'godina prema prošloj', about: 'Godina mjeseca dosad prema istim danima godinu prije, za svu potrošnju i svaku skupinu, kako je prikazuje Analiza.' },
    categories: { title: 'potrošnja po kategorijama', about: 'Koliko je svaka skupina i kategorija brojala u mjesecu, u mjesecu prije i razlika, za pitanja zašto je mjesec bio viši.' },
    limits: { title: 'mjesečna ograničenja', about: 'Svaka ograničena kategorija u mjesecu: ograničenje, preneseno, potrošeno i preostalo.' },
    balances: { title: 'stanja računa', about: 'Koliko svaki račun ima na kraju dana i svi zajedno u eurima.' },
    labels: {
      title: 'što broji svaka oznaka',
      about:
        'Koliko je svaka oznaka brojala do kraja dana, kao što Potrošnja broji svoje mjesece: potrošeno, po skupinama, primljeno i ušteđeno, te koliko je unosa nosi. Prijenos između vlasnikovih računa navodi se pod oznakom i ne broji se nigdje.',
    },
    payees: {
      title: 'kome je novac otišao i od koga je došao',
      about:
        'Koliko je svaki primatelj dobio i svaki platitelj platio u dvanaest mjeseci do mjeseca nekog dana, brojeno kao u Pregledu: dvadeset najvećih sa svake strane i ostali u jednom retku, s brojem unosa svakog. Novac među vašim računima, štednja, tvrtka i zajmovi se ne broje.',
    },
    events: {
      title: 'što broji svaki događaj',
      about:
        'Što je svaki događaj brojao preko dijelova u njemu do kraja dana, kao što Potrošnja broji svoje mjesece: potrošeno, po skupinama, primljeno i ušteđeno, s brojem unosa koji imaju dio u njemu. Događaj ne mijenja zbroj mjeseca ni ograničenje.',
    },
  },
  guides: {
    setUp: {
      label: 'Postavi Potrošnju',
      title: 'Postavi Potrošnju kroz razgovor',
      body: [
        'Pripremite izvod svakog računa. Svaki izvod, i izvoz iz Revoluta, ide AI tvrtki kao tekst ćeliju po ćeliju, kao PDF ili kao fotografija.',
        'Kartice, ovim redom:',
        '1. Računi, na jednoj kartici, svaki s početnim stanjem, danom koje izvod ispisuje i načinom na koji mu dolaze retci, iz povezane banke ili ručno. Za povezanu banku potrebni su IBAN i spremljena implementacija sinkronizacije u Postavkama, na kartici Banke.',
        '2. Svaka nova kategorija, na svojoj kartici.',
        '3. Pravila i uvoz zajedno, u dijelovima od 150 redaka.',
        'Povezivanje banke ostaje osobi, u Postavkama, na kartici Banke. Limiti čekaju dok ne uđe mjesec unosa.',
      ].join('\n'),
    },
    rules: {
      title: 'Postavi pravila za svoju banku',
      body: (labels) =>
        [
          'Pravilo automatski razvrstava redak izvoda. Gleda primatelja ili IBAN druge strane, pa jednako radi za svaku banku čiji retci dolaze u Kunu.',
          `1. Uvezite retke na zaslonu ${labels.entries}, na kartici ${labels.import}, ili ih donesite sinkronizacijom na zaslonu ${labels.settings}, na kartici ${labels.bankSync}. Retci koje nijedno pravilo ne razvrsta čekaju na zaslonu ${labels.entries}, na kartici ${labels.review}.`,
          `2. Na kartici ${labels.review} odaberite kategoriju za redak i zatim ${labels.always}. Prije spremanja Kuna pokaže koliko redaka pravilo razvrstava.`,
          `3. Sva pravila navedena su na zaslonu ${labels.sorting}, ispod kategorija i oznaka po kojima razvrstavaju, gdje ih možete i obrisati.`,
          'Redak koji ste sami razvrstali ostaje kakav jest, što god pravilo kaže.',
        ].join('\n'),
    },
    import: {
      title: 'Uvezi izvod',
      body: (labels) =>
        [
          `Na zaslonu ${labels.entries}, na kartici ${labels.import} ispustite izvoz iz Revoluta, kao datoteku .xlsx ili .csv. Za druge banke ovdje još nema čitača datoteka, a njihovi retci dolaze sinkronizacijom s bankom.`,
          'U razgovoru priložite datoteku bilo koje banke, i izvoz iz Revoluta, ili zalijepite izvod ili ga priložite kao PDF ili fotografiju. Njegovi retci idu AI tvrtki, koja ih prepisuje kako su ispisani. Kuna provjerava zbrajaju li se kad izvod ispisuje stanja i pita za retke koji nalikuju onima koje već ima.',
          'Kuna najprije pokaže što bi datoteka učinila i ne zapisuje ništa dok je ne uvezete. Uvoz možete poništiti iz poruke koja slijedi.',
          `Retci koje nijedno pravilo ne razvrsta zatim čekaju na kartici ${labels.review}.`,
        ].join('\n'),
    },
    bankSync: {
      title: 'Poveži banku',
      body: (labels) =>
        [
          `Sinkronizacija s bankom donosi proknjižene retke iz OTP-a i Revoluta preko vaše vlastite aplikacije Enable Banking, u isti pregled kao i izvod. Nalazi se na zaslonu ${labels.settings}, na kartici ${labels.bankSync}.`,
          `1. Otvorite vlastitu aplikaciju Enable Banking i ondje donesite njezin ključ, čime se sprema i ${labels.application}. Bez toga sinkronizacija ostaje isključena. Razgovor nikad ne prima ključ.`,
          '2. Povežite svaku banku. Odobrenje istječe na datum s kartice i tada banku ponovno povežite.',
          '3. Nakon sinkronizacije ondje Bankovni računi navode svaki račun koji banke daju. Svaki ondje dodajte, ažurirajte, zadržite svoje podatke ili ga izostavite, ili zamolite razgovor, koji može i ispraviti početno stanje s kojim se stanje u banci ne slaže.',
        ].join('\n'),
    },
    limits: {
      title: 'Postavi mjesečno ograničenje',
      body: (labels) =>
        `Na zaslonu ${labels.limits} postavite mjesečno ograničenje u eurima na skupinu kao što je Hrana ili na neku od njezinih kategorija. Ono što u mjesecu ne potrošite prenosi se u sljedeći, a prekoračenje umanjuje sljedeći mjesec.`,
    },
    categories: {
      title: 'Promijeni kategorije',
      body: (labels) => `Skupine i kategorije nalaze se na zaslonu ${labels.sorting}, s oznakama i pravilima koja po njima razvrstavaju. Skrivena kategorija zadržava svoje unose.`,
    },
    receipts: {
      title: 'Dodaj fiskalni račun kroz razgovor',
      body: (labels) =>
        [
          `Priložite fotografiju fiskalnog računa u razgovoru ili je snimite na zaslonu ${labels.entries}, pod ${labels.addReceipt}, ili kamerom na unosu, koja označava taj unos. Razgovor prepisuje stavke, a Kuna sama čita datum i ukupan iznos iz QR koda.`,
          '1. Kad je unos označen, kartica stavlja račun na njega. Inače razgovor pita Kunu koja bi plaćanja mogla biti taj račun, alatom match_records s vrstom receipt.',
          '2. Kad je spremno jedno plaćanje, kartica stavlja račun na njega. Kad ih može biti više, razgovor vas pita koje. Ide i svako drugo plaćanje koje navedete, a kartica upozorava kad se dan, iznos ili primatelj razlikuju. Kad kažete da nijedno od njih nije taj račun, kartica dodaje novi unos, navodi plaćanja koja je preskočila i upozorava da se isti novac tada može brojati dvaput.',
          '3. Kad nijedno ne odgovara, razgovor pita jeste li platili gotovinom. Gotovina postaje novi unos na vašem računu gotovine u eurima, a razgovor pita koji kad ih imate više. Ako ga nemate, pita koliko ste gotovine imali prije plaćanja, a kartica dodaje račun gotovine s tim početnim stanjem od dana računa, pa je stanje točno od početka. Plaćanje karticom na računu koji puni banka čeka pod Za pregled dok ne stigne redak iz banke, a zatim ide na njega.',
          '4. Fiskalni račun na unosu koji ste ručno podijelili zamjenjuje vaše dijelove svojim stavkama, a kartica navodi dijelove koji odlaze.',
          '5. Fiskalni račun na kojem je kupac vaša tvrtka sve stavke stavlja pod Za tvrtku. Kuna prepoznaje tvrtku po OIB-u iz uvjeta naplate i računa u Tvrtki, pa ga upišite ondje. Bez Tvrtke na ovom uređaju nijedan račun ne ide na tvrtku.',
        ].join('\n'),
    },
  },
}

export const words = language === 'hr' ? hr : en
