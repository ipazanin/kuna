import { answered, answersSince, findRecordsArgs, goOnsInto, lookup, proposedStep, registerFakeChat } from '../../../../../shared/ai/infrastructure/fake/fakeChatReply'
import type { FakeChatTurn } from '../../../../../shared/ai/infrastructure/fake/fakeChatReply'
import type { ModelReply, ModelRequest } from '../../../../../shared/ai/application/modelPort'
import { aboutEmployeesPay } from '../../../../../shared/ai/application/chatReads'
import { addDays } from '../../../../../shared/calendar/civilDate'
import { fakeDayHere } from '../../../../../shared/calendar/infrastructure/fake/fakeDay'
import { language } from '../../../../../shared/text/language'
import type { AssistantOperation } from '../../../../../shared/app/assistantOperations'
import { importOperations } from '../../operations/importOperations'
import { COUNTERPARTY_OPERATIONS } from '../../operations/counterpartyOperations'
import { LABEL_OPERATIONS } from '../../operations/labelOperations'
import { LEDGER_OPERATIONS } from '../../operations/ledgerOperations'
import { settingsOperations } from '../../operations/settingsOperations'
import { categoryOperations } from '../../operations/categoryOperations'
import { ACCOUNT_OPERATIONS } from '../../operations/accountOperations'

