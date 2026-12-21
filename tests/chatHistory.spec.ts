// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { spendingReader } from '../src/apps/spending/assistant/spendingReader'
import type { Catalogue } from '../src/shared/ai/application/catalogue'
import type { AppProposer } from '../src/shared/app/assistantOperations'
import type { ModelPort, ModelReply, ModelTurn } from '../src/shared/ai/application/modelPort'
import { forgetSavedChats, saveChat, savedChats } from '../src/shared/ai/application/savedChat'
import type { SavedChat, SavedLine } from '../src/shared/ai/application/savedChat'
import { parseCivilDate } from '../src/shared/calendar/civilDate'
import { KUNA_CHAT } from '../src/shell/assistant/kunaChat'
import { CHAT_PERSONS, CHAT_READING } from './fixtures/chatBook'

const port = vi.hoisted(() => ({ current: null as ModelPort | null }))
vi.mock('../src/shared/ai/application/modelAccess', () => ({ modelPort: async () => port.current, keyKept: () => true }))
vi.mock('../src/shared/secrets/presentation/pageSecrets', async () => {
  const { ref } = await import('vue')
  return { useSecretsChanged: () => ref(0) }
})

const LAW_SECTION = 'investments/law/capital-gains#losses'
const CATALOGUE: Catalogue = {
  system: 'Be Kuna.',
  pages: new Map(),
  routes: new Map(),
  places: new Map(),
  placeParams: new Map(),
  readers: new Map([['spending', { name: 'Spending', reader: spendingReader(CHAT_READING) }]]),
  proposers: new Map(),
  persons: () => CHAT_PERSONS,
  lawPage: async (path) => (path === LAW_SECTION ? { text: '# Capital gains: Losses', citation: { path, file: 'Capital gains', heading: 'Losses', checked: parseCivilDate('2026-11-04')! } } : null),
}
const CONTEXT = { app: 'Spending', screen: 'Entries', path: '/spending', query: {}, element: null, today: '2026-11-07', setUp: [] }
const TOKENS = { input: 1, cacheRead: 0, cacheWrite: 0, output: 1 }
const DAY = 86_400_000
const NOTHING_SPENT = { dollars: 0, unknown: false, any: false }
const FIND = { app: 'spending', kind: 'transaction', query: null, from: null, to: null, refs: [], filters: [], sort: [], fields: [], only: null, limit: null, cursor: null }

/** The session an earlier visit kept. */
const EARLIER = 'chat-earlier'

/** The one chat this browser keeps, or null when it keeps none. */
async function keptChat(now = Date.now()): Promise<SavedChat | null> {
  const kept = await savedChats(now)
  expect(kept.length).toBeLessThanOrEqual(1)
  return kept[0]?.chat ?? null
}

/** A read of the rows and an answer naming the one person found, so the chat hands out an alias. */
const WHO_GOT_THE_RENT: readonly ModelReply[] = [
  { kind: 'tool-calls', calls: [{ id: 'a', name: 'find_records', args: FIND }], raw: [], tokens: TOKENS },
  { kind: 'answer', text: 'Person 1 got it.', raw: [], tokens: TOKENS },
]

function said(role: SavedLine['role'], text: string, fields: Partial<SavedLine> = {}): SavedLine {
  return { role, at: Date.now(), text, note: false, chips: [], strayFigure: false, failure: null, proposals: [], ...fields }
}

async function allowSpending(session: Awaited<ReturnType<typeof loadSession>>): Promise<void> {
  const { pickProvider } = await import('../src/shared/ai/application/assistSettings')
  pickProvider('anthropic')
  session.allowThisChat('anthropic')
}

function scripted(replies: readonly ModelReply[]): ModelPort & { readonly turns: (readonly ModelTurn[])[] } {
  let at = 0
  const turns: (readonly ModelTurn[])[] = []
  return {
    turns,
    model: { name: 'Fake', price: null },
    readsPdf: false,
    async send(request) {
      turns.push(request.turns)
      at += 1
      return replies[at - 1]!
    },
  }
}

