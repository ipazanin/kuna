import type { FindRecordsInput } from '../../application/chatReads'
import type { ProposeInput } from '../../application/chatProposals'
import type { ModelReply, ModelRequest, ToolCall, WebFound } from '../../application/modelPort'
import type { ModelTokens } from '../../domain/modelUsage'
import type { AssistantOperation } from '../../../app/assistantOperations'
import { operationInput } from '../../../app/assistantOperations'
import { language } from '../../../text/language'
import { en as chatEnglish, hr as chatCroatian } from '../../presentation/words'

/** What the person types for the fake model to list its ways and offer them as buttons, and the ways it offers with their sentences. */
export const WHICH_WAY = {
  en: {
    ask: 'Ask me which way',
    ways: [
      { name: 'Just this payment', says: 'Only this row gets the category.' },
      { name: 'Every payment to them', says: 'A rule gives it to each of their payments, past and coming.' },
    ],
  },
  hr: {
    ask: 'Pitaj me koji način',
    ways: [
      { name: 'Samo ovo plaćanje', says: 'Kategoriju dobiva samo ovaj redak.' },
      { name: 'Sva plaćanja njima', says: 'Jedno je pravilo daje svim njihovim plaćanjima, prošlima i budućima.' },
    ],
  },
}

const ANSWERS = {
  en: {
    cannot: "Kuna doesn't track crypto.",
    feature: 'You can ask for it on the issues page linked below.',
    other: 'Kuna keeps each app in a file of its own, and I can tell you how any of them works.',
    readFile: 'I read the first rows of the file.',
    noFile: 'Attach a file with the paperclip first.',
    foundSoFar: 'I read the pages I could in one go and there are more to read. Say go on and I will carry on.',
    whichWay: 'Which one?',
    picked: 'Fine, I will go that way.',
    searched: 'I searched the web and found two pages that answer it. Both are listed under this answer.',
    searches: ['example savings rates', 'example bank fees for a foreign card payment'],
    sources: [
      { url: 'https://rates.example.com/savings', title: 'Example savings rates this year' },
      { url: 'https://fees.example.org/cards/foreign-payments', title: 'What an example bank charges for a card payment abroad' },
    ],
  },
  hr: {
    cannot: 'Kuna ne prati kriptovalute.',
    feature: 'Možete to zatražiti na stranici s prijavama, poveznica je ispod.',
    other: 'Kuna svaku aplikaciju čuva u zasebnoj datoteci i mogu vam reći kako koja radi.',
    readFile: 'Pročitao sam prve retke datoteke.',
    noFile: 'Najprije priložite datoteku spajalicom.',
    foundSoFar: 'Pročitao sam stranice koje sam mogao odjednom, a ima ih još za pročitati. Recite nastavi i idem dalje.',
    whichWay: 'Koji odabirete?',
    picked: 'U redu, idem tim putem.',
    searched: 'Pretražio sam web i našao dvije stranice koje odgovaraju na pitanje. Obje su navedene ispod odgovora.',
    searches: ['primjer kamata na štednju', 'primjer naknade banke za plaćanje stranom karticom'],
    sources: [
      { url: 'https://rates.example.com/stednja', title: 'Primjer kamata na štednju ove godine' },
      { url: 'https://fees.example.org/kartice/placanje-u-inozemstvu', title: 'Što primjer banke naplaćuje za plaćanje karticom u inozemstvu' },
    ],
  },
}

/** What the person typed last, and the turn so far, for one app's part of the fake chat. */
export interface FakeChatTurn {
  readonly request: ModelRequest
  readonly tokens: ModelTokens
  readonly typed: string
  /** How many lookups have been answered since the person's last message. */
  readonly lookups: number
  /** Whether the answer should hold an amount Kuna did not send. */
  readonly invents: boolean
}

/** One app's part of the fake chat: its reply to what the person typed, or null when that is not about the app. */
export type FakeAppChat = (turn: FakeChatTurn) => ModelReply | null

const appChats: FakeAppChat[] = []

/** Lets an app's fake seed answer the fake chat's questions about the app, ahead of the replies every build gives. */
export function registerFakeChat(chat: FakeAppChat): void {
  appChats.push(chat)
}

/** What the tools have answered since the person's last message. */
export function answersSince(request: ModelRequest): readonly { readonly text: string; readonly isError: boolean }[] {
  const lastPerson = request.turns.map((turn) => turn.role).lastIndexOf('user')
  return request.turns.slice(lastPerson).flatMap((turn) => (turn.role === 'tool-results' ? turn.results : []))
}

/** The last thing the person typed, and how many lookups have been answered since. */
function whereTheTurnIs(request: ModelRequest): { readonly typed: string; readonly lookups: number } {
  const lastPerson = request.turns.map((turn) => turn.role).lastIndexOf('user')
  const person = request.turns[lastPerson]
  const lastPart = person?.role === 'user' ? person.parts.at(-1) : undefined
  const typed = lastPart?.kind === 'text' ? lastPart.text : ''
  return { typed, lookups: request.turns.slice(lastPerson).filter((turn) => turn.role === 'tool-results').length }
}

/** What each person's message said, oldest first, without the context lines Kuna put before it. */
function personMessages(request: ModelRequest): readonly string[] {
  return request.turns.flatMap((turn) => {
    if (turn.role !== 'user') return []
    const last = turn.parts.at(-1)
    return last?.kind === 'text' && !last.text.startsWith('<context>') ? [last.text] : []
  })
}

