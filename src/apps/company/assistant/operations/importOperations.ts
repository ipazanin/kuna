import { fieldsOf } from './companyCard'
import type { CompanyCard, CompanyOperationSet } from './companyCard'
import { words } from './words'
import { dryRunFor, writeImport } from '../../imports/application/importStatements'
import { companyTableRecipeOf, TABLE_RECIPE_FIELDS } from '../../imports/domain/tableRecipes'
import type { TableRecipeProblem } from '../../imports/domain/tableRecipes'
import { deleteRecipe, newRecipeId, saveRecipe } from '../../imports/application/recipeWrites'
import { tableRecipeInput } from '../../../../shared/app/recipeInput'
import { draftOfInput } from '../../../../shared/recipes/domain/draftInput'
import { currencyCodeOf } from '../../../../shared/money/currencyCode'
import { TranscribedRefused, transcribedStatement } from '../../imports/domain/importedStatement'
import { factText, noteText, refusalText, transcribedRefusalText } from '../../imports/presentation/dryRunWords'
import type { StatementReading } from '../../imports/domain/importedStatement'
import { ACCOUNT_RECORDS, HELD_STATEMENT_RECORDS, LEDGER_RECORDS, RECIPE_RECORDS } from '../../workbook/domain/coreKinds'
import { passOverHeldStatement } from '../../imports/application/heldStatementWrites'
import { recordsOf } from '../../../../shared/storage/domain/recordsRead'
import { today } from '../../../../shared/calendar/civilDate'
import { ATTACHMENT_REF } from '../../../../shared/app/assistantOperations'
import type { AssistantOperation, ProposalNote, ProposalStep } from '../../../../shared/app/assistantOperations'
import { COPY_THE_FILE, NUMBER, NUMBER_OR_NULL, TEXT, TEXT_OR_NULL, choiceOf, dayOf, inputOf, isAttachment } from '../../../../shared/app/operationInput'
import { ROWS_A_PART, StepRefused } from '../../../../shared/app/proposedWrites'
import { ZERO, moneyFromAmount } from '../../../../shared/money/money'
import { formatMoney } from '../../../../shared/money/moneyFormat'
import type { Money } from '../../../../shared/money/money'
import { normaliseIban } from '../../../../shared/text/fold'
import { plural } from '../../../../shared/text/translation'
import { BOOKING_LOOK_ALIKE, copiedStatementCheck, copiedStatementRowsWarning, lookAlikesForTheModel, lookAlikesNote } from '../../../../shared/ai/presentation/copiedRowsWords'
import { dayLabel } from '../../../../shared/calendar/dayLabel'
import { BOOKING_DAYS_APART, LOOK_ALIKES } from '../../../../shared/money/lookAlikeBookings'
import type { DryRunInputs, DryRunRow, ImportDryRun } from '../../imports/domain/importDryRun'
import type { Transaction } from '../../workbook/domain/workbook'

/** How the start of a statement goes, and the account a new IBAN takes. */
const START_FIELDS = {
  newAccount: { type: ['string', 'null'], description: "A short name for the account of a statement's IBAN the books lack, or null." },
  part: { type: 'integer', description: `Which ${ROWS_A_PART} rows of each statement this card imports, from 1.` },
} as const

/** The operations that import rows, whose card holds nothing else. */
export const IMPORTING: ReadonlySet<string> = new Set(['import-statement', 'file-held-statements'])