const loadSession = async () => {
  vi.resetModules()
  const session = await import('../src/shared/ai/presentation/chatSession')
  const { openChat, closeChat } = await import('../src/shared/ai/presentation/chatDock')
  const { loadCatalogue } = await import('../src/shared/ai/presentation/chatKnowledge')
  const { attachFiles, chatPromptFiles } = await import('../src/shared/ai/presentation/chatPromptFiles')
  void loadCatalogue([], KUNA_CHAT)
  return { ...session, attachFiles, chatPromptFiles, openChat, closeChat }
}

async function settled(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 20))
}

beforeEach(async () => {
  localStorage.clear()
  const session = await loadSession()
  session.clearChat()
  // The clear forgets the kept chat without waiting. A forget on the same module waits behind it, so a test's own save never races it.
  await (await import('../src/shared/ai/application/savedChat')).forgetSavedChats()
})

describe('the chats kept in this browser', () => {
  it('keeps what was said with its alias map and written-out figures, and no tool result', async () => {
    const first = await loadSession()
    first.allowThisChat('anthropic')
    const { pickProvider } = await import('../src/shared/ai/application/assistSettings')
    pickProvider('anthropic')
    first.allowThisChat('anthropic')
    port.current = scripted([
      { kind: 'tool-calls', calls: [{ id: 'a', name: 'find_records', args: FIND }], raw: [], tokens: TOKENS },
      { kind: 'tool-calls', calls: [{ id: 'b', name: 'read_figures', args: { app: 'spending', report: 'month', period: '2026-10' } }], raw: [], tokens: TOKENS },
      { kind: 'answer', text: 'Person 1 got [f1]. The month spent [f4].', raw: [], tokens: TOKENS },
    ])
    await first.sendChatMessage('Who got the rent?', CONTEXT, async () => CATALOGUE)
    expect(first.shownOnScreen('Person 1')).toContain('Horvat')
    await settled()

    const saved = (await keptChat())!
    const stored = JSON.stringify(saved.lines)
    expect(stored).not.toMatch(/Horvat|HORVAT|Corner market|untrusted/)
    expect(stored).toContain('Person 1')
    expect(stored).toContain('-45.30 EUR')
    expect(stored).toContain('645.30 EUR')
    expect(stored).not.toMatch(/\[f\d+\]/)
    expect(saved.aliases!.persons.map(({ alias, name }) => ({ alias, name }))).toEqual([{ alias: 'Person 1', name: 'Ana Horvat' }])
    expect(JSON.stringify(saved.aliases)).not.toMatch(/Corner market|untrusted/)
  })

  it('writes a cited law section out as its file, heading and day, as the citation goes with the page', async () => {
    const first = await loadSession()
    port.current = scripted([
      { kind: 'tool-calls', calls: [{ id: 'a', name: 'kuna_docs', args: { path: LAW_SECTION } }], raw: [], tokens: TOKENS },
      { kind: 'answer', text: 'A loss counts against gains of the same year [law-1], not [law-7].', raw: [], tokens: TOKENS },
    ])
    await first.sendChatMessage('Can I offset a loss?', CONTEXT, async () => CATALOGUE)
    expect(first.shownRefs.lawOf('law-1')).toMatchObject({ file: 'Capital gains', heading: 'Losses' })
    await settled()

    const stored = (await keptChat())!.lines.at(-1)!.text
    expect(stored).toBe('A loss counts against gains of the same year (Capital gains: Losses, checked 4 Nov 2026), not [law-7].')
  })

  it('keeps the names of the files a card was made after reading', async () => {
    const tidy: AppProposer = {
      operations: [{ name: 'tidy', about: 'Tidies.', input: { type: 'object', properties: {}, required: [], additionalProperties: false }, refs: {}, creates: null, alone: false, example: {} }],
      readsBooks: false,
      check: async (title) => ({ title, count: 1, groups: [], outside: [], undoable: true, heldBack: null, held: {} }),
    }
    const first = await loadSession()
    const { pickProvider } = await import('../src/shared/ai/application/assistSettings')
    pickProvider('anthropic')
    first.allowThisChat('anthropic')
    const bytes = new TextEncoder().encode('date,amount\n2026-10-01,-12.00')
    const sheet = new File([bytes], 'October.csv', { type: 'text/csv' })
    Object.defineProperty(sheet, 'arrayBuffer', { value: async () => bytes.slice().buffer })
    await first.attachFiles([sheet])
    const [attached] = first.chatPromptFiles.value as readonly { readonly attachment: { readonly id: string } }[]
    port.current = scripted([
      { kind: 'tool-calls', calls: [{ id: 'r', name: 'read_attachment', args: { attachment: attached!.attachment.id, pages: null, sheet: null, rows: '1-2' } }], raw: [], tokens: TOKENS },
      {
        kind: 'tool-calls',
        calls: [{ id: 'p', name: 'propose_changes', args: { app: 'spending', title: 'Tidy up', steps: [{ op: 'tidy', input: '{}', as: null }], next: false } }],
        raw: [],
        tokens: TOKENS,
      },
      { kind: 'answer', text: 'Card shown.', raw: [], tokens: TOKENS },
    ])
    await first.sendChatMessage('Tidy after reading it', CONTEXT, async () => ({ ...CATALOGUE, proposers: new Map([['spending', tidy]]) }))
    await settled()
    expect((await keptChat())!.lines.flatMap((line) => line.proposals).map((card) => card.readFiles)).toEqual([['October.csv']])
  })

  it('keeps only the names of the files a message went with, never the files', async () => {
    const first = await loadSession()
    const { pickProvider } = await import('../src/shared/ai/application/assistSettings')
    pickProvider('anthropic')
    first.allowThisChat('anthropic')
    const bytes = new TextEncoder().encode('date,amount\n2026-10-01,-12.00')
    const sheet = new File([bytes], 'October.csv', { type: 'text/csv' })
    Object.defineProperty(sheet, 'arrayBuffer', { value: async () => bytes.slice().buffer })
    await first.attachFiles([sheet])
    port.current = scripted([{ kind: 'answer', text: 'Read.', raw: [], tokens: TOKENS }])
    await first.sendChatMessage('Import it', CONTEXT, async () => CATALOGUE)
    await settled()

    const stored = JSON.stringify(await keptChat())
    expect(stored).toContain('"attachments":["October.csv"]')
    expect(stored).not.toContain('2026-10-01')
  })

  it('is written by the time chatKept resolves, so a reload right after keeps it', async () => {
    const session = await loadSession()
    const { storedChats } = await import('../src/shared/ai/infrastructure/chatHistory')
    port.current = scripted([{ kind: 'answer', text: 'Kept', raw: [], tokens: TOKENS }])
    await session.sendChatMessage('Keep this', CONTEXT, async () => CATALOGUE)

    await session.chatKept()

    expect(JSON.stringify(await storedChats())).toContain('Keep this')
  })

  it('marks an answer the person stopped in what it keeps', async () => {
    const first = await loadSession()
    const writing: ModelPort = {
      model: { name: 'Fake', price: null },
      readsPdf: false,
      send: (request) =>
        new Promise((_resolve, reject) => {
          request.onDelta?.('Half an ans')
          request.signal?.addEventListener('abort', () => reject(new Error('stopped')))
        }),
    }
    port.current = writing
    const sending = first.sendChatMessage('Tell me everything', CONTEXT, async () => CATALOGUE)
    await settled()
    first.stopChatMessage()
    await sending
    await first.chatKept()
    expect((await keptChat())!.lines.map(({ text, stopped }) => ({ text, stopped }))).toEqual([
      { text: 'Tell me everything', stopped: undefined },
      { text: 'Half an ans', stopped: true },
    ])
  })

  it('brings back an answer stopped before it wrote anything as stopped, and the model never hears the question it stopped', async () => {
    await saveChat(EARLIER, {
      lines: [said('user', 'Tell me everything'), said('assistant', '', { stopped: true }), said('user', 'Who got the rent?'), said('assistant', 'Ana got it.')],
      spent: NOTHING_SPENT,
    })
    const session = await loadSession()
    await allowSpending(session)

    await session.continueEarlierChat(EARLIER)

    expect(session.chatLines.map(({ role, text, stopped }) => ({ role, text, stopped }))).toEqual([
      { role: 'user', text: 'Tell me everything', stopped: false },
      { role: 'assistant', text: '', stopped: true },
      { role: 'user', text: 'Who got the rent?', stopped: false },
      { role: 'assistant', text: 'Ana got it.', stopped: false },
    ])
    const model = scripted([{ kind: 'answer', text: 'Done', raw: [], tokens: TOKENS }])
    port.current = model
    await session.sendChatMessage('Thanks', CONTEXT, async () => CATALOGUE)
    expect(JSON.stringify(model.turns[0])).not.toContain('Tell me everything')
  })

  it('marks a message Kuna sent for the person, from a button or as Go on, in what it keeps', async () => {
    const first = await loadSession()
    port.current = scripted([
      { kind: 'answer', text: 'Sorted.', raw: [], tokens: TOKENS },
      { kind: 'answer', text: 'Typed.', raw: [], tokens: TOKENS },
    ])
    await first.sendChatMessage('Suggest categories', CONTEXT, async () => CATALOGUE, 'task')
    await first.sendChatMessage('Thanks', CONTEXT, async () => CATALOGUE)
    await first.chatKept()
    expect((await keptChat())!.lines.filter((line) => line.role === 'user').map(({ text, byKuna }) => ({ text, byKuna }))).toEqual([
      { text: 'Suggest categories', byKuna: true },
      { text: 'Thanks', byKuna: undefined },
    ])
  })

  it('goes after 30 days', async () => {
    const first = await loadSession()
    port.current = scripted([{ kind: 'answer', text: 'One', raw: [], tokens: TOKENS }])
    await first.sendChatMessage('First', CONTEXT, async () => CATALOGUE)
    await settled()
    expect(await keptChat(Date.now() + 29 * DAY)).not.toBeNull()
    expect(await keptChat(Date.now() + 31 * DAY)).toBeNull()
    expect(await keptChat()).toBeNull()
  })

  it('lets each line go 30 days after it was written, on save and on read', async () => {
    const now = Date.parse('2026-11-07T09:00:00.000Z')
    const line = (text: string, daysAgo: number): SavedLine => ({ role: 'user', at: now - daysAgo * DAY, text, note: false, chips: [], strayFigure: false, failure: null, proposals: [] })

    await saveChat(EARLIER, { lines: [line('Old', 31), line('New', 1)], spent: NOTHING_SPENT }, now)
    expect((await keptChat(now))!.lines.map((kept) => kept.text)).toEqual(['New'])
    expect((await keptChat(now + 10 * DAY))!.lines.map((kept) => kept.text)).toEqual(['New'])

    expect(await keptChat(now + 30 * DAY)).toBeNull()
    expect(await keptChat(now)).toBeNull()

    await saveChat(EARLIER, { lines: [line('New', 1)], spent: NOTHING_SPENT }, now)
    await saveChat(EARLIER, { lines: [line('Old', 31)], spent: NOTHING_SPENT }, now)
    expect(await keptChat(now)).toBeNull()
  })

  it.each([
    ['the person signs out of Google', (google: typeof import('../src/shared/google/googleAuth')) => google.signOutOfGoogle()],
    ['Kuna forgets Google as the last file on Drive moves into this browser', (google: typeof import('../src/shared/google/googleAuth')) => google.forgetGoogleSignIn()],
  ])('is cleared with its alias list when %s', async (_, forget) => {
    const session = await loadSession()
    const { forgetChatWithGoogle } = await import('../src/shell/assistant/forgetChatWithGoogle')
    forgetChatWithGoogle()
    await allowSpending(session)
    port.current = scripted([
      { kind: 'tool-calls', calls: [{ id: 'a', name: 'find_records', args: FIND }], raw: [], tokens: TOKENS },
      { kind: 'answer', text: 'Person 1 got it.', raw: [], tokens: TOKENS },
    ])
    await session.sendChatMessage('Who got the rent?', CONTEXT, async () => CATALOGUE)
    await session.chatKept()
    expect(await keptChat()).not.toBeNull()
    expect(session.shownOnScreen('Person 1')).toContain('Horvat')

    await forget(await import('../src/shared/google/googleAuth'))
    await settled()

    expect(session.chatLines).toHaveLength(0)
    expect(session.shownOnScreen('Person 1')).toBe('Person 1')
    expect(await keptChat()).toBeNull()
  })

  it('keeps a Clear made while a save is still on its way, so a cleared chat never comes back', async () => {
    const now = Date.now()
    const line: SavedLine = { role: 'user', at: now, text: 'Kept too late', note: false, chips: [], strayFigure: false, failure: null, proposals: [] }
    const saving = saveChat(EARLIER, { lines: [line], spent: NOTHING_SPENT }, now)
    const clearing = forgetSavedChats()
    expect(await keptChat(now)).toBeNull()
    await Promise.all([saving, clearing])
    expect(await keptChat(now)).toBeNull()
  })

  it('goes with Clear, every session with it, and the alias map of the one on screen', async () => {
    await saveChat(EARLIER, { lines: [said('user', 'Who got the rent?'), said('assistant', 'Person 2 got it.')], spent: NOTHING_SPENT })
    const first = await loadSession()
    await allowSpending(first)
    port.current = scripted(WHO_GOT_THE_RENT)
    await first.sendChatMessage('Who got the rent?', CONTEXT, async () => CATALOGUE)
    await first.chatKept()
    expect(await savedChats()).toHaveLength(2)
    expect(first.shownOnScreen('Person 1')).toContain('Horvat')

    first.clearChat()
    await settled()

    const { storedChats } = await import('../src/shared/ai/infrastructure/chatHistory')
    expect(await storedChats()).toEqual([])
    expect(first.chatLines).toEqual([])
    expect(first.shownOnScreen('Person 1')).toBe('Person 1')
  })

  it('keeps the earlier session with its alias map on New chat, and starts an empty one with a fresh map', async () => {
    const session = await loadSession()
    await allowSpending(session)
    port.current = scripted(WHO_GOT_THE_RENT)
    await session.sendChatMessage('Who got the rent?', CONTEXT, async () => CATALOGUE)
    expect(session.shownOnScreen('Person 1')).toContain('Horvat')

    await session.startChatWith({}, 'new-chat')
    port.current = scripted([{ kind: 'answer', text: 'One', raw: [], tokens: TOKENS }])
    await session.sendChatMessage('First', CONTEXT, async () => CATALOGUE)
    await session.chatKept()

    expect(session.chatLines.map((line) => line.text)).toEqual(['First', 'One'])
    expect(session.shownOnScreen('Person 1')).toBe('Person 1')
    const kept = await savedChats()
    expect(kept.map(({ chat }) => chat.lines[0]!.text).sort()).toEqual(['First', 'Who got the rent?'])
    expect(kept.find(({ chat }) => chat.lines[0]!.text === 'Who got the rent?')?.chat.aliases?.persons.map(({ alias }) => alias)).toEqual(['Person 1'])
  })

  it('keeps each session the chat opened on apart, and an opening with nothing said keeps nothing', async () => {
    const session = await loadSession()
    port.current = scripted([
      { kind: 'answer', text: 'One', raw: [], tokens: TOKENS },
      { kind: 'answer', text: 'Two', raw: [], tokens: TOKENS },
    ])
    session.openChat()
    session.beginOpenedSession()
    await session.sendChatMessage('First', CONTEXT, async () => CATALOGUE)
    session.closeChat()
    for (let opening = 0; opening < 3; opening += 1) {
      session.openChat()
      session.beginOpenedSession()
      session.closeChat()
    }
    session.openChat()
    session.beginOpenedSession()
    expect(session.chatLines).toEqual([])
    await session.sendChatMessage('Second', CONTEXT, async () => CATALOGUE)
    await session.chatKept()

    expect((await savedChats()).map(({ chat }) => chat.lines.map((line) => line.text)).sort()).toEqual([
      ['First', 'One'],
      ['Second', 'Two'],
    ])
  })

  it('keeps an answer still coming when the chat opens anew, as one the person stopped', async () => {
    const session = await loadSession()
    port.current = {
      model: { name: 'Fake', price: null },
      readsPdf: false,
      send: (request) =>
        new Promise((_resolve, reject) => {
          request.onDelta?.('Half an ans')
          request.signal?.addEventListener('abort', () => reject(new Error('stopped')))
        }),
    }
    session.openChat()
    session.beginOpenedSession()
    const sending = session.sendChatMessage('Tell me everything', CONTEXT, async () => CATALOGUE)
    await settled()
    session.closeChat()
    session.openChat()
    session.beginOpenedSession()
    await sending
    await session.chatKept()

    expect(session.chatLines).toEqual([])
    expect(session.chatStatus.value).toBe('ready')
    expect((await keptChat())!.lines.map(({ text, stopped }) => ({ text, stopped }))).toEqual([
      { text: 'Tell me everything', stopped: undefined },
      { text: 'Half an ans', stopped: true },
    ])
  })

  it("starts a page's chat on a new session beside yesterday's, which stays kept", async () => {
    await saveChat(EARLIER, { lines: [said('user', 'Who got the rent?', { at: Date.now() - DAY }), said('assistant', 'Person 2 got it.', { at: Date.now() - DAY })], spent: NOTHING_SPENT })
    const session = await loadSession()
    const statement = new File(['date,amount\n2026-10-01,-12.00'], 'october.csv', { type: 'text/csv' })

    await session.startChatWith({ files: [statement] }, 'page')

    expect(session.chatLines).toEqual([])
    expect(session.chatPromptFiles.value.map((file) => file.name)).toEqual(['october.csv'])
    await settled()
    expect((await keptChat())!.lines.map((line) => line.text)).toEqual(['Who got the rent?', 'Person 2 got it.'])
  })
})

