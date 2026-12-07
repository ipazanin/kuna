import { describe, expect, it } from 'vitest'

import { ModelRequestFailed } from '../src/shared/ai/application/modelPort'
import type { ModelPort, ModelReply, ModelRequest, ModelTool, ModelTurn, ToolCall, ToolResult, WholePart } from '../src/shared/ai/application/modelPort'
import { WHOLE_PART_SENT, runModelLoop } from '../src/shared/ai/application/runModelLoop'
import type { LoopEnd, ModelLoop } from '../src/shared/ai/application/runModelLoop'
import type { AiPart } from '../src/shared/ai/domain/aiPart'

const TOKENS = { input: 1000, cacheRead: 0, cacheWrite: 0, output: 200 }
const SONNET = { name: 'Sonnet 5.5', price: { inputPerMillion: 2, cacheReadPerMillion: 0.1, cacheWritePerMillion: 2.5, outputPerMillion: 10, perSearch: 0.01 } }
const ROUNDS = 6

const LOOKUP: ModelTool = {
  name: 'lookup',
  title: 'Look up',
  readOnly: true,
  strict: false,
  description: 'Looks one thing up.',
  input: { type: 'object', additionalProperties: false, required: ['id'], properties: { id: { type: 'string' } } },
}

async function lookup(call: ToolCall): Promise<ToolResult> {
  const { id } = call.args as { id: string }
  return id === 'missing' ? { text: 'Nothing is called missing.', parts: [], isError: true } : { text: `Rule ${id}, paid to HR1210010051863000160.`, parts: [], isError: false }
}

/** A model that answers each request with the next reply, noting what it was sent. */
function modelOf(replies: readonly ModelReply[]): ModelPort & { readonly sent: ModelRequest[] } {
  const sent: ModelRequest[] = []
  return {
    sent,
    readsPdf: true,
    model: SONNET,
    async send(request) {
      sent.push(structuredClone({ ...request, signal: undefined }))
      const reply = replies[sent.length - 1]
      if (reply === undefined) throw new Error('the model was asked once too often')
      return reply
    },
  }
}

function loopOver(model: ModelPort, parts: readonly AiPart[], change: Partial<ModelLoop> = {}): Promise<LoopEnd> {
  return runModelLoop({
    model,
    system: [{ kind: 'text', text: 'Label the row. The owner OIB is 12345678903.' }],
    turns: [{ role: 'user', parts }],
    tools: [LOOKUP],
    runTool: lookup,
    effort: 'low',
    rounds: ROUNDS,
    outOfRounds: 'No more lookups.',
    searches: 0,
    ...change,
  })
}

const answer = (text: string): ModelReply => ({ kind: 'answer', text, raw: null, tokens: TOKENS })
const ROW: AiPart = { kind: 'text', text: 'GITHUB INC, card, from HR12 1001 0051 8630 0016 0, OIB 98765432106' }

