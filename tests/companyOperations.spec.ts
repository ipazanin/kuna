import { HELD_STATEMENT_RECORDS } from '../src/apps/company/workbook/domain/coreKinds'
import 'fake-indexeddb/auto'
import { FILE_OPEN } from './fixtures/browserFile'
import { afterEach, describe, expect, it } from 'vitest'

import { companyAssistant } from '../src/apps/company/assistant/companyAssistant'
import { companyOperations, companyProposer } from '../src/apps/company/assistant/operations/companyOperations'
import { HR_DOO_ASSISTANT } from '../src/apps/company/packs/hr-doo/assistant/hrDooAssistant'
import { catalogueOf } from '../src/shared/ai/application/catalogue'
import { kunaAssistant } from '../src/shell/assistant/kunaAssistant'
import { KUNA_CHAT } from '../src/shell/assistant/kunaChat'
import { INVOICING_OPERATIONS } from '../src/apps/company/assistant/operations/invoicingOperations'
import { COUNTERPARTY_OPERATIONS } from '../src/apps/company/assistant/operations/counterpartyOperations'
import { LABEL_OPERATIONS } from '../src/apps/company/assistant/operations/labelOperations'
import { labelRows } from '../src/apps/company/labels/application/labelWrites'
import type { RecordKind } from '../src/shared/storage/domain/recordKind'
import { KEPT_BY_KUNA, fieldName, fieldsInLabel } from '../src/apps/company/assistant/operations/proposalLines'
import { installedPack } from '../src/apps/company/packs/packContribution'
import { companySettingLabel } from '../src/apps/company/settings/application/words'
import { hrDooOperations } from '../src/apps/company/packs/hr-doo/assistant/operations/packOperations'
import { packDescriber } from '../src/apps/company/packs/hr-doo/assistant/operations/proposalLines'
import { words } from '../src/apps/company/assistant/operations/words'
import { RULE_CONDITION_FIELDS } from '../src/apps/company/assistant/ruleConditionFields'
import { words as ruleWords } from '../src/apps/company/rules/domain/words'
import { words as ruleFormWords } from '../src/apps/company/rules/presentation/words'
import { proposalGroupsOf } from '../src/apps/company/assistant/operations/proposalLines'
import { transcribedStatement } from '../src/apps/company/imports/domain/importedStatement'
import { ACCOUNT_RECORDS, CATEGORY_RECORDS, COUNTERPARTY_RECORDS, ITEM_RECORDS, LABEL_RECORDS, LEDGER_RECORDS, RULE_RECORDS } from '../src/apps/company/workbook/domain/coreKinds'
import { counterpartyIdentity, counterpartyReadingOf } from '../src/apps/company/counterparties/domain/counterpartyIdentity'
import { storedItemsOfRow } from '../src/apps/company/workbook/domain/rowItems'
import { storedItemIdOf } from '../src/apps/company/transactions/application/itemWrites'
import { wholeItemId } from '../src/apps/company/workbook/domain/splits'
import { words as sharedWords } from '../src/shared/app/words'
import { parseCivilDate } from '../src/shared/calendar/civilDate'
import { moneyFromAmount } from '../src/shared/money/money'
import type { RuledChange } from '../src/shared/storage/application/recordWrites'
import { recordsOf } from '../src/shared/storage/domain/recordsRead'
import { writeRulesChange } from '../src/apps/company/rules/application/ruleWrites'
import { moveToItems } from '../src/apps/company/workbook/application/rowIdWrites'
import { storesItems } from '../src/apps/company/workbook/domain/rowItems'
import { companyDesk, deskPorts, mailDraftsHeld } from './fixtures/companyDesk'
import type { CompanyDesk } from './fixtures/companyDesk'
import { fakeCompanyBooks, readingOf } from './fixtures/companyChatBooks'
import { forgetCaches } from './fixtures/writeBack'
import { expectCountsOfChanges } from './fixtures/cardCounts'
import { storedDataOn } from './fixtures/cardValues'
import { exampleInput } from './fixtures/exampleInput'
import { exampleAmountPaths, otherCurrencyFigure, otherCurrencyRefusal, withRefAt } from './fixtures/otherCurrencyFigures'
import { NO_RATES } from '../src/shared/money/rateBook'
import { en as companyBookWords } from '../src/apps/company/workbook/application/words'
import { pinLanguage, unpinLanguage } from './support/pinnedLanguage'

const used = new Set<string>()
afterEach(async () => forgetCaches(used))

/** A statement the last folder sync held back: the account with no rows yet, which it starts at its opening. */
const HELD = [
  {
    statement: transcribedStatement(
      'fresh',
      'fresh-statement-001',
      moneyFromAmount(200),
      moneyFromAmount(150),
      [{ date: parseCivilDate('2026-10-20')!, amount: moneyFromAmount(-50), counterparty: 'Supplier', counterpartyIban: '', description: 'Goods' }],
      'ask',
    ),
  },
]

/** The record each operation's example names, by the name it gives it, as the reader's ids: a row's id, and a category's, an account's or a rule's short name. */
function exampleRecords(desk: CompanyDesk): Readonly<Record<string, string>> {
  return {
    'ledger-row-waiting': desk.row('REF-9').id,
    'ledger-row': desk.row('REF-6').id,
    'ledger-row-confirmed': desk.row('REF-2').id,
    'ledger-row-dismissed': desk.row('REF-6').id,
    'ledger-row-split': desk.row('REF-7').id,
    category: 'equipment',
    'category-other': 'office',
    'category-unused': 'spare',
    account: 'main',
    'account-unused': 'fresh',
    rule: 'merchant-model',
    'held-statement-1': desk.store.state.workbook!.heldStatements[0]!.id,
    recipe: String(desk.store.state.workbook!.recipes[0]!.id),
  }
}

/** A field's value as the card reads it, where an empty text, an empty list and a missing value all say nothing. */
function said(value: unknown): unknown {
  return value === undefined || value === '' || (Array.isArray(value) && value.length === 0) ? null : value
}

/** The names of the fields a change sets, but for those Kuna keeps and, on an add, those its label already names. */
function namesSet(kind: RecordKind<unknown>, before: Readonly<Record<string, unknown>> | null, after: Readonly<Record<string, unknown>>): string[] {
  const labelled = before === null ? fieldsInLabel(kind) : new Set<string>()
  const fields = [...new Set([...Object.keys(before ?? {}), ...Object.keys(after)])].filter((field) => !KEPT_BY_KUNA.has(field) && !labelled.has(field))
  const altered = fields.filter((field) => JSON.stringify(said(before?.[field])) !== JSON.stringify(said(after[field])))
  return altered.map((field) => fieldName(field))
}

/** Company's own ledger, import and settings operations. The invoicing and pack operations have specs of their own over books that hold what their examples name. */
const OPERATIONS = companyOperations(deskPorts({ heldStatements: () => HELD, pack: null })).filter(
  (operation) => !INVOICING_OPERATIONS.operations.some((invoicing) => invoicing.name === operation.name),
)

/** The desk's books moved to items with a label, Berlin, on every part of the split row, so the label operations' examples have what they name. */
async function labelledDesk(): Promise<CompanyDesk> {
  const desk = await companyDesk(
    used,
    { heldStatements: () => HELD },
    {
      labels: [
        ['name', 'id'],
        ['Berlin', 'berlin'],
      ],
    },
  )
  await desk.store.write('Moved', (unit) => moveToItems(unit, { records: desk.store.state.records!, workbook: desk.store.state.workbook! }))
  const [berlin] = desk.store.state.workbook!.labels
  await desk.store.write('Labelled', (unit) => labelRows(unit, desk.store.state.records!, [desk.row('REF-7')], berlin!.id, true))
  return desk
}

/** A made-up IBAN whose check digits hold, which the desk's merged counterparty holds. */
const MARKET_IBAN = 'HR1210010051863000160'