const ANSWERS = {
  en: {
    sortTitle: 'File what I am sure of',
    sorted: (unsure: string) => `The card files the rows I am sure of. Once you accept, a card adds a category for client meals for ${unsure}, and the one after files it there with a rule.`,
    filedAll: 'The card files every row waiting.',
    mealsTitle: 'A category for client meals',
    mealsLabel: 'Client meals',
    mealsProposed: 'The card adds Client meals. Once you accept, the next card files the row there with a rule.',
    mealsRuleTitle: 'File it under Client meals with a rule',
    mealsRuled: 'The card adds a rule for the counterparty and files its waiting row under Client meals.',
    invoice: 'Kuna makes the invoice PDF and its mail on the Invoices tab, so I cannot make it from here. The link opens the tab with the client picked, and you press Make there.',
    currencyTitle: 'Show the figures in US dollars',
    currency: 'The card changes the currency of the books. Every figure then reads in dollars, so check the warned line before you accept.',
    ruleTitle: 'A rule for Laptop Store',
    rule: 'The card adds the rule, which puts New office 2027 on the rows it files, and files the Laptop Store rows you confirmed under Equipment under Office supplies instead. Each of their lines is warned, since you filed them yourself.',
    noCategory: 'I found no category for office supplies. Add one on Sorting, Categories first.',
    moveTitle: 'Try the second rule first',
    moved: 'The card moves the second rule to the top, so it is tried before every other rule.',
    fewRules: 'The books hold fewer than two rules, so there is nothing to move.',
    categoryTitle: 'Add a category for training',
    trainingLabel: 'Training',
    trainingFamily: 'operating',
    category: 'The card adds Training to the operating costs. Kuna counts it as a cost the profit tax allows, and its VAT is deducted.',
    donationTitle: 'Add a category for donations',
    donationLabel: 'Donations',
    donation:
      'The card adds Donations to the operating costs. Kuna counts donations for the public good in Croatia as a cost up to the share of revenue the Profit Tax Act sets, and adds the rest back to the tax base. A sponsorship that promotes the company is a cost the profit tax allows.',
    mergeTitle: 'Merge AI services into software subscriptions',
    merge:
      'The card deletes AI services and moves its rows, rules, konto line and plan rows into software subscriptions. Its 2027 plan row joins the one already there, so check the added amount before you accept.',
    noMerge: 'I found no AI services or software subscriptions category to merge.',
    statementTitle: 'Import the pasted statement',
    statementProposed: 'The card imports the rows as I copied them. The statement printed no balances, so the account starts at zero.',
    statementRefused: 'Kuna refused the statement. Check the rows I copied against it.',
    noAccount: 'Company has no bank account to import the statement into. Add one on Accounts first.',
    copyTitle: 'Import the copied statement',
    copyProposed: 'One row is on the ledger already and is skipped. Another looks like a ledger row from another source, so it waits on the card. Is it another payment?',
    noBuildUp: 'Tag a figure with its ask button first, and I will read how Kuna built it.',
    explained: (label: string, amount: string, steps: string) => `${label} is ${amount}. Kuna builds it from ${steps}. The link opens the tax rule it rests on.`,
    keptByAnonymise:
      'That figure is about employees and their pay, so it stays on this device while Anonymise is on. Turn Anonymise off for this AI company in Kuna settings if you want it explained.',
    workshop: 'Workshop',
    labelTitle: 'Label the three latest rows',
    labelProposed: 'The card puts the label Workshop on every part of those rows, and adds it first while the books have none of that name. Their categories stay.',
    nothingToLabel: 'The books hold no ledger row to label.',
    joinTitle: 'Join Bistro Harbour d.o.o. into BISTRO HARBOUR',
    joinProposed:
      "The card joins the transfers from Bistro Harbour d.o.o.'s account into BISTRO HARBOUR by that IBAN, so the bistro's page counts its card payments and its catering invoice together. No row changes.",
    nothingToJoin: 'The books hold no merged BISTRO HARBOUR or no row from Bistro Harbour d.o.o., so there is nothing to join.',
  },
  hr: {
    sortTitle: 'Razvrstaj ono u što sam siguran',
    sorted: (unsure: string) =>
      `Kartica razvrstava retke u koje sam siguran. Kad prihvatite, sljedeća kartica dodaje kategoriju za obroke s klijentima za ${unsure}, a ona nakon nje razvrstava redak u nju s pravilom.`,
    filedAll: 'Kartica razvrstava sve retke koji čekaju.',
    mealsTitle: 'Kategorija za obroke s klijentima',
    mealsLabel: 'Obroci s klijentima',
    mealsProposed: 'Kartica dodaje Obroke s klijentima. Kad prihvatite, sljedeća kartica razvrstava redak u nju s pravilom.',
    mealsRuleTitle: 'Razvrstaj ga u Obroke s klijentima s pravilom',
    mealsRuled: 'Kartica dodaje pravilo za partnera i razvrstava njegov redak koji čeka u Obroke s klijentima.',
    invoice: 'Kuna izrađuje PDF računa i poruku na kartici Računi, pa ga ne mogu izraditi odavde. Poveznica otvara karticu s odabranim klijentom, a vi ondje pritisnete Izradi.',
    currencyTitle: 'Prikaži iznose u američkim dolarima',
    currency: 'Kartica mijenja valutu knjiga. Svaki iznos tada se čita u dolarima, pa provjerite označeni redak prije nego što prihvatite.',
    ruleTitle: 'Pravilo za Laptop Store',
    rule: 'Kartica dodaje pravilo koje stavlja oznaku New office 2027 na stavke koje razvrstava. Stavke Laptop Store koje ste potvrdili pod Opremom razvrstava pod Uredski materijal. Svaki njihov redak je označen jer ste ih sami razvrstali.',
    moveTitle: 'Neka se drugo pravilo isprobava prvo',
    moved: 'Kartica premješta drugo pravilo na vrh, pa se isprobava prije svih ostalih.',
    fewRules: 'U knjigama su manje od dva pravila, pa nema što premjestiti.',
    noCategory: 'Nisam našao kategoriju za uredski materijal. Najprije je dodajte na zaslonu Razvrstavanje, na kartici Kategorije.',
    categoryTitle: 'Dodaj kategoriju za edukaciju',
    trainingLabel: 'Edukacija',
    trainingFamily: 'poslovanje',
    category: 'Kartica dodaje Edukaciju među troškove poslovanja. Kuna je broji kao trošak koji porez na dobit priznaje, a PDV se odbija.',
    donationTitle: 'Dodaj kategoriju za donacije',
    donationLabel: 'Donacije',
    donation:
      'Kartica dodaje Donacije među troškove poslovanja. Kuna priznaje donacije za opće dobro u Hrvatskoj do udjela u prihodu koji propisuje Zakon o porezu na dobit, a ostatak dodaje poreznoj osnovici. Sponzorstvo kojim se tvrtka promiče priznaje se kao trošak.',
    mergeTitle: 'Spoji AI usluge s pretplatama na softver',
    merge:
      'Kartica briše kategoriju AI usluge i premješta njezine stavke, pravila, konto stavku i stavke plana u pretplate na softver. Njezina stavka plana za 2027. pridružuje se onoj koja već postoji, pa provjerite zbrojeni iznos prije nego što prihvatite.',
    noMerge: 'Nisam našao kategorije AI usluge ili pretplate na softver za spajanje.',
    statementTitle: 'Uvezi zalijepljeni izvod',
    statementProposed: 'Kartica uvozi retke kako sam ih prepisao. Izvod ne ispisuje stanja, pa račun počinje od nule.',
    statementRefused: 'Kuna je odbila izvod. Usporedite retke koje sam prepisao s njim.',
    noAccount: 'Tvrtka nema bankovni račun u koji bi uvezla izvod. Najprije ga dodajte pod Računi u banci.',
    copyTitle: 'Uvezi prepisani izvod',
    copyProposed: 'Jedan je redak već u evidenciji i preskočen je. Drugi nalikuje stavci iz drugog izvora, pa čeka na kartici. Je li to drugo plaćanje?',
    noBuildUp: 'Najprije označite iznos njegovim gumbom za pitanje, pa ću pročitati kako ga je Kuna izračunala.',
    explained: (label: string, amount: string, steps: string) => `${label} iznosi ${amount}. Kuna ga računa iz ${steps}. Poveznica otvara porezno pravilo na kojem počiva.`,
    keptByAnonymise:
      'Taj se iznos odnosi na zaposlenike i njihove plaće, pa ostaje na ovom uređaju dok je anonimizacija uključena. Isključite anonimizaciju za ovu AI tvrtku u postavkama Kune ako želite da ga objasnim.',
    workshop: 'Radionica',
    labelTitle: 'Označi tri najnovije stavke',
    labelProposed: 'Kartica stavlja oznaku Radionica na sve dijelove tih stavki, a najprije je dodaje ako je u knjigama nema. Kategorije im ostaju.',
    nothingToLabel: 'U knjigama nema stavke evidencije za označiti.',
    joinTitle: 'Pridruži Bistro Harbour d.o.o. partneru BISTRO HARBOUR',
    joinProposed:
      'Kartica po IBAN-u pridružuje uplate s računa Bistro Harbour d.o.o. partneru BISTRO HARBOUR, pa stranica bistroa zajedno broji kartična plaćanja i račun za catering. Nijedna se stavka ne mijenja.',
    nothingToJoin: 'U knjigama nema spojenog partnera BISTRO HARBOUR ili stavke od Bistro Harbour d.o.o., pa nema što pridružiti.',
  },
}