describe('an earlier chat carried on', () => {
  const YESTERDAY = Date.now() - DAY
  const ANA_SECOND = {
    identifiers: [],
    persons: [
      { number: 1, alias: 'Person 1', name: 'Eva Novak', spellings: ['Eva Novak'] },
      { number: 2, alias: 'Person 2', name: 'Ana Horvat', spellings: ['Ana Horvat'] },
    ],
  }

  it('lists the kept chats but the one on screen, newest first, each by its first question cut short', async () => {
    const longQuestion = `${'How much did the household spend on groceries '.repeat(4)}in total?`
    await saveChat('chat-old', { lines: [said('user', 'Oldest question', { at: YESTERDAY - DAY }), said('assistant', 'Old.', { at: YESTERDAY - DAY })], spent: NOTHING_SPENT })
    await saveChat('chat-new', {
      lines: [said('user', longQuestion, { at: YESTERDAY }), said('assistant', 'Answer.', { at: YESTERDAY }), said('user', 'Second question', { at: YESTERDAY })],
      spent: NOTHING_SPENT,
    })
    await saveChat('chat-silent', { lines: [said('assistant', 'A note only.', { note: true })], spent: NOTHING_SPENT })
    const session = await loadSession()
    port.current = scripted([{ kind: 'answer', text: 'Now.', raw: [], tokens: TOKENS }])
    await session.sendChatMessage('On screen now', CONTEXT, async () => CATALOGUE)
    await session.chatKept()

    const listed = await session.earlierChats()

    expect(listed.map(({ session: key }) => key)).toEqual(['chat-new', 'chat-old'])
    expect(listed[0]!.firstQuestion.length).toBeLessThanOrEqual(80)
    expect(listed[0]!.firstQuestion.endsWith('…')).toBe(true)
    expect(listed[1]!.firstQuestion).toBe('Oldest question')
  })

  it('brings back the lines and the alias map, ends its open cards and tells the model once that its cards and refs are gone', async () => {
    const card = (id: string, state: 'open' | 'done') => ({ id, app: 'company', title: 'Add a category', count: 1, state })
    const answer = said('assistant', 'Person 2 got -45.30 EUR.', { proposals: [card('a', 'open'), card('b', 'done')] })
    await saveChat(EARLIER, { lines: [said('user', 'Who got the rent?'), answer], spent: { dollars: 0.04, unknown: false, any: true }, aliases: ANA_SECOND })
    const session = await loadSession()
    await allowSpending(session)

    await session.continueEarlierChat(EARLIER)

    expect(session.chatLines.map((line) => line.text)).toEqual(['Who got the rent?', 'Person 2 got -45.30 EUR.'])
    expect(session.chatLines.map((line) => line.ways)).toEqual([[], []])
    expect(session.chatLines.flatMap((line) => line.proposals).map(({ state, checked }) => ({ state, checked }))).toEqual([
      { state: 'ended', checked: null },
      { state: 'undo-ended', checked: null },
    ])
    expect(session.shownOnScreen('Person 2')).toBe('Ana Horvat')
    expect(session.chatSpent.value).not.toBeNull()
    const model = scripted([
      { kind: 'answer', text: 'Two', raw: [], tokens: TOKENS },
      { kind: 'answer', text: 'Three', raw: [], tokens: TOKENS },
    ])
    port.current = model
    await session.sendChatMessage('Who was that?', CONTEXT, async () => CATALOGUE)
    await session.sendChatMessage('And now?', CONTEXT, async () => CATALOGUE)
    const [user, earlierAnswer, asked] = model.turns[0]!
    expect(user).toEqual({ role: 'user', parts: [{ kind: 'text', text: 'Who got the rent?' }] })
    expect(earlierAnswer).toEqual({ role: 'earlier-answer', text: 'Person 2 got -45.30 EUR.' })
    expect(JSON.stringify(asked)).toContain('opened this chat again')
    expect(JSON.stringify(model.turns[1]!.at(-1))).not.toContain('opened this chat again')
  })

  it('keeps the ways an answer listed with their figures written out, shows them again without buttons, and the model hears them with the answer', async () => {
    const first = await loadSession()
    await allowSpending(first)
    const ways = [
      { name: 'Just this payment', says: 'Only this row of [f1] gets the category.' },
      { name: 'Every payment to Person 1', says: 'A rule files each of their payments.' },
    ]
    port.current = scripted([
      { kind: 'tool-calls', calls: [{ id: 'a', name: 'find_records', args: FIND }], raw: [], tokens: TOKENS },
      { kind: 'tool-calls', calls: [{ id: 'b', name: 'offer_choices', args: { ways } }], raw: [], tokens: TOKENS },
      { kind: 'answer', text: 'Which one?', raw: [], tokens: TOKENS },
    ])
    await first.sendChatMessage('File the rent', CONTEXT, async () => CATALOGUE)
    await first.chatKept()
    const keptWays = [{ ...ways[0]!, says: 'Only this row of -45.30 EUR gets the category.' }, ways[1]!]
    expect((await keptChat())!.lines.map((line) => line.ways)).toEqual([undefined, keptWays])

    const session = await loadSession()
    await session.continueEarlierChat((await savedChats())[0]!.session)
    expect(session.chatLines.at(-1)!).toMatchObject({ text: 'Which one?', ways: keptWays, offers: [] })
    const model = scripted([{ kind: 'answer', text: 'Fine.', raw: [], tokens: TOKENS }])
    port.current = model
    await session.sendChatMessage('Just this payment', CONTEXT, async () => CATALOGUE)
    expect(model.turns[0]![1]).toEqual({
      role: 'earlier-answer',
      text: 'Which one?\n\n- **Just this payment**: Only this row of -45.30 EUR gets the category.\n- **Every payment to Person 1**: A rule files each of their payments.',
    })
  })

  it('goes on under its own key, so the chat is kept once and the one left on screen stays kept', async () => {
    await saveChat(EARLIER, { lines: [said('user', 'Earlier question', { at: YESTERDAY }), said('assistant', 'Earlier answer.', { at: YESTERDAY })], spent: NOTHING_SPENT })
    const session = await loadSession()
    port.current = scripted([
      { kind: 'answer', text: 'On screen answer.', raw: [], tokens: TOKENS },
      { kind: 'answer', text: 'Carried on.', raw: [], tokens: TOKENS },
    ])
    await session.sendChatMessage('On screen question', CONTEXT, async () => CATALOGUE)

    await session.continueEarlierChat(EARLIER)
    await session.sendChatMessage('Carry on', CONTEXT, async () => CATALOGUE)
    await session.chatKept()

    const kept = await savedChats()
    expect(kept).toHaveLength(2)
    expect(kept.find(({ session: key }) => key === EARLIER)!.chat.lines.map((line) => line.text)).toEqual(['Earlier question', 'Earlier answer.', 'Carry on', 'Carried on.'])
    expect(kept.find(({ session: key }) => key !== EARLIER)!.chat.lines.map((line) => line.text)).toEqual(['On screen question', 'On screen answer.'])
    expect((await session.earlierChats()).map(({ firstQuestion }) => firstQuestion)).toEqual(['On screen question'])
  })

  it('numbers record refs on from the ones the earlier chat handed out', async () => {
    const first = await loadSession()
    await allowSpending(first)
    const before = scripted([
      { kind: 'tool-calls', calls: [{ id: 'a', name: 'find_records', args: FIND }], raw: [], tokens: TOKENS },
      { kind: 'answer', text: 'Read.', raw: [], tokens: TOKENS },
    ])
    port.current = before
    await first.sendChatMessage('Find the rows', CONTEXT, async () => CATALOGUE)
    await first.chatKept()
    const [{ session: key }] = await savedChats()
    const second = await loadSession()
    await allowSpending(second)
    await second.continueEarlierChat(key!)
    const after = scripted([
      { kind: 'tool-calls', calls: [{ id: 'b', name: 'find_records', args: FIND }], raw: [], tokens: TOKENS },
      { kind: 'answer', text: 'Read again.', raw: [], tokens: TOKENS },
    ])
    port.current = after
    await second.sendChatMessage('Find them again', CONTEXT, async () => CATALOGUE)

    const refsIn = (model: typeof before) => new Set(JSON.stringify(model.turns[1]!.at(-1)).match(/transaction-\d+/g))
    const old = refsIn(before)
    const fresh = refsIn(after)
    expect(old.size).toBeGreaterThan(0)
    expect([...fresh].filter((ref) => old.has(ref))).toEqual([])
  })

  it('does nothing for a chat this browser no longer keeps', async () => {
    const session = await loadSession()
    port.current = scripted([{ kind: 'answer', text: 'Here.', raw: [], tokens: TOKENS }])
    await session.sendChatMessage('Stay here', CONTEXT, async () => CATALOGUE)

    await session.continueEarlierChat('chat-gone')

    expect(session.chatLines.map((line) => line.text)).toEqual(['Stay here', 'Here.'])
  })

  it('keeps an answer still coming in the chat it leaves, as one the person stopped', async () => {
    await saveChat(EARLIER, { lines: [said('user', 'Earlier question', { at: YESTERDAY }), said('assistant', 'Earlier answer.', { at: YESTERDAY })], spent: NOTHING_SPENT })
    const session = await loadSession()
    port.current = {
      model: { name: 'Fake', price: null },
      readsPdf: false,
      send: (request) =>
        new Promise((_resolve, reject) => {
          request.onDelta?.('Half an ans')
          request.signal?.addEventListener('abort', () => reject(new Error('stopped')))
        }),
    }
    const sending = session.sendChatMessage('Tell me everything', CONTEXT, async () => CATALOGUE)
    await settled()

    await session.continueEarlierChat(EARLIER)
    await sending
    await session.chatKept()

    expect(session.chatLines.map((line) => line.text)).toEqual(['Earlier question', 'Earlier answer.'])
    const left = (await savedChats()).find(({ session: key }) => key !== EARLIER)!
    expect(left.chat.lines.map(({ text, stopped }) => ({ text, stopped }))).toEqual([
      { text: 'Tell me everything', stopped: undefined },
      { text: 'Half an ans', stopped: true },
    ])
  })
})