/** The desk's books with MARKET ONE merged from its two card spellings and an IBAN, so the counterparty operations' examples have what they name. */
function mergedDesk(): Promise<CompanyDesk> {
  return companyDesk(
    used,
    { heldStatements: () => HELD },
    {
      counterparties: [
        ['names', 'ibans', 'note', 'id'],
        ['MARKET ONE\nMARKET ONE ZAGREB', MARKET_IBAN, '', 'market'],
      ],
    },
  )
}

describe('every Company operation', () => {
  it.each(OPERATIONS.map((operation) => [operation.name, operation] as const))(
    'has an example that passes the checks of the books, and a card that names every field it sets: %s',
    async (_name, operation) => {
      const desk = LABEL_OPERATIONS.operations.includes(operation)
        ? await labelledDesk()
        : COUNTERPARTY_OPERATIONS.operations.includes(operation)
          ? await mergedDesk()
          : await companyDesk(used, { heldStatements: () => HELD })
      const label = desk.store.state.workbook!.labels[0]?.id
      const counterparty = desk.store.state.workbook!.counterparties[0]?.id

      const answer = await desk.propose([
        {
          op: operation.name,
          input: exampleInput(operation, desk, { ...exampleRecords(desk), ...(label === undefined ? {} : { label }), ...(counterparty === undefined ? {} : { counterparty }) }),
        },
      ])

      expect(answer.text).toContain('The card shows')
      expect(answer.isError).toBe(false)
      const [card] = desk.cards
      expectCountsOfChanges(card!)
      expect(storedDataOn(card!)).toEqual([])
      const { changes } = (card!.held as { readonly changes?: readonly RuledChange[] }).changes === undefined ? { changes: [] } : (card!.held as { readonly changes: readonly RuledChange[] })
      const linesTaken = new Map<string, number>()
      for (const { change } of changes) {
        if (change.verb === 'repair' || change.verb === 'discard') continue
        const group = card!.groups.find((candidate) => candidate.verb === change.verb && candidate.noun === change.kind.noun)!
        const at = linesTaken.get(`${change.verb}/${change.kind.name}`) ?? 0
        linesTaken.set(`${change.verb}/${change.kind.name}`, at + 1)
        if (change.verb === 'remove') continue
        const before = change.verb === 'change' ? (change.before as Readonly<Record<string, unknown>>) : null
        const shown = group.lines[at]!.fields.map((field) => field.name)
        const rolesShownAsTaxClass = shown.includes(words.fields.taxClass)
        const after = change.after as Readonly<Record<string, unknown>>
        const familyAsBucket = change.kind.name === CATEGORY_RECORDS.name && after['family'] === after['bucket']
        const expected = namesSet(change.kind, before, after).filter((name) => !(rolesShownAsTaxClass && name === words.fields.roles) && !(familyAsBucket && name === words.fields.family))
        expect(shown).toEqual(expect.arrayContaining(expected))
      }
      const accepted = await desk.accept()
      expect(accepted.kind).toBe('done')
      if (accepted.kind === 'done') expect(await accepted.undo!()).toEqual({ kind: 'undone' })
    },
  )

  it.each(exampleAmountPaths(OPERATIONS))('refuses a figure in another currency than the books: %s %s', async (_name, path, operation) => {
    const desk = await companyDesk(used, { heldStatements: () => HELD })
    const ref = otherCurrencyFigure(desk.reads.refs)

    const answer = await desk.propose([{ op: operation.name, input: withRefAt(exampleInput(operation, desk, exampleRecords(desk)), path, ref) }])

    expect(answer).toMatchObject({ text: otherCurrencyRefusal(ref), isError: true })
    expect(desk.cards).toEqual([])
  })
})

describe('filing rows', () => {
  it('files a waiting row as a person would, and Undo puts it back', async () => {
    const desk = await companyDesk(used)
    const waiting = desk.row('REF-9')
    await desk.propose([{ op: 'file-row', input: { row: desk.ref(LEDGER_RECORDS.name, waiting.id), category: desk.ref(CATEGORY_RECORDS.name, 'office') } }])
    const accepted = await desk.accept()
    expect(desk.row('REF-9')).toMatchObject({ category: 'office', flaggedBy: 'ivan' })
    if (accepted.kind === 'done') await accepted.undo!()
    expect(desk.row('REF-9')).toMatchObject({ category: 'unknown', flaggedBy: 'ai' })
  })

  it('refuses a category for money in on money out', async () => {
    const desk = await companyDesk(used)
    const answer = await desk.propose([{ op: 'file-row', input: { row: desk.ref(LEDGER_RECORDS.name, desk.row('REF-9').id), category: desk.ref(CATEGORY_RECORDS.name, 'revenue') } }])
    expect(answer.isError).toBe(true)
    expect(answer.text).toContain('revenue takes money in')
  })

  it('warns on a confirmed row it files elsewhere', async () => {
    const desk = await companyDesk(used)
    await desk.propose([{ op: 'file-row', input: { row: desk.ref(LEDGER_RECORDS.name, desk.row('REF-6').id), category: desk.ref(CATEGORY_RECORDS.name, 'office') } }])
    const lines = desk.cards[0]!.groups.flatMap((group) => group.lines)
    expect(lines.map((line) => line.warning)).toContain(sharedWords.confirmedRowMoves)
  })
})

describe('filing rows against a rule', () => {
  it('says on the card when a rule files rows like this one elsewhere, as Change category does', async () => {
    const desk = await companyDesk(used)
    await desk.propose([{ op: 'file-row', input: { row: desk.ref(LEDGER_RECORDS.name, desk.row('REF-5').id), category: desk.ref(CATEGORY_RECORDS.name, 'office') } }])
    const warnings = desk.cards[0]!.groups.flatMap((group) => group.notes).map((note) => note.text)
    expect(warnings.some((warning) => warning.includes('merchant-model'))).toBe(true)
  })
})