const IMPORT_STATEMENT: AssistantOperation = {
  name: 'import-statement',
  about: [
    "Imports a bank statement through Import's own dry run: rows already on the ledger are skipped, the rules file the new rows, and each account's rows must run on from its balance.",
    'file names the attached file by its id, whatever its format, a camt XML file or a bank sheet included, or null for a statement pasted as text.',
    "Each row goes only on a day whose source on the account's reading takes it: a copied row or a bank sheet on a by-hand day, a camt file on a by-hand or provider-file day, and nothing on a mail day, whose rows come in when a sync reads the bank's statement mail, so tell the person that rather than copy it.",
    'Read every row and copy each as written, oldest first, money out below zero. statementName names the statement in words as it names itself, such as its number or the month it covers, never as a key or as dates joined by a slash. Give the opening and closing balances only as the statement prints them, and never work one out. Without them the balances run on from the ledger and the card warns that Kuna could not check the rows.',
    `lookAlikes says what becomes of a copied row that looks like a ledger row from another source, such as a camt file or a bank sheet: the same amount on the same account at most ${BOOKING_DAYS_APART} days apart, unless the two counterparties and descriptions share no word. ask keeps it waiting, and the card lists it and asks the person to say in the chat. import imports it once the person says it is another payment: propose the same rows again with import once the card is answered, and a row dated before the account's newest row is still refused. A row of the same day, amount and counterparty as a ledger row is skipped either way.`,
    `A card carries at most ${ROWS_A_PART} copied rows. A longer statement goes in parts, oldest first, each its own card with only its own rows and the same statementName, part 1 first and each part once the one before is accepted. A part ends at the end of a day. Part 1 gives the opening alone and the last part both balances, and the parts between give neither. Kuna checks on the last part that its rows run on from where the earlier parts left the account to the closing. A statement in one part gives both or neither.`,
    "An account with no rows yet starts at the statement's opening, and the card says so.",
  ].join(' '),
  input: inputOf({
    file: TEXT_OR_NULL,
    account: TEXT_OR_NULL,
    opening: NUMBER_OR_NULL,
    closing: NUMBER_OR_NULL,
    rows: { type: 'array', items: inputOf({ date: TEXT, amount: NUMBER, counterparty: TEXT, iban: TEXT_OR_NULL, description: TEXT }) },
    statementName: TEXT_OR_NULL,
    lookAlikes: { type: 'string', enum: [...LOOK_ALIKES] },
    ...START_FIELDS,
    part: { type: 'integer', description: 'Which part of the statement this card imports, from 1.' },
  }),
  refs: { file: ATTACHMENT_REF, account: ACCOUNT_RECORDS.name },
  creates: null,
  alone: false,
  example: {
    file: null,
    account: 'account',
    opening: 760,
    closing: 720.5,
    rows: [
      { date: '2026-11-02', amount: -12.5, counterparty: 'Office supplies d.o.o.', iban: null, description: 'Paper' },
      { date: '2026-11-03', amount: -27, counterparty: 'Telecom d.d.', iban: null, description: 'Phone' },
    ],
    statementName: 'November 2026',
    lookAlikes: 'ask',
    newAccount: null,
    part: 1,
  },
}

const OPERATIONS: readonly AssistantOperation[] = [
  IMPORT_STATEMENT,
  {
    name: 'file-held-statements',
    about:
      "Files the statements the last sync of the bank's mail held back, as Import's card of the bank's mail does: an account with no rows starts at its statement's opening, and a statement of a new IBAN adds the account named in newAccount.",
    input: inputOf(START_FIELDS),
    refs: {},
    creates: null,
    alone: false,
    example: { newAccount: null, part: 1 },
  },
  {
    name: 'pass-over-held-statement',
    about:
      "Passes over a statement the sync of the bank's mail holds, as the Pass over button on Import does: it stays in the held statements with the day, the mail search stops reaching back to it, and no later sync holds it again.",
    input: inputOf({ statement: TEXT }),
    refs: { statement: HELD_STATEMENT_RECORDS.name },
    creates: null,
    alone: false,
    example: { statement: 'held-statement-1' },
  },
  {
    name: 'save-recipe',
    about: [
      "Saves how one bank's export reads, as Import's recipe editor does, so Import reads the next one with no AI: the columns by their header text, the bank and currency of the account it fills, how the day is written and the decimal mark.",
      "bank is the bank of the account that takes the rows, as Accounts names it, and currency that account's currency. Import refuses a file when no account or two accounts have that bank and currency.",
      'amountColumn holds one amount, money out below zero, or is null when debitColumn and creditColumn hold money out and money in. A sheet writes a day cell as yyyy-MM-dd and a number cell with a point.',
      'kinds are tried in order, the first a row passes taking it. A kind with column null takes every row, equals takes a row whose column holds one of the values in any case, and equals null a row whose column is filled. entry is a row that comes in, and left-out a row only counted.',
    ].join(' '),
    input: inputOf({ bank: TEXT, currency: TEXT, ...tableRecipeInput(TABLE_RECIPE_FIELDS) }),
    refs: {},
    creates: null,
    alone: false,
    example: {
      bank: 'Example banka',
      currency: 'EUR',
      name: 'Example banka export',
      dateColumn: 'Datum',
      dateFormat: 'dd.MM.yyyy',
      amountColumn: null,
      debitColumn: 'Isplata',
      creditColumn: 'Uplata',
      decimalMark: 'comma',
      columns: { balance: 'Stanje', counterparty: 'Partner', counterpartyIban: null, description: 'Opis', reference: null },
      kinds: [{ kind: 'entry', column: null, equals: null }],
    },
  },
  {
    name: 'delete-recipe',
    about: 'Deletes a saved import recipe, so no file is read by it again. An account keeps the bank the recipe named.',
    input: inputOf({ recipe: TEXT }),
    refs: { recipe: RECIPE_RECORDS.name },
    creates: null,
    alone: false,
    example: { recipe: 'recipe' },
  },
]

