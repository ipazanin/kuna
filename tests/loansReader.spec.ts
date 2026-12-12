import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'

import { loansAssistant } from '../src/apps/loans/assistant/loansAssistant'
import { loansReader } from '../src/apps/loans/assistant/loansReader'
import { LOANS_OPERATIONS } from '../src/apps/loans/assistant/operations/loansOperations'
import { INFORMAL_LOAN_WRITES } from '../src/apps/loans/informalLoans/application/informalLoanWrites'
import { BANK_LOAN_RECORDS, INFORMAL_LOAN_RECORDS, LOAN_SCENARIO_RECORDS } from '../src/apps/loans/workbook/domain/loanKinds'
import { catalogueOf } from '../src/shared/ai/application/catalogue'
import { findRecords } from '../src/shared/ai/application/chatReads'
import { runChatTool } from '../src/shared/ai/application/chatTools'
import type { ChatChip, ChatTools } from '../src/shared/ai/application/chatTools'
import { keyOfRecordId } from '../src/shared/storage/domain/recordId'
import { kunaAssistant } from '../src/shell/assistant/kunaAssistant'
import { KUNA_CHAT } from '../src/shell/assistant/kunaChat'
import type { ChatReads, FindRecordsInput } from '../src/shared/ai/application/chatReads'
import { chatRefs } from '../src/shared/ai/domain/chatRefs'
import { newPseudonyms } from '../src/shared/privacy/domain/pseudonyms'
import { recordIdOf } from '../src/shared/storage/domain/recordId'
import { bankLoanFigures } from '../src/apps/loans/bankLoans/domain/bankLoanFigures'
import { workedOffers } from '../src/apps/loans/scenarios/domain/workedScenario'
import type { AppReader, ReadableField, ReportFigure } from '../src/shared/app/assistantReader'
import { civil } from './fixtures/ledger'
import { informalLoan } from './fixtures/loans'
import { EXAMPLE_RECORDS, loansDesk } from './fixtures/loansDesk'
import { exampleInput } from './fixtures/exampleInput'
import { forgetCaches } from './fixtures/writeBack'

const used = new Set<string>()
afterEach(async () => forgetCaches(used))

async function readerOfDesk(): Promise<{ readonly reader: AppReader; readonly desk: Awaited<ReturnType<typeof loansDesk>> }> {
  const desk = await loansDesk(used)
  return { desk, reader: loansReader({ status: () => 'open', book: () => desk.store.state.workbook, statementPayments: () => [] }) }
}

/** The chat's reads over the desk's Loans, with Anonymise on and the people Loans names known. */
function chatReadsOf(desk: Awaited<ReturnType<typeof loansDesk>>): ChatReads {
  const reading = { status: () => 'open' as const, book: () => desk.store.state.workbook, statementPayments: () => [] }
  return {
    readers: new Map([['loans', { name: 'Loans', reader: loansReader(reading) }]]),
    pseudonyms: newPseudonyms(),
    refs: chatRefs(),
    anonymising: () => true,
    persons: () => loansAssistant(reading).persons(),
    mayRead: () => true,
  }
}

function everyRecord(kind: string): FindRecordsInput {
  return { app: 'loans', kind, query: null, from: null, to: null, refs: [], filters: [], sort: [], fields: [], only: null, limit: null, cursor: null }
}

function fieldsOf(reader: AppReader, kind: string, id: string): Readonly<Record<string, ReadableField>> {
  const row = reader.kinds
    .find((candidate) => candidate.name === kind)!
    .rows()
    .find((candidate) => candidate.id === id)!
  return Object.fromEntries(row.fields.map((field) => [field.name, field]))
}

function figureOf(figures: readonly ReportFigure[], label: string): ReportFigure {
  const figure = figures.find((candidate) => candidate.label === label)
  if (figure === undefined) throw new Error(`No figure ${label} among ${figures.map((candidate) => candidate.label).join(' | ')}`)
  return figure
}