describe('rules', () => {
  const conditionsLeft = Object.fromEntries(RULE_CONDITION_FIELDS.map((field) => [field.name, null]))
  const ruleInput = (desk: CompanyDesk, fields: Record<string, unknown>) => ({
    row: null,
    category: desk.ref(CATEGORY_RECORDS.name, 'office'),
    name: null,
    on: null,
    before: null,
    labels: [],
    ...conditionsLeft,
    confidence: null,
    note: null,
    ...fields,
  })
  const changeRuleInput = (desk: CompanyDesk, id: string, fields: Record<string, unknown>) => ({
    rule: desk.ref(RULE_RECORDS.name, id),
    name: null,
    category: null,
    labels: null,
    on: null,
    before: null,
    last: null,
    ...conditionsLeft,
    confidence: null,
    note: null,
    ...fields,
  })
  const storedRule = (desk: CompanyDesk, id: string) => desk.store.state.workbook!.rules.find((rule) => rule.id === id)!

  it('adds a rule and files the waiting rows it settles in the same write, with one Undo', async () => {
    const desk = await companyDesk(used)
    await desk.propose([{ op: 'add-rule', input: ruleInput(desk, { payeeWords: 'MARKET' }) }])
    const card = desk.cards[0]!
    expect(card.groups.map((group) => group.noun)).toEqual([RULE_RECORDS.noun, LEDGER_RECORDS.noun])
    const accepted = await desk.accept()
    expect(desk.row('REF-8')).toMatchObject({ category: 'office', flaggedBy: 'rule' })
    expect(desk.store.state.workbook!.rules.map((rule) => rule.id)).toContain('office-market')
    if (accepted.kind === 'done') await accepted.undo!()
    expect(desk.row('REF-8')).toMatchObject({ flaggedBy: 'ai' })
    expect(desk.store.state.workbook!.rules.map((rule) => rule.id)).not.toContain('office-market')
  })

  it('puts the label it takes on the waiting rows the rule settles, and on the rule', async () => {
    const desk = await labelledDesk()
    const berlin = desk.store.state.workbook!.labels[0]!
    await desk.propose([{ op: 'add-rule', input: ruleInput(desk, { payeeWords: 'MARKET', labels: [desk.ref(LABEL_RECORDS.name, berlin.id)] }) }])
    await desk.accept()
    expect(storedRule(desk, 'office-market').labels).toEqual([berlin.id])
    expect(storedItemsOfRow(desk.store.state.records!.items, desk.row('REF-8')).map((item) => item.labels)).toEqual([[berlin.id]])
  })

  it('takes labels in place of the labels of a rule it changes, takes them all off with an empty list, and refuses one on books from before items', async () => {
    const labelled = await labelledDesk()
    const berlin = labelled.store.state.workbook!.labels[0]!
    await labelled.propose([{ op: 'change-rule', input: changeRuleInput(labelled, 'merchant-model', { labels: [labelled.ref(LABEL_RECORDS.name, berlin.id)] }) }])
    await labelled.accept()
    expect(storedRule(labelled, 'merchant-model').labels).toEqual([berlin.id])

    await labelled.propose([{ op: 'change-rule', input: changeRuleInput(labelled, 'merchant-model', { labels: [] }) }])
    await labelled.accept()
    expect(storedRule(labelled, 'merchant-model').labels).toBeUndefined()

    const before = await companyDesk(
      used,
      {},
      {
        labels: [
          ['name', 'id'],
          ['Berlin', 'berlin'],
        ],
      },
    )
    const answer = await before.propose([{ op: 'add-rule', input: ruleInput(before, { payeeWords: 'MARKET', labels: [before.ref(LABEL_RECORDS.name, before.store.state.workbook!.labels[0]!.id)] }) }])
    expect(answer.isError).toBe(true)
  })

  it('re-files each confirmed row the rule now files elsewhere, each on its own warned line, with one Undo', async () => {
    const desk = await companyDesk(used)
    await desk.propose([{ op: 'add-rule', input: ruleInput(desk, { payeeWords: 'Desk' }) }])
    const ledger = desk.cards[0]!.groups.find((group) => group.noun === LEDGER_RECORDS.noun)!
    expect(ledger.lines.map((line) => [line.label, line.warning])).toEqual([['Desk Co', sharedWords.confirmedRowMoves]])
    const accepted = await desk.accept()
    expect(desk.row('REF-6')).toMatchObject({ category: 'office', flaggedBy: 'rule' })
    if (accepted.kind === 'done') expect((await accepted.undo!()).kind).toBe('undone')
    expect(desk.row('REF-6')).toMatchObject({ category: 'equipment', flaggedBy: 'ivan' })
    expect(desk.store.state.workbook!.rules.map((rule) => rule.id)).not.toContain('office-desk')
  })

  it('warns on the item of a confirmed row it re-files in books that keep items on their own tab', async () => {
    const desk = await companyDesk(used)
    await desk.store.write('Moved', (unit) => moveToItems(unit, { records: desk.store.state.records!, workbook: desk.store.state.workbook! }))
    await desk.propose([{ op: 'add-rule', input: ruleInput(desk, { payeeWords: 'Desk' }) }])
    const items = desk.cards[0]!.groups.find((group) => group.noun === ITEM_RECORDS.noun)!
    expect(items.lines.map((line) => [line.label, line.warning])).toEqual([['Desk Co · 7 Oct 2026 · Office', sharedWords.confirmedRowMoves]])
  })

  it('warns on a confirmed row another rule now decides, and leaves it filed', async () => {
    const desk = await companyDesk(used)
    await desk.propose([{ op: 'add-rule', input: ruleInput(desk, { payeeWords: 'Desk', confidence: 'review' }) }])
    const warned = desk.cards[0]!.groups.flatMap((group) => group.notes)
    expect(warned.map((note) => note.label)).toEqual(['Desk Co'])
    expect(warned[0]!.text).toBe(words.ruleDisagrees('Office'))
    await desk.accept()
    expect(desk.row('REF-6').category).toBe('equipment')
  })

  it('names a rule from its category and payee, unique among the rules and the earlier steps of its card, and shows the name with no order', async () => {
    const desk = await companyDesk(used)
    await desk.propose([
      { op: 'add-rule', input: ruleInput(desk, { payeeWords: 'Market One Čakovec d.o.o.' }) },
      { op: 'add-rule', input: ruleInput(desk, { payeeWords: 'Market One Čakovec d.o.o.', descriptionWords: 'Card' }) },
    ])
    const rules = desk.cards[0]!.groups.find((group) => group.noun === RULE_RECORDS.noun)!
    expect(rules.lines.map((line) => line.label)).toEqual(['office-market-one-cakovec', 'office-market-one-cakovec-2'])
    expect(rules.lines[0]!.fields.map((field) => field.after).join(' ')).not.toMatch(/tried at \d/)
  })

  it('takes the name a step gives, and refuses one another rule has', async () => {
    const desk = await companyDesk(used)
    await desk.propose([{ op: 'add-rule', input: ruleInput(desk, { name: 'office-market-one', payeeWords: 'MARKET' }) }])
    expect(desk.cards[0]!.groups[0]!.lines[0]!.label).toBe('office-market-one')
    const answer = await desk.propose([{ op: 'add-rule', input: ruleInput(desk, { name: 'Merchant-Model', payeeWords: 'MARKET' }) }])
    expect(answer).toMatchObject({ isError: true })
    expect(answer.text).toContain('already named Merchant-Model')
  })

  it("drafts a rule from a waiting row by that row's payee under the category given, never by its direction alone", async () => {
    const desk = await companyDesk(used)
    await desk.propose([{ op: 'add-rule', input: ruleInput(desk, { row: desk.ref(LEDGER_RECORDS.name, desk.row('REF-9').id), direction: 'out' }) }])
    await desk.accept()
    const rule = desk.store.state.workbook!.rules.find((candidate) => candidate.id === 'office-new-shop')!
    expect(rule.conditions.map((condition) => condition.column)).toContain('counterparty_contains')
    const answer = await desk.propose([{ op: 'add-rule', input: ruleInput(desk, { direction: 'out' }) }])
    expect(answer).toMatchObject({ isError: true })
  })

  it('adds a rule switched off, which files no row', async () => {
    const desk = await companyDesk(used)
    await desk.propose([{ op: 'add-rule', input: ruleInput(desk, { on: 'no', payeeWords: 'MARKET' }) }])
    await desk.accept()
    expect(desk.store.state.workbook!.rules.find((rule) => rule.id === 'office-market')!.enabled).toBe(false)
    expect(desk.row('REF-8')).toMatchObject({ flaggedBy: 'ai' })
  })

  it("refuses a revenue code that is not four digits with the rules tab's own reason", async () => {
    const desk = await companyDesk(used)
    const answer = await desk.propose([{ op: 'add-rule', input: ruleInput(desk, { payeeWords: 'MARKET', revenueCode: '123' }) }])
    expect(answer).toMatchObject({ isError: true })
    expect(answer.text).toContain(companyBookWords.problems.rules.revenueCode('123'))
  })

  it('takes a card purchase alone or beside the direction, and says each condition on the card', async () => {
    const desk = await companyDesk(used)
    expect((await desk.propose([{ op: 'add-rule', input: ruleInput(desk, { card: 'yes', direction: 'out' }) }])).isError).toBe(false)
    await desk.propose([{ op: 'add-rule', input: ruleInput(desk, { name: 'office-card-salary', card: 'yes', purpose: 'SALA' }) }])
    const said = desk.cards[1]!.groups[0]!.lines[0]!.fields.map((field) => field.after).join(' ')
    expect(said).toContain(ruleWords.conditions.card)
    expect(said).toContain(ruleWords.conditions.purposeIs('SALA'))
  })

  it('stores FALSE for a rule on rows with no IBAN, and drops a card purchase on change with card no', async () => {
    const desk = await companyDesk(used)
    await desk.propose([{ op: 'add-rule', input: ruleInput(desk, { name: 'office-cards', payeeWords: 'MARKET', card: 'yes', ibanPresent: 'no' }) }])
    await desk.accept()
    expect(storedRule(desk, 'office-cards').conditions).toEqual(expect.arrayContaining([{ column: 'is_card' }, { column: 'has_counterparty_iban', present: false }]))
    const stored = recordsOf(desk.store.state.records!.rules).find((row) => row.fields.rule === 'office-cards')!
    expect(stored.fields.has_counterparty_iban).toBe(false)

    await desk.propose([{ op: 'change-rule', input: changeRuleInput(desk, 'office-cards', { card: 'no' }) }])
    await desk.accept()
    expect(storedRule(desk, 'office-cards').conditions.map((condition) => condition.column)).not.toContain('is_card')
  })

  it('refuses a rule on the direction alone, as something to look for beyond it', async () => {
    const desk = await companyDesk(used)
    const answer = await desk.propose([{ op: 'change-rule', input: changeRuleInput(desk, 'merchant-model', { payeeWords: '', direction: 'out' }) }])
    expect(answer.text).toContain('beyond the direction')
  })

  it('says on the card where a rule moves among the rules, as first when it goes to the top', async () => {
    const desk = await companyDesk(used)
    await desk.propose([{ op: 'add-rule', input: ruleInput(desk, { payeeWords: 'MARKET' }) }])
    await desk.accept()
    await desk.propose([{ op: 'change-rule', input: changeRuleInput(desk, 'office-market', { before: desk.ref(RULE_RECORDS.name, 'merchant-model') }) }])

    const line = desk.cards[1]!.groups.find((group) => group.noun === RULE_RECORDS.noun)!.lines.find((candidate) => candidate.label === 'office-market')!
    expect(line.fields.map((field) => [field.name, field.before, field.after])).toEqual([[ruleFormWords.form.tried, ruleFormWords.form.last, ruleFormWords.form.first]])
  })

  it('leaves off the card the rules renumbered to make room for a move, and counts only the rule that moves', async () => {
    const desk = await companyDesk(used)
    const seeded = (rule: string, order: string, payee: string) => ({ rule, order, enabled: true, counterparty_contains: payee, category: 'office', confidence: 'rule' })
    await desk.store.write('Rules that share an order', (unit) => {
      writeRulesChange(unit, { appended: seeded('office-nobody', '100', 'NOBODY'), edited: [], removed: null })
      writeRulesChange(unit, { appended: seeded('office-noone', '200', 'NO ONE'), edited: [], removed: null })
    })
    // merchant-model and office-nobody share order 100, so moving office-noone between them renumbers office-nobody too.
    await desk.propose([{ op: 'change-rule', input: changeRuleInput(desk, 'office-noone', { before: desk.ref(RULE_RECORDS.name, 'office-nobody') }) }])

    const card = desk.cards[0]!
    const changes = (card.held as { readonly changes: readonly RuledChange[] }).changes
    expect(changes.filter(({ change }) => change.kind.name === RULE_RECORDS.name)).toHaveLength(2)
    const lines = card.groups.find((group) => group.noun === RULE_RECORDS.noun)!.lines
    expect(lines.map((line) => line.label)).toEqual(['office-noone'])
    expect(lines[0]!.fields.map((field) => [field.before, field.after])).toEqual([[ruleFormWords.form.last, ruleFormWords.form.before('office-nobody')]])
    expect(card.count).toBe(1)
  })

  it('renames a rule', async () => {
    const desk = await companyDesk(used)
    await desk.propose([{ op: 'change-rule', input: changeRuleInput(desk, 'merchant-model', { name: 'ai-services-model-api' }) }])
    expect((await desk.accept()).kind).toBe('done')
    expect(desk.store.state.workbook!.rules.map((candidate) => candidate.id)).toEqual(['ai-services-model-api'])
  })

  it('switches a rule off and moves it last, and deletes one on a card that shows the rule it deletes', async () => {
    const desk = await companyDesk(used)
    await desk.propose([{ op: 'change-rule', input: changeRuleInput(desk, 'merchant-model', { on: 'no', last: 'yes' }) }])
    expect((await desk.accept()).kind).toBe('done')
    expect(desk.store.state.workbook!.rules.find((candidate) => candidate.id === 'merchant-model')!.enabled).toBe(false)
    await desk.propose([{ op: 'delete-rule', input: { rule: desk.ref(RULE_RECORDS.name, 'merchant-model') } }])
    expect(desk.cards.at(-1)).toMatchObject({
      count: 1,
      groups: [{ verb: 'remove', lines: [{ label: 'merchant-model', fields: [{ before: expect.stringContaining('switched off'), after: null }] }] }],
    })
    await desk.accept()
    expect(desk.store.state.workbook!.rules).toEqual([])
  })
})

