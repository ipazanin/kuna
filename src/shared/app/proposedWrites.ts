import { fileNotOpen } from './assistantOperations'
import type { AcceptResult, CheckedProposal, PlacedFigure, ProposalGroup, ProposalStep, UndoResult } from './assistantOperations'
import { words } from './words'
import type { CurrencyCode } from '../money/currencyCode'
import { withGoogleAccess } from '../google/withGoogleAccess'
import { canUndo } from '../storage/application/createWorkbookStore'
import type { BooksRead, WorkbookStore, WriteCheck } from '../storage/application/createWorkbookStore'
import { changesOf, isUndoable, workOf } from '../storage/application/recordWrites'
import type { CheckedWrite, RuledChange } from '../storage/application/recordWrites'
import type { RecordChange } from '../storage/application/recordStorage'
import type { UnitOfWork } from '../storage/application/repository'
import { WorkbookWriteRefused } from '../storage/application/workbookWriteRefused'
import { sameRecord } from '../storage/domain/recordsRead'
import { writeFailureInWords } from '../storage/presentation/writeFailureInWords'

/** Says why a step cannot be planned, in words the model can act on. */
export class StepRefused extends Error {}

/**
 * Refuses an import card that holds a step of another kind, since the card holds only the rows it imports. The other
 * steps go on a card of their own first. `importing` names the steps that import, and `allowed` any step that may share the card.
 */
export function refuseBesideImport(steps: readonly ProposalStep[], importing: ReadonlySet<string>, allowed: ReadonlySet<string> = new Set()): void {
  if (!steps.some((step) => importing.has(step.operation))) return
  const others = [...new Set(steps.filter((step) => !importing.has(step.operation) && !allowed.has(step.operation)).map((step) => step.operation))]
  if (others.length > 0) throw new StepRefused(words.importCardAlone(others.join(', ')))
}

/**
 * Refuses a figure in another currency than the one its amount is booked in: the figure at `path`, or any of the step's figures
 * when `path` is left out, for an app whose amounts are all in one currency.
 */
export function refuseOtherCurrency(figures: readonly PlacedFigure[], currency: CurrencyCode, path?: string): void {
  const other = figures.find((placed) => (path === undefined || placed.path === path) && placed.figure.currency !== currency)
  if (other !== undefined) throw new StepRefused(words.stepRefusals.otherCurrency(other.figure.ref, other.figure.currency, currency))
}

/** The most changes a card may hold. Larger ones go as several cards, so a person can still read them. */
const MOST_CHANGES = 200

/** The most statement rows one card imports, which leaves room under the most changes for the accounts, pairs and rules that come with them. */
export const ROWS_A_PART = 150

/** The books on screen, once the app's file is open. */
export interface OpenBooks<Books extends BooksRead> {
  readonly workbook: NonNullable<Books['workbook']>
  readonly records: NonNullable<Books['records']>
}

/** What a card shows of a checked write. */
export interface PlannedCard {
  readonly groups: readonly ProposalGroup[]
  /** What Accept leaves outside the books, which Undo does not take back, each a line on the card. */
  readonly outside: readonly string[]
  /** What the model should tell the person to check on the card's lines before accepting, as a sentence, or null. */
  readonly toCheck?: string | null
}

