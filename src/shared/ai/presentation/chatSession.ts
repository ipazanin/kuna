import { computed, markRaw, reactive, readonly, shallowRef } from 'vue'

import type { CheckedProposal, DoneWarning, UndoResult } from '../../app/assistantOperations'
import { removesFile } from '../../app/browserFileStep'
import type { Catalogue } from '../application/catalogue'
import type { ChatReads } from '../application/chatReads'
import type { ChatChip, ChatWay } from '../application/chatTools'
import { FOUND_NOTHING } from '../application/modelPort'
import type { ModelTurn } from '../application/modelPort'
import { NOTHING_TAGGED, contextLine, elementLine, runChatTurn } from '../application/runChatTurn'
import type { LoopEnd } from '../application/runModelLoop'
import { chatRefs } from '../domain/chatRefs'
import { newPseudonyms } from '../../privacy/domain/pseudonyms'
import type { PersonWord } from '../../privacy/domain/pseudonyms'
import { language } from '../../text/language'
import type { ShownRefs } from '../domain/chatRefs'
import { earlierSessionsOf } from '../application/earlierSessions'
import type { EarlierSession } from '../application/earlierSessions'
import { forgetSavedChats, saveChat, savedChats } from '../application/savedChat'
import type { ProposalState, SavedChat } from '../application/savedChat'
import { modelPort } from '../application/modelAccess'
import { anonymiseOn, assistAllowed, modelOf, webSearchOn } from '../application/assistSettings'
import type { ProviderId } from '../domain/providerPresets'
import { askChat, chatOpenings, openChat, openChatAbout, removeChatElement } from './chatDock'
import type { AskedElement } from './chatDock'
import { contextAt } from './chatKnowledge'
import type { ChatWhere } from './chatKnowledge'
import { answerWritten } from './chatLine'
import type { ChatLine, ChatProposal, MessageOrigin, ReplyOffer } from './chatLine'
import { chatPromptFiles, attachFiles, filesSentInChat, forgetPromptFiles, promptPdfsRefused, sentFiles } from './chatPromptFiles'
import { RESTORED_CONTEXT, earlierTurns, restoredProposal, savedLine } from './chatSavedLine'
import { costWords, providerInUse, resultLine } from './aiProvider'
import { words } from './words'

interface Spent {
  dollars: number
  /** Some request ran on a model whose price Kuna does not know. */
  unknown: boolean
  any: boolean
}

/** How long one message may take, its rounds together, which also ends a stream that stalls. A message takes up to 20 rounds of a few seconds each, and the closing answer. */
const MOST_RUN_MILLISECONDS = 10 * 60_000
/** The most messages the chat sends by itself, one after each card accepted that another card follows, before it waits for the person to write. */
const MOST_GOING_ON = 10

const lines = reactive<ChatLine[]>([])
const spent = reactive<Spent>({ dollars: 0, unknown: false, any: false })
const status = shallowRef<'ready' | 'streaming'>('ready')

/** A question not sent yet. It stays while the panel is closed and into the session the next opening begins, and goes with New chat and Clear. */
export const chatDraft = shallowRef('')

let history: readonly ModelTurn[] = []
let lastContext: string | null = null
/** The line naming the tag and the files that the model last read, or null when it read none. */
let lastElement: string | null = null
/**
 * The provider and model `history` belongs to, since a provider's turns mean nothing to another and thinking blocks are
 * tied to the model. Null before the first message, while `history` is empty.
 */
let chain: string | null = null
let current: AbortController | null = null
let stoppedByPerson = false
let nextId = 0
/** The provider this chat got a yes for, held in memory only. The card names the provider, so a yes does not carry to another. */
let allowedFor: ProviderId | null = null
/** What the model has not heard yet of how its cards ended, which goes at the start of the next message. */
const outcomes: string[] = []
/** How many messages the chat sent by itself since the person last wrote one. */
let wentOnBySelf = 0
/** A card was accepted while a message was still under way, so Go on waits for it to end. */
let goOnWaiting = false
/** A task a button named while a message was under way or no panel was open, which goes by itself once nothing is, as Go on does, unless the person stops the message. */
let taskWaiting: string | null = null
/** Sends a message as the open panel sends one, through its yes, from where the person is then. Null while no panel is open. */
let sendFromPanel: ((message: string, origin: MessageOrigin) => void) | null = null
/** People go out as aliases in the screen's language, so the person reads the same word the model writes. */
const PERSON_WORD: PersonWord = language === 'hr' ? 'Osoba' : 'Person'