type Says = (typeof ANSWERS)['en']

interface FoundRecord {
  readonly ref: string
  readonly label?: string
  readonly name?: string
  readonly counterparty?: string
  readonly category?: string
  readonly number?: string
}

/** The records a find gave, by the order the lookups ran. */
function recordsOf(text: string): readonly FoundRecord[] {
  return (JSON.parse(text) as { readonly records: readonly FoundRecord[] }).records
}

/** Every context line the person's turns carried, newest last, as a context line is sent only when it changed. */
function contextLines(request: ModelRequest): readonly string[] {
  return request.turns.flatMap((turn) => (turn.role === 'user' ? turn.parts.flatMap((part) => (part.kind === 'text' && part.text.startsWith('<context>') ? [part.text] : [])) : []))
}

/** Whether the person last was on a Company screen, by the address the context line gives. */
export function inCompany(request: ModelRequest): boolean {
  const where = contextLines(request).filter((line) => line.includes('The person is in'))
  return where.at(-1)?.includes('(/company') ?? false
}

/** What asks to sort the rows waiting, as Suggest categories and the quick action do. */
const SORT_JOB = /suggest categories|^sort|predloži kategorije|^razvrstaj/i

/** Company's own operations as the chat lists them, read when a step is built, since the settings and categories follow the installed pack. Held statements play no part in an input. */
function companyOperations(): readonly AssistantOperation[] {
  return [
    ...LEDGER_OPERATIONS.operations,
    ...LABEL_OPERATIONS.operations,
    ...COUNTERPARTY_OPERATIONS.operations,
    ...importOperations(() => []).operations,
    ...settingsOperations().operations,
    ...categoryOperations().operations,
    ...ACCOUNT_OPERATIONS.operations,
  ]
}

