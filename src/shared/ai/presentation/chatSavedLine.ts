import { plainAmount } from '../../money/money'
import type { ModelTurn } from '../application/modelPort'
import type { ProposalState, SavedLine } from '../application/savedChat'
import type { ShownRefs } from '../domain/chatRefs'
import { citationLabel } from './citationLabel'
import { answerWritten } from './chatLine'
import type { ChatLine, ChatProposal } from './chatLine'

/** What the model hears with the first message of an opened earlier chat, as what it read then is not sent again and new refs number on. */
export const RESTORED_CONTEXT =
  'The person opened this chat again from an earlier visit. Its cards can no longer be accepted, and the refs handed out in it no longer reach anything, so read again what you need.'

/** An answer as this browser keeps it: aliases stay as the model wrote them, and a figure ref or a law ref is written out, as what it stands for goes with the page. */
function storedText(text: string, refs: ShownRefs): string {
  return text.replace(/\[(f\d+|law-\d+)\]/g, (written, ref: string) => {
    const cited = refs.lawOf(ref)
    if (cited !== null) return `(${citationLabel(cited)})`
    const figure = refs.figureOf(ref)
    return figure === null ? written : `${plainAmount(figure.cents)} ${figure.currency}`
  })
}

/** A line as this browser keeps it, with no tool result and nothing to accept. */
export function savedLine(line: ChatLine, refs: ShownRefs): SavedLine {
  return {
    role: line.role,
    at: line.at,
    text: line.role === 'assistant' ? storedText(line.text, refs) : line.text,
    note: line.note,
    chips: [...line.chips],
    strayFigure: line.strayFigure,
    failure: line.failure,
    proposals: line.proposals.map(({ id, app, title, count, state, readFiles }) => ({ id, app, title, count, state, ...(readFiles.length === 0 ? {} : { readFiles: [...readFiles] }) })),
    ...(line.attachments.length === 0 ? {} : { attachments: [...line.attachments] }),
    ...(line.stopped ? { stopped: true as const } : {}),
    ...(line.byKuna ? { byKuna: true as const } : {}),
    ...(line.web.queries.length + line.web.sources.length === 0 ? {} : { web: line.web }),
    ...(line.ways.length === 0 ? {} : { ways: line.ways.map((way) => ({ name: storedText(way.name, refs), says: storedText(way.says, refs) })) }),
  }
}

/** What a card shows once its chat is opened again: its outcome, as nothing is left to accept or undo. */
function restoredState(state: ProposalState): ProposalState {
  if (state === 'open') return 'ended'
  return state === 'done' ? 'undo-ended' : state
}

/** A card as it shows once its chat is opened again, with nothing left to accept or undo. */
export function restoredProposal(proposal: SavedLine['proposals'][number]): ChatProposal {
  return {
    ...proposal,
    checked: null,
    state: restoredState(proposal.state),
    reason: null,
    warning: null,
    undo: null,
    readFiles: [...(proposal.readFiles ?? [])],
    goesOn: false,
  }
}

/**
 * The messages an opened earlier chat sends the model again: each one the model answered, with its answer, since the last change
 * of model, as the person sees it. A message that failed or that the person stopped never reached the model's turns, so it stays out.
 */
export function earlierTurns(saved: readonly SavedLine[]): readonly ModelTurn[] {
  const since = saved.slice(saved.map((line) => line.note).lastIndexOf(true) + 1)
  return since.flatMap((line, at): ModelTurn[] => {
    const answer = since[at + 1]
    if (line.role !== 'user' || answer?.role !== 'assistant' || answer.text === '' || answer.failure !== null || answer.stopped === true) return []
    return [
      { role: 'user', parts: [{ kind: 'text', text: line.text }] },
      { role: 'earlier-answer', text: answerWritten(answer.text, answer.ways ?? []) },
    ]
  })
}