/** The aliases and tokens of this chat, kept in this browser with it, and its refs, held in memory only. All go with the chat. */
let pseudonyms = newPseudonyms(PERSON_WORD)
let refs = chatRefs()

/** The chat in memory is one session, which this browser keeps under a key of its own beside the earlier ones. */
const newSessionKey = (): string => `chat-${crypto.randomUUID()}`
let session = newSessionKey()
/** The opening of the chat this session began with, so the next opening begins another. */
let openedAs = chatOpenings.value

function added(role: ChatLine['role'], text: string, note = false, at = Date.now()): ChatLine {
  nextId += 1
  lines.push({
    id: `chat-${nextId}`,
    role,
    at,
    text,
    chips: [],
    failure: null,
    retry: null,
    note,
    sent: [],
    strayFigure: false,
    proposals: [],
    attachments: [],
    stopped: false,
    byKuna: false,
    web: FOUND_NOTHING,
    ways: [],
    offers: [],
  })
  return lines[lines.length - 1]!
}

function addSpending(end: LoopEnd): void {
  if (end.usage === null) return
  spent.any = true
  if (end.usage.dollars === null) spent.unknown = true
  else spent.dollars += end.usage.dollars
}

function startChainOn(next: string): void {
  if (chain !== null && chain !== next) {
    if (lines.length > 0) added('assistant', words.chat.chainChanged, true)
    history = []
    lastContext = null
    lastElement = null
  }
  chain = next
}

/** Whether the chat may read the books and send to the provider without asking: the person said yes for good, or in this chat. */
export function chatAllowed(provider: ProviderId): boolean {
  return assistAllowed(provider) || allowedFor === provider
}

/** The latest save of the chat to this browser. */
let lastKept: Promise<void> = Promise.resolve()

/** Keeps the chat in this browser: what was said, how cards ended and the alias map, with no tool result and nothing to accept. */
function keepChat(): void {
  lastKept = saveChat(session, { lines: lines.map((line) => savedLine(line, refs)), spent: { ...spent }, aliases: pseudonyms.aliasMap(), refsHandedOut: refs.handedOut() })
}

/** Resolves once the chat as it stands is written to this browser, so a reload keeps how each card ended. */
export function chatKept(): Promise<void> {
  return lastKept
}

/**
 * Shows the saved lines and takes back their alias map, so the model hears them again under the same aliases. New refs
 * number on from the old ones, and the amounts the person typed and those of an answer that held no stray figure count as known again.
 */
function restored(saved: SavedChat): void {
  for (const line of saved.lines) {
    const shown = added(line.role, line.text, line.note, line.at)
    shown.chips = [...line.chips]
    shown.strayFigure = line.strayFigure
    shown.failure = line.failure
    shown.proposals = line.proposals.map(restoredProposal)
    shown.attachments = [...(line.attachments ?? [])]
    shown.stopped = line.stopped === true
    shown.byKuna = line.byKuna === true
    shown.web = line.web ?? FOUND_NOTHING
    shown.ways = [...(line.ways ?? [])]
  }
  pseudonyms = newPseudonyms(PERSON_WORD, saved.aliases)
  refs = chatRefs(saved.refsHandedOut)
  for (const line of saved.lines) {
    if (line.role === 'user') refs.noteFiguresIn(line.text)
    else if (!line.strayFigure) refs.noteFiguresIn(answerWritten(line.text, line.ways ?? []))
  }
  history = earlierTurns(saved.lines)
  outcomes.push(RESTORED_CONTEXT)
  Object.assign(spent, saved.spent)
}

/** The chats this browser keeps besides the one on screen, newest first. */
export async function earlierChats(): Promise<readonly EarlierSession[]> {
  return earlierSessionsOf(await savedChats(), session)
}

/**
 * Carries on an earlier chat in the open chat. The one on screen stays kept as it is, and the earlier chat goes on under its
 * own key. The model hears its messages again but not what its tools read then.
 */
export async function continueEarlierChat(earlier: string): Promise<void> {
  const saved = (await savedChats()).find(({ session: key }) => key === earlier)
  if (saved === undefined) return
  startNewSession()
  session = earlier
  restored(saved.chat)
}