/** One part of a statement the AI copied, as the dry run reads it, with the words the card names it by. */
interface CopiedPart {
  readonly readings: readonly StatementReading[]
  readonly shownAs: string
}

/**
 * One part of a statement the AI copied off a page, a file or the chat, refused when its printed balances do not tie or break
 * the rule on which part gives them. Its parts are tied by the account's key and the statement's own name, so renaming the
 * account between parts keeps them one statement, and the card names it by the account's name.
 */
function copiedPart(card: CompanyCard, field: Readonly<Record<string, never>>): CopiedPart {
  const rows = field['rows'] as readonly { readonly date: string; readonly amount: number; readonly counterparty: string; readonly iban: string | null; readonly description: string }[]
  const name = field['statementName'] as string | null
  const part: number = field['part']
  const said = words.refusals.imports
  if (field['account'] === null) throw new StepRefused(said.copiedRowsNameAccount)
  if (name === null || name.trim() === '') throw new StepRefused(said.statementName)
  if (!Number.isInteger(part) || part < 1) throw new StepRefused(said.partFromOne)
  if (rows.length === 0) throw new StepRefused(said.noRows)
  if (rows.length > ROWS_A_PART) throw new StepRefused(said.tooManyRows(ROWS_A_PART))
  const account = card.idOf(field['account']).toLowerCase()
  const named = card.workbook.accounts.find((candidate) => candidate.slug === account)
  if (named === undefined) throw new StepRefused(words.refusals.gone.account)
  const entries = rows.map((row) => ({
    date: dayOf(row.date),
    amount: moneyFromAmount(row.amount),
    counterparty: row.counterparty.trim(),
    counterpartyIban: row.iban === null ? '' : normaliseIban(row.iban),
    description: row.description.trim(),
  }))
  if (entries.some((entry) => entry.amount === 0)) throw new StepRefused(said.zeroAmount)
  // The label goes into each row's statement column and ties the parts together, so it is the account's key and the statement's own name, never words of one language.
  const label = `${account}, ${name.trim()}`
  const printed = (amount: number | null): Money | null => (amount === null ? null : moneyFromAmount(amount))
  try {
    const lookAlikes = choiceOf(LOOK_ALIKES, field['lookAlikes'], 'lookAlikes')!
    const statement = transcribedStatement(account, label, printed(field['opening']), printed(field['closing']), entries, lookAlikes, part, card.workbook.transactions)
    return { readings: [{ statement }], shownAs: `${named.label || named.slug}, ${name.trim()}` }
  } catch (failure) {
    if (failure instanceof TranscribedRefused) throw new StepRefused(transcribedRefusalText(failure.refusal))
    throw failure
  }
}

/** The readings of held statements, with each statement's rows up to the end of the part a card imports, so the parts before it are on the ledger. */
function upToPart(readings: readonly StatementReading[], part: number): readonly StatementReading[] {
  const longest = Math.max(1, ...readings.map((reading) => ('statement' in reading ? reading.statement.rows.length : 0)))
  const parts = Math.ceil(longest / ROWS_A_PART)
  if (!Number.isInteger(part) || part < 1 || part > parts) throw new StepRefused(words.refusals.imports.parts(parts))
  return readings.map((reading) => ('statement' in reading ? { ...reading, statement: { ...reading.statement, rows: reading.statement.rows.slice(0, part * ROWS_A_PART) } } : reading))
}

/**
 * Writes the statements as Import does once a person confirms: each account with no rows started at its statement's opening, or
 * at zero for copied rows that print no balances, and a statement of a new IBAN under the account the step names. A statement the dry run refuses refuses the card, with its reason.
 * `copied` is the warning on rows the AI copied, null for held statements, and its label names the statement on every note. The card asks about look-alikes first, then warns, then states plain facts.
 * `earlierRows` is how many rows of each statement the parts before this card's hold, which the model does not hear of again.
 * `camtOrigin` is `automation` for the held statements of the bank's mail, as on Import's card of the bank's mail, and the person's file otherwise.
 */