/** How an app turns the chat's steps into one write of its books, and what that write leaves outside them. */
export interface ProposalWork<Books extends BooksRead, Kept, Plan> {
  /** The app's name, which the check's refusal names while the app's file is not open. */
  readonly appName: string
  /**
   * Plans the steps into one write through the screens' own write functions, throwing `StepRefused` for a step that cannot go,
   * and gives what the card reads of the plan. `kept` is what `beforeWrite` gave, and undefined in the check, which runs before it.
   * `narrower` plans the card's second way to accept.
   */
  plan(unit: UnitOfWork, books: OpenBooks<Books>, steps: readonly ProposalStep[], kept: Kept | undefined, narrower: boolean): Plan
  /** What the card shows of the checked write, from the books and the plan the check made. */
  card(checked: CheckedWrite, books: OpenBooks<Books>, plan: Plan, steps: readonly ProposalStep[]): PlannedCard
  /**
   * What the plan holds back from the write, such as statement rows it leaves out, as a sentence for the model, or null.
   * The model hears it with the card, and with the refusal when the plan changes nothing.
   */
  heldBack?(plan: Plan): string | null
  /**
   * Keeps a file the write points to, such as a receipt photo in Kuna's receipts folder, with access the person already gave.
   * It runs on Accept after the card is found current and before the records write, and only for a card that lists what stays outside the books.
   * It throws, in the person's words, when access is missing.
   */
  beforeWrite?(steps: readonly ProposalStep[]): Promise<Kept>
  /** The words of the button of a second way to accept that writes less, from the plan the check made, or null when the card has one way. */
  narrower?(plan: Plan): string | null
  /** What the model should do with steps that make more changes than a card holds, when proposing fewer is no way out, or null for that. */
  overLimit?(steps: readonly ProposalStep[]): string | null
}

/** What a proposal holds for Accept, which only this file reads: the checked changes, and the books and steps they were planned from. */
interface HeldWrite<Books extends BooksRead> {
  readonly title: string
  readonly changes: readonly RuledChange[]
  readonly books: OpenBooks<Books>
  readonly steps: readonly ProposalStep[]
  readonly narrower: boolean
}

type Refused = { readonly kind: 'refused'; readonly reason: string }

/** Why the card's write or undo did not go: the store's refusal, or the failure in plain words, so the card never hides the cause. */
function refusedBy(failure: unknown): Refused {
  return { kind: 'refused', reason: failure instanceof WorkbookWriteRefused ? failure.message : writeFailureInWords(failure) }
}

/** The record as read that a change starts from, or null for an add, a repair or a discard. */
function readRecord(change: RecordChange): unknown {
  return 'before' in change ? change.before : null
}

/** Whether a plan touches the records the card showed: the same verbs and kinds in the same order, each from the same record as read. */
function touchesSameRecords(planned: readonly RuledChange[], shown: readonly RuledChange[]): boolean {
  const altering = planned.filter(({ change }) => change.verb !== 'change' || !sameRecord(change.before, change.after))
  return (
    altering.length === shown.length &&
    altering.every(({ change }, at) => {
      const held = shown[at]!.change
      return change.verb === held.verb && change.kind.name === held.kind.name && sameRecord(readRecord(change), readRecord(held))
    })
  )
}

/**
 * An app's dry run of the chat's steps over its own store, and the one write with one Undo that Accept makes of it.
 * The write holds the changes as they were checked, so a record changed since is refused rather than overwritten, and the file's other writes go on.
 * When the steps keep a file outside the books, `beforeWrite` keeps it and the steps are planned again with what it kept, and that plan must touch the records the card showed.
 * Accept and Undo ask Google for the books file's access as the screens' writes do, and a failure comes back as its reason rather than thrown.
 */