function heldProposal(id: string): ChatProposal | undefined {
  return lines.flatMap((line) => line.proposals).find((candidate) => candidate.id === id)
}

/** How a card ended, kept in this browser and told to the model with the next message. */
export function settleProposal(
  proposal: ChatProposal,
  state: ProposalState,
  reason: string | null = null,
  undo: ChatProposal['undo'] = null,
  warning: DoneWarning | null = null,
  narrowed: { readonly label: string; readonly proposal: CheckedProposal } | null = null,
): void {
  const held = heldProposal(proposal.id)
  if (held === undefined) return
  if (narrowed !== null) {
    held.checked = markRaw(narrowed.proposal)
    held.count = narrowed.proposal.count
  }
  held.state = state
  held.reason = reason
  held.warning = warning
  held.undo = undo
  const outcome = {
    done: narrowed === null ? `The person accepted the card "${proposal.title}", and it is written.` : `The person accepted the card "${proposal.title}" as ${narrowed.label}, and it is written.`,
    undone: `The person undid the card "${proposal.title}".`,
    declined: `The person did not accept the card "${proposal.title}".`,
    refused: `Kuna did not write the card "${proposal.title}" when the person accepted it, as a record changed since or the save failed. The card shows the person why.`,
  }[state as 'done' | 'undone' | 'declined' | 'refused']
  if (outcome !== undefined) outcomes.push(outcome)
  keepChat()
  if (state === 'declined') goOnWaiting = false
  else if (state === 'done' && held.goesOn) goOn()
}

/** The panel's way to send a message, which Go on and a waiting task take, or null once the panel closes. */
export function sendChatFrom(send: ((message: string, origin: MessageOrigin) => void) | null): void {
  sendFromPanel = send
  sendWaitingTask()
}

/** Sends a task a button named as Kuna's message for the person, at once or, while a message is under way, once it ends. */
export function sendTask(task: string): void {
  taskWaiting = task
  sendWaitingTask()
}

function sendWaitingTask(): void {
  if (taskWaiting === null || sendFromPanel === null || status.value !== 'ready') return
  const task = taskWaiting
  taskWaiting = null
  sendFromPanel(task, 'task')
}

/** Sends Go on once nothing is under way, unless no panel is open to send it. */
function goOn(): void {
  if (sendFromPanel === null) return
  if (status.value !== 'ready') {
    goOnWaiting = true
    return
  }
  goOnWaiting = false
  sendFromPanel(words.chat.goOn, 'goOn')
}

/**
 * Sends the reply a button offers, while an answer still offers that very reply, so a pick names a choice the answer gave. A choice
 * goes as the person's own message, word for word as the model wrote it, aliases and all.
 */
export function sendOffer(offer: ReplyOffer): void {
  const offered = lines.some((line) => line.offers.some((held) => (held.kind === 'goOn' ? offer.kind === 'goOn' : offer.kind === 'choice' && held.name === offer.name)))
  if (!offered) return
  if (offer.kind === 'goOn') goOn()
  else if (status.value === 'ready') sendFromPanel?.(offer.name, 'person')
}

/**
 * Puts back what the card wrote. When Kuna refuses, the card stays done with no Undo and says why, and the model hears
 * with the next message that the person tried and the write stands.
 */
export async function undoProposal(proposal: Pick<ChatProposal, 'id'>): Promise<void> {
  const held = heldProposal(proposal.id)
  if (held === undefined || held.undo === null) return
  let result: UndoResult
  try {
    result = await held.undo()
  } catch {
    result = { kind: 'refused', reason: words.proposal.undoFailed }
  }
  if (result.kind === 'undone') {
    settleProposal(held, 'undone')
    return
  }
  held.undo = null
  held.reason = result.reason
  outcomes.push(`The person tried to undo the card "${held.title}", but Kuna refused, so what it wrote stands.`)
}

/** The gate of a chat's reads, which holds while the person's yes does, as another tab can take it back. */
function readsOf(catalogue: Catalogue, provider: ProviderId): ChatReads {
  return {
    readers: catalogue.readers,
    pseudonyms,
    refs,
    anonymising: () => anonymiseOn(provider),
    persons: () => catalogue.persons(),
    mayRead: () => chatAllowed(provider),
  }
}