describe('splits and owner shares', () => {
  it('splits a row by shares with no cent lost, each part naming the row by its id, and Undo takes the split off', async () => {
    const desk = await companyDesk(used)
    const row = desk.row('REF-6')
    await desk.propose([
      {
        op: 'split-row',
        input: {
          row: desk.ref(LEDGER_RECORDS.name, row.id),
          by: 'share',
          parts: [
            { part: null, amount: 1, category: desk.ref(CATEGORY_RECORDS.name, 'equipment'), note: '' },
            { part: null, amount: 1, category: desk.ref(CATEGORY_RECORDS.name, 'office'), note: '' },
            { part: null, amount: 1, category: desk.ref(CATEGORY_RECORDS.name, 'travel'), note: '' },
          ],
        },
      },
    ])
    const accepted = await desk.accept()
    const split = desk.store.state.workbook!.splits.find((candidate) => candidate.row.id === row.id)!
    expect(split.parts.map((part) => part.amount).reduce((sum, amount) => sum + amount, 0)).toBe(row.amount)
    expect(split.parts.map((part) => part.amount)).toEqual([-2000, -2000, -2000])
    expect(row.rowId).not.toBeNull()
    const partIds = new Set(split.parts.map((part) => part.id))
    expect(desk.store.state.records!.splits.records.filter((stored) => partIds.has(stored.record.id)).map((stored) => stored.record.key.rowId)).toEqual([row.rowId, row.rowId, row.rowId])
    if (accepted.kind === 'done') await accepted.undo!()
    expect(desk.store.state.workbook!.splits.some((candidate) => candidate.row.id === row.id)).toBe(false)
  })

  it("refuses a part's category that is no ref Kuna handed out", async () => {
    const desk = await companyDesk(used)
    const answer = await desk.propose([
      {
        op: 'split-row',
        input: {
          row: desk.ref(LEDGER_RECORDS.name, desk.row('REF-6').id),
          by: 'share',
          parts: [
            { part: null, amount: 1, category: 'equipment', note: '' },
            { part: null, amount: 1, category: desk.ref(CATEGORY_RECORDS.name, 'office'), note: '' },
          ],
        },
      },
    ])
    expect(answer.text).toContain('parts.category is not a ref')
  })

  it('refuses amounts with no part that takes the rest', async () => {
    const desk = await companyDesk(used)
    const answer = await desk.propose([
      {
        op: 'split-row',
        input: {
          row: desk.ref(LEDGER_RECORDS.name, desk.row('REF-6').id),
          by: 'amount',
          parts: [
            { part: null, amount: 40, category: desk.ref(CATEGORY_RECORDS.name, 'equipment'), note: '' },
            { part: null, amount: 10, category: desk.ref(CATEGORY_RECORDS.name, 'office'), note: '' },
          ],
        },
      },
    ])
    expect(answer.text).toContain('Exactly one part takes the rest')
  })

  it('refuses amounts that leave the rest nothing', async () => {
    const desk = await companyDesk(used)
    const answer = await desk.propose([
      {
        op: 'split-row',
        input: {
          row: desk.ref(LEDGER_RECORDS.name, desk.row('REF-6').id),
          by: 'amount',
          parts: [
            { part: null, amount: 60, category: desk.ref(CATEGORY_RECORDS.name, 'equipment'), note: '' },
            { part: null, amount: null, category: desk.ref(CATEGORY_RECORDS.name, 'office'), note: '' },
          ],
        },
      },
    ])
    expect(answer.text).toContain('nothing is left for the rest')
  })

  it('splits a row by an amount and the rest, each with the row sign', async () => {
    const desk = await companyDesk(used)
    const row = desk.row('REF-6')
    await desk.propose([
      {
        op: 'split-row',
        input: {
          row: desk.ref(LEDGER_RECORDS.name, row.id),
          by: 'amount',
          parts: [
            { part: null, amount: 40, category: desk.ref(CATEGORY_RECORDS.name, 'equipment'), note: '' },
            { part: null, amount: null, category: desk.ref(CATEGORY_RECORDS.name, 'office'), note: '' },
          ],
        },
      },
    ])
    expect((await desk.accept()).kind).toBe('done')
    const split = desk.store.state.workbook!.splits.find((candidate) => candidate.row.id === row.id)!
    expect(split.parts.map((part) => part.amount)).toEqual([-4000, -2000])
  })

  it('keeps a split part the chat names by its ref, with its id and share, and refuses a part of another row', async () => {
    const desk = await companyDesk(used)
    const split = () => desk.store.state.workbook!.splits.find((candidate) => candidate.row.reference === 'REF-7')!
    const [larger, smaller] = split().parts
    const partRef = (id: string) => desk.ref(ITEM_RECORDS.name, id)
    const row = desk.ref(LEDGER_RECORDS.name, desk.row('REF-7').id)
    await desk.propose([
      {
        op: 'split-row',
        input: {
          row,
          by: 'share',
          parts: [
            { part: partRef(smaller!.id), amount: 3, category: desk.ref(CATEGORY_RECORDS.name, smaller!.category), note: 'Now the larger' },
            { part: partRef(larger!.id), amount: 1, category: desk.ref(CATEGORY_RECORDS.name, larger!.category), note: '' },
          ],
        },
      },
    ])
    expect((await desk.accept()).kind).toBe('done')

    expect(split().parts.map((part) => [part.id, part.note, part.ownerShare])).toEqual([
      [smaller!.id, 'Now the larger', smaller!.ownerShare],
      [larger!.id, larger!.note, larger!.ownerShare],
    ])
    const other = desk.row('REF-6')
    const refused = await desk.propose([
      {
        op: 'split-row',
        input: {
          row: desk.ref(LEDGER_RECORDS.name, other.id),
          by: 'share',
          parts: [
            { part: partRef(larger!.id), amount: 1, category: desk.ref(CATEGORY_RECORDS.name, 'office'), note: '' },
            { part: null, amount: 1, category: desk.ref(CATEGORY_RECORDS.name, 'travel'), note: '' },
          ],
        },
      },
    ])
    expect(refused.text).toContain("A part keeps only one of the row's own split parts.")
  })

  it('takes the one part of a row not split yet by its ref, which the first part keeps', async () => {
    const desk = await companyDesk(used)
    const row = desk.row('REF-6')
    await desk.propose([
      {
        op: 'split-row',
        input: {
          row: desk.ref(LEDGER_RECORDS.name, row.id),
          by: 'share',
          parts: [
            { part: null, amount: 1, category: desk.ref(CATEGORY_RECORDS.name, 'equipment'), note: '' },
            { part: desk.ref(ITEM_RECORDS.name, wholeItemId(row)), amount: 1, category: desk.ref(CATEGORY_RECORDS.name, 'office'), note: '' },
          ],
        },
      },
    ])
    expect((await desk.accept()).kind).toBe('done')
    const split = desk.store.state.workbook!.splits.find((candidate) => candidate.row.id === row.id)!
    expect(split.parts.map((part) => part.id)).toContain(storedItemIdOf(desk.store.state.records!, wholeItemId(row)))
  })

  it("sets a split part's share, and refuses a share on a row still waiting", async () => {
    const desk = await companyDesk(used)
    const second = desk.store.state.workbook!.splits.find((split) => split.row.reference === 'REF-7')!.parts[1]!
    await desk.propose([{ op: 'set-owner-share', input: { row: desk.ref(LEDGER_RECORDS.name, desk.row('REF-7').id), part: desk.ref(ITEM_RECORDS.name, second.id), share: 50 } }])
    await desk.accept()
    expect(desk.store.state.workbook!.splits.find((split) => split.row.reference === 'REF-7')!.parts.find((part) => part.id === second.id)!.ownerShare).toBe(50)
    const waiting = await desk.propose([{ op: 'set-owner-share', input: { row: desk.ref(LEDGER_RECORDS.name, desk.row('REF-8').id), part: null, share: 50 } }])
    expect(waiting.text).toContain('still waits on To review')
  })
})