export function proposedWrites<Books extends BooksRead, Kept, Plan>(
  store: Pick<WorkbookStore<Books>, 'state' | 'check' | 'write' | 'undo'>,
  work: ProposalWork<Books, Kept, Plan>,
): {
  check(title: string, steps: readonly ProposalStep[]): Promise<CheckedProposal | { readonly refused: readonly string[] }>
  accept(proposal: CheckedProposal): Promise<AcceptResult>
} {
  /** The changes Accept writes: the checked ones, or for steps that keep a file outside the books the same records planned again with what `beforeWrite` kept. */
  async function writtenChanges({ title, changes, books, steps, narrower }: HeldWrite<Books>, outside: readonly string[]): Promise<readonly RuledChange[] | Refused> {
    if (work.beforeWrite === undefined || outside.length === 0) return changes
    const current = await store.check(title, workOf(changes))
    if (current.status === 'refused') return { kind: 'refused', reason: current.reason }
    let kept: Kept
    try {
      kept = await work.beforeWrite(steps)
    } catch (failure) {
      return { kind: 'refused', reason: failure instanceof Error ? failure.message : String(failure) }
    }
    let planned: readonly RuledChange[]
    try {
      planned = changesOf((unit) => work.plan(unit, books, steps, kept, narrower))
    } catch (failure) {
      if (failure instanceof StepRefused) return { kind: 'refused', reason: failure.message }
      throw failure
    }
    return touchesSameRecords(planned, changes) ? planned : { kind: 'refused', reason: words.proposalChangedOnAccept }
  }

  return {
    async check(title, steps) {
      const { workbook, records } = store.state
      if (workbook === null || workbook === undefined || records === null || records === undefined) return { refused: fileNotOpen(work.appName) }
      const books: OpenBooks<Books> = { workbook, records }
      const plans: Plan[] = []
      let check: WriteCheck
      try {
        check = await store.check(title, (unit) => {
          plans.push(work.plan(unit, books, steps, undefined, false))
        })
      } catch (failure) {
        if (failure instanceof StepRefused) return { refused: [failure.message] }
        throw failure
      }
      if (check.status === 'refused') return { refused: [check.reason] }
      const heldBack = work.heldBack?.(plans[0]!) ?? null
      if (check.status === 'nothingToChange') return { refused: heldBack === null ? [words.nothingWouldChange] : [words.nothingWouldChange, heldBack] }
      const { checked } = check
      if (checked.changes.length > MOST_CHANGES) return { refused: [words.tooManyChanges(checked.changes.length, MOST_CHANGES), work.overLimit?.(steps) ?? words.proposeFewer] }
      const held: HeldWrite<Books> = { title, changes: checked.changes, books, steps, narrower: false }
      const { groups, outside, toCheck = null } = work.card(checked, books, plans[0]!, steps)
      const told = [heldBack, toCheck].filter((sentence) => sentence !== null)
      const proposal: CheckedProposal = {
        title,
        count: groups.reduce((sum, group) => sum + group.lines.length, 0),
        groups,
        outside,
        undoable: isUndoable(checked.changes),
        heldBack: told.length === 0 ? null : told.join(' '),
        held,
      }
      const label = work.narrower?.(plans[0]!) ?? null
      if (label === null) return proposal
      const narrowPlans: Plan[] = []
      const narrowed = await store.check(title, (unit) => {
        narrowPlans.push(work.plan(unit, books, steps, undefined, true))
      })
      if (narrowed.status !== 'ready') return proposal
      const narrowCard = work.card(narrowed.checked, books, narrowPlans[0]!, steps)
      const narrowHeld: HeldWrite<Books> = { ...held, changes: narrowed.checked.changes, narrower: true }
      const written: CheckedProposal = {
        ...proposal,
        count: narrowCard.groups.reduce((sum, group) => sum + group.lines.length, 0),
        groups: narrowCard.groups,
        undoable: isUndoable(narrowed.checked.changes),
        held: narrowHeld,
      }
      return { ...proposal, narrower: { label, proposal: written } }
    },

    async accept(proposal) {
      const held = proposal.held as HeldWrite<Books>
      const written = await writtenChanges(held, proposal.outside)
      if ('kind' in written) return written
      try {
        const receipt = await withGoogleAccess([], () => store.write(held.title, workOf(written)))
        const undo = async (): Promise<UndoResult> => {
          const write = store.state.writes.find((candidate) => candidate.receipt === receipt)
          if (write === undefined || !canUndo(write, store.state.writes)) return { kind: 'refused', reason: words.proposalUndoEnded }
          try {
            await withGoogleAccess([], () => store.undo(write))
            return { kind: 'undone' }
          } catch (failure) {
            return refusedBy(failure)
          }
        }
        return { kind: 'done', undo: isUndoable(written) ? undo : null }
      } catch (failure) {
        return refusedBy(failure)
      }
    },
  }
}