/** Sends one message and writes what comes back on its line. A failed message leaves the turns as they were, so the next one goes on from the last answer. */
export async function sendChatMessage(message: string, where: ChatWhere, knowledge: () => Promise<Catalogue>, origin: MessageOrigin = 'person'): Promise<void> {
  const preset = providerInUse()
  if (promptPdfsRefused.value) return
  if (origin === 'goOn') wentOnBySelf += 1
  else {
    wentOnBySelf = 0
    goOnWaiting = false
  }
  // Switching web search starts a new chain, as a request without the search tool may be refused for the searches in its history.
  if (preset !== null) startChainOn(`${preset.id}/${modelOf(preset.id).id}${webSearchOn(preset.id) ? '/web' : ''}`)
  for (const earlier of lines) earlier.offers = []
  const question = added('user', message)
  question.byKuna = origin !== 'person'
  question.attachments = origin === 'goOn' ? [] : sentFiles().map((attachment) => attachment.name)
  const line = added('assistant', '')
  // Links and cards land under the answer once the answer is whole, so text arriving above them never moves them from under a tap.
  const heldChips: ChatChip[] = []
  const heldProposals: ChatProposal[] = []
  let heldWays: readonly ChatWay[] = []
  current?.abort()
  const controller = new AbortController()
  current = controller
  stoppedByPerson = false
  status.value = 'streaming'
  const timeout = setTimeout(() => controller.abort(new Error(words.result.timedOut)), MOST_RUN_MILLISECONDS)
  try {
    const model = preset === null ? null : await modelPort(preset)
    if (model === null || preset === null) {
      line.failure = words.addKey
      return
    }
    const catalogue = await knowledge()
    const reads = readsOf(catalogue, preset.id)
    const contextNow = contextLine(contextAt(where, catalogue, chatAllowed(preset.id)))
    const elementNow = elementLine(where.element, filesSentInChat, catalogue, reads)
    const heard = outcomes.splice(0).map((outcome) => `<context>${outcome}</context>`)
    const changed = [...(contextNow === lastContext ? [] : [contextNow]), ...(elementNow === lastElement ? [] : [elementNow ?? NOTHING_TAGGED]), ...heard]
    const readThisTurn = new Set<string>()
    const end = await runChatTurn({
      model,
      catalogue,
      reads,
      history,
      context: changed.length === 0 ? null : changed.join('\n'),
      attachments: [...filesSentInChat],
      message,
      searchesWeb: webSearchOn(preset.id),
      signal: controller.signal,
      onDelta: (delta) => {
        if (current === controller) line.text += delta
      },
      onLookup: () => {
        if (current === controller) line.text = ''
      },
      showChip: (chip) => {
        if (current === controller) heldChips.push(chip)
      },
      onSent: (sent) => {
        if (current !== controller) return
        line.sent.push(sent)
        if (sent.read.kind === 'document' || sent.read.kind === 'cells') readThisTurn.add(sent.read.name)
      },
      showWays: (ways) => {
        if (current === controller) heldWays = ways
      },
      showProposal: (app, proposal, next) => {
        if (current !== controller) return
        nextId += 1
        heldProposals.push({
          id: `card-${nextId}`,
          app,
          title: proposal.title,
          count: proposal.count,
          checked: markRaw(proposal),
          state: 'open',
          reason: null,
          warning: null,
          undo: null,
          readFiles: [...readThisTurn],
          goesOn: next && wentOnBySelf < MOST_GOING_ON && !removesFile(proposal),
        })
      },
    })
    if (current !== controller) return
    addSpending(end)
    if (end.kind === 'answer') {
      line.text = end.text
      line.web = end.web
      line.ways = end.ranOutOfRounds ? [] : [...heldWays]
      line.offers = end.ranOutOfRounds ? [{ kind: 'goOn' }] : heldWays.map(({ name }) => ({ kind: 'choice', name }))
      line.strayFigure = refs.holdsStrayFigure(answerWritten(end.text, line.ways))
      history = end.turns
      lastContext = contextNow
      lastElement = elementNow
    } else if (!stoppedByPerson) {
      line.failure = resultLine(end, preset.name)
      line.retry = end.kind === 'key-refused' ? null : message
    }
  } catch (failure) {
    if (current === controller && !stoppedByPerson) {
      line.failure = words.result.failed(failure instanceof Error ? failure.message : String(failure))
      line.retry = message
    }
  } finally {
    clearTimeout(timeout)
    if (current === controller) {
      current = null
      status.value = 'ready'
      line.chips.push(...heldChips)
      line.proposals.push(...(stoppedByPerson ? heldProposals.map((proposal) => ({ ...proposal, goesOn: false })) : heldProposals))
      if (stoppedByPerson) stopped(line)
      keepChat()
      if (goOnWaiting && !stoppedByPerson && line.failure === null) goOn()
      else {
        goOnWaiting = false
        sendWaitingTask()
      }
    }
  }
}

