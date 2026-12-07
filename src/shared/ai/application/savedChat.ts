import type { AliasMap } from '../../privacy/domain/pseudonyms'
import type { RefsHandedOut } from '../domain/chatRefs'
import type { ChatChip, ChatWay } from './chatTools'
import type { WebFound } from './modelPort'

/** How many days a line stays in this browser, as long as what a provider may keep. */
export const KEPT_FOR_DAYS = 30

const KEPT_FOR_MILLISECONDS = KEPT_FOR_DAYS * 86_400_000

/** How a card ended, or `open` while it waits. `ended` and `undo-ended` are what a card shows once its chat is opened again from this browser. */
export type ProposalState = 'open' | 'done' | 'undone' | 'refused' | 'declined' | 'ended' | 'undo-ended'

/** A card as this browser keeps it: an outcome and nothing to accept. */
export interface SavedProposal {
  readonly id: string
  readonly app: string
  readonly title: string
  readonly count: number
  readonly state: ProposalState
  /** The names of the files the model read in the turn that made the card, absent when none. */
  readonly readFiles?: readonly string[]
}

export interface SavedLine {
  readonly role: 'user' | 'assistant'
  /** When the line was written, in milliseconds. */
  readonly at: number
  /** As typed, or as the model wrote it, aliases and all. */
  readonly text: string
  readonly note: boolean
  readonly chips: readonly ChatChip[]
  readonly strayFigure: boolean
  readonly failure: string | null
  readonly proposals: readonly SavedProposal[]
  /** The names of the files a message went with, absent when none. The files themselves are never kept. */
  readonly attachments?: readonly string[]
  /** The person stopped this answer while it was written, so the model never had it. Absent otherwise. */
  readonly stopped?: true
  /** Kuna sent this message for the person, from a button or as Go on. Absent for one they typed. */
  readonly byKuna?: true
  /** What the answer searched the web for and the pages it cites. Absent when it searched nothing. */
  readonly web?: WebFound
  /** The ways the answer listed for the person to pick from. Absent when it listed none, and in a line kept before ways were. */
  readonly ways?: readonly ChatWay[]
}

/**
 * What this browser keeps of a chat. No tool result and no ref, so a hostile row does not come back into a later chat.
 * The alias map holds real names and identifiers, so it stays in this browser and goes whenever the chat goes.
 */
export interface SavedChat {
  readonly lines: readonly SavedLine[]
  readonly spent: { readonly dollars: number; readonly unknown: boolean; readonly any: boolean }
  /** Which person or identifier each alias in the lines stands for. Absent in a chat kept before the map was. */
  readonly aliases?: AliasMap
  /** How many refs the chat handed out, which a restored chat numbers on from. Absent in a chat kept before the count was. */
  readonly refsHandedOut?: RefsHandedOut
}

/** A chat session as this browser keeps it, under the key that tells it from the other sessions. */
export interface SavedSession {
  readonly session: string
  readonly chat: SavedChat
}

/** The last write to this browser's chats, so writes land in the order they were made and a Clear is never undone by a save made before it. */
let lastWrite: Promise<void> = Promise.resolve()

function inOrder(write: () => Promise<void>): Promise<void> {
  lastWrite = lastWrite.then(write)
  return lastWrite
}

/** The chat without its lines older than 30 days, or null when none is left. */
function stillKept(chat: SavedChat, now: number): SavedChat | null {
  const lines = chat.lines.filter((line) => now - line.at <= KEPT_FOR_MILLISECONDS)
  return lines.length === 0 ? null : { ...chat, lines }
}

/**
 * Every chat session of this browser without its lines older than 30 days. A session with none left is forgotten. A
 * private window may deny the storage, and then a chat simply stays in memory, as it does for every failure here. The
 * adapter loads only when a chat is read, saved or forgotten, so Dexie stays out of the first load.
 */
export async function savedChats(now = Date.now()): Promise<readonly SavedSession[]> {
  try {
    await lastWrite
    const stored = await (await import('../infrastructure/chatHistory')).storedChats()
    const read = stored.map(({ session, chat }) => ({ session, kept: stillKept(chat, now) }))
    await Promise.all(read.filter(({ kept }) => kept === null).map(({ session }) => forgetSession(session)))
    return read.flatMap(({ session, kept }) => (kept === null ? [] : [{ session, chat: kept }]))
  } catch {
    return []
  }
}

/** Keeps the session without its lines older than 30 days, and forgets it when none is left. */
export function saveChat(session: string, chat: SavedChat, now = Date.now()): Promise<void> {
  const kept = stillKept(chat, now)
  if (kept === null) {
    return forgetSession(session)
  }
  return inOrder(async () => {
    try {
      await (await import('../infrastructure/chatHistory')).storeChat(session, kept)
    } catch {
      // Storage denied: the chat still holds for this visit.
    }
  })
}

function forgetSession(session: string): Promise<void> {
  return inOrder(async () => {
    try {
      await (await import('../infrastructure/chatHistory')).deleteStoredChat(session)
    } catch {
      // Storage denied: nothing was kept.
    }
  })
}

/** Forgets every chat session this browser keeps. */
export function forgetSavedChats(): Promise<void> {
  return inOrder(async () => {
    try {
      await (await import('../infrastructure/chatHistory')).deleteStoredChats()
    } catch {
      // Storage denied: nothing was kept.
    }
  })
}
