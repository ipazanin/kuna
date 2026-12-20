import type { AppContribution } from '../../app/appContribution'
import type { CheckedProposal } from '../../app/assistantOperations'
import { stillNew } from '../../app/setUpLines'
import { pdfReadsOf } from '../domain/chatAttachments'
import type { ChatAttachment } from '../domain/chatAttachments'
import type { ChatElementAbout } from '../domain/chatElement'
import { placeAt } from './catalogue'
import type { Catalogue } from './catalogue'
import { labelLeaving, recordKeptHome } from './chatReads'
import type { ChatReads, ReadSent } from './chatReads'
import { CHAT_TOOLS, runChatTool } from './chatTools'
import type { ChatChip, ChatWay } from './chatTools'
import { SecretInRequest } from './egressGuard'
import type { ModelPort, ModelRequest, ModelTurn } from './modelPort'
import { runModelLoop } from './runModelLoop'
import type { LoopEnd } from './runModelLoop'

/**
 * The most rounds of lookups one message may take, and the hard ceiling on what a looping model can cost. Setting up an app takes about
 * 15 rounds when each call is its own round: its guide, the page of the make-file operation and of four more it uses, a read of the
 * accounts and categories that exist, a match of the rows, about four reads of an attached statement and the card itself. A refused
 * card adds a page and a second card. Calls made together share a round, so this leaves room.
 */
const MOST_ROUNDS = 20

/** The most web searches one message may run, each billed apart from the tokens its pages add. */
const MOST_SEARCHES = 3

/** What the model reads in place of a lookup once the rounds are used. */
const OUT_OF_ROUNDS = 'Lookup limit reached, so this was not run. Answer now from what you found: say what you found, what is left to look up, and say the person can tap Go on to go on. Call no tool.'

/**
 * An app the person uses that is still new: it has no file on this device, or its file has a set-up line left that only an empty file shows.
 * `starting` holds the keys of those lines, and `others` the keys of the other lines left, which tell facts about the books.
 */
export interface AppSetUp {
  readonly app: string
  readonly name: string
  readonly hasFile: boolean
  readonly starting: readonly string[]
  readonly others: readonly string[]
}

/** The app as the chat hears of it while it is new, or null once its file holds what the app keeps. */
export function appSetUpOf(app: Pick<AppContribution, 'id' | 'name' | 'firstRun' | 'setUpLines'>): AppSetUp | null {
  if (app.firstRun()) return { app: app.id, name: app.name, hasFile: false, starting: [], others: [] }
  const lines = app.setUpLines()
  if (!stillNew(lines)) return null
  const keysOf = (whileEmpty: boolean) => lines.filter((line) => (line.whileEmpty === true) === whileEmpty).map((line) => line.key)
  return { app: app.id, name: app.name, hasFile: true, starting: keysOf(true), others: keysOf(false) }
}

/** Where the person is, in names only: an app, a screen, a declared place such as a tab and an address, with today's date and the apps not set up yet. */
export interface ChatContext {
  readonly app: string | null
  readonly screen: string | null
  /** The tab or other declared place on the screen, or null when none matches. */
  readonly place: string | null
  /** The screen's address, or the declared place's when one matches. Never the rest of the query. */
  readonly path: string
  readonly today: string
  readonly setUp: readonly AppSetUp[]
}

function setUpText({ name, hasFile, starting, others }: AppSetUp): string {
  return hasFile ? ` ${name} is new. Set-up lines left: ${[...starting, ...others].join(', ')}.` : ` ${name} has no file on this device yet.`
}

/**
 * The line that tells the model where the person is. It holds names, the date and the keys of set-up lines, never a line's text, as one may
 * name payees. It goes at the start of a person's turn, never inside a tool loop.
 */
export function contextLine(context: ChatContext): string {
  const app = context.app === null ? 'Kuna' : context.app
  const screen = context.screen === null ? '' : `, on the screen ${context.screen}`
  const place = context.place === null ? '' : `, tab ${context.place}`
  return `<context>The person is in ${app}${screen}${place} (${context.path}). Today is ${context.today}.${context.setUp.map(setUpText).join('')}</context>`
}

/**
 * What the person tagged, in Kuna's words: a record or a build-up by a ref, a figure by its report and label, a place by
 * the address the catalogue declares. A record's label and a build-up's content stay out, so they reach the model only
 * through a read past the gate. While Anonymise is on, a record or a figure about an employee gets no ref and no label.
 */
function elementText(element: ChatElementAbout, catalogue: Catalogue, reads: ChatReads): string | null {
  switch (element.kind) {
    case 'record':
      return recordKeptHome(element.app, element.recordKind, element.id, reads)
        ? `a record of ${element.app} that stays on this device`
        : `the ${element.recordKind} ${reads.refs.recordRef({ app: element.app, kind: element.recordKind, id: element.id })} of ${element.app}, which get_record reads`
    case 'figure': {
      const label = labelLeaving(element.label, reads)
      const named = label === null ? 'a figure' : `the figure "${label}"`
      return `${named} of the report ${element.app}/report/${element.report}${element.period === null ? '' : ` for ${element.period}`}`
    }
    case 'place': {
      const [path = '', query = ''] = element.route.split('?')
      const place = placeAt(catalogue, path, Object.fromEntries(new URLSearchParams(query)))
      return place === null ? null : `the place ${place.title} (${place.address}) of ${element.app}`
    }
    default:
      return `the build-up ${reads.refs.buildUpRef(element)} of a figure of ${element.app}, which read_build_up reads`
  }
}