describe('what the chat reads of Loans', () => {
  it('reads the ten kinds, with each rate as a percent and each amount in euros', async () => {
    const { reader } = await readerOfDesk()
    expect(reader.kinds.map((kind) => kind.name)).toEqual([
      'bank-loan',
      'rate-period',
      'extra-payment',
      'late-instalment',
      'loan-share',
      'informal-loan',
      'movement',
      'loan-scenario',
      'loan-try',
      'scenario-change',
    ])
    expect(fieldsOf(reader, 'rate-period', EXAMPLE_RECORDS['rate-period-later']!)['rate']).toMatchObject({ exposure: 'plain', value: '4%' })
    expect(fieldsOf(reader, 'bank-loan', EXAMPLE_RECORDS['bank-loan']!)['principal']).toMatchObject({ of: 'app', cents: 120000, currency: 'EUR' })
    expect(fieldsOf(reader, 'informal-loan', EXAMPLE_RECORDS['informal-loan']!)['counterparty']).toMatchObject({ exposure: 'party', value: 'Ana' })
  })

  it('reads offers with their terms as lines and saved tries with the loan they start from, as two kinds', async () => {
    const { reader } = await readerOfDesk()
    const idsOf = (kind: string) =>
      reader.kinds
        .find((candidate) => candidate.name === kind)!
        .rows()
        .map((row) => row.id)
    expect(idsOf('loan-scenario')).toEqual([EXAMPLE_RECORDS['loan-scenario']])
    expect(idsOf('loan-try')).toEqual([EXAMPLE_RECORDS['loan-try']])
    const offer = fieldsOf(reader, 'loan-scenario', EXAMPLE_RECORDS['loan-scenario']!)
    expect(offer['offer']).toMatchObject({ value: expect.arrayContaining(['amount borrowed 100000.00 EUR', 'instalments 240']) })
    const tried = fieldsOf(reader, 'loan-try', EXAMPLE_RECORDS['loan-try']!)
    expect(tried['loan']).toMatchObject({ exposure: 'ref', to: 'bank-loan', ids: [EXAMPLE_RECORDS['bank-loan']] })
    const changes = reader.kinds.find((kind) => kind.name === 'scenario-change')!.rows()
    expect(changes.flatMap((row) => row.fields.filter((field) => field.exposure === 'ref' && field.name !== 'id' && field.ids.length > 0).map((field) => field.name))).toEqual(
      expect.arrayContaining(['offer', 'try']),
    )
    expect(changes.map((row) => row.fields.find((field) => field.name === 'on'))).toEqual(
      expect.arrayContaining([expect.objectContaining({ value: '2027-01-01' }), expect.objectContaining({ value: '2026-09-01' })]),
    )
  })

  it('sends the person of an owed-to-you loan under an alias with Anonymise on, in the counterparty and in the name', async () => {
    const desk = await loansDesk(used)
    const owedToYou = informalLoan({ id: recordIdOf(INFORMAL_LOAN_RECORDS, 'to-ivana'), name: 'To Ivana', counterparty: 'Ivana', direction: 'owed-to-you' })
    await desk.store.write('Lent', (unit) => unit.of(INFORMAL_LOAN_WRITES).add(owedToYou))
    const reads = chatReadsOf(desk)

    const answer = await findRecords(everyRecord('informal-loan'), reads)

    expect(answer.isError).toBe(false)
    expect(answer.text).not.toMatch(/Ivana/)
    const sent = (JSON.parse(answer.text) as { records: Record<string, string>[] }).records.find((record) => record['direction'] === 'owed-to-you')!
    expect([sent['counterparty'], sent['name']]).toEqual(['Person 1', 'To Person 1'])
  })

  it("lets an answer quote a rate and an offer's terms Kuna wrote as text, without calling them figures it did not compute", async () => {
    const desk = await loansDesk(used)
    const reads = chatReadsOf(desk)

    await findRecords(everyRecord('rate-period'), reads)
    await findRecords(everyRecord('loan-scenario'), reads)

    expect(reads.refs.holdsStrayFigure('Your rate goes from 3.5% to 4% in August.')).toBe(false)
    expect(reads.refs.holdsStrayFigure('The offer lends 100,000.00 EUR.')).toBe(false)
    expect(reads.refs.holdsStrayFigure('Your rate goes to 4.25%.')).toBe(true)
  })

  it('links a bank loan, an informal loan, a movement and an offer to their own pages, and a try to its bank loan', async () => {
    const { reader } = await readerOfDesk()
    expect(Object.fromEntries(reader.kinds.flatMap((kind) => (kind.page === undefined ? [] : [[kind.name, kind.page]])))).toEqual({
      'bank-loan': '/loans/bank-loan',
      'informal-loan': '/loans/informal-loan',
      movement: '/loans/informal-loan/movement',
      'loan-scenario': '/loans/scenario',
      'loan-try': '/loans/bank-loan',
    })
  })

  it("shows a try's ref as its bank loan's page and an offer's ref as its Scenario page, never a missing Scenario page", async () => {
    const desk = await loansDesk(used)
    const reads = chatReadsOf(desk)
    const reading = { status: () => 'open' as const, book: () => desk.store.state.workbook, statementPayments: () => [] }
    const loans = { id: 'loans', name: 'Loans', purpose: 'Your loans.', screens: [], assistant: loansAssistant(reading) }
    const catalogue = catalogueOf([loans], { ...KUNA_CHAT, assistant: kunaAssistant() })
    const chips: ChatChip[] = []
    const tools: ChatTools = { catalogue, reads, attachments: [], readsPdf: true, cited: [], showChip: (chip) => chips.push(chip), showProposal: () => undefined, showWays: () => undefined }
    const show = (ref: string) => runChatTool(tools, { id: 'call', name: 'show_screen', args: { route: ref, params: [] } })

    const tryRef = reads.refs.recordRef({ app: 'loans', kind: 'loan-try', id: EXAMPLE_RECORDS['loan-try']! })
    const offerRef = reads.refs.recordRef({ app: 'loans', kind: 'loan-scenario', id: EXAMPLE_RECORDS['loan-scenario']! })
    expect((await show(tryRef)).isError).toBe(false)
    expect((await show(offerRef)).isError).toBe(false)

    const book = desk.store.state.workbook!
    const loan = book.bankLoans.find((held) => held.loan.id === EXAMPLE_RECORDS['bank-loan'])!.loan.id
    const offer = book.scenarios.find((held) => held.scenario.id === EXAMPLE_RECORDS['loan-scenario'])!.scenario.id
    const [toLoan, toOffer] = chips.map((chip) => (chip.kind === 'screen' ? chip.to : ''))
    expect(toLoan).toBe(`/loans/bank-loan?loan=${keyOfRecordId(BANK_LOAN_RECORDS, loan)}`)
    expect(toOffer).toBe(`/loans/scenario?scenario=${keyOfRecordId(LOAN_SCENARIO_RECORDS, offer)}`)
  })
})

