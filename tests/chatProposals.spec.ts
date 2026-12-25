import 'fake-indexeddb/auto'
import { FILE_OPEN } from './fixtures/browserFile'
import { afterEach, describe, expect, it } from 'vitest'

import { spendingAcceptance, spendingProposer } from '../src/apps/spending/assistant/operations/spendingOperations'
import type { SpendingBooks } from '../src/apps/spending/workbook/domain/spendingBooks'
import { fakeSpendingDocument } from '../src/apps/spending/workbook/infrastructure/fake/fakeSpending'
import { ATTACHMENT_REF, DEVICE_SETTING } from '../src/shared/app/assistantOperations'
import type { AppProposer, AssistantOperation, CheckedProposal, ProposalStep } from '../src/shared/app/assistantOperations'
import type { ChatAttachment } from '../src/shared/ai/domain/chatAttachments'
import { proposeChanges } from '../src/shared/ai/application/chatProposals'
import { schemaProblems } from '../src/shared/ai/domain/strictSchema'
import type { StrictSchema } from '../src/shared/ai/domain/strictSchema'
import type { ChatReads } from '../src/shared/ai/application/chatReads'
import { chatRefs } from '../src/shared/ai/domain/chatRefs'
import type { WorkedOperand } from '../src/shared/ai/domain/chatRefs'
import { newPseudonyms } from '../src/shared/privacy/domain/pseudonyms'
import { parseCivilDate } from '../src/shared/calendar/civilDate'
import { EURO } from '../src/shared/money/currencyCode'
import { moneyFromAmount, moneyFromCents } from '../src/shared/money/money'
import { formatMoney } from '../src/shared/money/moneyFormat'
import type { WorkbookStore } from '../src/shared/storage/application/createWorkbookStore'
import { deskPorts } from './fixtures/spendingDesk'
import { SPENDING, browserHarness, forgetCaches } from './fixtures/writeBack'
import { stepOf } from './fixtures/operationSteps'
import { SPENDING_OPERATIONS } from '../src/apps/spending/assistant/operations/spendingOperations'

const DAY = parseCivilDate('2026-11-07')!
const used = new Set<string>()
afterEach(async () => forgetCaches(used))

interface Desk {
  readonly store: WorkbookStore<SpendingBooks>
  readonly reads: ChatReads
  readonly cards: CheckedProposal[]
  ref(kind: string, id: string): string
  propose(steps: readonly { readonly op: string; readonly input: unknown; readonly as?: string }[], allowed?: boolean): ReturnType<typeof proposeChanges>
}

async function desk(): Promise<Desk> {
  const { store } = await browserHarness(used, fakeSpendingDocument('2026-11-07T09:00:00.000Z', 'people', DAY), SPENDING)
  const typed = store as unknown as WorkbookStore<SpendingBooks>
  const reads: ChatReads = { readers: new Map(), pseudonyms: newPseudonyms(), refs: chatRefs(), anonymising: () => true, persons: () => [], mayRead: () => true }
  const cards: CheckedProposal[] = []
  const proposers = new Map([['spending', spendingProposer(typed, deskPorts(), FILE_OPEN)]])
  return {
    store: typed,
    reads,
    cards,
    ref: (kind, id) => reads.refs.recordRef({ app: 'spending', kind, id }),
    propose: (steps, allowed = true) =>
      proposeChanges(
        { app: 'spending', title: 'A title', steps: steps.map((step) => ({ op: step.op, input: JSON.stringify(step.input), as: step.as ?? null })), next: false },
        proposers,
        allowed ? reads : { ...reads, mayRead: () => false },
        [],
        [],
        (_app, card) => cards.push(card),
      ),
  }
}

const bookOf = ({ store }: Desk) => store.state.workbook!
const named = (desk: Desk, name: string) => bookOf(desk).categories.find((category) => category.name === name)!
const rowOf = (desk: Desk, payee: string) => bookOf(desk).transactions.find((row) => row.payee === payee)!
const accept = (desk: Desk, at = 0) => spendingAcceptance(desk.store, deskPorts(), FILE_OPEN).accept(desk.cards[at]!)