/** The counterparties the fake model is sure of: a shop for devices files under Equipment. Any other row waiting gets a new category. */
const SURE: readonly { readonly word: string; readonly category: RegExp }[] = [{ word: 'GADGET', category: /^equipment$|^oprema$/i }]

/** The new category the fake model proposes for a row no category fits, a client meal the profit tax counts as representation. */
function mealsCategory(says: Says): ReturnType<typeof proposedStep> {
  return proposedStep(companyOperations(), 'add-category', {
    category: 'client-meals',
    label: says.mealsLabel,
    family: says.trainingFamily,
    bucket: 'operating',
    taxClass: 'representation',
    vat: 'representation',
  })
}

/**
 * Reads the rows waiting and the categories, and files the rows it is sure of on one card. A row no category fits gets a job of
 * cards that follow at each Go on: a new category, then a rule that files the row into it.
 */
function sortReply({ request, tokens }: FakeChatTurn, says: Says): ModelReply {
  const answers = answersSince(request)
  if (answers.length === 0) return lookup(0, 'find_records', findRecordsArgs('company', 'ledger-row', { only: 'waiting' }), tokens)
  if (answers.length === 1) return lookup(1, 'find_records', findRecordsArgs('company', 'category', { limit: 50 }), tokens)
  const waiting = recordsOf(answers[0]!.text)
  const categories = recordsOf(answers[1]!.text)
  const sure = waiting.flatMap((row) => {
    const pick = SURE.find((candidate) => row.counterparty?.includes(candidate.word))
    const category = pick === undefined ? undefined : categories.find((candidate) => pick.category.test(candidate.label ?? ''))
    return category === undefined ? [] : [{ row, category }]
  })
  const unsure = waiting.filter((row) => !sure.some((filed) => filed.row.ref === row.ref)).map((row) => row.counterparty ?? row.ref)
  if (answers.length === 2) {
    if (sure.length === 0) return lookup(2, 'propose_changes', { app: 'company', title: says.mealsTitle, steps: [mealsCategory(says)], next: true }, tokens)
    const steps = sure.map(({ row, category }) => proposedStep(companyOperations(), 'file-row', { row: row.ref, category: category.ref }))
    return lookup(2, 'propose_changes', { app: 'company', title: says.sortTitle, steps, next: unsure.length > 0 }, tokens)
  }
  if (sure.length === 0) return answered(request, says.mealsProposed, tokens)
  return answered(request, unsure.length === 0 ? says.filedAll : says.sorted(unsure.join(', ')), tokens)
}

/** The card a Go on asks for in the sorting job: first the new category, then a rule from the row no category fitted into it. */
function sortGoOnReply({ request, tokens }: FakeChatTurn, says: Says, goOns: number): ModelReply {
  const answers = answersSince(request)
  if (goOns === 1) {
    if (answers.length === 0) return lookup(0, 'propose_changes', { app: 'company', title: says.mealsTitle, steps: [mealsCategory(says)], next: true }, tokens)
    return answered(request, says.mealsProposed, tokens)
  }
  if (answers.length === 0) return lookup(0, 'find_records', findRecordsArgs('company', 'ledger-row', { only: 'waiting' }), tokens)
  if (answers.length === 1) return lookup(1, 'find_records', findRecordsArgs('company', 'category', { limit: 50 }), tokens)
  if (answers.length === 2) {
    const row = recordsOf(answers[0]!.text).find((waiting) => !SURE.some((candidate) => waiting.counterparty?.includes(candidate.word)))
    const meals = recordsOf(answers[1]!.text).find((category) => category.label === says.mealsLabel)
    if (row === undefined || meals === undefined) return answered(request, says.filedAll, tokens)
    const step = proposedStep(companyOperations(), 'add-rule', { row: row.ref, category: meals.ref })
    return lookup(2, 'propose_changes', { app: 'company', title: says.mealsRuleTitle, steps: [step], next: false }, tokens)
  }
  return answered(request, says.mealsRuled, tokens)
}