/**
 * How many times Kuna sent Go on for the job the person last asked for, counting the message now, when that is Go on and the job
 * fits `task`. Null otherwise, as a model lays out a job in its first answer and proposes the next card at each Go on.
 */
export function goOnsInto(request: ModelRequest, task: RegExp): number | null {
  const goOns = new Set([chatEnglish.chat.goOn, chatCroatian.chat.goOn])
  const said = personMessages(request)
  const asked = said.map((text) => !goOns.has(text)).lastIndexOf(true)
  if (asked === -1 || asked === said.length - 1 || !task.test(said[asked]!)) return null
  return said.length - 1 - asked
}

/** Whether the last line Kuna sent about where the person is names an app that is new, which a model sets up as a job of several cards. */
export function settingUp(request: ModelRequest): boolean {
  const places = JSON.stringify(request.turns).match(/<context>The person is in[^<]*<\/context>/g) ?? []
  return /is new\. |has no file on this device yet\./.test(places.at(-1) ?? '')
}

/** A find_records call's arguments, each at the tool's default unless `changes` sets it, as the tool's schema wants every key. */
export function findRecordsArgs(app: string, kind: string, changes: Partial<Omit<FindRecordsInput, 'app' | 'kind'>> = {}): FindRecordsInput {
  return { app, kind, query: null, from: null, to: null, refs: [], filters: [], sort: [], fields: [], only: null, limit: null, cursor: null, ...changes }
}

/** One step of a propose_changes call, its input built from the operation's example with `changes` set, as a model writes the input as a JSON string. */
export function proposedStep(operations: readonly AssistantOperation[], op: string, changes: Readonly<Record<string, unknown>>, as: string | null = null): ProposeInput['steps'][number] {
  return { op, input: JSON.stringify(operationInput(operations, op, changes)), as }
}

export function lookup(lookups: number, name: string, args: unknown, tokens: ModelTokens): ModelReply {
  const call: ToolCall = { id: `fake-call-${lookups}`, name, args }
  return { kind: 'tool-calls', calls: [call], raw: [call], tokens }
}

export function answered(request: ModelRequest, text: string, tokens: ModelTokens, web?: WebFound): ModelReply {
  for (const piece of text.match(/\S+\s*/g) ?? []) request.onDelta?.(piece)
  return { kind: 'answer', text, raw: [{ text }], tokens, ...(web === undefined ? {} : { web }) }
}

/** Reads the first rows of the sheet attached last, by the id its context line gives, and says so. */
function readFileReply(request: ModelRequest, tokens: ModelTokens, lookups: number, says: (typeof ANSWERS)['en']): ModelReply {
  const said = request.turns.flatMap((turn) => (turn.role === 'user' ? turn.parts.flatMap((part) => (part.kind === 'text' ? [part.text] : [])) : []))
  const attachment = said.flatMap((text) => [...text.matchAll(/\b(a\d+) \(sheet\b/g)].map((match) => match[1]!)).at(-1)
  if (attachment === undefined) return answered(request, says.noFile, tokens)
  if (lookups === 0) return lookup(lookups, 'read_attachment', { attachment, pages: null, sheet: null, rows: '1-3' }, tokens)
  return answered(request, says.readFile, tokens)
}

/**
 * The fake build's chat, which walks the tools as a real model would. Each app's fake seed answers what is about the app,
 * one asking to search the web answers with what it searched and the pages it cites, one asking which way offers its ways as buttons, one about something Kuna lacks says so and stops, one asking how to request a feature links the issues page, and anything
 * else gets a line.
 */
export function fakeChatReply(request: ModelRequest, tokens: ModelTokens, invents: boolean): ModelReply {
  const { typed, lookups } = whereTheTurnIs(request)
  for (const chat of appChats) {
    const reply = chat({ request, tokens, typed, lookups, invents })
    if (reply !== null) return reply
  }
  const says = ANSWERS[language === 'hr' ? 'hr' : 'en']
  const { ways } = WHICH_WAY[language === 'hr' ? 'hr' : 'en']
  if (/^read the file|^pročitaj datoteku/i.test(typed)) return readFileReply(request, tokens, lookups, says)
  if (/^look everything up|^potraži sve/i.test(typed)) {
    return answersSince(request).some((answer) => answer.isError) ? answered(request, says.foundSoFar, tokens) : lookup(lookups, 'kuna_docs', { path: 'spending' }, tokens)
  }
  if (Object.values(WHICH_WAY).some((spoken) => typed.toLowerCase().startsWith(spoken.ask.toLowerCase()))) {
    return lookups === 0 ? lookup(lookups, 'offer_choices', { ways }, tokens) : answered(request, says.whichWay, tokens)
  }
  if (/^search the web|^pretraži web/i.test(typed)) return answered(request, says.searched, tokens, { queries: says.searches, sources: says.sources })
  if (ways.some((way) => way.name === typed)) return answered(request, says.picked, tokens)
  if (/crypto|kripto/i.test(typed)) return answered(request, says.cannot, tokens)
  if (/feature|značajk/i.test(typed)) {
    if (lookups === 0) return lookup(lookups, 'show_screen', { route: 'issues', params: [] }, tokens)
    return answered(request, says.feature, tokens)
  }
  return answered(request, says.other, tokens)
}