/** A count with its English noun, such as `1 read` or `3 reads`. */
function counted(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`
}

/** A file by its id and kind, with a PDF's pages and a file of cells' rows by sheet, each with the reads it takes, so the chat can plan its cards. Nothing of the file's own text. */
function fileText(file: ChatAttachment): string {
  const { reading } = file
  if (reading.kind === 'cells') {
    const counts = reading.sheets.map((sheet) => sheet.rows.length)
    const rows = counts.length === 1 ? counted(counts[0]!, 'row') : `${counts.length} sheets of ${counts.slice(0, -1).join(', ')} and ${counted(counts.at(-1)!, 'row')}`
    return `${file.id} (${file.kind}, ${rows}, about ${counted(reading.reads, 'read')}, which read_attachment hands as cells)`
  }
  return file.kind === 'pdf' ? `${file.id} (pdf, ${counted(file.pages, 'page')}, ${counted(pdfReadsOf(file.pages), 'read')})` : `${file.id} (${file.kind})`
}

/** What a chat says once a tag it named is removed and no file is attached. */
export const NOTHING_TAGGED = '<context>Nothing is tagged now.</context>'

/**
 * The line that names the tagged element and the files attached to this chat, by id and kind, never by a file's name.
 * Null when there are neither. The chat sends it only when it changed, so a ref it mints must stay the same for the same element.
 */
export function elementLine(element: ChatElementAbout | null, attachments: readonly ChatAttachment[], catalogue: Catalogue, reads: ChatReads): string | null {
  const text = element === null ? null : elementText(element, catalogue, reads)
  const tagged = text === null ? [] : [`Tagged element: ${text}.`]
  const files = attachments.length === 0 ? [] : [`Files attached to this chat: ${attachments.map(fileText).join(', ')}.`]
  const said = [...tagged, ...files]
  return said.length === 0 ? null : `<context>${said.join(' ')}</context>`
}

/** What a read really sent: the exact text of its tool result as it left in a request. */
export interface SentRead {
  readonly read: ReadSent
  readonly text: string
}

export interface ChatTurn {
  readonly model: ModelPort
  readonly catalogue: Catalogue
  readonly reads: ChatReads
  /** The turns so far in this chain of requests, which grows by each answered message, its photos and PDF pages left out once answered. */
  readonly history: readonly ModelTurn[]
  /** The context lines, each only when it differs from the one the model last read. */
  readonly context: string | null
  /** Every file attached to this chat, held in memory with it. Only `read_attachment` sends one: a photo or a PDF whole, any other file as cells. */
  readonly attachments: readonly ChatAttachment[]
  readonly message: string
  /** Whether the model may search the web through the provider. */
  readonly searchesWeb: boolean
  readonly signal: AbortSignal
  readonly onDelta: (text: string) => void
  /** A lookup started, so what the model wrote before it is not part of the answer. */
  readonly onLookup: () => void
  readonly showChip: (chip: ChatChip) => void
  readonly showProposal: (app: string, proposal: CheckedProposal, next: boolean) => void
  readonly showWays: (ways: readonly ChatWay[]) => void
  /** A read's result went out in a request. */
  readonly onSent: (sent: SentRead) => void
}

/**
 * Sends one message of a chat. Reading goes through the tools, whose gate asks the person, and each read that really left is
 * reported with its exact text. An amount the person typed counts as read, so the answer may quote it and work_out may use it.
 */
export function runChatTurn(turn: ChatTurn): Promise<LoopEnd> {
  turn.reads.refs.noteFiguresIn(turn.message)
  const parts = [...(turn.context === null ? [] : [{ kind: 'text' as const, text: turn.context }]), { kind: 'text' as const, text: turn.message }]
  const awaiting = new Map<string, ReadSent>()

  /** Takes the text from the request itself, after the loop masked it, so what the row shows is what the provider got. */
  const reportSent = (request: ModelRequest): void => {
    const last = request.turns.at(-1)
    if (last?.role !== 'tool-results') return
    for (const result of last.results) {
      const read = awaiting.get(result.callId)
      if (read === undefined) continue
      awaiting.delete(result.callId)
      turn.onSent({ read, text: result.text })
    }
  }

  const watched: ModelPort = {
    ...turn.model,
    send: async (request) => {
      try {
        return await turn.model.send(request)
      } catch (failure) {
        // The egress guard stopped this request before it left, so it sent nothing. Any other failure may have reached the provider.
        if (failure instanceof SecretInRequest) awaiting.clear()
        throw failure
      } finally {
        reportSent(request)
      }
    },
  }

  return runModelLoop({
    model: watched,
    system: [{ kind: 'text', text: turn.catalogue.system }],
    turns: [...turn.history, { role: 'user', parts }],
    tools: CHAT_TOOLS,
    runTool: async (call, cited) => {
      turn.onLookup()
      const answer = await runChatTool(
        {
          catalogue: turn.catalogue,
          reads: turn.reads,
          attachments: turn.attachments,
          readsPdf: turn.model.readsPdf,
          cited,
          showChip: turn.showChip,
          showProposal: turn.showProposal,
          showWays: turn.showWays,
        },
        call,
      )
      if (answer.read !== undefined) awaiting.set(call.id, answer.read)
      return { text: answer.text, parts: answer.parts ?? [], isError: answer.isError }
    },
    effort: 'low',
    signal: turn.signal,
    onDelta: turn.onDelta,
    rounds: MOST_ROUNDS,
    outOfRounds: OUT_OF_ROUNDS,
    searches: turn.searchesWeb ? MOST_SEARCHES : 0,
  })
}