describe('settings, categories and accounts', () => {
  it('never sets a key only a person sets', async () => {
    const desk = await companyDesk(used)
    for (const key of ['person_payees', 'review_label', 'invoice_folder_id', 'statements_folder', 'statements_mail_from', 'template_version']) {
      const answer = await desk.propose([{ op: 'set-setting', input: { key, value: 'x' } }])
      expect(answer.isError, key).toBe(true)
    }
    expect(desk.cards).toEqual([])
  })

  it("sets the subject of the bank's mail, which needs no Google consent", async () => {
    const desk = await companyDesk(used)

    const answer = await desk.propose([{ op: 'set-setting', input: { key: 'statements_mail_subject', value: 'Izvadak' } }])

    expect(answer.isError, answer.text).toBe(false)
    expect(desk.cards[0]!.groups.flatMap((group) => group.lines).map((line) => line.label)).toEqual(['Subject words'])
  })

  it("switches the bank's statement mail off, and leaves turning it on to the person, since that asks Google's consent", async () => {
    const desk = await companyDesk(used)
    for (const value of ['TRUE', '']) {
      const refused = await desk.propose([{ op: 'set-setting', input: { key: 'statements_mail', value } }])
      expect(refused.isError, value).toBe(true)
      expect(refused.text).toContain('/company/settings#mail')
    }

    const answer = await desk.propose([{ op: 'set-setting', input: { key: 'statements_mail', value: 'FALSE' } }])

    expect(answer.isError, answer.text).toBe(false)
    expect(desk.cards[0]!.groups.flatMap((group) => group.lines).map((line) => line.label)).toEqual(["Read the bank's statement mail"])
  })

  it('passes over a held statement once, which the chat then reads among the waiting ones no more', async () => {
    const desk = await companyDesk(used)
    const held = desk.store.state.workbook!.heldStatements[0]!
    const statement = desk.ref(HELD_STATEMENT_RECORDS.name, held.id)

    const answer = await desk.propose([{ op: 'pass-over-held-statement', input: { statement } }])
    expect(answer.isError, answer.text).toBe(false)
    expect((await desk.accept()).kind).toBe('done')

    expect(desk.store.state.workbook!.heldStatements[0]!.passedOverOn).not.toBeNull()
    expect((await desk.propose([{ op: 'pass-over-held-statement', input: { statement } }])).isError).toBe(true)
  })

  it('refuses the retired statement sync switch and mail-since day, since each account says how its rows come in and from which day', async () => {
    const desk = await companyDesk(used)
    for (const key of ['statements_sync', 'mail_since']) {
      const answer = await desk.propose([{ op: 'set-setting', input: { key, value: 'x' } }])
      expect(answer.isError, key).toBe(true)
    }
    expect(desk.cards).toEqual([])
  })

  it('warns on a value that says where money goes, and on currency with a line of its own', async () => {
    const desk = await companyDesk(used)
    await desk.propose([
      { op: 'set-setting', input: { key: 'invoice_iban', value: 'HR1210010051863000160' } },
      { op: 'set-setting', input: { key: 'currency', value: 'USD' } },
    ])
    const lines = desk.cards[0]!.groups.flatMap((group) => group.lines)
    expect(lines.filter((line) => line.fields.some((field) => field.warns)).map((line) => line.label)).toEqual(['IBAN', 'Currency'])
    expect(desk.cards[0]!.groups.flatMap((group) => group.notes).map((note) => note.text)).toEqual([words.everyFigure.currency])
  })

  it('names every key it may set as its screen does, never by the key the settings tab stores', () => {
    const setSetting = companyOperations(deskPorts({ pack: hrDooOperations({ anonymising: () => false, rates: () => NO_RATES }) })).find((operation) => operation.name === 'set-setting')!
    const key = setSetting.input.type === 'object' ? setSetting.input.properties['key'] : undefined
    const keys = key !== undefined && 'enum' in key ? (key.enum as readonly string[]) : []
    const names = packDescriber(fakeCompanyBooks().workbook).settingNames

    expect(keys.length).toBeGreaterThan(30)
    expect(keys.filter((proposed) => companySettingLabel(proposed, names) === proposed)).toEqual([])
  })

  it("lists the pack's tax classes as add-category's taxClass, each with the name the categories editor gives it, and keeps them out of roles", () => {
    const addCategory = OPERATIONS.find((operation) => operation.name === 'add-category')!
    const fields = addCategory.input.type === 'object' ? addCategory.input.properties : {}
    const taxClass = fields['taxClass']!
    const roles = fields['roles']!
    const classes = installedPack().workbook!.categoryClasses.map((candidate) => candidate.role)

    const otherRoles = roles.type === 'array' && 'enum' in roles.items ? (roles.items.enum ?? []) : []

    expect('enum' in taxClass ? taxClass.enum : []).toEqual(classes)
    expect(taxClass.description).toContain(`deductible-cost: ${installedPack().categoryClassHelp('deductible-cost', parseCivilDate('2026-11-07')!)!.name}`)
    expect(otherRoles).toContain('watched')
    expect(otherRoles.filter((role) => role !== null && classes.includes(role))).toEqual([])
  })

  it("words add-category's taxClass in English with or when the screen is in Croatian, since the model reads it", async () => {
    await pinLanguage('hr')
    const croatian = await import('../src/apps/company/assistant/operations/categoryOperations')
    const { installPack } = await import('../src/apps/company/packs/packContribution')
    installPack((await import('../src/apps/company/packs/hr-doo/hrDooPack')).hrDooPack)
    unpinLanguage()

    const addCategory = croatian.categoryOperations().operations.find((operation) => operation.name === 'add-category')!
    const taxClass = (addCategory.input.type === 'object' ? addCategory.input.properties : {})['taxClass']!

    expect(taxClass.description).toMatch(/\(VAT [^)]* or [^)]*\)/)
    expect(taxClass.description).not.toMatch(/\(VAT [^)]* ili [^)]*\)/)
  })

  it('adds a category with its tax class first among its roles, and the card shows the class under Tax class and the other roles under Roles', async () => {
    const desk = await companyDesk(used)

    const answer = await desk.propose([
      {
        op: 'add-category',
        input: {
          category: 'client-lunches',
          label: 'Client lunches',
          family: 'operating',
          bucket: 'operating',
          taxClass: 'representation',
          roles: ['watched'],
          vat: 'representation',
          colour: '#2A78D6',
          ownerShare: '',
        },
      },
    ])

    expect(answer.isError, answer.text).toBe(false)
    const fields = desk.cards[0]!.groups.flatMap((group) => group.lines).flatMap((line) => line.fields)
    expect(fields.filter((field) => field.name === words.fields.taxClass).map((field) => field.after)).toEqual([expect.stringMatching(/^Representation: .+$/)])
    expect(fields.filter((field) => field.name === words.fields.roles).map((field) => field.after)).toEqual(['watched'])
    expect(desk.cards[0]!.groups.flatMap((group) => group.lines).flatMap((line) => line.fields.map((field) => field.name))).toContain(words.fields.colour)
  })

  it('offers the donation and listed sponsorship classes with their names, and adds a donations category the card names that way', async () => {
    const addCategory = OPERATIONS.find((operation) => operation.name === 'add-category')!
    const taxClass = (addCategory.input.type === 'object' ? addCategory.input.properties : {})['taxClass']!
    const on = parseCivilDate('2026-11-13')!
    for (const role of ['donation', 'listed-sponsorship']) expect(taxClass.description).toContain(`${role}: ${installedPack().categoryClassHelp(role, on)!.name}`)
    const desk = await companyDesk(used)

    const answer = await desk.propose([
      { op: 'add-category', input: { category: 'donations', label: 'Donations', family: 'operating', bucket: 'operating', taxClass: 'donation', roles: [], vat: '', colour: null, ownerShare: '' } },
    ])

    expect(answer.isError, answer.text).toBe(false)
    const fields = desk.cards[0]!.groups.flatMap((group) => group.lines).flatMap((line) => line.fields)
    expect(fields.filter((field) => field.name === words.fields.taxClass).map((field) => field.after)).toEqual([
      'Donations for the public good in Croatia: allowed up to 2% of revenue, the rest added back',
    ])
    expect(fields.filter((field) => field.name === words.fields.roles)).toEqual([])
  })

  it('refuses a tax class the pack lacks by naming every class, and points at the operation page', async () => {
    const desk = await companyDesk(used)

    const answer = await desk.propose([
      { op: 'add-category', input: { category: 'lottery', label: 'Lottery', family: 'operating', bucket: 'operating', taxClass: 'lottery-win', roles: [], vat: '', colour: null, ownerShare: '' } },
    ])

    expect(answer.isError).toBe(true)
    for (const role of installedPack().workbook!.categoryClasses.map((candidate) => candidate.role)) expect(answer.text).toContain(role)
    expect(answer.text).toContain('company/op/add-category')
  })

  it('refuses a class among the other roles of a change, and a role Kuna does not know by naming those it does', async () => {
    const desk = await companyDesk(used)
    const change = (roles: string) => ({
      op: 'change-category',
      input: {
        category: desk.ref(CATEGORY_RECORDS.name, 'equipment'),
        name: null,
        label: null,
        family: null,
        bucket: null,
        taxClass: null,
        roles,
        vat: null,
        colour: null,
        ownerShare: null,
        fillRows: null,
      },
    })

    expect((await desk.propose([change('revenue')])).text).toContain('Name it in taxClass')
    const unknown = await desk.propose([change('made-up')])
    expect(unknown.isError).toBe(true)
    expect(unknown.text).toContain('watched')
  })

  it('refuses to delete a category or an account something names', async () => {
    const desk = await companyDesk(used)
    expect((await desk.propose([{ op: 'delete-category', input: { category: desk.ref(CATEGORY_RECORDS.name, 'equipment') } }])).isError).toBe(true)
    expect((await desk.propose([{ op: 'delete-account', input: { account: desk.ref(ACCOUNT_RECORDS.name, 'main') } }])).isError).toBe(true)
  })

  it('gives a new default share to the rows that hold none, in the same write as the category', async () => {
    const desk = await companyDesk(used)
    await desk.propose([
      {
        op: 'change-category',
        input: {
          category: desk.ref(CATEGORY_RECORDS.name, 'equipment'),
          name: null,
          label: null,
          family: null,
          bucket: null,
          taxClass: null,
          roles: null,
          vat: null,
          colour: null,
          ownerShare: '20',
          fillRows: 'yes',
        },
      },
    ])
    const accepted = await desk.accept()
    expect(desk.row('REF-6').ownerShare).toBe(20)
    if (accepted.kind === 'done') await accepted.undo!()
    expect(desk.row('REF-6').ownerShare).toBe(null)
  })

  it('answers a set-up question on this device alone, and Undo asks it again', async () => {
    const desk = await companyDesk(used)
    expect(
      (
        await desk.propose([
          { op: 'answer-set-up', input: { answer: 'categories-look-right' } },
          { op: 'answer-set-up', input: { answer: 'statements-by-hand' } },
        ])
      ).isError,
    ).toBe(true)
    await desk.propose([{ op: 'answer-set-up', input: { answer: 'categories-look-right' } }])
    const accepted = await desk.accept()
    expect(desk.ports.setUpAnswers.given('categories-look-right')).toBe(true)
    if (accepted.kind === 'done') await accepted.undo!()
    expect(desk.ports.setUpAnswers.given('categories-look-right')).toBe(false)
  })

  it("words a refused step and a refused card in the chat's language", async () => {
    await pinLanguage('hr')
    const croatian = await import('./fixtures/companyDesk')
    unpinLanguage()

    const desk = await croatian.companyDesk(used)
    const mail = await desk.propose([{ op: 'set-setting', input: { key: 'statements_mail', value: 'TRUE' } }])
    expect(mail.isError).toBe(true)
    expect(mail.text).toContain('Uključivanje pošte s izvodima banke traži Googleovu privolu. Uputite osobu na /company/settings#mail i to prepustite njoj.')
    const row = await desk.propose([{ op: 'flag-person', input: { row: desk.ref(LEDGER_RECORDS.name, 'no-such-row') } }])
    expect(row.text).toContain('Taj redak evidencije više nije u knjigama.')
    await desk.propose([{ op: 'answer-set-up', input: { answer: 'categories-look-right' } }])
    await desk.accept()
    const again = await desk.propose([{ op: 'answer-set-up', input: { answer: 'categories-look-right' } }])
    expect(again.isError).toBe(true)
    expect(again.text).toContain('Na to je već odgovoreno na ovom uređaju.')
  })
})

