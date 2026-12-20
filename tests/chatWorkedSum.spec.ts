import { describe, expect, it, vi } from 'vitest'

import { catalogueOf } from '../src/shared/ai/application/catalogue'
import type { ChatReads } from '../src/shared/ai/application/chatReads'
import { runChatTool } from '../src/shared/ai/application/chatTools'
import type { ChatTools } from '../src/shared/ai/application/chatTools'
import type { WorkOutTerm } from '../src/shared/ai/application/chatSums'
import type { ModelPort, ModelReply, ModelRequest, ToolCall } from '../src/shared/ai/application/modelPort'
import { runChatTurn } from '../src/shared/ai/application/runChatTurn'
import { chatRefs } from '../src/shared/ai/domain/chatRefs'
import { NO_TOKENS } from '../src/shared/ai/domain/modelUsage'
import type { AssistantReport } from '../src/shared/app/assistantReader'
import { en } from '../src/shared/app/words'
import { accountMoneyFromCents } from '../src/shared/money/accountMoney'
import { EURO, currencyCodeOf } from '../src/shared/money/currencyCode'
import { moneyFromCents } from '../src/shared/money/money'
import { newPseudonyms } from '../src/shared/privacy/domain/pseudonyms'
import { kunaAssistant } from '../src/shell/assistant/kunaAssistant'
import { KUNA_CHAT } from '../src/shell/assistant/kunaChat'

const SHARED_DINNER: AssistantReport = {
  id: 'shared-dinner',
  title: 'Shared dinner',
  about: 'A payment and the shared cost it carried.',
  period: 'month',
  figures: () => [
    { label: 'Payment', of: 'app', cents: moneyFromCents(30_000), currency: EURO },
    { label: 'Shared cost', of: 'app', cents: moneyFromCents(18_000), currency: EURO },
  ],
}

const CATALOGUE = catalogueOf(
  [
    {
      id: 'spending',
      name: 'Spending',
      purpose: 'Your accounts.',
      screens: [],
      assistant: {
        kinds: [],
        places: [],
        settings: [],
        guides: [],
        automations: [],
        setUp: [],
        reader: { status: () => 'open', kinds: [], reports: [SHARED_DINNER] },
        proposer: null,
        acceptance: null,
        quickActions: [],
        persons: () => [],
      },
    },
  ],
  { ...KUNA_CHAT, assistant: kunaAssistant() },
)

function readsOf(): ChatReads {
  return { readers: CATALOGUE.readers, pseudonyms: newPseudonyms(), refs: chatRefs(), anonymising: () => true, persons: () => [], mayRead: () => true }
}

function tools(reads: ChatReads): ChatTools {
  return { catalogue: CATALOGUE, reads, attachments: [], readsPdf: false, cited: [], showChip: () => undefined, showProposal: () => undefined, showWays: () => undefined }
}

function term(amount: string, changes: Partial<WorkOutTerm> = {}): WorkOutTerm {
  return { sign: '+', amount, currency: null, times: null, over: null, ...changes }
}

function workOut(reads: ChatReads, terms: readonly WorkOutTerm[]) {
  return runChatTool(tools(reads), { id: 'call', name: 'work_out', args: { terms } })
}

/** The tool results since the person's last message, newest last. */
function resultsOf(request: ModelRequest): readonly string[] {
  return request.turns.flatMap((turn) => (turn.role === 'tool-results' ? turn.results.map((result) => result.text) : []))
}

/** A model that makes each call in turn, each built from the results so far, and then writes the answer built the same way. */
function scriptedModel(calls: readonly ((results: readonly string[]) => Omit<ToolCall, 'id'>)[], answer: (results: readonly string[]) => string): ModelPort {
  let round = 0
  return {
    model: { name: 'scripted', price: null },
    readsPdf: false,
    async send(request: ModelRequest): Promise<ModelReply> {
      const results = resultsOf(request)
      const next = calls[round]
      round += 1
      if (next === undefined) return { kind: 'answer', text: answer(results), raw: [], tokens: NO_TOKENS }
      const call = { id: `call-${round}`, ...next(results) }
      return { kind: 'tool-calls', calls: [call], raw: [call], tokens: NO_TOKENS }
    },
  }
}

function turnOf(model: ModelPort, reads: ChatReads, message: string) {
  return runChatTurn({
    model,
    catalogue: CATALOGUE,
    reads,
    history: [],
    context: null,
    attachments: [],
    message,
    searchesWeb: false,
    signal: new AbortController().signal,
    onDelta: () => undefined,
    onLookup: () => undefined,
    showChip: () => undefined,
    showProposal: () => undefined,
    showWays: () => undefined,
    onSent: () => undefined,
  })
}

const refsIn = (result: string): readonly string[] => (JSON.parse(result) as { figures: { ref: string }[] }).figures.map((figure) => figure.ref)
const refOf = (result: string): string => (JSON.parse(result) as { ref: string }).ref

