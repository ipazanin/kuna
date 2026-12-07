import { language } from '../../../../shared/text/language'
import type { Translation } from '../../../../shared/text/translation'
import { CROATIAN_BUCKET_NAMES, croatianBucket } from '../../workbook/domain/bucketNames'
import type { InvoicingField } from '../../invoicing/domain/invoiceTerms'
import type { CurrencyFault } from './settings'

// Croatian addresses the reader as vi, written lowercase inside a sentence. Buttons take the short imperative: Spremi, Poništi, Obriši.
// A bucket takes its Croatian name in quotes. A setting keeps its key as the settings tab stores it, such as number_locale, and TRUE and FALSE stay as the tab writes them.

/** Why a currency cannot be used, in one language's words. */
function currencyFaultIn(said: typeof en.settings, fault: CurrencyFault): string {
  switch (fault.kind) {
    case 'not-a-code':
      return said.notACurrencyCode(fault.currency)
    case 'unknown':
      return said.unknownCurrency(fault.currency)
    case 'too-many-decimals':
      return said.tooManyDecimals(fault.currency, fault.digits)
  }
}

export const en = {
  /** What each bucket is called on screen while the file keeps the label Kuna wrote for it. */
  bucketLabels: {
    income: 'Income',
    operating: 'Operating cost',
    taxes: 'Taxes',
    'owner-pay': 'Owner pay',
    financing: 'Financing',
    neutral: 'Neutral',
  },
  /** The profit and loss lines no single bucket makes up. */
  lines: { cost: 'All costs', net: 'Net', ownerEarns: 'Owner earns' },
  /** Why a value on the settings tab or in Settings, General cannot be used. */
  settings: {
    notAVersion: (value: string) => `"${value}" is not a template version`,
    newerVersion: (version: number, read: number) => `the workbook is template version ${version} and this app reads version ${read}`,
    notAFlag: (value: string) => `"${value}" is neither TRUE nor FALSE`,
    notADay: (value: string) => `"${value}" is not a date such as 2026-01-01`,
    setTwice: 'set on more than one row, so the default is used',
    defaultUsed: (reason: string) => `${reason}, so the default is used`,
    noKey: 'a value without a key',
    unknownKey: 'not a setting this app knows, so it is kept but not used',
    labelsReset: (clash: string) => `${clash}, so every bucket label is back to its default`,
    labelsClash: (taken: string, bucket: string, label: string) => `${taken} and ${bucket} are both labelled "${label}"`,
    nameTheSubject: 'name the words before the statement number in the subject, so other mail from the bank is left alone',
    labelTaken: (label: string) => `${label} already uses this label`,
    labelBlank: 'a label cannot be blank',
    labelTooLong: (most: number) => `a label can be at most ${most} characters`,
    labelReserved: (label: string) => `"${label}" already names another line`,
    notACurrencyCode: (currency: string) => `"${currency}" is not a three-letter currency code`,
    unknownCurrency: (currency: string) => `${currency} is not a currency this browser knows`,
    tooManyDecimals: (currency: string, digits: number) => `${currency} has ${digits} decimals, and the app counts in hundredths`,
    currencyFault: (fault: CurrencyFault): string => currencyFaultIn(en.settings, fault),
    unknownLocale: (locale: string) => `"${locale}" is not a locale this browser knows`,
    notALocale: (locale: string) => `"${locale}" is not a locale tag such as en-GB`,
    notIbans: (ibans: readonly string[]) => `${ibans.map((iban) => `"${iban}"`).join(', ')} ${ibans.length === 1 ? 'is not an IBAN' : 'are not IBANs'}`,
    reviewLabelFormat: 'use letters, digits, - or _, with no spaces',
    reviewLabelTaken: (label: string) => `"${label}" is what the categoriser writes`,
  },
  /** Why a billing or invoice term on the settings tab cannot be used. */
  terms: {
    amountAboveZero: 'use an amount above zero, such as 7200',
    itemTooLong: (most: number) => `an item can be at most ${most} characters`,
    nameTheItem: 'name the item its rows carry on the outgoing-plan tab',
    notAnIban: (text: string) => `"${text}" is not an IBAN`,
    notAnOib: (text: string) => `"${text}" is not an OIB, which is eleven digits ending in its check digit`,
  },
  /** Each setting by the label its screen shows, which a change to it and any sentence naming it read. */
  settingLabels: {
    templateVersion: 'Workbook format',
    clientPaymentsPlaced: 'Client payments placed on invoices',
    companyName: 'Company name',
    currency: 'Currency',
    numberLocale: 'Number style',
    bucketLabel: (bucket: string) => `Label of the ${bucket} bucket`,
    ownerPay: 'Owner-pay module',
    reviewLabel: 'Review label',
    cardIbans: 'Card settlement IBANs',
    tripFolderId: 'Travel orders folder',
    statementsMail: "Read the bank's statement mail",
    statementsMailFrom: 'The bank mails statements from',
    statementsMailSubject: 'Subject words',
    statementsMailReadTo: 'Statement mail read up to',
    personPayees: 'Counterparties who are people',
    billing: { monthlyAmount: 'Monthly fee', subscriptionAmount: 'Monthly subscriptions', bonusAmount: 'Yearly bonus', client: 'Client the rows are for' },
    billingItem: (term: string) => `${term}, item`,
    invoicing: {
      name: 'Company name on the invoice',
      address: 'Address',
      country: 'Country',
      oib: 'OIB',
      phone: 'Phone',
      mail: 'Mail',
      iban: 'IBAN',
      swift: 'SWIFT',
      bank: 'Bank',
      courtRegister: 'Court register number',
      shareCapital: 'Share capital',
      place: 'Place of issue',
      issueTime: 'Issuing time',
      signatory: 'Signatory',
      signatoryTitle: 'Signatory’s role',
      numberPattern: 'Number pattern',
      filePath: 'File path',
      folderId: 'Invoice folder',
      mailSubject: 'Mail subject',
      mailBody: 'Mail text',
      reverseChargeNote: 'Reverse-charge note',
    } satisfies Record<InvoicingField, string>,
  },
  /** Sentences that name a setting, kept beside its label so a rename sees them. */
  settingSentences: {
    invoiceFolderSaved: 'Invoice folder saved',
    tripFolderSaved: 'Travel orders folder saved',
    ownerPayOff: 'The owner-pay module is off',
  },
}