describe('switching invoice drafts', () => {
  it('turns drafts on alone on this device, refuses a switch changed since, and Undo puts it back only while it is what the card set', async () => {
    const drafts = mailDraftsHeld()
    const desk = await companyDesk(used, { mailDrafts: drafts })
    const waiting = { op: 'file-row', input: { row: desk.ref(LEDGER_RECORDS.name, desk.row('REF-9').id), category: desk.ref(CATEGORY_RECORDS.name, 'office') } }
    expect((await desk.propose([{ op: 'switch-mail-drafts', input: { drafts: 'on' } }, waiting])).isError).toBe(true)
    expect((await desk.propose([{ op: 'switch-mail-drafts', input: { drafts: 'off' } }])).text).toContain('already off')

    await desk.propose([{ op: 'switch-mail-drafts', input: { drafts: 'on' } }])
    expect(desk.cards[0]!.outside).toEqual([])
    drafts.switchTo(true)
    expect(await desk.accept()).toEqual({ kind: 'refused', reason: words.mailDrafts.changedSince })
    drafts.switchTo(false)

    const accepted = await desk.accept()
    expect(drafts.on()).toBe(true)
    expect(drafts.asked).toBe(0)
    drafts.switchTo(false)
    if (accepted.kind === 'done') expect(await accepted.undo!()).toEqual({ kind: 'refused', reason: sharedWords.proposalUndoEnded })
    drafts.switchTo(true)
    if (accepted.kind === 'done') expect(await accepted.undo!()).toEqual({ kind: 'undone' })
    expect(drafts.on()).toBe(false)
  })

  it("asks Google for Gmail within Accept's click when the page lacks it, says so on the card, and leaves drafts off when Google refuses", async () => {
    const refused = await companyDesk(used, { mailDrafts: mailDraftsHeld('asks', 'Google gave no Gmail.') })
    await refused.propose([{ op: 'switch-mail-drafts', input: { drafts: 'on' } }])
    expect(refused.cards[0]!.outside).toEqual([words.mailDrafts.asksGmail])
    expect(await refused.accept()).toEqual({ kind: 'refused', reason: 'Google gave no Gmail.' })
    expect(refused.ports.mailDrafts.on()).toBe(false)

    const drafts = mailDraftsHeld('asks')
    const granted = await companyDesk(used, { mailDrafts: drafts })
    await granted.propose([{ op: 'switch-mail-drafts', input: { drafts: 'on' } }])
    const accepted = await granted.accept()
    expect(accepted.kind).toBe('done')
    expect(drafts.asked).toBe(1)
    expect(drafts.on()).toBe(true)
    if (accepted.kind === 'done') await accepted.undo!()
    expect(drafts.on()).toBe(false)
  })

  it('refuses turning drafts on where asking Google would leave the page, and turns them off with no ask', async () => {
    const drafts = mailDraftsHeld('leaves')
    const desk = await companyDesk(used, { mailDrafts: drafts })
    const answer = await desk.propose([{ op: 'switch-mail-drafts', input: { drafts: 'on' } }])
    expect(answer.isError).toBe(true)
    expect(answer.text).toContain('/company/invoicing?tab=invoices')

    drafts.switchTo(true)
    await desk.propose([{ op: 'switch-mail-drafts', input: { drafts: 'off' } }])
    expect((await desk.accept()).kind).toBe('done')
    expect(drafts.on()).toBe(false)
    expect(drafts.asked).toBe(0)
  })
})