/** Reads the clients and links the Invoices tab with the first one picked, since the chat writes no PDF and no mail. */
function invoiceReply({ request, tokens }: FakeChatTurn, says: Says): ModelReply {
  const answers = answersSince(request)
  if (answers.length === 0) return lookup(0, 'find_records', findRecordsArgs('company', 'client', { limit: 10 }), tokens)
  if (answers.length === 1) {
    const [client] = recordsOf(answers[0]!.text)
    return lookup(1, 'show_screen', { route: '/company/invoicing?tab=invoices', params: client === undefined ? [] : [{ name: 'make', value: client.ref }] }, tokens)
  }
  return answered(request, says.invoice, tokens)
}

/** Proposes the books in US dollars, a setting whose line the card warns on. */
function currencyReply({ request, tokens }: FakeChatTurn, says: Says): ModelReply {
  const answers = answersSince(request)
  if (answers.length === 0) {
    const step = proposedStep(companyOperations(), 'set-setting', { key: 'currency', value: 'USD' })
    return lookup(0, 'propose_changes', { app: 'company', title: says.currencyTitle, steps: [step], next: false }, tokens)
  }
  return answered(request, says.currency, tokens)
}

/** The label of the fake books that the Laptop Store rule puts on the rows it files. */
const OFFICE_LABEL = 'New office 2027'

/**
 * Reads the categories, the first rule and the labels, and proposes a rule tried before every other that files Laptop Store under office
 * supplies with the New office 2027 label where the books keep it, which re-files the row the owner confirmed under Equipment.
 */
function ruleReply({ request, tokens }: FakeChatTurn, says: Says): ModelReply {
  const answers = answersSince(request)
  if (answers.length === 0) return lookup(0, 'find_records', findRecordsArgs('company', 'category', { limit: 50 }), tokens)
  if (answers.length === 1) return lookup(1, 'find_records', findRecordsArgs('company', 'rule', { limit: 1 }), tokens)
  if (answers.length === 2) return lookup(2, 'find_records', findRecordsArgs('company', 'label', { limit: 50 }), tokens)
  if (answers.length === 3) {
    const office = recordsOf(answers[0]!.text).find((category) => /office supplies|uredski materijal/i.test(category.label ?? ''))
    if (office === undefined) return answered(request, says.noCategory, tokens)
    const [first] = recordsOf(answers[1]!.text)
    const labels = recordsOf(answers[2]!.text).flatMap((label) => (label.name === OFFICE_LABEL ? [label.ref] : []))
    const step = proposedStep(companyOperations(), 'add-rule', { category: office.ref, before: first?.ref ?? null, labels, payeeWords: 'Laptop Store', direction: 'out', confidence: 'rule' })
    return lookup(3, 'propose_changes', { app: 'company', title: says.ruleTitle, steps: [step], next: false }, tokens)
  }
  return answered(request, says.rule, tokens)
}

/** Reads the rules and proposes trying the second one before the first, a card that changes only where a rule stands. */
function moveReply({ request, tokens }: FakeChatTurn, says: Says): ModelReply {
  const answers = answersSince(request)
  if (answers.length === 0) return lookup(0, 'find_records', findRecordsArgs('company', 'rule', { limit: 50 }), tokens)
  if (answers.length === 1) {
    const rules = recordsOf(answers[0]!.text)
    const [first, second] = rules
    if (first === undefined || second === undefined) return answered(request, says.fewRules, tokens)
    const step = proposedStep(companyOperations(), 'change-rule', { rule: second.ref, before: first.ref })
    return lookup(1, 'propose_changes', { app: 'company', title: says.moveTitle, steps: [step], next: false }, tokens)
  }
  return answered(request, says.moved, tokens)
}