describe('a run of the model loop', () => {
  it('masks every text part and the system prompt, and leaves a PDF part as it is', async () => {
    const pdf: AiPart = { kind: 'pdf', base64: 'JVBERi0xLjQK', name: 'offer.pdf' }
    const model = modelOf([answer('software')])

    expect(await loopOver(model, [pdf, ROW])).toMatchObject({ kind: 'answer', text: 'software' })
    const [request] = model.sent
    expect(request!.turns).toEqual([{ role: 'user', parts: [pdf, { kind: 'text', text: 'GITHUB INC, card, from HR•• ••••0160, OIB [OIB]' }] }])
    expect(request!.system).toEqual([{ kind: 'text', text: 'Label the row. The owner OIB is [OIB].' }])
    expect(request!.effort).toBe('low')
  })

  it('gives the usage of every request with its cost at the list price', async () => {
    expect(await loopOver(modelOf([answer('software')]), [ROW])).toMatchObject({ usage: { model: 'Sonnet 5.5', inputTokens: 1000, outputTokens: 200, dollars: 0.004 } })
  })

  it('turns a refusal and a cut-off into their own ends', async () => {
    expect(await loopOver(modelOf([{ kind: 'refused', reason: 'Not this one.', tokens: TOKENS }]), [ROW])).toMatchObject({ kind: 'refused', reason: 'Not this one.' })
    expect(await loopOver(modelOf([{ kind: 'cut-off', tokens: TOKENS }]), [ROW])).toMatchObject({ kind: 'cut-off' })
  })

  it('turns a provider error into a failure with its message', async () => {
    const model: ModelPort = { ...modelOf([]), send: () => Promise.reject(new ModelRequestFailed(529, 'Overloaded')) }
    expect(await loopOver(model, [ROW])).toEqual({ kind: 'failed', reason: 'Overloaded', usage: null })
  })

  it('ends on the credit or the key when the provider says one of them is why', async () => {
    const failingWith = (failure: ModelRequestFailed): ModelPort => ({ ...modelOf([]), send: () => Promise.reject(failure) })
    expect(await loopOver(failingWith(new ModelRequestFailed(402, 'Billing.', undefined, 'out-of-credit')), [ROW])).toMatchObject({ kind: 'out-of-credit' })
    expect(await loopOver(failingWith(new ModelRequestFailed(401, 'Bad key.', undefined, 'key-refused')), [ROW])).toMatchObject({ kind: 'key-refused' })
  })

  it('hands back the turns a chat keeps, ending with the whole assistant turn, and passes the pieces of the text along', async () => {
    const seen: unknown[] = []
    const model: ModelPort = {
      readsPdf: true,
      model: SONNET,
      async send(request) {
        seen.push(request.onDelta)
        return { kind: 'answer', text: 'Plain words.', raw: [{ type: 'text', text: 'Plain words.' }], tokens: TOKENS }
      },
    }
    const onDelta = (): void => undefined
    const end = await loopOver(model, [{ kind: 'text', text: 'Account HR1210010051863000160?' }], {
      system: [],
      tools: [],
      onDelta,
      rounds: 1,
    })
    expect(seen).toEqual([onDelta])
    expect(end).toMatchObject({ kind: 'answer', text: 'Plain words.' })
    expect(end.kind === 'answer' && end.turns).toEqual([
      { role: 'user', parts: [{ kind: 'text', text: 'Account HR•• ••••0160?' }] },
      { role: 'assistant', calls: [], raw: [{ type: 'text', text: 'Plain words.' }] },
    ])
  })

  it('passes its signal to the model on each request', async () => {
    const seen: (AbortSignal | undefined)[] = []
    const model: ModelPort = {
      readsPdf: true,
      model: SONNET,
      async send(request) {
        seen.push(request.signal)
        return answer('software')
      },
    }
    const { signal } = new AbortController()
    await loopOver(model, [ROW], { signal })
    expect(seen).toEqual([signal])
  })

  it('counts the tokens a failure spent, with those of the requests before it', async () => {
    const model: ModelPort = {
      readsPdf: true,
      model: SONNET,
      async send() {
        throw new ModelRequestFailed(200, 'It stopped for a reason Kuna does not know.', { input: 500, cacheRead: 0, cacheWrite: 0, output: 100 })
      },
    }
    expect(await loopOver(model, [ROW])).toMatchObject({ kind: 'failed', usage: { inputTokens: 500, outputTokens: 100 } })
  })

  it('prices each kind of token at its own rate, and gives no price for a model with none', async () => {
    const tokens = { input: 1000, cacheRead: 10_000, cacheWrite: 2000, output: 500 }
    const answered: ModelReply = { kind: 'answer', text: 'software', raw: null, tokens }
    // 1,000 at $2, 10,000 at $0.10, 2,000 at $2.50 and 500 at $10 per million.
    expect(await loopOver(modelOf([answered]), [ROW])).toMatchObject({ usage: { dollars: (2000 + 1000 + 5000 + 5000) / 1_000_000 } })
    const unpriced = { ...modelOf([answered]), model: { name: 'made-up-model', price: null } }
    expect(await loopOver(unpriced, [ROW])).toMatchObject({ usage: { model: 'made-up-model', inputTokens: 1000, dollars: null } })
  })
})