/** Takes the person's yes for the rest of this chat, on the provider the card named, to read every app and send. */
export function allowThisChat(provider: ProviderId): void {
  allowedFor = provider
}

/**
 * Stops the message under way and sends nothing until the person does. A task waiting goes into the box when the box is
 * empty. What the message spent so far is lost to the count, as the provider reports it only at the end.
 */
export function stopChatMessage(): void {
  stoppedByPerson = true
  goOnWaiting = false
  if (taskWaiting !== null && chatDraft.value.trim() === '') chatDraft.value = taskWaiting
  taskWaiting = null
  current?.abort()
}

/** An answer the person stopped keeps what came of it, and goes when nothing did. */
function stopped(line: ChatLine): void {
  if (line.text === '' && line.chips.length === 0 && line.sent.length === 0 && line.proposals.length === 0) lines.splice(lines.indexOf(line), 1)
  else line.stopped = true
}

/**
 * Ends the session in memory and begins a new, empty one under a key of its own. What the ended session said stays kept in
 * this browser, with an answer still coming kept as one the person stopped.
 */
function startNewSession(): void {
  stoppedByPerson = true
  if (current !== null) {
    current.abort()
    current = null
    stopped(lines.at(-1)!)
    keepChat()
  }
  session = newSessionKey()
  status.value = 'ready'
  lines.splice(0)
  history = []
  lastContext = null
  lastElement = null
  chain = null
  allowedFor = null
  pseudonyms = newPseudonyms(PERSON_WORD)
  refs = chatRefs()
  forgetPromptFiles()
  outcomes.splice(0)
  wentOnBySelf = 0
  goOnWaiting = false
  taskWaiting = null
  Object.assign(spent, { dollars: 0, unknown: false, any: false })
}

/** Begins a new, empty session when the chat opened since the one in memory began, as every opening of a closed chat does. */
export function beginOpenedSession(): void {
  if (chatOpenings.value === openedAs) return
  openedAs = chatOpenings.value
  startNewSession()
}

/** Forgets every chat this browser keeps, and the one in memory with them. */
export function clearChat(): void {
  startNewSession()
  chatDraft.value = ''
  void forgetSavedChats()
}

export const chatLines = readonly(lines)
export const chatStatus = readonly(status)

/** What a chat starts with: files to read onto the prompt, the element it is about, and a task Kuna sends for the person. */
export interface ChatStart {
  readonly files?: readonly File[]
  readonly element?: AskedElement | null
  readonly task?: string | null
}

/**
 * Opens the chat with what `start` gives. New chat begins a new session in the open chat. A page joins the open chat, and
 * a closed one opens on a new session, as every opening does. The earlier sessions stay kept. The task goes through the
 * same yes as a typed message once a file is read, as only a ready file goes with a message, and not at all when every file was refused.
 */
export async function startChatWith({ files = [], element = null, task = null }: ChatStart, from: 'new-chat' | 'page'): Promise<void> {
  if (from === 'new-chat') {
    startNewSession()
    chatDraft.value = ''
    removeChatElement()
  }
  if (element === null) openChat()
  else openChatAbout(element)
  beginOpenedSession()
  if (files.length > 0) await attachFiles(files)
  if (task !== null && (files.length === 0 || chatPromptFiles.value.some((file) => file.state === 'ready'))) askChat(task)
}

/** An answer as the person sees it, with this chat's aliases back as what they stand for. Neither leaves the page. */
export function shownOnScreen(text: string): string {
  return pseudonyms.restored(text)
}

/** Kuna's own figure or cited law section behind a ref in an answer, or null for one no tool gave. */
export const shownRefs: ShownRefs = {
  figureOf: (ref) => refs.figureOf(ref),
  lawOf: (ref) => refs.lawOf(ref),
}

/** What the chat has spent so far, as "about $0.04", or null before it spent anything. It only ever informs, and nothing stops on it. */
export const chatSpent = computed(() => (spent.any ? costWords(spent.unknown ? null : spent.dollars) : null))