/** Proposes a new operating category for training with its tax class, a cost the profit tax allows, and VAT deducted at the full rate. */
function categoryReply({ request, tokens }: FakeChatTurn, says: Says): ModelReply {
  const answers = answersSince(request)
  if (answers.length === 0) {
    const step = proposedStep(companyOperations(), 'add-category', {
      category: 'training',
      label: says.trainingLabel,
      family: says.trainingFamily,
      bucket: 'operating',
      taxClass: 'deductible-cost',
      vat: 'deductible-25',
    })
    return lookup(0, 'propose_changes', { app: 'company', title: says.categoryTitle, steps: [step], next: false }, tokens)
  }
  return answered(request, says.category, tokens)
}

/** Proposes a new operating category for donations with the donation class, which carries no VAT. */
function donationReply({ request, tokens }: FakeChatTurn, says: Says): ModelReply {
  const answers = answersSince(request)
  if (answers.length === 0) {
    const step = proposedStep(companyOperations(), 'add-category', {
      category: 'donations',
      label: says.donationLabel,
      family: says.trainingFamily,
      bucket: 'operating',
      taxClass: 'donation',
      vat: '',
    })
    return lookup(0, 'propose_changes', { app: 'company', title: says.donationTitle, steps: [step], next: false }, tokens)
  }
  return answered(request, says.donation, tokens)
}

/** Reads the categories and deletes AI services into software subscriptions, which moves what names it there in the same change. */
function mergeReply({ request, tokens }: FakeChatTurn, says: Says): ModelReply {
  const answers = answersSince(request)
  if (answers.length === 0) return lookup(0, 'find_records', findRecordsArgs('company', 'category', { limit: 50 }), tokens)
  if (answers.length === 1) {
    const categories = recordsOf(answers[0]!.text)
    const ai = categories.find((category) => /^ai\b/i.test(category.label ?? ''))
    const software = categories.find((category) => /software|softver/i.test(category.label ?? ''))
    if (ai === undefined || software === undefined) return answered(request, says.noMerge, tokens)
    const step = proposedStep(companyOperations(), 'delete-category', { category: ai.ref, into: software.ref })
    return lookup(1, 'propose_changes', { app: 'company', title: says.mergeTitle, steps: [step], next: false }, tokens)
  }
  return answered(request, says.merge, tokens)
}

/** Reads the accounts and copies a pasted statement that prints no balances onto the first, which has no rows yet, so Kuna starts it at zero. */
function statementReply({ request, tokens }: FakeChatTurn, says: Says): ModelReply {
  const answers = answersSince(request)
  if (answers.length === 0) return lookup(0, 'find_records', findAccounts, tokens)
  if (answers.length === 1) {
    const [account] = recordsOf(answers[0]!.text)
    if (account === undefined) return answered(request, says.noAccount, tokens)
    const day = fakeDayHere()
    const rows = [
      { date: addDays(day, -6), amount: -12.5, counterparty: 'Corner market', description: 'REF 1001' },
      { date: addDays(day, -5), amount: -40, counterparty: 'Harbour bistro', description: 'REF 1002' },
      { date: addDays(day, -4), amount: 100, counterparty: 'Northwind', description: 'REF 1003' },
    ]
    const step = proposedStep(companyOperations(), 'import-statement', { account: account.ref, statementName: '7/2026', rows, lookAlikes: 'ask', part: 1 })
    return lookup(1, 'propose_changes', { app: 'company', title: says.statementTitle, steps: [step], next: false }, tokens)
  }
  return answered(request, answers[1]!.isError ? says.statementRefused : says.statementProposed, tokens)
}