describe("Loans' reports", () => {
  it('counts what each loan owes on a day as its page does, and names an informal loan by its start, never its person', async () => {
    const { reader, desk } = await readerOfDesk()
    const balances = reader.reports.find((report) => report.id === 'balances')!
    const figures = balances.figures('2026-07-01')
    const book = desk.store.state.workbook!
    const owed = bankLoanFigures(book.bankLoans[0]!, civil('2026-07-01'))!.owed
    expect(figureOf(figures, 'bank loan from Example Bank paid out 2026-01-05: owed')).toMatchObject({ cents: owed })
    expect(figureOf(figures, 'informal loan started 2026-03-01: you owe, below zero when they owe you')).toMatchObject({ cents: 250000 })
    expect(figures.map((figure) => figure.label).join(' ')).not.toMatch(/Ana/)
    expect(() => balances.figures('July')).toThrow(RangeError)
  })

  it("compares the offers with Kuna's EKS, as the Scenarios screen works them out", async () => {
    const { reader, desk } = await readerOfDesk()
    const figures = reader.reports.find((report) => report.id === 'offers')!.figures(null)
    const [worked] = workedOffers(desk.store.state.workbook!.scenarios)
    const named = 'offer from Example Bank of 100000.00 EUR over 240 instalments at 3.5% fixed first, 0.00 EUR up front'
    expect(figureOf(figures, `${named}: total paid`)).toMatchObject({ cents: worked!.outcome!.total })
    // 3.5% a year paid monthly comes to an effective 3.56%.
    expect(figureOf(figures, `${named}: Kuna's EKS estimate`)).toMatchObject({ basisPoints: 356 })
  })

  it('gives the instalments your statements paid and those they do not show, from the first linked one on, and says when Spending did not open', async () => {
    const { desk } = await readerOfDesk()
    const loan = desk.store.state.workbook!.bankLoans[0]!.loan.id
    const payments = [
      { kind: 'instalment' as const, loan, due: civil('2026-03-05'), booked: civil('2026-03-11') },
      { kind: 'instalment' as const, loan, due: civil('2026-04-05'), booked: civil('2026-04-03') },
    ]
    const reader = loansReader({ status: () => 'open', book: () => desk.store.state.workbook, statementPayments: () => payments })
    const named = 'bank loan from Example Bank paid out 2026-01-05'

    const figures = reader.reports.find((report) => report.id === 'statements')!.figures('2026-07-01')

    expect(figures.map((figure) => figure.label)).toEqual([
      `${named}: instalment due 2026-03-05, what you pay, paid 2026-03-11 as your statement shows, which overrules the late-instalment record of 2026-03-09`,
      `${named}: instalment due 2026-04-05, what you pay, paid 2026-04-03 as your statement shows`,
      `${named}: instalment due 2026-05-05, what you pay, not seen in your statement`,
      `${named}: instalment due 2026-06-05, what you pay, not seen in your statement`,
    ])
    const unchecked = loansReader({ status: () => 'open', book: () => desk.store.state.workbook, statementPayments: () => 'unchecked' })
    expect(unchecked.reports.find((report) => report.id === 'statements')!.figures(null)).toEqual([{ label: 'instalments checked against your statements, as Spending did not open', count: 0 }])
  })

  it('keeps two offers alike apart, with a number after the second', async () => {
    const { reader, desk } = await readerOfDesk()
    const copy = LOANS_OPERATIONS.find((operation) => operation.name === 'copy-scenario')!
    await desk.propose([{ op: 'copy-scenario', input: exampleInput(copy, desk, EXAMPLE_RECORDS) }])
    expect((await desk.accept()).kind).toBe('done')

    const labels = reader.reports
      .find((report) => report.id === 'offers')!
      .figures(null)
      .map((figure) => figure.label)

    expect(labels.filter((label) => label.endsWith(': total paid'))).toEqual([
      'offer from Example Bank of 100000.00 EUR over 240 instalments at 3.5% fixed first, 0.00 EUR up front: total paid',
      'offer from Example Bank of 100000.00 EUR over 240 instalments at 3.5% fixed first, 0.00 EUR up front (2): total paid',
    ])
  })
})
