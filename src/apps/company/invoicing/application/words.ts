import { formatMoney } from '../../../../shared/money/moneyFormat'
import type { Money } from '../../../../shared/money/money'
import { capitalised } from '../../../../shared/text/capitalised'
import { language } from '../../../../shared/text/language'
import { listInWords } from '../../../../shared/text/listInWords'
import { plural } from '../../../../shared/text/translation'
import type { EnglishForms, Translation } from '../../../../shared/text/translation'
import type { SlugRefusal } from '../../workbook/domain/slug'
import { en as bookEn, hr as bookHr } from '../../workbook/application/recordWords'
import type { ClientRefusal, ClientUse } from '../domain/clientGuards'
import type { LineProblem, RegisterLinesProblem } from '../domain/invoiceLine'
import type { TemplateProblem } from '../domain/invoiceTemplate'
import type { PatternProblem } from '../domain/templateTokens'

// Croatian addresses the reader as vi, written lowercase inside a sentence. Buttons take the short imperative: Spremi, Poništi, Obriši.
// An invoice is račun and its line stavka, and a plan item usluga iz plana. Invoicing, Clients names the screen and its tab.
// A Gmail draft is skica, as Gmail's Croatian names it. A file or folder name keeps its spelling, such as 2026-10, and so does a word in braces, such as {yyyy}.

export const en = {
  addLine: 'Add a line.',
  lineDescription: 'Every line needs a description.',
  lineAmount: 'Every line needs an amount above zero.',
  lineSeparator: 'No line or plan item can hold | or a line break.',
  linesTotal: (total: Money, amount: Money) => `The lines add up to ${formatMoney(total)}, not the amount of ${formatMoney(amount)}.`,
  /** Why an invoice number, filing path or mail pattern cannot be used. */
  patternProblem: (problem: PatternProblem): string => {
    switch (problem.kind) {
      case 'unknown-tokens':
        return `${problem.unknown.join(', ')} is not one of ${problem.known.join(', ')}`
      case 'path-not-pdf':
        return 'the path ends in a file name such as {yyyy}-{mm}-{client}-invoice.pdf'
      case 'blank-folder':
        return 'a folder name between two slashes is blank'
      case 'blank-pattern':
        return 'a pattern such as {n}-1-{yy}'
      case 'sequence-not-once':
        return 'the pattern needs {n}, the sequence, exactly once'
    }
  },
  /** What is wrong with one line of a client's invoice lines, without naming the line. */
  templateProblem: (problem: TemplateProblem): string => {
    switch (problem.kind) {
      case 'blank-text':
        return 'the line needs a text'
      case 'unknown-tokens':
        return `${problem.tokens.join(', ')} is not {month}, the only word in braces a line can name`
      case 'separator':
        return 'a line and its plan items cannot hold | or a line break'
      case 'no-items':
        return 'only the last line can name no plan item, since it takes every plan item no line names'
      case 'item-twice':
        return `${problem.item} is on an earlier line already`
    }
  },
  /** Which line of a client's invoice lines a problem is on, counted from 1. */
  templateLine: (line: number, problem: string) => `line ${line + 1}: ${problem}`,
  /** What is wrong with one line of an invoice, said under that line. */
  lineProblem: (problem: Exclude<LineProblem, { kind: 'no-lines' }>): string => {
    switch (problem.kind) {
      case 'blank-text':
        return 'the line needs a description'
      case 'not-above-zero':
        return 'the amount must be above zero'
      case 'separator':
        return en.templateProblem(problem)
    }
  },
  /** What each step of a run did, or why it failed. */
  steps: {
    alreadyFiled: (fileName: string) => `${fileName} is already in the folder, and the app does not overwrite an invoice. Use Re-export on the invoice to replace it.`,
    replaced: (fileName: string) => `Replaced ${fileName}.`,
    filedOverUnseen: (fileName: string) => `Filed ${fileName}. The app could not see an earlier PDF of this name, so if the old generator filed one, delete it in Drive.`,
    filed: (fileName: string) => `Filed ${fileName}.`,
    noDrive: 'There is no Google Drive to file in.',
    downloaded: (fileName: string) => `Saved ${fileName} through the browser.`,
    noGmail: 'Gmail access was not granted.',
    draftSaved: (recipient: string) => `Saved a draft to ${recipient}. Nothing was sent.`,
    deleteEarlierDraft: ' Delete the earlier draft in Gmail if it is still there.',
    registerChanged: 'Changed the invoice’s row on the invoices tab.',
    registerAdded: 'Added the invoice to the invoices tab.',
  },
  /** Why a change to the clients tab is refused. */
  clients: {
    onAnotherClient: (iban: string, client: string) => `${iban} is already on the clients tab for ${client}.`,
    ownAccount: (iban: string, account: string) => `${iban} is the IBAN of your ${account} account, so a transfer between your own accounts would read as a payment from a client.`,
    badLines: (client: string, problems: readonly string[]) => `The invoice lines of ${client} cannot be saved. ${capitalised(problems.join(', '))}.`,
  },
  clientRefusal: (refusal: ClientRefusal): string => {
    switch (refusal.kind) {
      case 'name':
        return bookEn.slugRefusal(clientNameRefusalIn(refusal.refusal, en))
      case 'not-an-iban':
        return bookEn.notAnIban(refusal.iban)
      case 'on-another-client':
        return en.clients.onAnotherClient(refusal.iban, refusal.client)
      case 'own-account':
        return en.clients.ownAccount(refusal.iban, refusal.account)
      case 'bad-lines':
        return en.clients.badLines(refusal.client, templateProblemsInWords(refusal.problems, en))
    }
  },
  /** What names a client outside its tab, as a refusal and the editor's lock say it. */
  uses: {
    invoices: (count: number): EnglishForms => ({ one: `${count} invoice`, other: `${count} invoices` }),
    billingPlanRows: (count: number): EnglishForms => ({ one: `${count} billing plan row`, other: `${count} billing plan rows` }),
    billingClient: 'the billing_client setting',
  },
  /** The clients tab's columns, which the clients card and a client's dialog name its fields by. */
  clientColumns: {
    client: 'Client',
    name: 'Name',
    iban: 'IBANs',
    address: 'Address',
    country: 'Country',
    tax_id: 'Tax ID',
    invoice_mail: 'Invoice mail to',
    mail_language: 'Mail language',
    reverse_charge: 'Reverse charge',
  },
}