const findAccounts = findRecordsArgs('company', 'account', { limit: 5 })

/** Reads the labels and the three latest ledger rows, and proposes a Workshop label on every part of them, added on the same card while the books have none of that name. */
function labelReply({ request, tokens }: FakeChatTurn, says: Says): ModelReply {
  const answers = answersSince(request)
  if (answers.length === 0) return lookup(0, 'find_records', findRecordsArgs('company', 'label', { limit: 50 }), tokens)
  if (answers.length === 1) return lookup(1, 'find_records', findRecordsArgs('company', 'ledger-row', { limit: 3 }), tokens)
  if (answers.length === 2) {
    const held = recordsOf(answers[0]!.text).find((label) => label.name === says.workshop)?.ref
    const rows = recordsOf(answers[1]!.text).map((row) => ({ row: row.ref, part: null }))
    if (rows.length === 0) return answered(request, says.nothingToLabel, tokens)
    const steps = [
      ...(held === undefined ? [proposedStep(companyOperations(), 'add-label', { name: says.workshop }, '$workshop')] : []),
      proposedStep(companyOperations(), 'label-rows', { label: held ?? '$workshop', rows }),
    ]
    return lookup(2, 'propose_changes', { app: 'company', title: says.labelTitle, steps, next: false }, tokens)
  }
  return answered(request, says.labelProposed, tokens)
}

/** Reads the merged counterparties and the bistro's transfer, and proposes joining the bistro's own account into the merged BISTRO HARBOUR. */
function joinReply({ request, tokens }: FakeChatTurn, says: Says): ModelReply {
  const answers = answersSince(request)
  if (answers.length === 0) return lookup(0, 'find_records', findRecordsArgs('company', 'counterparty', { limit: 50 }), tokens)
  if (answers.length === 1) return lookup(1, 'find_records', findRecordsArgs('company', 'ledger-row', { query: 'Bistro Harbour d.o.o.', limit: 1 }), tokens)
  if (answers.length === 2) {
    const bistro = recordsOf(answers[0]!.text).find((counterparty) => counterparty.name === 'BISTRO HARBOUR')
    const [transfer] = recordsOf(answers[1]!.text)
    if (bistro === undefined || transfer === undefined) return answered(request, says.nothingToJoin, tokens)
    const step = proposedStep(companyOperations(), 'merge-counterparties', { counterparty: bistro.ref, other: transfer.ref })
    return lookup(2, 'propose_changes', { app: 'company', title: says.joinTitle, steps: [step], next: false }, tokens)
  }
  return answered(request, says.joinProposed, tokens)
}

/**
 * Copies a statement of the main account in the fake books, with no balances: the snack kiosk row of 8 October as the bank has it,
 * which Kuna skips, the phone bill of 7 October dated two days later, which waits as a look-alike, and a new row after them.
 */
function copyReply({ request, tokens }: FakeChatTurn, says: Says): ModelReply {
  const answers = answersSince(request)
  if (answers.length === 0) return lookup(0, 'find_records', findAccounts, tokens)
  if (answers.length === 1) {
    const accounts = recordsOf(answers[0]!.text)
    const main = accounts.find((account) => /main|glavn/i.test(account.label ?? '')) ?? accounts.find((account) => !/legacy|star/i.test(account.label ?? ''))
    if (main === undefined) return answered(request, says.noAccount, tokens)
    const rows = [
      { date: '2026-10-08', amount: -6.4, counterparty: 'SNACK KIOSK', description: 'Card purchase' },
      { date: '2026-10-09', amount: -14.08, counterparty: 'Phone network d.d.', description: 'Mobile plan' },
      { date: '2026-10-20', amount: -12.5, counterparty: 'Papirnica d.o.o.', description: 'Papir' },
    ]
    const step = proposedStep(companyOperations(), 'import-statement', { account: main.ref, statementName: '10/2026', rows, lookAlikes: 'ask', part: 1 })
    return lookup(1, 'propose_changes', { app: 'company', title: says.copyTitle, steps: [step], next: false }, tokens)
  }
  return answered(request, answers[1]!.isError ? says.statementRefused : says.copyProposed, tokens)
}