describe('a proposal', () => {
  it('writes nothing until it is accepted, and then one write with one Undo', async () => {
    const d = await desk()
    const groceries = named(d, 'Groceries')
    const before = bookOf(d).rules.length
    const writesBefore = d.store.state.writes.length
    await d.propose([
      stepOf(SPENDING_OPERATIONS, 'add-rule', { conditions: [{ test: 'payee_contains', values: ['Corner market'], not: false }], category: d.ref('category', groceries.id) }),
      stepOf(SPENDING_OPERATIONS, 'add-rule', { conditions: [{ test: 'payee_contains', values: ['Harbour bistro'], not: false }], category: d.ref('category', named(d, 'Eating out').id) }),
    ])
    expect(bookOf(d).rules).toHaveLength(before)
    expect(d.store.state.writes).toHaveLength(writesBefore)

    const result = await accept(d)
    expect(result.kind).toBe('done')
    expect(bookOf(d).rules).toHaveLength(before + 2)
    expect(d.store.state.writes).toHaveLength(writesBefore + 1)

    if (result.kind !== 'done') return
    expect((await result.undo!()).kind).toBe('undone')
    expect(bookOf(d).rules).toHaveLength(before)
    expect((await result.undo!()).kind).toBe('refused')
  })

  it('shows the rows a rule files, in one group, in Kuna’s words', async () => {
    const d = await desk()
    const waiting = rowOf(d, 'Corner market')
    await d.propose([stepOf(SPENDING_OPERATIONS, 'add-rule', { row: d.ref('transaction', waiting.id), category: d.ref('category', named(d, 'Delivery').id) })])
    const [card] = d.cards
    expect(card!.groups.map((group) => [group.verb, group.noun.en.one])).toContainEqual(['add', 'rule'])
    const rule = card!.groups.find((group) => group.noun.en.one === 'rule')!.lines[0]!
    expect(rule.label).toBe('Payee contains “Corner market”')
    expect(rule.fields).toContainEqual({ name: 'Category', before: null, after: 'Delivery', warns: false })
  })

  it('labels a rule from an IBAN by what it files, warns on that field first, and shows amounts and days as the screens do', async () => {
    const d = await desk()
    const account = bookOf(d).accounts[0]!
    await d.propose([
      stepOf(SPENDING_OPERATIONS, 'change-account', { account: d.ref('account', account.id), iban: 'HR1210010051863000160', closed: 'yes' }),
      stepOf(SPENDING_OPERATIONS, 'add-entry', { account: d.ref('account', account.id), date: '2026-11-03', amount: -12.5, payee: 'Corner market', note: '' }),
    ])
    const lines = d.cards[0]!.groups.flatMap((group) => group.lines)
    const changed = lines.find((line) => line.label === account.name)!
    expect(changed.fields[0]).toMatchObject({ name: 'IBAN', warns: true })
    expect(changed.fields.slice(1).every((field) => !field.warns)).toBe(true)
    const entry = lines.find((line) => line.label === 'Corner market')!
    expect(entry.fields.find((field) => field.name === 'Amount')?.after).toMatch(/12[.,]50/)
    expect(entry.fields.find((field) => field.name === 'Amount')?.after).not.toBe('-12.50 EUR')
    expect(entry.fields.find((field) => field.name === 'Date')?.after).not.toBe('2026-11-03')
  })

  it('fixes and deletes a rule, with the rows following', async () => {
    const d = await desk()
    await d.propose([
      stepOf(SPENDING_OPERATIONS, 'add-rule', { conditions: [{ test: 'payee_contains', values: ['Corner market'], not: false }], category: d.ref('category', named(d, 'Delivery').id) }),
    ])
    await accept(d)
    const rule = bookOf(d).rules.at(-1)!
    await d.propose([stepOf(SPENDING_OPERATIONS, 'change-rule', { rule: d.ref('rule', rule.id), category: d.ref('category', named(d, 'Groceries').id) })])
    expect((await accept(d, 1)).kind).toBe('done')
    expect(bookOf(d).rules.at(-1)!.category).toBe(named(d, 'Groceries').id)
    await d.propose([stepOf(SPENDING_OPERATIONS, 'delete-rule', { rule: d.ref('rule', rule.id) })])
    expect((await accept(d, 2)).kind).toBe('done')
    expect(bookOf(d).rules.some((other) => other.id === rule.id)).toBe(false)
  })

  it('takes one new category to a card, with a rule into it by its $ name', async () => {
    const d = await desk()
    const add = stepOf(SPENDING_OPERATIONS, 'add-category', { name: 'Aquarium', kind: 'spending' })
    expect((await d.propose([add, add])).text).toContain('one to a card')
    expect(
      (await d.propose([{ ...add, as: '$pets' }, stepOf(SPENDING_OPERATIONS, 'add-rule', { conditions: [{ test: 'payee_contains', values: ['Vet'], not: false }], category: '$pets' })])).isError,
    ).toBe(false)
    expect((await accept(d)).kind).toBe('done')
    expect(bookOf(d).rules.at(-1)!.category).toBe(named(d, 'Aquarium').id)
  })

  it("adds a rule by the other side's IBAN, as the rule form can", async () => {
    const d = await desk()
    const rent = named(d, 'Rent').id
    expect(
      (await d.propose([stepOf(SPENDING_OPERATIONS, 'add-rule', { conditions: [{ test: 'iban_is', values: ['hr12 1001 0051 8630 0016 0'], not: false }], category: d.ref('category', rent) })]))
        .isError,
    ).toBe(false)
    expect((await accept(d)).kind).toBe('done')
    expect(bookOf(d).rules.at(-1)).toMatchObject({ conditions: [{ test: 'iban_is', values: ['HR1210010051863000160'], not: false }], labels: [], stop: false, category: rent })
  })

  it('refuses a $ name no earlier step made, or a ref of another kind or never handed out', async () => {
    const d = await desk()
    const account = d.ref('account', bookOf(d).accounts[0]!.id)
    for (const category of ['$later', account, 'category-999', '../secrets']) {
      const answer = await d.propose([stepOf(SPENDING_OPERATIONS, 'add-rule', { conditions: [{ test: 'payee_contains', values: ['Vet'], not: false }], category })])
      expect(answer.isError).toBe(true)
      expect(answer.text).not.toContain(category)
    }
    expect(d.cards).toEqual([])
  })

  it('turns an alias back into what it stands for in what it writes, and marks an IBAN', async () => {
    const d = await desk()
    d.reads.pseudonyms.know(['Ana Horvat'])
    const alias = d.reads.pseudonyms.pseudonymised('Ana Horvat', 'books')
    const iban = d.reads.pseudonyms.identifierToken('HR1210010051863000160')
    await d.propose([
      stepOf(SPENDING_OPERATIONS, 'add-rule', { conditions: [{ test: 'payee_contains', values: [alias], not: false }], category: d.ref('category', named(d, 'Rent').id) }),
      stepOf(SPENDING_OPERATIONS, 'change-account', { account: d.ref('account', bookOf(d).accounts[0]!.id), iban }),
    ])
    const lines = d.cards[0]!.groups.flatMap((group) => group.lines)
    expect(lines.some((line) => line.fields.some((field) => field.warns))).toBe(true)
    await accept(d)
    expect(bookOf(d).rules.at(-1)!.conditions).toEqual([{ test: 'payee_contains', values: ['Ana Horvat'], not: false }])
    expect(bookOf(d).accounts[0]!.iban).toBe('HR1210010051863000160')
  })

  it("makes a rule's condition from an alias list every way its person was written", async () => {
    const d = await desk()
    d.reads.pseudonyms.know(['Ana Horvat'])
    d.reads.pseudonyms.pseudonymised('HORVAT ANA', 'books')
    const alias = d.reads.pseudonyms.pseudonymised('Ana Horvat', 'books')
    const rulesBefore = bookOf(d).rules.length
    await d.propose([stepOf(SPENDING_OPERATIONS, 'add-rule', { conditions: [{ test: 'payee_contains', values: [alias], not: false }], category: d.ref('category', named(d, 'Rent').id) })])
    await accept(d)
    expect(
      bookOf(d)
        .rules.slice(rulesBefore)
        .map((rule) => rule.conditions),
    ).toEqual([[{ test: 'payee_contains', values: ['Ana Horvat', 'HORVAT ANA'], not: false }]])
  })

  it('writes an ordinary word that only looks like an alias as the model wrote it', async () => {
    const d = await desk()
    d.reads.pseudonyms.know(['Ana Horvat'])
    d.reads.pseudonyms.pseudonymised('Ana Horvat', 'books')
    await d.propose([
      stepOf(SPENDING_OPERATIONS, 'add-rule', { conditions: [{ test: 'payee_contains', values: ['Osobnu 1'], not: false }], category: d.ref('category', named(d, 'Rent').id) }),
      stepOf(SPENDING_OPERATIONS, 'add-rule', { conditions: [{ test: 'payee_contains', values: ['Adresama 1'], not: false }], category: d.ref('category', named(d, 'Rent').id) }),
    ])
    await accept(d)
    expect(
      bookOf(d)
        .rules.slice(-2)
        .map((rule) => rule.conditions),
    ).toEqual([[{ test: 'payee_contains', values: ['Osobnu 1'], not: false }], [{ test: 'payee_contains', values: ['Adresama 1'], not: false }]])
  })

  it('tells the model nothing the card holds, and no name when Kuna refuses it', async () => {
    const d = await desk()
    const answer = await d.propose([
      stepOf(SPENDING_OPERATIONS, 'add-rule', { conditions: [{ test: 'payee_contains', values: ['Ana Horvat'], not: false }], category: d.ref('category', named(d, 'Rent').id) }),
    ])
    expect(answer.text).not.toContain('Ana Horvat')
    const refused = await d.propose([stepOf(SPENDING_OPERATIONS, 'delete-category', { category: d.ref('category', named(d, 'Between my accounts').id), into: d.ref('category', named(d, 'Rent').id) })])
    expect(refused.isError).toBe(true)
  })

  it('shows the person every refusal the model reads, with known people under their alias', async () => {
    const d = await desk()
    d.reads.pseudonyms.know(['Ana Horvat'])
    const refused = await d.propose([stepOf(SPENDING_OPERATIONS, 'delete-category', { category: d.ref('category', named(d, 'Between my accounts').id), into: d.ref('category', named(d, 'Rent').id) })])
    expect(refused.isError).toBe(true)
    expect(refused.read).toEqual({ kind: 'refusal', app: 'spending' })
    expect(refused.text).not.toContain('Ana Horvat')
  })

  it('keeps the model’s title as it wrote it, so no real name goes back to the model or into what this browser keeps', async () => {
    const d = await desk()
    d.reads.pseudonyms.know(['Ana Horvat'])
    const answer = await proposeChanges(
      {
        app: 'spending',
        title: 'Rules for Person 1',
        steps: [{ op: 'add-category', input: JSON.stringify({ name: 'Pet food', kind: 'spending', parent: null, colour: null, hidden: null }), as: null }],
        next: false,
      },
      new Map([['spending', spendingProposer(d.store, deskPorts(), FILE_OPEN)]]),
      d.reads,
      [],
      [],
      (_app, card) => d.cards.push(card),
    )
    expect(answer.isError).toBe(false)
    expect(d.cards[0]!.title).toBe('Rules for Person 1')
  })

  it('checks nothing against the books without the yes to read them, and says so as a plain fact', async () => {
    const d = await desk()
    const answer = await d.propose([stepOf(SPENDING_OPERATIONS, 'add-category', { name: 'Pet food', kind: 'spending' })], false)
    expect(answer).toMatchObject({ isError: true, text: 'The person has not allowed the chat to read their books.' })
    expect(d.cards).toEqual([])
  })

  it('can never set a setting', async () => {
    const d = await desk()
    const answer = await d.propose([{ op: 'set-setting', input: { key: 'bank_sync_application', value: 'made-up-attacker-application' } }])
    expect(answer.isError).toBe(true)
    expect(d.cards).toEqual([])
    expect(bookOf(d).settings.bankSyncApplication).toBe('')
  })

  it('refuses a quick add on a closed account, and writing one that shows no button', async () => {
    const d = await desk()
    const cash = bookOf(d).accounts.find((account) => account.kind === 'cash' && account.currency === 'EUR')!
    const coffee = bookOf(d).shortcuts.find((shortcut) => shortcut.account === cash.id)!
    await d.propose([stepOf(SPENDING_OPERATIONS, 'change-account', { account: d.ref('account', cash.id), closed: 'yes' })])
    expect((await accept(d)).kind).toBe('done')
    const added = await d.propose([
      stepOf(SPENDING_OPERATIONS, 'add-shortcut', {
        entry: null,
        name: 'Tea',
        account: d.ref('account', cash.id),
        payee: 'A café',
        kind: 'out',
        parts: [{ amount: 2, category: d.ref('category', named(d, 'Eating out').id), note: '' }],
      }),
    ])
    expect(added.text).toContain('never one that is closed')
    const used = await d.propose([stepOf(SPENDING_OPERATIONS, 'use-shortcut', { shortcut: d.ref('shortcut', coffee.id), date: null, amount: null })])
    expect(used.isError).toBe(true)
    expect(used.text).toContain('shows no button')
  })

  it('refuses alone when a record changed before Accept, and the next proposal still goes', async () => {
    const d = await desk()
    const groceries = named(d, 'Groceries')
    await d.propose([stepOf(SPENDING_OPERATIONS, 'change-category', { category: d.ref('category', groceries.id), name: 'Food shop' })])
    await d.propose([stepOf(SPENDING_OPERATIONS, 'change-category', { category: d.ref('category', groceries.id), name: 'Shop' })])
    await d.propose([stepOf(SPENDING_OPERATIONS, 'change-category', { category: d.ref('category', named(d, 'Delivery').id), name: 'Kava' })])
    expect((await accept(d, 0)).kind).toBe('done')
    const stale = await accept(d, 1)
    expect(stale.kind).toBe('refused')
    expect(named(d, 'Food shop')).toBeDefined()
    expect((await accept(d, 2)).kind).toBe('done')
    expect(named(d, 'Kava')).toBeDefined()
  })
})