describe('the tool rounds of a loop', () => {
  const calls = (...ids: string[]): ModelReply => ({
    kind: 'tool-calls',
    calls: ids.map((id, index) => ({ id: `call-${index}`, name: 'lookup', args: { id } })),
    raw: { made: 'by the adapter' },
    tokens: TOKENS,
  })

  it("sends the results of one turn back in one message, masked, after the model's own turn", async () => {
    const model = modelOf([calls('hr.vat.rates', 'missing'), answer('software')])

    expect(await loopOver(model, [ROW])).toMatchObject({ kind: 'answer', usage: { inputTokens: 2000, outputTokens: 400 } })
    expect(model.sent[0]!.tools).toEqual([LOOKUP])
    expect(model.sent[1]!.turns.slice(1)).toEqual([
      { role: 'assistant', calls: [expect.objectContaining({ id: 'call-0' }), expect.objectContaining({ id: 'call-1' })], raw: { made: 'by the adapter' } },
      {
        role: 'tool-results',
        results: [
          { callId: 'call-0', text: 'Rule hr.vat.rates, paid to HR•• ••••0160.', parts: [], isError: false },
          { callId: 'call-1', text: 'Nothing is called missing.', parts: [], isError: true },
        ],
      },
    ])
  })

  it('sends a photo a tool read until the model answers, and keeps only its reading for the next message', async () => {
    const photo: WholePart = { kind: 'image', mediaType: 'image/jpeg', base64: '/9j/4AAQ', width: 800, height: 600 }
    const reading = async (): Promise<ToolResult> => ({ text: '{"attachment":"a1"}', parts: [photo], isError: false })
    const model = modelOf([calls('a1'), calls('hr.vat.rates'), answer('A receipt of 12.50 EUR.')])

    const end = await loopOver(model, [ROW], { runTool: reading })
    expect(model.sent[1]!.turns[2]).toMatchObject({ role: 'tool-results', results: [{ parts: [photo] }] })
    expect(model.sent[2]!.turns[2]).toMatchObject({ role: 'tool-results', results: [{ parts: [photo] }] })
    expect(end.kind === 'answer' && end.turns[2]).toEqual({ role: 'tool-results', results: [{ callId: 'call-0', text: `{"attachment":"a1"}\n${WHOLE_PART_SENT}`, parts: [], isError: false }] })
    expect(JSON.stringify(end.kind === 'answer' && end.turns)).not.toContain('/9j/4AAQ')
  })

  it('marks every kept assistant turn to go without its reasoning once a photo leaves the history, and none when nothing left it', async () => {
    const photo: WholePart = { kind: 'image', mediaType: 'image/jpeg', base64: '/9j/4AAQ', width: 800, height: 600 }
    const reading = async (): Promise<ToolResult> => ({ text: '{"attachment":"a1"}', parts: [photo], isError: false })
    const earlier: ModelTurn = { role: 'assistant', calls: [], raw: { made: 'for an earlier question' } }

    const turns: readonly ModelTurn[] = [{ role: 'user', parts: [ROW] }, earlier, { role: 'user', parts: [ROW] }]
    const withPhoto = await loopOver(modelOf([calls('a1'), answer('A receipt of 12.50 EUR.')]), [ROW], { runTool: reading, turns })
    const assistants = withPhoto.kind === 'answer' ? withPhoto.turns.filter((turn) => turn.role === 'assistant') : []
    expect(assistants).toHaveLength(3)
    expect(assistants.every((turn) => turn.reasoningLeftOut === true)).toBe(true)

    const withoutPhoto = await loopOver(modelOf([calls('hr.vat.rates'), answer('software')]), [ROW])
    expect(withoutPhoto.kind === 'answer' && withoutPhoto.turns.some((turn) => turn.role === 'assistant' && turn.reasoningLeftOut === true)).toBe(false)
  })

  it(`answers from what it found when ${ROUNDS} rounds of lookups are used, the unrun calls told so, and adds every request to the usage`, async () => {
    const model = modelOf([...Array.from({ length: ROUNDS + 1 }, () => calls('hr.vat.rates')), answer('Found one rule. Say go on for the rest.')])
    const end = await loopOver(model, [ROW])
    expect(end).toMatchObject({ kind: 'answer', text: 'Found one rule. Say go on for the rest.', ranOutOfRounds: true, usage: { inputTokens: (ROUNDS + 2) * 1000, outputTokens: (ROUNDS + 2) * 200 } })
    expect(model.sent).toHaveLength(ROUNDS + 2)
    expect(model.sent.at(-1)!.turns.at(-1)).toEqual({ role: 'tool-results', results: [{ callId: 'call-0', text: 'No more lookups.', parts: [], isError: true }] })
  })

  it('fails when the model asks for a lookup after being told the rounds are used', async () => {
    const model = modelOf(Array.from({ length: ROUNDS + 2 }, () => calls('hr.vat.rates')))
    expect(await loopOver(model, [ROW])).toMatchObject({ kind: 'failed', reason: `more than ${ROUNDS} rounds of lookups`, usage: { inputTokens: (ROUNDS + 2) * 1000 } })
    expect(model.sent).toHaveLength(ROUNDS + 2)
  })
})