interface ReadStep {
  readonly label: string
  readonly amount: string
  readonly steps: readonly ReadStep[]
}

/** Reads the build-up the context line names, links the first tax rule it cites, and answers in prose from the read, or says Anonymise keeps it on the device. */
function buildUpReply({ request, tokens }: FakeChatTurn, says: Says): ModelReply {
  const ref = contextLines(request)
    .flatMap((line) => [...line.matchAll(/build-up-\d+/g)].map((match) => match[0]))
    .at(-1)
  if (ref === undefined) return answered(request, says.noBuildUp, tokens)
  const answers = answersSince(request)
  if (answers.length === 0) return lookup(0, 'read_build_up', { ref }, tokens)
  if (answers[0]!.isError) return answered(request, answers[0]!.text === aboutEmployeesPay('build-up') ? says.keptByAnonymise : answers[0]!.text, tokens)
  const read = JSON.parse(answers[0]!.text) as { readonly figure: ReadStep; readonly ruleRefs?: Readonly<Record<string, string>> }
  const [rule] = Object.values(read.ruleRefs ?? {})
  if (answers.length === 1 && rule !== undefined) return lookup(1, 'show_screen', { route: '/company/settings?tab=tax-rules', params: [{ name: 'rule', value: rule }] }, tokens)
  const steps = read.figure.steps.map((step) => `${step.label} ${step.amount}`).join(', ')
  return answered(request, says.explained(read.figure.label, read.figure.amount, steps), tokens)
}

/**
 * Company's part of the fake chat, only while the person is on a Company screen: one that asks to suggest categories or sort
 * reads the rows waiting, files the sure ones and goes on at each Go on with a new category and a rule for the rest, one about an invoice links the Invoices tab, one about dollars proposes the
 * currency, one that always files Laptop Store proposes a rule that re-files a confirmed row, one that tries the second rule first moves it to the top, one about training proposes a category with its tax
 * class, one about a donation proposes a category of the donation class, one that starts with merge deletes AI services into software subscriptions, one that starts with import copies a pasted statement onto the first account, one that starts with transcribe copies a statement of the main account, which Kuna refuses since the bank's statements fill it, one that asks to explain reads the tagged build-up, one that starts with label puts a Workshop label on the three latest rows, and one that starts with join joins the bistro's own account into the merged BISTRO HARBOUR.
 */
function companyChat(turn: FakeChatTurn): ModelReply | null {
  if (!inCompany(turn.request)) return null
  const says = ANSWERS[language === 'hr' ? 'hr' : 'en']
  const { typed } = turn
  const sortGoOns = goOnsInto(turn.request, SORT_JOB)
  if (sortGoOns !== null) return sortGoOnReply(turn, says, sortGoOns)
  if (SORT_JOB.test(typed)) return sortReply(turn, says)
  if (/invoice|faktur/i.test(typed)) return invoiceReply(turn, says)
  if (/dollar|dolar/i.test(typed)) return currencyReply(turn, says)
  if (/laptop store/i.test(typed)) return ruleReply(turn, says)
  if (/second rule first|drugo pravilo isprobava prvo/i.test(typed)) return moveReply(turn, says)
  if (/training|edukacij/i.test(typed)) return categoryReply(turn, says)
  if (/donat|donacij/i.test(typed)) return donationReply(turn, says)
  if (/^merge|^spoji/i.test(typed)) return mergeReply(turn, says)
  if (/^import|^uvezi/i.test(typed)) return statementReply(turn, says)
  if (/^transcribe|^prenesi/i.test(typed)) return copyReply(turn, says)
  if (/explain|objasni/i.test(typed)) return buildUpReply(turn, says)
  if (/^label|^označi/i.test(typed)) return labelReply(turn, says)
  if (/^join|^pridruži/i.test(typed)) return joinReply(turn, says)
  return null
}

export function registerFakeCompanyChat(): void {
  registerFakeChat(companyChat)
}