function writeStatements(
  card: CompanyCard,
  readings: readonly StatementReading[],
  newAccount: string | null,
  copied: ProposalNote | null,
  camtOrigin: DryRunInputs['camtOrigin'],
  earlierRows = 0,
): void {
  const { workbook } = card
  const offers = [...new Set(readings.flatMap((reading) => ('newAccount' in reading ? [reading.newAccount.iban] : [])))]
  const said = words.refusals.imports
  if (offers.length > 1) throw new StepRefused(said.severalNewIbans)
  if (offers.length === 1 && newAccount === null) throw new StepRefused(said.newIbanNeedsName)
  const names = new Map(offers.map((iban) => [iban, newAccount!.trim().toLowerCase()]))
  const books = { records: card.records(), workbook }
  const waiting = dryRunFor(readings, books, new Map(), names, new Map(), true, camtOrigin)
  const starts = new Map<string, Money>()
  const startedAtZero = new Set<string>()
  for (const statement of waiting.statements) {
    if (statement.start === null || statement.newAccount !== null) continue
    if (statement.start.opening === null && copied !== null) {
      starts.set(statement.start.account, ZERO)
      startedAtZero.add(statement.start.account)
      continue
    }
    if (statement.start.opening === null) throw new StepRefused(said.noBalances(statement.label, statement.start.account))
    starts.set(statement.start.account, statement.start.opening)
  }
  const run = starts.size === 0 ? waiting : dryRunFor(readings, books, starts, names, new Map(), true, camtOrigin)
  const refused = run.statements.filter((statement) => statement.refusal !== null)
  if (refused.length > 0) throw new StepRefused(refused.map((statement) => `${statement.label}: ${refusalText(statement.refusal!)}`).join(' '))
  if (run.statements.some((statement) => statement.newAccount !== null && statement.account === '')) throw new StepRefused(said.notAnAccountName(String(newAccount)))
  const lookAlikes = waitingLookAlikes(run)
  const lookAlikeRows = lookAlikes.map(({ number }) => number)
  if (run.newRows === 0 && lookAlikes.length > 0) throw new StepRefused(lookAlikesForTheModel(lookAlikeRows, true))
  if (run.newRows === 0) throw new StepRefused(said.allOnLedger)
  writeImport(card.unit, run, books)
  const parts = (row: Pick<Transaction, 'counterparty' | 'description' | 'amount' | 'date'>): string[] =>
    [row.counterparty || row.description, formatMoney(row.amount), dayLabel(row.date)].filter((part) => part !== '')
  const started = [...starts.keys()]
  const shown = (label: string): string => copied?.label ?? label
  const notes: readonly ProposalNote[] = [
    ...(lookAlikes.length === 0
      ? []
      : [
          lookAlikesNote(
            lookAlikes.map(({ row, like }) => ({ row: parts(row), like: parts(like) })),
            BOOKING_LOOK_ALIKE,
          ),
        ]),
    ...(copied === null ? [] : [copied]),
    ...started.filter((account) => startedAtZero.has(account)).map((account): ProposalNote => ({ label: account, text: words.accountStartsAtZero(formatMoney(ZERO)), tone: 'warning' })),
    ...run.statements.flatMap((statement) => statement.notes.map((note): ProposalNote => ({ label: shown(statement.label), text: noteText(note), tone: 'warning' }))),
    ...started.filter((account) => !startedAtZero.has(account)).map((account): ProposalNote => ({ label: account, text: words.accountStarted(account), tone: 'neutral' })),
    ...run.accounts.map(({ slug }): ProposalNote => ({ label: slug, text: words.accountAdded(slug), tone: 'neutral' })),
    ...run.statements.flatMap((statement) => statement.facts.map((fact): ProposalNote => ({ label: shown(statement.label), text: factText(fact), tone: 'neutral' }))),
  ]
  for (const note of notes) card.note({ noun: LEDGER_RECORDS.noun, note })
  if (lookAlikes.length > 0) card.holdBack(lookAlikesForTheModel(lookAlikeRows, false))
  const onLedger = run.statements.flatMap((statement) => statement.rows.slice(earlierRows).filter((row) => row.inLedger)).length
  if (onLedger > 0) card.holdBack(plural(words.onLedgerForTheModel(onLedger), onLedger))
}

/** The copied rows that wait as look-alikes, each by its number among the rows the AI copied, beside the ledger row it looks like. */
function waitingLookAlikes(run: ImportDryRun): readonly { readonly number: number; readonly row: DryRunRow; readonly like: Transaction }[] {
  return run.statements.flatMap((statement) => statement.rows.flatMap((row, index) => (row.like === undefined ? [] : [{ number: index + 1, row, like: row.like }])))
}