export const hr: Translation<typeof en> = {
  addLine: 'Dodajte stavku.',
  lineDescription: 'Svaka stavka mora imati opis.',
  lineAmount: 'Svaka stavka mora imati iznos veći od nule.',
  lineSeparator: 'Nijedna stavka ni usluga iz plana ne smije sadržavati | ni prijelom retka.',
  linesTotal: (total, amount) => `Stavke zajedno iznose ${formatMoney(total)}, a ne ${formatMoney(amount)}, koliko glasi iznos.`,
  patternProblem: (problem) => {
    switch (problem.kind) {
      case 'unknown-tokens':
        return `${listInWords(problem.unknown)} nije među oznakama ${listInWords(problem.known)}`
      case 'path-not-pdf':
        return 'putanja završava nazivom datoteke, na primjer {yyyy}-{mm}-{client}-invoice.pdf'
      case 'blank-folder':
        return 'naziv mape između dviju kosih crta je prazan'
      case 'blank-pattern':
        return 'uzorak, na primjer {n}-1-{yy}'
      case 'sequence-not-once':
        return 'uzorak mora sadržavati {n}, redni broj, točno jednom'
    }
  },
  templateProblem: (problem) => {
    switch (problem.kind) {
      case 'blank-text':
        return 'stavka mora imati tekst'
      case 'unknown-tokens':
        return `${listInWords(problem.tokens)} nije {month}, jedina riječ u vitičastim zagradama koju stavka smije sadržavati`
      case 'separator':
        return 'stavka i njezine usluge iz plana ne smiju sadržavati | ni prijelom retka'
      case 'no-items':
        return 'samo zadnja stavka smije biti bez usluga iz plana, jer ona preuzima sve usluge iz plana koje nijedna druga ne navodi'
      case 'item-twice':
        return `„${problem.item}” je već u jednoj od prethodnih stavki`
    }
  },
  templateLine: (line, problem) => `stavka ${line + 1}: ${problem}`,
  lineProblem: (problem) => {
    switch (problem.kind) {
      case 'blank-text':
        return 'stavka mora imati opis'
      case 'not-above-zero':
        return 'iznos mora biti veći od nule'
      case 'separator':
        return hr.templateProblem(problem)
    }
  },
  steps: {
    alreadyFiled: (fileName) => `„${fileName}” već je u mapi, a aplikacija ne prepisuje račun. Za zamjenu upotrijebite Izvezi ponovno na tom računu.`,
    replaced: (fileName) => `Zamijenjen je „${fileName}”.`,
    filedOverUnseen: (fileName) => `Spremljen je „${fileName}”. Aplikacija nije vidjela raniji PDF tog naziva, pa ako ga je stari generator spremio, obrišite ga na Driveu.`,
    filed: (fileName) => `Spremljen je „${fileName}”.`,
    noDrive: 'Nema Google Drivea u koji bi se spremio.',
    downloaded: (fileName) => `„${fileName}” spremljen je putem preglednika.`,
    noGmail: 'Pristup Gmailu nije odobren.',
    draftSaved: (recipient) => `Spremljena je skica za ${recipient}. Ništa nije poslano.`,
    deleteEarlierDraft: ' Obrišite raniju skicu u Gmailu ako je još ondje.',
    registerChanged: 'Redak računa u popisu računa je promijenjen.',
    registerAdded: 'Račun je dodan u popis računa.',
  },
  clients: {
    onAnotherClient: (iban, client) => `${iban} već je u popisu klijenata, kod klijenta „${client}”.`,
    ownAccount: (iban, account) => `${iban} je IBAN vašeg računa u banci „${account}”, pa bi prijenos između vaših računa izgledao kao uplata klijenta.`,
    badLines: (client, problems) => `Stavke računa klijenta „${client}” ne mogu se spremiti. ${capitalised(problems.join(', '))}.`,
  },
  clientRefusal: (refusal) => {
    switch (refusal.kind) {
      case 'name':
        return bookHr.slugRefusal(clientNameRefusalIn(refusal.refusal, hr))
      case 'not-an-iban':
        return bookHr.notAnIban(refusal.iban)
      case 'on-another-client':
        return hr.clients.onAnotherClient(refusal.iban, refusal.client)
      case 'own-account':
        return hr.clients.ownAccount(refusal.iban, refusal.account)
      case 'bad-lines':
        return hr.clients.badLines(refusal.client, templateProblemsInWords(refusal.problems, hr))
    }
  },
  uses: {
    invoices: (count) => ({ one: `${count} račun`, few: `${count} računa`, other: `${count} računa` }),
    billingPlanRows: (count) => ({ one: `${count} stavka plana naplate`, few: `${count} stavke plana naplate`, other: `${count} stavki plana naplate` }),
    billingClient: 'postavka billing_client',
  },
  clientColumns: {
    client: 'Klijent',
    name: 'Naziv',
    iban: 'IBAN-ovi',
    address: 'Adresa',
    country: 'Država',
    tax_id: 'Porezni broj',
    invoice_mail: 'E-pošta za račune',
    mail_language: 'Jezik poruke',
    reverse_charge: 'Prijenos porezne obveze',
  },
}