export const hr: Translation<typeof en> = {
  bucketLabels: CROATIAN_BUCKET_NAMES,
  lines: { cost: 'Svi troškovi', net: 'Neto', ownerEarns: 'Zarada vlasnika' },
  settings: {
    notAVersion: (value) => `„${value}” nije verzija predloška`,
    newerVersion: (version, read) => `datoteka je verzija predloška ${version}, a ova aplikacija čita verziju ${read}`,
    notAFlag: (value) => `„${value}” nije ni TRUE ni FALSE`,
    notADay: (value) => `„${value}” nije datum poput 2026-01-01`,
    setTwice: 'postavljeno je u više redaka, pa vrijedi zadana vrijednost',
    defaultUsed: (reason) => `${reason}, pa vrijedi zadana vrijednost`,
    noKey: 'vrijednost bez ključa',
    unknownKey: 'aplikacija ne poznaje tu postavku, pa se čuva, ali ne koristi',
    labelsReset: (clash) => `${clash}, pa su svi nazivi skupina vraćeni na zadane`,
    labelsClash: (taken, bucket, label) => `${taken} i ${bucket} imaju isti naziv „${label}”`,
    nameTheSubject: 'upišite riječi ispred broja izvoda u predmetu, da ostala pošta banke ostane netaknuta',
    labelTaken: (label) => `Taj naziv već ima skupina „${label}”`,
    labelBlank: 'naziv ne može biti prazan',
    labelTooLong: (most) => `naziv može imati najviše ${most} znakova`,
    labelReserved: (label) => `„${label}” već je naziv drugog retka`,
    notACurrencyCode: (currency) => `„${currency}” nije troslovna oznaka valute`,
    unknownCurrency: (currency) => `${currency} nije valuta koju ovaj preglednik poznaje`,
    tooManyDecimals: (currency, digits) => `${currency} ima ${digits} decimale, a aplikacija broji u stotinkama`,
    currencyFault: (fault) => currencyFaultIn(hr.settings, fault),
    unknownLocale: (locale) => `„${locale}” nije oznaka jezika i regije koju ovaj preglednik poznaje`,
    notALocale: (locale) => `„${locale}” nije oznaka jezika i regije poput en-GB`,
    notIbans: (ibans) => `${ibans.map((iban) => `„${iban}”`).join(', ')} ${ibans.length === 1 ? 'nije IBAN' : 'nisu IBAN-ovi'}`,
    reviewLabelFormat: 'upotrijebite slova, znamenke, - ili _, bez razmaka',
    reviewLabelTaken: (label) => `„${label}” upisuje automatsko razvrstavanje`,
  },
  terms: {
    amountAboveZero: 'upišite iznos veći od nule, na primjer 7200',
    itemTooLong: (most) => `stavka može imati najviše ${most} znakova`,
    nameTheItem: 'upišite stavku koju njezini retci imaju u planu naplate',
    notAnIban: (text) => `„${text}” nije IBAN`,
    notAnOib: (text) => `„${text}” nije OIB, koji ima jedanaest znamenki s kontrolnom znamenkom na kraju`,
  },
  settingLabels: {
    templateVersion: 'Format radne knjige',
    clientPaymentsPlaced: 'Uplate klijenata povezane s računima',
    companyName: 'Naziv tvrtke',
    currency: 'Valuta',
    numberLocale: 'Zapis brojeva',
    bucketLabel: (bucket) => `Naziv skupine ${croatianBucket(bucket)}`,
    ownerPay: 'Modul isplata vlasniku',
    reviewLabel: 'Oznaka provjere',
    cardIbans: 'IBAN-ovi za namiru kartica',
    tripFolderId: 'Mapa putnih naloga',
    statementsMail: 'Čitaj poštu banke s izvodima',
    statementsMailFrom: 'Banka šalje izvode s adresa',
    statementsMailSubject: 'Riječi u predmetu',
    statementsMailReadTo: 'Pošta s izvodima pročitana do',
    personPayees: 'Druge strane koje su osobe',
    billing: { monthlyAmount: 'Mjesečna naknada', subscriptionAmount: 'Mjesečne pretplate', bonusAmount: 'Godišnji bonus', client: 'Klijent za kojeg su stavke' },
    billingItem: (term) => `${term}, stavka`,
    invoicing: {
      name: 'Naziv tvrtke na računu',
      address: 'Adresa',
      country: 'Država',
      oib: 'OIB',
      phone: 'Telefon',
      mail: 'E-pošta',
      iban: 'IBAN',
      swift: 'SWIFT',
      bank: 'Banka',
      courtRegister: 'MBS (matični broj subjekta)',
      shareCapital: 'Temeljni kapital',
      place: 'Mjesto izdavanja',
      issueTime: 'Vrijeme izdavanja',
      signatory: 'Potpisnik',
      signatoryTitle: 'Funkcija potpisnika',
      numberPattern: 'Uzorak broja',
      filePath: 'Putanja datoteke',
      folderId: 'Mapa računa',
      mailSubject: 'Predmet poruke',
      mailBody: 'Tekst poruke',
      reverseChargeNote: 'Napomena o prijenosu porezne obveze',
    },
  },
  settingSentences: {
    invoiceFolderSaved: 'Mapa računa je spremljena',
    tripFolderSaved: 'Mapa putnih naloga je spremljena',
    ownerPayOff: 'Modul isplata vlasniku je isključen',
  },
}

export const words = language === 'hr' ? hr : en