describe('one card', () => {
  it('changes a row two steps touch once, from the row as read to the last step', async () => {
    const desk = await companyDesk(used)
    const row = desk.ref(LEDGER_RECORDS.name, desk.row('REF-9').id)
    await desk.propose([
      { op: 'file-row', input: { row, category: desk.ref(CATEGORY_RECORDS.name, 'office') } },
      { op: 'file-row', input: { row, category: desk.ref(CATEGORY_RECORDS.name, 'travel') } },
    ])
    expect(desk.cards[0]!.count).toBe(1)
    await desk.accept()
    expect(desk.row('REF-9').category).toBe('travel')
  })
})

describe("the catalogue of Company's operations", () => {
  it('lists every operation of the ledger, import, settings, invoicing and the pack once, each with a page of its own', async () => {
    const desk = await companyDesk(used)
    const assistant = { ...companyAssistant(HR_DOO_ASSISTANT, readingOf(fakeCompanyBooks()), () => []), proposer: companyProposer(desk.store, desk.ports, FILE_OPEN) }
    const names = assistant.proposer.operations.map((operation) => operation.name)

    const catalogue = catalogueOf([{ id: 'company', name: 'Company', purpose: 'The company books.', screens: [{ path: '/company', title: 'Company' }], assistant }], {
      ...KUNA_CHAT,
      assistant: kunaAssistant(),
    })

    expect(new Set(names).size).toBe(names.length)
    expect(names).toEqual(
      expect.arrayContaining(['file-row', 'import-statement', 'set-setting', 'add-invoice', 'fill-billing-year', 'add-owner-advance', 'add-employee', 'answer-set-up', 'switch-mail-drafts']),
    )
    expect(names.filter((name) => name === 'set-setting')).toHaveLength(1)
    expect(catalogue.proposers.get('company')).toBe(assistant.proposer)
    expect([...catalogue.pages.keys()].filter((path) => path.startsWith('company/op/'))).toEqual(names.map((name) => `company/op/${name}`))
  })
})

describe('the move to items', () => {
  it('moves books from before items to the items tab in one card, and Undo puts them back', async () => {
    const desk = await companyDesk(used)
    expect(storesItems(desk.store.state.records!)).toBe(false)
    const answer = await desk.propose([{ op: 'move-to-items', input: {} }])
    expect(answer.isError).toBe(false)
    const accepted = await desk.accept()
    expect(storesItems(desk.store.state.records!)).toBe(true)
    if (accepted.kind === 'done') expect((await accepted.undo!()).kind).toBe('undone')
    expect(storesItems(desk.store.state.records!)).toBe(false)
  })

  it('refuses books that keep their rows on the items tab already', async () => {
    const desk = await companyDesk(used)
    await desk.store.write('Moved', (unit) => moveToItems(unit, { records: desk.store.state.records!, workbook: desk.store.state.workbook! }))
    const answer = await desk.propose([{ op: 'move-to-items', input: {} }])
    expect(answer).toMatchObject({ isError: true })
    expect(answer.text).toContain('items tab already')
  })
})