export const words = language === 'hr' ? hr : en

/** What names a client, such as "2 invoices", in the language of the words given. */
function clientUseIn(use: ClientUse, said: typeof en): string {
  switch (use.kind) {
    case 'invoices':
      return plural(said.uses.invoices(use.count), use.count)
    case 'billing-plan-rows':
      return plural(said.uses.billingPlanRows(use.count), use.count)
    case 'billing-client':
      return said.uses.billingClient
  }
}

/** A client name refusal with each use said in the language of the words given. */
function clientNameRefusalIn(refusal: SlugRefusal<ClientUse>, said: typeof en): SlugRefusal {
  return refusal.kind === 'in-use' ? { ...refusal, uses: refusal.uses.map((use) => clientUseIn(use, said)) } : refusal
}

/** Each problem of a client's invoice lines as a phrase that names its line, in the language of the words given. */
export function templateProblemsInWords(problems: readonly TemplateProblem[], said: typeof en): string[] {
  return problems.map((problem) => said.templateLine(problem.line, said.templateProblem(problem)))
}

/** What is wrong with an invoice's lines as sentences, each kind once, in the order the lines show them, in the language of the words given. */
export function lineProblemsInWords(problems: readonly RegisterLinesProblem[], said: typeof en): string[] {
  const sentences = problems.map((problem) => {
    switch (problem.kind) {
      case 'no-lines':
        return said.addLine
      case 'blank-text':
        return said.lineDescription
      case 'not-above-zero':
        return said.lineAmount
      case 'separator':
        return said.lineSeparator
      case 'total':
        return said.linesTotal(problem.total, problem.amount)
    }
  })
  return [...new Set(sentences)]
}