function importStatement(card: CompanyCard, step: ProposalStep): void {
  const field = fieldsOf(step)
  const file: unknown = field['file']
  if (file !== null && !isAttachment(file)) throw new StepRefused(words.refusals.notAttached('file'))
  if (file !== null && (field['rows'] as readonly unknown[]).length === 0) throw new StepRefused(COPY_THE_FILE)
  const { readings, shownAs } = copiedPart(card, field)
  const warning = copiedStatementRowsWarning(
    (field['rows'] as readonly unknown[]).length,
    file === null ? null : file.name,
    copiedStatementCheck({ part: field['part'] as number, opening: field['opening'] as number | null, closing: field['closing'] as number | null }),
  )
  writeStatements(card, readings, field['newAccount'], { label: shownAs, text: warning, tone: 'warning' }, 'provider-file')
}

/** The statements the last sync of the bank's mail held back for a person, which `app.ts` hands in. */
export type HeldStatements = () => readonly StatementReading[]

function fileHeldStatements(card: CompanyCard, step: ProposalStep, held: HeldStatements): void {
  const readings = held()
  if (readings.length === 0) throw new StepRefused(words.refusals.imports.nothingHeld)
  const field = fieldsOf(step)
  const part: number = field['part']
  writeStatements(card, upToPart(readings, part), field['newAccount'], null, 'automation', (part - 1) * ROWS_A_PART)
}

function passOverHeldStatementOf(card: CompanyCard, step: ProposalStep): void {
  const id = card.idOf(fieldsOf(step)['statement'])
  const stored = recordsOf(card.records()['held-statements']).find((held) => held.id === id)
  if (stored === undefined) throw new StepRefused(words.refusals.gone.heldStatement)
  if (stored.passedOverOn !== null) throw new StepRefused(words.refusals.imports.passedOverAlready)
  passOverHeldStatement(card.unit, stored, today())
}

/** Why a recipe the step drafts cannot be kept, in words the model fixes it by. */
function recipeProblemText(problem: TableRecipeProblem): string {
  const said = words.refusals.recipes
  switch (problem.kind) {
    case 'no-name':
      return said.noName
    case 'no-date':
      return said.noDate
    case 'no-format':
      return said.noFormat
    case 'no-amount':
      return said.noAmount
    case 'no-kind':
      return said.noKind
    case 'nothing-comes-in':
      return said.nothingComesIn
    case 'unknown-kind':
      return said.unknownKind(problem.name)
    case 'test-no-column':
      return said.testNoColumn(problem.name)
    case 'test-no-value':
      return said.testNoValue(problem.name)
    case 'doubled-column':
      return said.doubledColumn(problem.column)
    case 'no-bank':
      return said.noBank
    case 'no-currency':
      return said.noCurrency
    case 'unreadable':
      return said.unreadable
  }
}

function saveRecipeStep(card: CompanyCard, step: ProposalStep): void {
  const field = fieldsOf(step)
  const name = String(field['name']).trim()
  if (card.workbook.recipes.some((recipe) => recipe.recipe.name === name)) throw new StepRefused(words.refusals.recipes.nameTaken(name))
  const made = companyTableRecipeOf(newRecipeId(), draftOfInput(field), field['bank'], currencyCodeOf(String(field['currency']).trim().toUpperCase()))
  if ('problems' in made) throw new StepRefused(made.problems.map(recipeProblemText).join(' '))
  saveRecipe(card.unit, null, made.saved)
}

function deleteRecipeStep(card: CompanyCard, step: ProposalStep): void {
  const id = card.idOf(fieldsOf(step)['recipe'])
  const saved = card.workbook.recipes.find((recipe) => String(recipe.id) === id)
  if (saved === undefined) throw new StepRefused(words.refusals.gone.recipe)
  deleteRecipe(card.unit, saved)
}

/** What the chat can import into the ledger and the recipes Import reads a bank's sheet with, through Import's own dry run and writes. */
export function importOperations(held: HeldStatements): CompanyOperationSet {
  const plans: Readonly<Record<string, (card: CompanyCard, step: ProposalStep) => void>> = {
    'import-statement': importStatement,
    'file-held-statements': (card, step) => fileHeldStatements(card, step, held),
    'pass-over-held-statement': passOverHeldStatementOf,
    'save-recipe': saveRecipeStep,
    'delete-recipe': deleteRecipeStep,
  }
  return { operations: OPERATIONS, planStep: (card, step) => plans[step.operation]!(card, step) }
}
