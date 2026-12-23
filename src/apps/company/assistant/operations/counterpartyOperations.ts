import { fieldsOf } from './companyCard'
import type { CompanyCard, CompanyOperationSet } from './companyCard'
import { words } from './words'
import { mergeCounterparties, saveCounterparty, unmergeCounterparty } from '../../counterparties/application/counterpartyWrites'
import { counterpartyIdentity, counterpartyReadingOf } from '../../counterparties/domain/counterpartyIdentity'
import { counterpartyToEdit, counterpartyToMerge } from '../../counterparties/domain/counterpartyMerge'
import type { CounterpartyToEdit } from '../../counterparties/domain/counterpartyMerge'
import { counterpartyEditProblem, editedCounterparty, holdsSpelling, mergedCounterparties, withoutIban, withoutSpelling } from '../../counterparties/domain/counterpartyRecords'
import { words as bookWords } from '../../workbook/application/words'
import { COUNTERPARTY_RECORDS, LEDGER_RECORDS } from '../../workbook/domain/coreKinds'
import type { Counterparty } from '../../workbook/domain/workbook'
import type { AssistantOperation, ProposalStep } from '../../../../shared/app/assistantOperations'
import { TEXT, inputOf } from '../../../../shared/app/operationInput'
import { StepRefused } from '../../../../shared/app/proposedWrites'
import { capitalised } from '../../../../shared/text/capitalised'
import { fold, normaliseIban } from '../../../../shared/text/fold'
import { groupedIban } from '../../../../shared/text/iban'
import { withFullStop } from '../../../../shared/text/withFullStop'

/** A field that names a counterparty: a merged one by its ref, or one its rows read under by the ref of any of those rows. */
const COUNTERPARTY_OR_ROW = [COUNTERPARTY_RECORDS.name, LEDGER_RECORDS.name] as const

const NAMED_BY = 'A merged counterparty by its ref, or any other by the ref of one of its ledger rows.'

const OPERATIONS: readonly AssistantOperation[] = [
  {
    name: 'merge-counterparties',
    about: `Joins the other counterparty into this one, as Same counterparty as on its edit page does: its spellings, its IBANs and its note move here, and a merged one goes. A counterparty an IBAN decides joins by that IBAN alone, since other firms may spell themselves the same. Merge several with one step for each. No row changes, and rules keep reading each row's own text and IBAN. ${NAMED_BY}`,
    input: inputOf({ counterparty: TEXT, other: TEXT }),
    refs: { counterparty: COUNTERPARTY_OR_ROW, other: COUNTERPARTY_OR_ROW },
    creates: null,
    alone: false,
    example: { counterparty: 'counterparty', other: 'ledger-row' },
  },
  {
    name: 'rename-counterparty',
    about: `A new name for a counterparty to show under. The name it had stays one of its spellings, so no row leaves it. ${NAMED_BY}`,
    input: inputOf({ counterparty: TEXT, name: TEXT }),
    refs: { counterparty: COUNTERPARTY_OR_ROW },
    creates: null,
    alone: false,
    example: { counterparty: 'counterparty', name: 'Market One d.o.o.' },
  },
  {
    name: 'set-counterparty-note',
    about: `A note on a counterparty, replacing the one it has, or "" to clear it. ${NAMED_BY}`,
    input: inputOf({ counterparty: TEXT, note: TEXT }),
    refs: { counterparty: COUNTERPARTY_OR_ROW },
    creates: null,
    alone: false,
    example: { counterparty: 'counterparty', note: 'Pays by card at the till and by transfer for catering.' },
  },
  {
    name: 'take-spelling-off-counterparty',
    about:
      "Takes one of a merged counterparty's other spellings off, so rows spelt that way count on their own again. No row changes. The name it shows under stays, so rename it first to take that one off.",
    input: inputOf({ counterparty: TEXT, spelling: TEXT }),
    refs: { counterparty: COUNTERPARTY_RECORDS.name },
    creates: null,
    alone: false,
    example: { counterparty: 'counterparty', spelling: 'MARKET ONE ZAGREB' },
  },
  {
    name: 'take-iban-off-counterparty',
    about: 'Takes one IBAN off a merged counterparty, so rows from it count on their own again. No row changes.',
    input: inputOf({ counterparty: TEXT, iban: TEXT }),
    refs: { counterparty: COUNTERPARTY_RECORDS.name },
    creates: null,
    alone: false,
    example: { counterparty: 'counterparty', iban: 'HR1210010051863000160' },
  },
  {
    name: 'unmerge-counterparty',
    about: 'Takes a merged counterparty out, so each of its spellings and IBANs counts on its own again. No row changes.',
    input: inputOf({ counterparty: TEXT }),
    refs: { counterparty: COUNTERPARTY_RECORDS.name },
    creates: null,
    alone: false,
    example: { counterparty: 'counterparty' },
  },
]