describe('web search in the model loop', () => {
  const call: ToolCall = { id: 'call-1', name: 'lookup', args: { id: '25' } }

  it('hands each request the searches spent so far and prices each search on top of its tokens', async () => {
    const model = modelOf([
      { kind: 'tool-calls', calls: [call], raw: null, tokens: { ...TOKENS, webSearches: 2 }, web: { queries: ['bank code', 'bank code example'], sources: [] } },
      { kind: 'answer', text: 'Done.', raw: null, tokens: TOKENS, web: { queries: [], sources: [] } },
    ])

    const end = await loopOver(model, [ROW], { searches: 3 })

    expect(model.sent.map((request) => request.searches)).toEqual([
      { most: 3, spent: 0 },
      { most: 3, spent: 2 },
    ])
    // Two requests at 0.004 dollars of tokens each, and two searches at a cent each.
    expect(end).toMatchObject({ kind: 'answer', usage: { dollars: 0.028 }, web: { queries: ['bank code', 'bank code example'] } })
  })

  it('offers no search when the loop has none', async () => {
    const model = modelOf([answer('software')])

    await loopOver(model, [ROW])

    expect(model.sent[0]!.searches).toBeUndefined()
  })

  it('goes on with a paused turn by sending it back as it came, before the answer', async () => {
    const paused = [{ type: 'server_tool_use', id: 'srvtoolu_01', name: 'web_search', input: { query: 'bank code' } }]
    const model = modelOf([
      { kind: 'paused', raw: paused, tokens: TOKENS, web: { queries: ['bank code'], sources: [] } },
      { kind: 'answer', text: 'Done.', raw: null, tokens: TOKENS, web: { queries: [], sources: [] } },
    ])

    const end = await loopOver(model, [ROW], { searches: 3 })

    expect(model.sent[1]!.turns.at(-1)).toEqual({ role: 'assistant', calls: [], raw: paused })
    expect(end).toMatchObject({ kind: 'answer', text: 'Done.', web: { queries: ['bank code'] } })
  })

  it("hands each tool call the web pages cited in the loop so far, the call's own reply among them, and no address that is not a web page", async () => {
    const cited = (url: string) => ({ queries: [], sources: [{ url, title: 'Quote' }] })
    const model = modelOf([
      { kind: 'paused', raw: null, tokens: TOKENS, web: cited('https://quotes.example/a') },
      { kind: 'tool-calls', calls: [call], raw: null, tokens: TOKENS, web: { queries: [], sources: [...cited('https://quotes.example/b').sources, { url: 'javascript:alert(1)', title: 'Click' }] } },
      { kind: 'tool-calls', calls: [call], raw: null, tokens: TOKENS },
      answer('Done.'),
    ])
    const handed: (readonly string[])[] = []

    await loopOver(model, [ROW], {
      searches: 3,
      runTool: (toolCall, pages) => {
        handed.push(pages)
        return lookup(toolCall)
      },
    })

    expect(handed).toEqual([
      ['https://quotes.example/a', 'https://quotes.example/b'],
      ['https://quotes.example/a', 'https://quotes.example/b'],
    ])
  })

  it('lists each cited web page once, under its host when it has no title, and drops an address that is not a web page', async () => {
    const sources = [
      { url: 'https://bank.example/codes', title: 'Codes' },
      { url: 'https://bank.example/codes', title: 'Codes' },
      { url: 'https://rates.example/today', title: ' ' },
      { url: 'javascript:alert(1)', title: 'Click' },
      { url: 'not an address', title: 'Broken' },
    ]
    const model = modelOf([{ kind: 'answer', text: 'Done.', raw: null, tokens: TOKENS, web: { queries: [], sources } }])

    expect(await loopOver(model, [ROW], { searches: 3 })).toMatchObject({
      web: {
        sources: [
          { url: 'https://bank.example/codes', title: 'Codes' },
          { url: 'https://rates.example/today', title: 'rates.example' },
        ],
      },
    })
  })
})