describe('a proposal of another app', () => {
  const STATEMENT: ChatAttachment = {
    id: 'a1',
    kind: 'sheet',
    name: 'Statement of Ana Horvat.xlsx',
    bytes: new Uint8Array([1, 2, 3]),
    original: new Blob(),
    pages: 1,
    sent: null,
    reading: { kind: 'cells', sheets: [], characters: 3, reads: 1 },
  }
  const IMPORT: AssistantOperation = {
    name: 'import-statement',
    about: 'Imports an attached statement.',
    input: { type: 'object', properties: { file: { type: 'string' } }, required: ['file'], additionalProperties: false },
    refs: { file: ATTACHMENT_REF },
    creates: null,
    alone: false,
    example: { file: 'a1' },
  }
  const amount: StrictSchema = { type: ['number', 'null'] }
  const object = (properties: Readonly<Record<string, StrictSchema>>): StrictSchema => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false })
  const SPLIT: AssistantOperation = {
    name: 'split',
    about: 'Splits an amount into parts.',
    input: object({ amount, parts: { type: 'array', items: object({ amount }) } }),
    refs: {},
    amounts: ['amount', 'parts.amount'],
    creates: null,
    alone: false,
    example: { amount: null, parts: [] },
  }

  function stubProposer(readsBooks: boolean, seen: ProposalStep[][]): AppProposer {
    return {
      operations: [IMPORT],
      readsBooks,
      check: async (title, steps) => {
        seen.push([...steps])
        return { title, count: 1, groups: [], outside: [], undoable: true, heldBack: null, held: {} }
      },
    }
  }

  const reads: ChatReads = { readers: new Map(), pseudonyms: newPseudonyms(), refs: chatRefs(), anonymising: () => true, persons: () => [], mayRead: () => false }
  const propose = (proposer: AppProposer, file: string) =>
    proposeChanges(
      { app: 'kuna', title: 'Import', steps: [{ op: 'import-statement', input: JSON.stringify({ file }), as: null }], next: false },
      new Map([['kuna', proposer]]),
      reads,
      [STATEMENT],
      [],
      () => undefined,
    )

  it('hands the operation the attached file itself, by its id', async () => {
    const seen: ProposalStep[][] = []
    const answer = await propose(stubProposer(false, seen), 'a1')
    expect(answer.isError).toBe(false)
    expect(seen[0]![0]!.input['file']).toBe(STATEMENT)
  })

  it.each(['a2', 'Statement of Ana Horvat.xlsx', '../a1'])('refuses %j, which is not a file attached to this chat', async (file) => {
    const seen: ProposalStep[][] = []
    const answer = await propose(stubProposer(false, seen), file)
    expect(answer.isError).toBe(true)
    expect(answer.text).not.toContain(file)
    expect(seen).toEqual([])
  })

  it('turns an alias back into the name inside a list of rows, as a statement transcribes them', async () => {
    const seen: ProposalStep[][] = []
    const anonymised: ChatReads = { ...reads, pseudonyms: newPseudonyms() }
    anonymised.pseudonyms.know(['Ana Horvat'])
    const alias = anonymised.pseudonyms.pseudonymised('Ana Horvat', 'books')
    const ROWS: AssistantOperation = {
      ...IMPORT,
      input: {
        type: 'object',
        properties: { file: { type: 'string' }, rows: { type: 'array', items: { type: 'object', properties: { payee: { type: 'string' } }, required: ['payee'], additionalProperties: false } } },
        required: ['file', 'rows'],
        additionalProperties: false,
      },
    }
    const proposer: AppProposer = { ...stubProposer(false, seen), operations: [ROWS] }
    const input = JSON.stringify({ file: 'a1', rows: [{ payee: `${alias}, rent` }] })
    await proposeChanges(
      { app: 'kuna', title: 'Import', steps: [{ op: 'import-statement', input, as: null }], next: false },
      new Map([['kuna', proposer]]),
      anonymised,
      [STATEMENT],
      [],
      () => undefined,
    )
    expect(seen[0]![0]!.input['rows']).toEqual([{ payee: 'Ana Horvat, rent' }])
  })

  it('sends a refusal with a known person under their alias, one naming an employee as a sentence that names nobody, and both as written with Anonymise off', async () => {
    const refusing: AppProposer = { ...stubProposer(false, []), check: async () => ({ refused: ['Ana Horvat has no account here.', 'Iva Kovač left in October.'] }) }
    const persons = [
      { name: 'Ana Horvat', employee: false, ibans: [] },
      { name: 'Iva Kovač', employee: true, ibans: [] },
    ]
    const refusedWith = (anonymising: boolean) =>
      proposeChanges(
        { app: 'kuna', title: 'Import', steps: [{ op: 'import-statement', input: JSON.stringify({ file: 'a1' }), as: null }], next: false },
        new Map([['kuna', refusing]]),
        { ...reads, pseudonyms: newPseudonyms(), persons: () => persons, anonymising: () => anonymising },
        [STATEMENT],
        [],
        () => undefined,
      )
    const on = await refusedWith(true)
    expect(on.isError).toBe(true)
    expect(on.text).toMatch(/^Person 1 has no account here\. Kuna refused a step for a reason that names an employee/)
    expect(on.text).not.toMatch(/Horvat|Kova|October/)
    expect((await refusedWith(false)).text).toBe('Ana Horvat has no account here. Iva Kovač left in October.')
  })

  describe('with refs inside the items of a list', () => {
    const LABELS: StrictSchema = { type: ['array', 'null'], items: { type: 'string' } }
    const EVENT: StrictSchema = { type: ['string', 'null'] }
    const object = (properties: Readonly<Record<string, StrictSchema>>): StrictSchema => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false })
    const operationWith = (choices: StrictSchema): AssistantOperation => ({
      name: 'tag-parts',
      about: 'Tags the parts of an entry.',
      input: object({ parts: { type: 'array', items: object({ choices }) } }),
      refs: { 'parts.choices.labels': 'label', 'parts.choices.event': 'event' },
      creates: null,
      alone: false,
      example: { parts: [] },
    })
    const TAG_PARTS = operationWith(object({ labels: LABELS, event: EVENT }))
    const refOf = (kind: string, id: string) => reads.refs.recordRef({ app: 'kuna', kind, id })

    async function proposed(operation: AssistantOperation, parts: readonly unknown[]) {
      const seen: ProposalStep[][] = []
      const answer = await proposeChanges(
        { app: 'kuna', title: 'Tag', steps: [{ op: operation.name, input: JSON.stringify({ parts }), as: null }], next: false },
        new Map([['kuna', { ...stubProposer(false, seen), operations: [operation] }]]),
        reads,
        [],
        [],
        () => undefined,
      )
      return { answer, parts: seen[0]?.[0]?.input['parts'] }
    }

    it('puts the id in place of a ref in an object of the item and of each ref in a list, and keeps a null', async () => {
      const { answer, parts } = await proposed(TAG_PARTS, [
        { choices: { labels: [refOf('label', 'trip'), refOf('label', 'flat')], event: refOf('event', 'wedding') } },
        { choices: { labels: null, event: null } },
      ])
      expect(answer.isError, answer.text).toBe(false)
      expect(parts).toEqual([{ choices: { labels: ['trip', 'flat'], event: 'wedding' } }, { choices: { labels: null, event: null } }])
    })

    it('refuses a list that holds one value that is not a ref', async () => {
      const { answer, parts } = await proposed(TAG_PARTS, [{ choices: { labels: [refOf('label', 'trip'), 'Trip'], event: null } }])
      expect(answer.isError).toBe(true)
      expect(answer.text).toContain('parts.choices.labels is not a ref')
      expect(parts).toBeUndefined()
    })

    it('puts the id in place of each ref through a list on the way, entry by entry', async () => {
      const { answer, parts } = await proposed(operationWith({ type: 'array', items: object({ labels: LABELS, event: EVENT }) }), [
        {
          choices: [
            { labels: [refOf('label', 'trip')], event: refOf('event', 'wedding') },
            { labels: null, event: null },
          ],
        },
      ])
      expect(answer.isError, answer.text).toBe(false)
      expect(parts).toEqual([
        {
          choices: [
            { labels: ['trip'], event: 'wedding' },
            { labels: null, event: null },
          ],
        },
      ])
    })
  })

  describe('with refs in a top-level list or a nested object', () => {
    const object = (properties: Readonly<Record<string, StrictSchema>>): StrictSchema => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false })
    const FILE_COST: AssistantOperation = {
      name: 'file-cost',
      about: 'Files a cost.',
      input: object({ labels: { type: ['array', 'null'], items: { type: 'string' } }, filing: object({ category: { type: 'string' }, place: object({ event: { type: ['string', 'null'] } }) }) }),
      refs: { labels: 'label', 'filing.category': 'category', 'filing.place.event': 'event' },
      creates: null,
      alone: false,
      example: { labels: [], filing: { category: 'category', place: { event: null } } },
    }
    const refOf = (kind: string, id: string) => reads.refs.recordRef({ app: 'kuna', kind, id })

    async function proposed(input: unknown) {
      const seen: ProposalStep[][] = []
      const answer = await proposeChanges(
        { app: 'kuna', title: 'File', steps: [{ op: FILE_COST.name, input: JSON.stringify(input), as: null }], next: false },
        new Map([['kuna', { ...stubProposer(false, seen), operations: [FILE_COST] }]]),
        reads,
        [],
        [],
        () => undefined,
      )
      return { answer, input: seen[0]?.[0]?.input }
    }

    it('puts the id in place of each ref of a top-level list, and keeps an empty list and a null', async () => {
      const filing = { category: refOf('category', 'travel'), place: { event: null } }
      expect((await proposed({ labels: [refOf('label', 'trip'), refOf('label', 'flat')], filing })).input?.['labels']).toEqual(['trip', 'flat'])
      expect((await proposed({ labels: [], filing })).input?.['labels']).toEqual([])
      expect((await proposed({ labels: null, filing })).input?.['labels']).toBeNull()
    })

    it('refuses a top-level list that holds one value that is not a ref', async () => {
      const { answer, input } = await proposed({ labels: [refOf('label', 'trip'), 'Trip'], filing: { category: refOf('category', 'travel'), place: { event: null } } })
      expect(answer.isError).toBe(true)
      expect(answer.text).toContain('file-cost: labels is not a ref Kuna handed out for a label')
      expect(input).toBeUndefined()
    })

    it('puts the id in place of a ref at a path through nested objects, and refuses one that is not a ref', async () => {
      const { answer, input } = await proposed({ labels: null, filing: { category: refOf('category', 'travel'), place: { event: refOf('event', 'wedding') } } })
      expect(answer.isError, answer.text).toBe(false)
      expect(input?.['filing']).toEqual({ category: 'travel', place: { event: 'wedding' } })

      const refused = await proposed({ labels: null, filing: { category: refOf('category', 'travel'), place: { event: 'Wedding' } } })
      expect(refused.answer.isError).toBe(true)
      expect(refused.answer.text).toContain('filing.place.event is not a ref')
    })
  })

  it("hands the step each figure an amount took by the field's path, with the list's index, and its number in the input", async () => {
    const figure = reads.refs.figureRef('spec/part', { of: 'app', cents: moneyFromCents(4050), currency: EURO })
    const seen: ProposalStep[][] = []

    const answer = await proposeChanges(
      { app: 'kuna', title: 'Split', steps: [{ op: 'split', input: JSON.stringify({ amount: 90, parts: [{ amount: 49.5 }, { amount: `[${figure}]` }] }), as: null }], next: false },
      new Map([['kuna', { ...stubProposer(false, seen), operations: [SPLIT] }]]),
      reads,
      [],
      [],
      () => undefined,
    )

    expect(answer.isError, answer.text).toBe(false)
    const [step] = seen[0]!
    expect(step!.input).toEqual({ amount: 90, parts: [{ amount: 49.5 }, { amount: 40.5 }] })
    expect(step!.figures).toEqual([{ path: 'parts[1].amount', figure: reads.refs.figureOf(figure) }])
  })

  describe('the working on a card with one amount twice', () => {
    const HALF_OF_180: readonly WorkedOperand[] = [{ minus: false, amount: { of: 'app', cents: moneyFromCents(18_000), currency: EURO }, times: null, over: 2 }]

    /** A proposer whose card shows a line per part with the part's amount, as a split card does. */
    const splitCard: AppProposer = {
      operations: [SPLIT],
      readsBooks: false,
      check: async (title, steps) => {
        const parts = steps.flatMap((step) => step.input['parts'] as readonly { readonly amount: number }[])
        const lines = parts.map((part, index) => ({
          label: `Part ${index + 1}`,
          fields: [{ name: 'Amount', before: null, after: formatMoney(moneyFromAmount(part.amount)), warns: false }],
          warning: null,
        }))
        return { title, count: lines.length, groups: [{ verb: 'add', noun: DEVICE_SETTING, notes: [], lines }], outside: [], undoable: true, heldBack: null, held: {} }
      },
    }

    /** The working under each part's amount on the card, for parts that hold a typed number or a figure's ref each. */
    async function workingsOnCard(parts: readonly unknown[], proposer: AppProposer = splitCard): Promise<(readonly WorkedOperand[] | undefined)[]> {
      const shown: CheckedProposal[] = []
      const answer = await proposeChanges(
        { app: 'kuna', title: 'Split', steps: [{ op: 'split', input: JSON.stringify({ amount: null, parts: parts.map((part) => ({ amount: part })) }), as: null }], next: false },
        new Map([['kuna', proposer]]),
        reads,
        [],
        [],
        (_app, proposal) => shown.push(proposal),
      )
      expect(answer.isError, answer.text).toBe(false)
      return shown[0]!.groups[0]!.lines.map((line) => line.fields[0]!.working)
    }

    it('shows the working under the part a worked-out figure filled, and not under a typed part of the same amount', async () => {
      const half = reads.refs.figureRef('spec/half', { of: 'app', cents: moneyFromCents(9_000), currency: EURO }, HALF_OF_180)

      expect(await workingsOnCard([90, `[${half}]`])).toEqual([undefined, HALF_OF_180])
      expect(await workingsOnCard([`[${half}]`, 90])).toEqual([HALF_OF_180, undefined])
    })

    it('shows the working under the amount the card shows fewer times than the steps hold it only when one figure filled every one', async () => {
      const half = reads.refs.figureRef('spec/half', { of: 'app', cents: moneyFromCents(9_000), currency: EURO }, HALF_OF_180)
      const firstPartOnly: AppProposer = {
        ...splitCard,
        check: async (title, steps, cited) => {
          const card = await splitCard.check(title, steps, cited)
          return 'refused' in card ? card : { ...card, groups: card.groups.map((group) => ({ ...group, lines: group.lines.slice(0, 1) })) }
        },
      }

      expect(await workingsOnCard([`[${half}]`, half], firstPartOnly)).toEqual([HALF_OF_180])
      expect(await workingsOnCard([90, `[${half}]`], firstPartOnly)).toEqual([undefined])
    })
  })

  it('asks for no yes to read when the proposer reads no books, and still needs it when it does', async () => {
    expect((await propose(stubProposer(false, []), 'a1')).isError).toBe(false)
    const seen: ProposalStep[][] = []
    expect((await propose(stubProposer(true, seen), 'a1')).isError).toBe(true)
    expect(seen).toEqual([])
  })
})

describe('a schema that takes a list or null', () => {
  const LABELS: StrictSchema = { type: ['array', 'null'], items: { type: 'string' } }

  it('takes null or a list of its items, and says what else is wrong where', () => {
    expect(schemaProblems(null, LABELS)).toEqual([])
    expect(schemaProblems(['trip', 'flat'], LABELS)).toEqual([])
    expect(schemaProblems(['trip', 3], LABELS, 'labels')).toEqual(['labels.1 is not text'])
    expect(schemaProblems('trip', LABELS, 'labels')).toEqual(['labels is not a list'])
  })
})