/** The key the field's counterparty reads under: a merged counterparty's id, or the key a named row's counterparty reads under. */
function keyOf(card: CompanyCard, value: unknown): string {
  const id = card.idOf(value)
  const row = card.workbook.transactions.find((candidate) => candidate.id === id)
  return row === undefined ? id : counterpartyIdentity(row, counterpartyReadingOf(card.workbook)).key
}

function shownOf(card: CompanyCard, value: unknown): CounterpartyToEdit {
  const shown = counterpartyToEdit(card.workbook.transactions, counterpartyReadingOf(card.workbook), keyOf(card, value))
  if (shown === null) throw new StepRefused(words.refusals.counterparties.gone)
  return shown
}

/** A merged counterparty the field names, refusing one its rows alone name. */
function mergedOf(card: CompanyCard, value: unknown): CounterpartyToEdit {
  const shown = shownOf(card, value)
  if (!shown.stored) throw new StepRefused(words.refusals.counterparties.notMerged(shown.name))
  return shown
}

/** Refuses a counterparty the books could not keep beside the others, in the words the books' reading uses. */
function refuseProblem(card: CompanyCard, kept: Counterparty, name: string, leaving: Counterparty | null): void {
  const others = card.workbook.counterparties.filter((counterparty) => counterparty.id !== leaving?.id)
  const problem = counterpartyEditProblem(kept, name, others, counterpartyReadingOf(card.workbook).cardSettlementIbans)
  if (problem === null) return
  if (problem.kind === 'no-name') throw new StepRefused(words.refusals.counterparties.needsName)
  throw new StepRefused(withFullStop(capitalised(bookWords.bookProblem({ kind: 'counterparty', problem }))))
}

/** Writes a counterparty step through the writes the counterparty's edit page uses. */
function planCounterpartyStep(card: CompanyCard, step: ProposalStep): void {
  const field = fieldsOf(step)
  const records = card.records().counterparties
  if (step.operation === 'merge-counterparties') {
    const kept = shownOf(card, field['counterparty'])
    const otherKey = keyOf(card, field['other'])
    const other = counterpartyToMerge(card.workbook.transactions, counterpartyReadingOf(card.workbook), otherKey)
    if (other === null) throw new StepRefused(words.refusals.counterparties.gone)
    if (otherKey === kept.key || other.id === kept.record.id) throw new StepRefused(words.refusals.counterparties.notIntoItself)
    refuseProblem(card, mergedCounterparties(kept.record, other), kept.name, other)
    mergeCounterparties(card.unit, records, kept.record, other)
    return
  }
  if (step.operation === 'rename-counterparty' || step.operation === 'set-counterparty-note') {
    const shown = shownOf(card, field['counterparty'])
    const { record } = shown
    const name: string = step.operation === 'rename-counterparty' ? field['name'] : shown.name
    const edited = editedCounterparty(shown, { name, otherNames: record.names.slice(1), ibans: record.ibans, note: step.operation === 'set-counterparty-note' ? field['note'] : record.note })
    refuseProblem(card, edited, name, null)
    saveCounterparty(card.unit, records, edited)
    return
  }
  const { record: merged, name } = mergedOf(card, field['counterparty'])
  if (step.operation === 'unmerge-counterparty') {
    unmergeCounterparty(card.unit, records, merged)
    return
  }
  if (step.operation === 'take-spelling-off-counterparty') {
    const spelling: string = field['spelling']
    if (merged.names[0] !== undefined && fold(spelling) === fold(merged.names[0])) throw new StepRefused(words.refusals.counterparties.shownNameStays(name))
    if (!holdsSpelling(merged, spelling)) throw new StepRefused(words.refusals.counterparties.notASpelling(spelling.trim(), name))
    saveCounterparty(card.unit, records, withoutSpelling(merged, spelling))
    return
  }
  const iban: string = field['iban']
  if (!merged.ibans.includes(normaliseIban(iban))) throw new StepRefused(words.refusals.counterparties.notAnIban(groupedIban(iban), name))
  saveCounterparty(card.unit, records, withoutIban(merged, iban))
}

/** What a counterparty's edit page does: join another counterparty in, rename it, keep a note, take a spelling or an IBAN off and unmerge it. No row changes. */
export const COUNTERPARTY_OPERATIONS: CompanyOperationSet = {
  operations: OPERATIONS,
  planStep: planCounterpartyStep,
}