describe('a flag on a card', () => {
  it('reads yes or no, as the other apps say it', async () => {
    const desk = await companyDesk(used)
    const workbook = desk.store.state.workbook!
    const category = { ...workbook.categories[0]!, flagged: false }
    const change = { kind: CATEGORY_RECORDS, verb: 'change', before: category, after: { ...category, flagged: true } } as const
    const checked = { title: 'A title', changes: [{ rules: {} as RuledChange['rules'], change }], kinds: [CATEGORY_RECORDS], written: [], found: [] }

    const [group] = proposalGroupsOf(checked, { workbook, records: desk.store.state.records! }, workbook, [], null, new Set())
    expect(group!.lines[0]!.fields.find((field) => field.name === 'flagged')).toMatchObject({ before: sharedWords.no, after: sharedWords.yes })
  })
})

describe('labels', () => {
  it('adds a label and puts it on one part of a split row on the same card, naming the part by its row', async () => {
    const desk = await labelledDesk()
    const split = desk.row('REF-7')
    const office = storedItemsOfRow(desk.store.state.records!.items, split).find((item) => item.category === 'office')
    const answer = await desk.propose([
      { op: 'add-label', input: { name: 'Workshop' }, as: '$workshop' },
      { op: 'label-rows', input: { label: '$workshop', rows: [{ row: desk.ref(LEDGER_RECORDS.name, split.id), part: desk.ref(ITEM_RECORDS.name, office!.id) }] } },
    ])
    expect(answer.isError).toBe(false)
    const items = desk.cards[0]!.groups.find((group) => group.noun === ITEM_RECORDS.noun)!
    expect(items.lines.map((line) => line.label)).toEqual([`${split.counterparty} · 8 Oct 2026 · Office`])
    await desk.accept()
    const workshop = desk.store.state.workbook!.labels.find((label) => label.name === 'Workshop')!
    expect(
      storedItemsOfRow(desk.store.state.records!.items, split)
        .filter((item) => item.labels.includes(workshop.id))
        .map((item) => item.category),
    ).toEqual(['office'])
  })

  it('names a label the same card adds on the rule that puts it on and on the item it labels', async () => {
    const desk = await labelledDesk()
    const answer = await desk.propose([
      { op: 'add-label', input: { name: 'Workshop' }, as: '$workshop' },
      {
        op: 'add-rule',
        input: {
          row: null,
          category: desk.ref(CATEGORY_RECORDS.name, 'office'),
          name: null,
          on: null,
          before: null,
          labels: ['$workshop'],
          ...Object.fromEntries(RULE_CONDITION_FIELDS.map((field) => [field.name, null])),
          payeeWords: 'MARKET',
          confidence: null,
          note: null,
        },
      },
    ])
    expect(answer.isError).toBe(false)
    const groups = desk.cards[0]!.groups
    const rule = groups.find((group) => group.noun === RULE_RECORDS.noun)!.lines[0]!
    expect(rule.fields.map((field) => field.after).join(' ')).toContain(words.ruleLabels(['Workshop']))
    const items = groups.find((group) => group.noun === ITEM_RECORDS.noun)!
    expect(items.lines.flatMap((line) => line.fields.filter((field) => field.name === words.fields.labels).map((field) => field.after))).toEqual(['Workshop'])
  })

  it('refuses to label rows of books from before items', async () => {
    const desk = await companyDesk(
      used,
      {},
      {
        labels: [
          ['name', 'id'],
          ['Berlin', 'berlin'],
        ],
      },
    )
    const [berlin] = desk.store.state.workbook!.labels
    const answer = await desk.propose([
      { op: 'label-rows', input: { label: desk.ref(LABEL_RECORDS.name, berlin!.id), rows: [{ row: desk.ref(LEDGER_RECORDS.name, desk.row('REF-6').id), part: null }] } },
    ])
    expect(answer.isError).toBe(true)
    expect(answer.text).toContain('move-to-items')
  })
})

describe('merged counterparties', () => {
  /** The names each row's counterparty reads under, by the row's reference. */
  function readUnder(desk: CompanyDesk): Record<string, string> {
    const workbook = desk.store.state.workbook!
    const reading = counterpartyReadingOf(workbook)
    return Object.fromEntries(workbook.transactions.map((row) => [row.reference, counterpartyIdentity(row, reading).merged?.names[0] ?? counterpartyIdentity(row, reading).key]))
  }

  it('joins the counterparty a row names into a merged one, so its rows count there, and one Undo parts them', async () => {
    const desk = await mergedDesk()
    const market = desk.store.state.workbook!.counterparties[0]!
    await desk.propose([{ op: 'merge-counterparties', input: { counterparty: desk.ref(COUNTERPARTY_RECORDS.name, market.id), other: desk.ref(LEDGER_RECORDS.name, desk.row('REF-6').id) } }])
    const accepted = await desk.accept()

    expect(desk.store.state.workbook!.counterparties[0]!.names).toEqual(['MARKET ONE', 'MARKET ONE ZAGREB', 'Desk Co'])
    expect(readUnder(desk)['REF-6']).toBe('MARKET ONE')
    if (accepted.kind === 'done') await accepted.undo!()
    expect(readUnder(desk)['REF-6']).toBe('name:DESK CO')
  })

  it('renames a counterparty only its rows name into a merged one that keeps their spelling', async () => {
    const desk = await mergedDesk()
    await desk.propose([{ op: 'rename-counterparty', input: { counterparty: desk.ref(LEDGER_RECORDS.name, desk.row('REF-2').id), name: 'Paper Corner d.o.o.' } }])
    await desk.accept()

    expect(desk.store.state.workbook!.counterparties.map((counterparty) => counterparty.names)).toContainEqual(['Paper Corner d.o.o.', 'PAPER CORNER'])
    expect(readUnder(desk)['REF-3']).toBe('Paper Corner d.o.o.')
  })

  it('takes a spelling and an IBAN off, and refuses the name it shows under and an IBAN it does not hold', async () => {
    const desk = await mergedDesk()
    const market = desk.ref(COUNTERPARTY_RECORDS.name, desk.store.state.workbook!.counterparties[0]!.id)

    const shown = await desk.propose([{ op: 'take-spelling-off-counterparty', input: { counterparty: market, spelling: 'market one' } }])
    expect(shown.isError).toBe(true)
    expect(shown.text).toContain(words.refusals.counterparties.shownNameStays('MARKET ONE'))
    const other = await desk.propose([{ op: 'take-iban-off-counterparty', input: { counterparty: market, iban: 'HR6212345670000000001' } }])
    expect(other.isError).toBe(true)

    await desk.propose([
      { op: 'take-spelling-off-counterparty', input: { counterparty: market, spelling: 'MARKET ONE ZAGREB' } },
      { op: 'take-iban-off-counterparty', input: { counterparty: market, iban: 'HR12 1001 0051 8630 0016 0' } },
    ])
    await desk.accept()
    expect(desk.store.state.workbook!.counterparties[0]).toMatchObject({ names: ['MARKET ONE'], ibans: [] })
  })

  it('refuses a merge that would give one spelling to two merged counterparties', async () => {
    const desk = await companyDesk(
      used,
      {},
      {
        counterparties: [
          ['names', 'ibans', 'note', 'id'],
          ['MARKET ONE', '', '', 'market'],
          ['Desk Co\nMARKET ONE ZAGREB', '', '', 'desk'],
        ],
      },
    )
    const answer = await desk.propose([{ op: 'rename-counterparty', input: { counterparty: desk.ref(COUNTERPARTY_RECORDS.name, 'counterparty:market'), name: 'Desk Co' } }])

    expect(answer.isError).toBe(true)
    expect(answer.text).toContain('also called Desk Co')
  })

  it('unmerges a merged counterparty, so each spelling counts on its own again', async () => {
    const desk = await mergedDesk()
    await desk.propose([{ op: 'unmerge-counterparty', input: { counterparty: desk.ref(COUNTERPARTY_RECORDS.name, desk.store.state.workbook!.counterparties[0]!.id) } }])
    await desk.accept()

    expect(desk.store.state.workbook!.counterparties).toEqual([])
  })
})