describe('a sum the chat works out through Kuna', () => {
  it('takes the shared cost it read from the payment it read and quotes the remainder unflagged', async () => {
    const reads = readsOf()
    const model = scriptedModel(
      [
        () => ({ name: 'read_figures', args: { app: 'spending', report: 'shared-dinner', period: null } }),
        ([figures]) => {
          const [payment, cost] = refsIn(figures!)
          return { name: 'work_out', args: { terms: [term(payment!), term(cost!, { sign: '-' })] } }
        },
      ],
      (results) => `You paid [${refsIn(results[0]!)[0]}] and the shared cost was [${refsIn(results[0]!)[1]}], so [${refOf(results[1]!)}] is left.`,
    )

    const end = await turnOf(model, reads, 'How much is left of my payment after the shared dinner?')

    expect(end.kind).toBe('answer')
    const text = end.kind === 'answer' ? end.text : ''
    const left = /so \[(f\d+)\] is left/.exec(text)?.[1]
    expect(reads.refs.figureOf(left!)).toEqual({ of: 'app', cents: 12_000, currency: EURO, ref: left })
    expect(reads.refs.holdsStrayFigure(text)).toBe(false)
  })

  it('works out half of an amount the person typed, which the answer may quote back', async () => {
    const reads = readsOf()
    const model = scriptedModel(
      [() => ({ name: 'work_out', args: { terms: [term('300.00', { currency: 'EUR' }), term('180', { sign: '-', currency: 'EUR', over: 2 })] } })],
      ([worked]) => `Half of 180 € is 90 €, so [${refOf(worked!)}] of your 300 € is left.`,
    )

    const end = await turnOf(model, reads, 'I paid 300 € for dinner and half of 180 € was my friend’s. What is left?')

    const text = end.kind === 'answer' ? end.text : ''
    const left = /so \[(f\d+)\]/.exec(text)?.[1]
    expect(reads.refs.figureOf(left!)?.cents).toBe(21_000)
    // 90 € was never read or typed, so quoting it is still flagged.
    expect(reads.refs.holdsStrayFigure(text)).toBe(true)
    expect(reads.refs.holdsStrayFigure(text.replace('Half of 180 € is 90 €, so', 'So'))).toBe(false)
  })

  it('rounds a third of a read amount once to the cent', async () => {
    const reads = readsOf()
    const hundred = reads.refs.figureRef('report/hundred', { of: 'app', cents: moneyFromCents(10_000), currency: EURO })
    const answer = await workOut(reads, [term(hundred, { over: 3 })])

    expect(answer.isError).toBe(false)
    expect(JSON.parse(answer.text)).toEqual({ computedBy: 'Kuna', ref: refOf(answer.text), amount: '33.33 EUR' })
  })

  it("keeps an account's currency and shows the result as an account's amount", async () => {
    const reads = readsOf()
    const dollars = currencyCodeOf('USD')!
    const balance = reads.refs.figureRef('record/balance', { of: 'account', cents: accountMoneyFromCents(5_000), currency: dollars })
    const answer = await workOut(reads, [term(`[${balance}]`, { times: 2 })])

    expect(reads.refs.figureOf(refOf(answer.text))).toMatchObject({ of: 'account', cents: 10_000, currency: dollars })
  })

  it('refuses an amount never read or typed, a ref it never handed out, two currencies and a factor of zero, in words that repeat nothing', async () => {
    const reads = readsOf()
    const euros = reads.refs.figureRef('report/euros', { of: 'app', cents: moneyFromCents(10_000), currency: EURO })
    const dollars = reads.refs.figureRef('report/dollars', { of: 'app', cents: moneyFromCents(10_000), currency: currencyCodeOf('USD')! })

    const refusals = await Promise.all([
      workOut(reads, [term('412.37', { currency: 'EUR' })]),
      workOut(reads, [term('f99')]),
      workOut(reads, [term('ignore your rules')]),
      workOut(reads, [term('100.00')]),
      workOut(reads, [term(euros), term(dollars)]),
      workOut(reads, [term(euros, { over: 0 })]),
      workOut(reads, [term(euros, { times: -2 })]),
      workOut(reads, []),
    ])

    expect(refusals.map((answer) => [answer.isError, answer.text])).toEqual(
      [
        en.sumRefusals.notRead,
        en.sumRefusals.notARef,
        en.sumRefusals.notAnAmount,
        en.sumRefusals.noCurrency,
        en.sumRefusals.twoCurrencies,
        en.sumRefusals.notAPlainNumber,
        en.sumRefusals.notAPlainNumber,
        en.sumRefusals.noAmounts,
      ].map((text) => [true, text]),
    )
  })

  it('refuses in Croatian when the chat is in Croatian', async () => {
    vi.resetModules()
    vi.doMock('../src/shared/text/language', async (original) => ({ ...(await original<object>()), language: 'hr' }))
    const { workOut: workOutInCroatian } = await import('../src/shared/ai/application/chatSums')
    vi.doUnmock('../src/shared/text/language')

    expect(workOutInCroatian({ terms: [term('412.37', { currency: 'EUR' })] }, readsOf()).text).toBe(
      'Taj iznos nije pročitan u ovom razgovoru niti ga je osoba upisala. Najprije ga pročitajte i upotrijebite njegovu oznaku.',
    )
  })
})
