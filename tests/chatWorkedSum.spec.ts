import { describe, expect, it } from 'vitest'

import { catalogueOf } from '../src/shared/ai/application/catalogue'
import type { ChatReads } from '../src/shared/ai/application/chatReads'
import { runChatTool } from '../src/shared/ai/application/chatTools'
import type { ChatTools } from '../src/shared/ai/application/chatTools'
import type { WorkOutTerm } from '../src/shared/ai/application/chatSums'
import type { ModelPort, ModelReply, ModelRequest, ToolCall } from '../src/shared/ai/application/modelPort'
import { runChatTurn } from '../src/shared/ai/application/runChatTurn'
import { proposeChanges } from '../src/shared/ai/application/chatProposals'
import { DEVICE_SETTING } from '../src/shared/app/assistantOperations'
import type { AppProposer, AssistantOperation, CheckedProposal, ProposalStep } from '../src/shared/app/assistantOperations'
import { NUMBER, PART_AMOUNT, inputOf } from '../src/shared/app/operationInput'
import { formatMoney } from '../src/shared/money/moneyFormat'
import { chatRefs } from '../src/shared/ai/domain/chatRefs'
import { NO_TOKENS } from '../src/shared/ai/domain/modelUsage'
import type { AssistantReport } from '../src/shared/app/assistantReader'
import { en } from '../src/shared/app/words'
import { accountMoneyFromCents } from '../src/shared/money/accountMoney'
import { EURO, currencyCodeOf } from '../src/shared/money/currencyCode'
import { moneyFromAmount, moneyFromCents } from '../src/shared/money/money'
import { newPseudonyms } from '../src/shared/privacy/domain/pseudonyms'
import { kunaAssistant } from '../src/shell/assistant/kunaAssistant'
import { KUNA_CHAT } from '../src/shell/assistant/kunaChat'
import { pinLanguage, unpinLanguage } from './support/pinnedLanguage'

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
    expect(reads.refs.figureOf(left!)).toEqual({
      of: 'app',
      cents: 12_000,
      currency: EURO,
      ref: left,
      working: [
        { minus: false, amount: { of: 'app', cents: 30_000, currency: EURO }, times: null, over: null },
        { minus: true, amount: { of: 'app', cents: 18_000, currency: EURO }, times: null, over: null },
      ],
    })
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

  it('works out a read zero written as 0.00 and refuses three decimals in words that allow zero', async () => {
    const reads = readsOf()
    reads.refs.figureRef('report/nothing', { of: 'app', cents: moneyFromCents(0), currency: EURO })

    const zero = await workOut(reads, [term('0.00', { currency: 'EUR' })])
    const tooFine = await workOut(reads, [term('0.001', { currency: 'EUR' })])

    expect(zero.isError).toBe(false)
    expect(JSON.parse(zero.text)).toEqual({ computedBy: 'Kuna', ref: refOf(zero.text), amount: '0.00 EUR' })
    expect([tooFine.isError, tooFine.text]).toEqual([true, en.sumRefusals.notAnAmount])
    expect(en.sumRefusals.notAnAmount).toContain('zero or more')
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

  describe('on a card', () => {
    const BOOK_AMOUNT: AssistantOperation = {
      name: 'book-amount',
      about: 'Books an amount.',
      input: inputOf({ amount: NUMBER, parts: { type: 'array', items: inputOf({ amount: PART_AMOUNT }) }, count: NUMBER }),
      refs: {},
      amounts: ['amount', 'parts.amount'],
      creates: null,
      alone: false,
      example: { amount: 12.5, parts: [], count: 1 },
    }

    /** A proposer whose card shows each amount a step was handed, as an app's card words it, and keeps the steps it checked. */
    function proposerOf(checked: ProposalStep[]): AppProposer {
      return {
        operations: [BOOK_AMOUNT],
        readsBooks: false,
        async check(title, steps) {
          checked.push(...steps)
          const amounts = steps.map((step) => step.input['amount'] as number)
          const fields = amounts.map((amount) => ({ name: 'Amount', before: null, after: formatMoney(moneyFromAmount(amount)), warns: false }))
          return {
            title,
            count: 1,
            groups: [{ verb: 'add', noun: DEVICE_SETTING, notes: [], lines: [{ label: 'Dinner', fields: [...fields, { name: 'Note', before: null, after: 'Half', warns: false }], warning: null }] }],
            outside: [],
            undoable: true,
            heldBack: null,
            held: {},
          }
        },
      }
    }

    async function proposed(reads: ChatReads, input: Readonly<Record<string, unknown>>) {
      const checked: ProposalStep[] = []
      const shown: CheckedProposal[] = []
      const answer = await proposeChanges(
        { app: 'spending', title: 'Book my half', steps: [{ op: 'book-amount', input: JSON.stringify(input), as: null }], next: false },
        new Map([['spending', proposerOf(checked)]]),
        reads,
        [],
        [],
        (_app, proposal) => shown.push(proposal),
      )
      return { answer, checked, shown }
    }

    it('turns a worked-out figure in an amount field into its number before the app plans the step, inside a list too', async () => {
      const reads = readsOf()
      reads.refs.noteFiguresIn('half of 180 €')
      const half = refOf((await workOut(reads, [term('180.00', { sign: '-', currency: 'EUR', over: 2 })])).text)

      const { answer, checked } = await proposed(reads, { amount: half, parts: [{ amount: `[${half}]` }, { amount: null }], count: 2 })

      expect(answer.isError).toBe(false)
      expect(checked[0]!.input).toEqual({ amount: -90, parts: [{ amount: -90 }, { amount: null }], count: 2 })
    })

    it('shows the working on a quiet line under the figure it worked out, and on no other field', async () => {
      const reads = readsOf()
      reads.refs.noteFiguresIn('I paid 300 € and the dinner was 180 €')
      const left = refOf((await workOut(reads, [term('300.00', { currency: 'EUR' }), term('180.00', { sign: '-', currency: 'EUR', over: 2 })])).text)

      const { shown } = await proposed(reads, { amount: left, parts: [], count: 1 })

      const [amount, note] = shown[0]!.groups[0]!.lines[0]!.fields
      expect(amount!.working).toEqual([
        { minus: false, amount: { of: 'app', cents: 30_000, currency: EURO }, times: null, over: null },
        { minus: true, amount: { of: 'app', cents: 18_000, currency: EURO }, times: null, over: 2 },
      ])
      expect(note!.working).toBeUndefined()
    })

    it('shows no working for a figure read rather than worked out, which an amount field still takes', async () => {
      const reads = readsOf()
      const read = reads.refs.figureRef('report/payment', { of: 'app', cents: moneyFromCents(30_000), currency: EURO })

      const { checked, shown } = await proposed(reads, { amount: read, parts: [], count: 1 })

      expect(checked[0]!.input['amount']).toBe(300)
      expect(shown[0]!.groups[0]!.lines[0]!.fields[0]!.working).toBeUndefined()
    })

    it('refuses text in an amount field that is no figure Kuna handed out, and a ref in a number field the operation names no amount', async () => {
      const reads = readsOf()
      const read = reads.refs.figureRef('report/payment', { of: 'app', cents: moneyFromCents(30_000), currency: EURO })

      for (const input of [
        { amount: 'f99', parts: [], count: 1 },
        { amount: '120.00', parts: [], count: 1 },
        { amount: 1, parts: [], count: read },
      ]) {
        const { answer, checked } = await proposed(reads, input)
        expect(answer.isError).toBe(true)
        expect(checked).toEqual([])
      }
    })
  })

  it('refuses in Croatian when the chat is in Croatian', async () => {
    await pinLanguage('hr')
    const { workOut: workOutInCroatian } = await import('../src/shared/ai/application/chatSums')
    unpinLanguage()

    expect(workOutInCroatian({ terms: [term('412.37', { currency: 'EUR' })] }, readsOf()).text).toBe(
      'Taj iznos nije pročitan u ovom razgovoru niti ga je osoba upisala. Najprije ga pročitajte i upotrijebite njegovu oznaku.',
    )
  })
})
