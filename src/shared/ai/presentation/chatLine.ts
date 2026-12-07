import type { CheckedProposal, DoneWarning, UndoResult } from '../../app/assistantOperations'
import type { WebFound } from '../application/modelPort'
import type { ChatChip, ChatWay } from '../application/chatTools'
import type { SentRead } from '../application/runChatTurn'
import type { ProposalState, SavedProposal } from '../application/savedChat'

/** A reply a button under an answer sends for the person: Go on once the answer ended on the limit of lookups, or a choice the answer offered. */
export type ReplyOffer = { readonly kind: 'goOn' } | { readonly kind: 'choice'; readonly name: string }

export interface ChatLine {
  readonly id: string
  readonly role: 'user' | 'assistant'
  /** When the line was written, in milliseconds, which tells this browser when to let it go. */
  readonly at: number
  text: string
  chips: ChatChip[]
  /** Why a message got no answer, in a sentence. */
  failure: string | null
  /** The message Try again sends, on a line that failed. */
  retry: string | null
  /** A line from Kuna about the chat itself, such as a change of model. */
  note: boolean
  /** What this message read from a person's books, each with the exact text that left. */
  sent: SentRead[]
  /** The answer writes an amount no tool returned, or a figure ref no tool gave. */
  strayFigure: boolean
  /** The cards this message showed. */
  proposals: ChatProposal[]
  /** The names of the files a message went with. */
  attachments: string[]
  /** The person stopped this answer while it was written, so it is not part of what the model said. */
  stopped: boolean
  /** Kuna sent this message for the person, from a button that names a task or as Go on, so it is not what they typed. */
  byKuna: boolean
  /** What the answer searched the web for and the pages it cites. */
  web: WebFound
  /** The ways the answer lists for the person to pick from, which stay with the answer after the pick. */
  ways: ChatWay[]
  /** The replies the answer offers as buttons until the person sends another message. They are not kept with the chat. */
  offers: ReplyOffer[]
}

/** An answer's ways as the list a person reads under it, each name in bold before its sentence. */
export function waysListed(ways: readonly ChatWay[]): string {
  return ways.map((way) => `- **${way.name}**: ${way.says}`).join('\n')
}

/** Everything an answer wrote: its text and the ways it lists, which Kuna checks for figures and the model hears again. */
export function answerWritten(text: string, ways: readonly ChatWay[]): string {
  return [text, waysListed(ways)].filter((part) => part !== '').join('\n\n')
}

/**
 * Who a message comes from: what the person typed, a task a button named such as Suggest categories, or Go on after a card accepted
 * that another card of the job follows. Only Go on counts toward the messages the chat sends in a row, and leaves the files on the prompt.
 */
export type MessageOrigin = 'person' | 'task' | 'goOn'

/** A card in the chat. `checked` is gone after a reload, and with it Accept and Undo. */
export interface ChatProposal extends SavedProposal {
  /** What the card shows, which its narrower way replaces once the person accepts that way. */
  checked: CheckedProposal | null
  count: number
  state: ProposalState
  /** Why Kuna refused it, in a sentence that can name a record, so it stays out of what this browser keeps. */
  reason: string | null
  /** What the person should know of a write that went through, kept out of what this browser keeps as the reason is. */
  warning: DoneWarning | null
  /** Puts back what Accept wrote, while this page lives. */
  undo: (() => Promise<UndoResult>) | null
  /** The files the model read in the turn that made the card, by name, so a change a file asked for is recognisable. */
  readonly readFiles: readonly string[]
  /** The model said another card of its job follows this one, so Accept sends the chat on to the next step by itself. */
  readonly goesOn: boolean
}
