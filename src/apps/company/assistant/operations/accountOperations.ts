import { fieldsOf, madeOrRefused, textOrKept } from './companyCard'
import type { CompanyCard, CompanyOperationSet } from './companyCard'
import { accountUses, writeAccount } from '../../accounts/application/accountWrites'
import { words as accountWords } from '../../accounts/presentation/words'
import { words as bookWords } from '../../workbook/application/words'
import { draftErrorsInWords } from '../../workbook/domain/recordDrafts'
import { NEW_ACCOUNT_DRAFT, accountDraftErrors, accountDraftsOf, accountsOfDrafts } from '../../accounts/domain/accountDrafts'
import type { AccountDraft } from '../../accounts/domain/accountDrafts'
import { ACCOUNT_RECORDS } from '../../workbook/domain/coreKinds'
import { recordsOfKindIn } from '../../workbook/domain/readWorkbook'
import { COMPANY_SOURCES } from '../../workbook/domain/workbook'
import type { AssistantOperation, ProposalStep } from '../../../../shared/app/assistantOperations'
import { TEXT, TEXT_OR_NULL, inputOf } from '../../../../shared/app/operationInput'
import { datedPeriodsRefusal, periodsOfText } from '../../../../shared/app/accountSource'
import { draftsOfPeriods } from '../../../../shared/app/periodDrafts'
import { parseCivilDate } from '../../../../shared/calendar/civilDate'
import { StepRefused } from '../../../../shared/app/proposedWrites'
import { storedOf } from '../../../../shared/storage/domain/recordsRead'
import { slugOf } from '../../../../shared/storage/domain/storedFields'
import type { StoredRecord } from '../../../../shared/storage/domain/recordsRead'
import type { CompanyBookProblem } from '../../workbook/domain/companyBookProblem'
import type { AccountRecord } from '../../workbook/domain/accountsReading'

const ACCOUNT = ACCOUNT_RECORDS.name

const BANK_ABOUT = 'The bank is any name, as the person writes it. A table recipe of Import finds its account by bank and currency.'

const ROWS_FROM_ABOUT =
  "sources lists where its rows come from, in order, each later one followed by the day it takes over, such as by-hand, mail 2026-03-01, and null is by-hand on add-account and keeps them on change-account. The first may carry its own day, before which the account takes no row, and mail first needs it, as the mail search starts there. mail: each sync reads the bank's statements from the bank's mail. provider-file: the bank's camt file brought on Import or in the chat. by-hand: its sheets, its camt files and the chat's copies. A day each source fills takes no row from another, and no day may reach one whose VAT return is filed."

const OPERATIONS: readonly AssistantOperation[] = [
  {
    name: 'add-account',
    about: `A new bank account as Accounts adds it: a short name in lower case with hyphens, a name on screen, its IBAN, its currency or "" for the books' own, and the bank that keeps it or "". ${ROWS_FROM_ABOUT} ${BANK_ABOUT}`,
    input: inputOf({ account: TEXT, label: TEXT, iban: TEXT, currency: TEXT, bank: TEXT, sources: TEXT_OR_NULL }),
    refs: {},
    creates: ACCOUNT,
    alone: false,
    example: { account: 'savings', label: 'Savings', iban: 'HR1210010051863000160', currency: '', bank: 'Example banka', sources: null },
  },
  {
    name: 'change-account',
    about: `Changes an account's short name, name on screen, IBAN, currency, bank or where its rows come from. An account ledger rows name keeps its short name and IBAN. Null leaves a field as it is. ${ROWS_FROM_ABOUT} The rows another source brought on the days a change gives away go, with what the card lists, as the account's edit page takes them out, and the new source brings its own. Undo puts them back until it does. ${BANK_ABOUT}`,
    input: inputOf({
      account: TEXT,
      name: TEXT_OR_NULL,
      label: TEXT_OR_NULL,
      iban: TEXT_OR_NULL,
      currency: TEXT_OR_NULL,
      bank: TEXT_OR_NULL,
      sources: TEXT_OR_NULL,
    }),
    refs: { account: ACCOUNT },
    creates: null,
    alone: false,
    example: { account: 'account', name: null, label: 'Main account', iban: null, currency: null, bank: null, sources: null },
  },
  {
    name: 'delete-account',
    about: 'Deletes an account no ledger row names.',
    input: inputOf({ account: TEXT }),
    refs: { account: ACCOUNT },
    creates: null,
    alone: false,
    example: { account: 'account-unused' },
  },
]

/** The accounts as stored, refused ones included, with the drafts the account's edit page would open them as. */
function accountsOnFile(card: CompanyCard): { readonly stored: readonly StoredRecord<AccountRecord, CompanyBookProblem>[]; readonly drafts: readonly AccountDraft[] } {
  const stored = storedOf(card.records().accounts)
  return { stored, drafts: accountDraftsOf(stored, card.workbook.accounts) }
}

/** Saves the draft at `at` as the account's edit page saves it, after its checks against every account, with the rows a handover takes out. */
function saveAccount(card: CompanyCard, stored: readonly StoredRecord<AccountRecord, CompanyBookProblem>[], drafts: readonly AccountDraft[], at: number): void {
  const records = card.records()
  const used = new Set(accountUses((kind) => recordsOfKindIn(records, kind)).keys())
  const errors = draftErrorsInWords(accountDraftErrors(drafts, used), accountWords.accountField)
  const draft = drafts[at]!
  const [made] = madeOrRefused(new Map([...errors].filter(([index]) => index === at)), accountsOfDrafts(stored, [draft]), bookWords.bookProblem)
  writeAccount(card.unit, { records, workbook: card.workbook }, draft.saved === null ? null : (stored[draft.saved] ?? null), made!.record)
}

/**
 * Where the account the chat names stands among the stored accounts. The chat reads only accounts the books read, so of rows that
 * share the name the one the books read is meant, and two such rows are refused rather than one taken by its place.
 */
function accountAt(stored: readonly StoredRecord<AccountRecord, CompanyBookProblem>[], slug: string): number {
  const named = stored.flatMap((row, at) => (slugOf(row.fields.account).trim() === slug ? [at] : []))
  const read = named.filter((at) => 'record' in stored[at]!)
  const meant = read.length > 0 ? read : named
  if (meant.length === 1) return meant[0]!
  throw new StepRefused(meant.length === 0 ? 'That account is no longer in the books.' : 'More than one account has that short name, so the person renames one on its edit page first.')
}

/** The periods a step lists, as the account's edit page would hold them, or `kept` on null. */
function sourcesField(text: string | null, kept: AccountDraft['periods']): AccountDraft['periods'] {
  if (text === null) return kept
  const periods = periodsOfText(text, COMPANY_SOURCES, parseCivilDate, 'may-have-day')
  if (periods === null || datedPeriodsRefusal(periods, ['mail']) !== null)
    throw new StepRefused(`Write sources as ${COMPANY_SOURCES.join(', ')} in order, each later one followed by the day it takes over, and mail first with its day, such as by-hand, mail 2026-03-01.`)
  return draftsOfPeriods(periods)
}

function addAccount(card: CompanyCard, step: ProposalStep): void {
  const field = fieldsOf(step)
  const slug = String(field['account']).trim().toLowerCase()
  const periods = sourcesField(field['sources'] ?? null, NEW_ACCOUNT_DRAFT.periods)
  const { stored, drafts } = accountsOnFile(card)
  saveAccount(
    card,
    stored,
    [...drafts, { ...NEW_ACCOUNT_DRAFT, account: slug, label: field['label']!, iban: field['iban']!, currency: field['currency']!, bank: field['bank']!, periods }],
    drafts.length,
  )
  card.made(step.as, slug)
}

function changeAccount(card: CompanyCard, step: ProposalStep): void {
  const field = fieldsOf(step)
  const slug = card.idOf(field['account']).toLowerCase()
  const { stored, drafts } = accountsOnFile(card)
  const at = accountAt(stored, slug)
  const before = drafts[at]!
  const after: AccountDraft = {
    ...before,
    account: textOrKept(field['name'], before.account),
    label: textOrKept(field['label'], before.label),
    iban: textOrKept(field['iban'], before.iban),
    currency: textOrKept(field['currency'], before.currency),
    bank: textOrKept(field['bank'], before.bank),
    periods: sourcesField(field['sources'] ?? null, before.periods),
  }
  saveAccount(
    card,
    stored,
    drafts.map((draft, place) => (place === at ? after : draft)),
    at,
  )
}

function deleteAccount(card: CompanyCard, step: ProposalStep): void {
  const slug = card.idOf(fieldsOf(step)['account']).toLowerCase()
  if (accountUses((kind) => recordsOfKindIn(card.records(), kind)).has(slug)) throw new StepRefused('Ledger rows name that account, so it stays.')
  const stored = storedOf(card.records().accounts)
  writeAccount(card.unit, { records: card.records(), workbook: card.workbook }, stored[accountAt(stored, slug)]!, null)
}

const PLANS: Readonly<Record<string, (card: CompanyCard, step: ProposalStep) => void>> = {
  'add-account': addAccount,
  'change-account': changeAccount,
  'delete-account': deleteAccount,
}

/** What the chat can do to Company's bank accounts, through the account edit page's own drafts and writes. */
export const ACCOUNT_OPERATIONS: CompanyOperationSet = {
  operations: OPERATIONS,
  planStep: (card, step) => PLANS[step.operation]!(card, step),
}
