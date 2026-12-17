import { describe, expect, it } from 'vitest'

import { invoiceChangeRefusals } from '../src/apps/company/receivables/domain/invoiceGuards'
import { en as receivablesEn } from '../src/apps/company/receivables/application/words'
import { newInvoiceDates } from '../src/apps/company/invoicing/domain/invoiceDates'
import { accountChangeRefusals } from '../src/apps/company/accounts/domain/accountGuards'
import type { AccountChecks } from '../src/apps/company/accounts/domain/accountGuards'
import { categoryChangeRefusals, categoryRoleRefusals, knownRoles } from '../src/apps/company/categories/domain/categoryGuards'
import type { CategoryUses } from '../src/apps/company/categories/domain/categoryGuards'
import { clientChangeRefusals } from '../src/apps/company/invoicing/domain/clientGuards'
import type { ClientChecks } from '../src/apps/company/invoicing/domain/clientGuards'
import { en as clientWriteWords, hr as clientWriteHr } from '../src/apps/company/invoicing/application/words'
import { en as categoryWriteWords, hr as categoryWriteHr } from '../src/apps/company/categories/application/words'
import { en as accountWriteWords, hr as accountWriteHr } from '../src/apps/company/accounts/application/words'
import { en as bookEn } from '../src/apps/company/workbook/application/recordWords'
import type { CategoryRefusal } from '../src/apps/company/categories/domain/categoryGuards'
import { writeDrafts } from '../src/apps/company/workbook/application/draftWrites'
import type { Repository } from '../src/shared/storage/application/repository'
import type { ReadRecord, RefusedRecord } from '../src/shared/storage/domain/recordsRead'
import { isIban } from '../src/shared/text/iban'
import { slugChangeRefusals, slugProblem } from '../src/apps/company/workbook/domain/slug'
import type { SlugChange, SlugNoun, SlugUses } from '../src/apps/company/workbook/domain/slug'
import { civil } from './fixtures/ledger'

const VALID_IBAN = 'XX66FAKE0000000099'
const OTHER_IBAN = 'XX93FAKE0000000098'

/** Why a change to the clients is refused, each reason as the write gives it. */
function clientReasons(...args: Parameters<typeof clientChangeRefusals>): string[] {
  return clientChangeRefusals(...args).map(clientWriteWords.clientRefusal)
}

/** Why a name cannot be used, as the editors and the chat say it. */
function slugText(...args: Parameters<typeof slugProblem>): string | null {
  const problem = slugProblem(...args)
  return problem === null ? null : bookEn.slugProblem(problem)
}

/** Why a change to a named tab is refused, each reason as the write gives it. */
function slugReasons(noun: SlugNoun, change: SlugChange, uses: SlugUses, oneRowEach: boolean): string[] {
  return slugChangeRefusals(noun, change, uses, oneRowEach).map(bookEn.slugRefusal)
}

/** Why a change to the categories is refused, each reason as the write gives it. */
function categoryReasons<Args extends unknown[]>(guard: (...args: Args) => CategoryRefusal[], ...args: Args): string[] {
  return guard(...args).map(categoryWriteWords.categoryRefusal)
}

/** Why a change to the accounts is refused, each reason as the write gives it. */
function accountReasons(...args: Parameters<typeof accountChangeRefusals>): string[] {
  return accountChangeRefusals(...args).map(accountWriteWords.accountRefusal)
}

describe('a slug', () => {
  it('is lower-case letters and digits in words joined by single hyphens', () => {
    expect(['ai-services', 'main', 'q3-2026'].map((slug) => slugText(slug, 'category'))).toEqual([null, null, null])
    expect(slugText('', 'account')).toBe('An account needs a name')
    for (const slug of ['Office', 'office supplies', 'office--supplies', '-office', 'office,supplies', 'café']) {
      expect(slugText(slug, 'category')).toContain('is not a category name the app can use')
    }
  })

  it('is refused when new or changed and outside the format, or on another row where each name is one row', () => {
    const untouched = [{ slug: 'travel' }]

    expect(slugReasons('category', { edits: [{ from: null, to: 'travel' }], untouched }, new Map(), true)).toEqual(['"travel" is already a category.'])
    expect(slugReasons('client', { edits: [{ from: null, to: 'travel' }], untouched }, new Map(), false)).toEqual([])
    expect(
      slugReasons(
        'category',
        {
          edits: [
            { from: null, to: 'meals' },
            { from: null, to: 'meals' },
          ],
          untouched,
        },
        new Map(),
        true,
      ),
    ).toEqual(['"meals" is added twice.', '"meals" is added twice.'])
    expect(slugReasons('category', { edits: [{ from: 'Old Name', to: 'Old Name' }], untouched }, new Map(), true)).toEqual([])
  })

  it('in use is never renamed or deleted, unless another row of the tab keeps it', () => {
    const uses = new Map([
      ['startup', ['1 asset']],
      ['acme', ['2 invoices', 'the billing_client setting']],
    ])

    expect(slugReasons('grant', { edits: [{ from: 'startup', to: 'start-up' }], untouched: [] }, uses, true)).toEqual(['"startup" cannot be renamed, since it is used by 1 asset.'])
    expect(slugReasons('client', { edits: [{ from: 'acme', to: null }], untouched: [] }, uses, false)).toEqual([
      '"acme" cannot be deleted, since it is used by 2 invoices and the billing_client setting.',
    ])
    expect(slugReasons('client', { edits: [{ from: 'acme', to: null }], untouched: [{ slug: 'acme' }] }, uses, false)).toEqual([])
    expect(slugReasons('grant', { edits: [{ from: 'unused', to: null }], untouched: [] }, uses, true)).toEqual([])
  })
})

describe('an IBAN', () => {
  it('has the shape and check digits that hold, spaces and case aside', () => {
    expect(isIban(VALID_IBAN)).toBe(true)
    expect(isIban('xx66 fake 0000 0000 99')).toBe(true)
    expect(isIban('XX67FAKE0000000099')).toBe(false)
    expect(isIban('XX66FAKE')).toBe(false)
    expect(isIban('not an iban')).toBe(false)
  })
})

describe('the categories tab', () => {
  const uses: CategoryUses = { named: new Map([['travel', [{ kind: 'ledger-rows', count: 3 }]]]), advances: new Map([['postage', 2]]) }

  it('says what names a category: ledger rows, split parts and rules by their ids, in both languages', () => {
    const named: CategoryUses = {
      named: new Map([
        [
          'travel',
          [
            { kind: 'ledger-rows', count: 1 },
            { kind: 'split-parts', count: 2 },
            { kind: 'rules', ids: ['taxi', ''] },
          ],
        ],
        ['meals', [{ kind: 'rules', ids: ['lunch'] }]],
      ]),
      advances: new Map(),
    }
    const refusals = categoryChangeRefusals(
      [
        { before: { slug: 'travel', bucket: 'operating' }, after: { slug: 'trips', bucket: 'operating' } },
        { before: { slug: 'meals', bucket: 'operating' }, after: null },
      ],
      [],
      named,
    )

    expect(refusals.map(categoryWriteWords.categoryRefusal)).toEqual([
      '"travel" cannot be renamed, since it is used by 1 ledger row, 2 split parts and the rules taxi, one without an id.',
      '"meals" cannot be deleted, since it is used by the rule lunch.',
    ])
    expect(refusals.map(categoryWriteHr.categoryRefusal)).toEqual([expect.stringContaining('(1 stavka evidencije, 2 '), '„meals” ne može se obrisati jer je u upotrebi (pravilo „lunch”).'])
  })

  it('keeps a category in use, and keeps one owner advances carry in a bucket an advance counts in', () => {
    expect(
      categoryReasons(
        categoryChangeRefusals,
        [
          { before: { slug: 'travel', bucket: 'operating' }, after: null },
          { before: { slug: 'postage', bucket: 'operating' }, after: { slug: 'postage', bucket: 'financing' } },
          { before: { slug: 'meals', bucket: 'operating' }, after: { slug: 'meals', bucket: 'financing' } },
        ],
        [],
        uses,
      ),
    ).toEqual([
      '"travel" cannot be deleted, since it is used by 3 ledger rows.',
      '"postage" stays in the operating or taxes bucket, since 2 owner advances carry it and an advance counts only as an operating cost or a tax.',
    ])
    expect(categoryReasons(categoryChangeRefusals, [{ before: { slug: 'postage', bucket: 'operating' }, after: { slug: 'postage', bucket: 'taxes' } }], [], uses)).toEqual([])
  })

  it('refuses a role a change gives that the app does not know, and leaves one the row already held', () => {
    const known = knownRoles(['watched'])

    expect(known).toEqual(['revenue', 'client-refund', 'owner-benefit', 'watched'])
    expect(
      categoryReasons(
        categoryRoleRefusals,
        [
          { before: null, after: { slug: 'paper', roles: ['revenu'] } },
          { before: { slug: 'travel', roles: ['old-role'] }, after: { slug: 'travel', roles: ['old-role', 'watched'] } },
        ],
        known,
      ),
    ).toEqual(['"paper" takes only roles the app knows, not "revenu".'])
  })
})

describe('the accounts tab', () => {
  const checks: AccountChecks = { named: new Map([['main', [{ kind: 'ledger-rows', count: 12 }]]]), clientIbans: new Map([[OTHER_IBAN, 'acme']]) }

  it('keeps the name of an account ledger rows name, counting them in both languages', () => {
    const refusals = accountChangeRefusals([{ before: { slug: 'main', iban: '' }, after: null }], [], checks)

    expect(refusals.map(accountWriteWords.accountRefusal)).toEqual(['"main" cannot be deleted, since it is used by 12 ledger rows.'])
    expect(refusals.map(accountWriteHr.accountRefusal)).toEqual([expect.stringContaining('12 stavki evidencije')])
    expect(accountWriteWords.accountUse({ kind: 'ledger-rows', count: 1 })).toBe('1 ledger row')
  })

  it('takes a valid IBAN no other account and no client has', () => {
    const untouched = [{ slug: 'main', iban: VALID_IBAN }]
    const added = (iban: string) => [{ before: null, after: { slug: 'savings', iban } }]

    expect(accountReasons(added('XX23FAKE0000000097'), untouched, checks)).toEqual([])
    expect(accountReasons(added(''), untouched, checks)).toEqual([])
    expect(accountReasons(added('XX24FAKE0000000097'), untouched, checks)).toEqual(['"XX24FAKE0000000097" is not a valid IBAN.'])
    expect(accountReasons(added(VALID_IBAN), untouched, checks)).toEqual([
      `${VALID_IBAN} is already the IBAN of the main account, and the app files each statement by its IBAN, so one IBAN names one account.`,
    ])
    expect(accountReasons(added(OTHER_IBAN), untouched, checks)).toEqual([`${OTHER_IBAN} is the IBAN of the client acme, so the rules would read its payments as transfers between your own accounts.`])
  })

  it('leaves an IBAN that did not change alone, and lets an account no ledger row names drop its IBAN', () => {
    const main = { slug: 'main', iban: 'XX00FAKE0000000001' }

    expect(accountReasons([{ before: main, after: main }], [], checks)).toEqual([])
    const spare = { slug: 'spare', iban: 'XX00FAKE0000000002' }
    expect(accountReasons([{ before: spare, after: { ...spare, iban: '' } }], [], checks)).toEqual([])
    expect(accountReasons([{ before: { slug: 'cash', iban: '' }, after: null }], [], checks)).toEqual([])
  })

  it('keeps the IBAN of an account the ledger names', () => {
    const main = { slug: 'main', iban: 'XX00FAKE0000000001' }
    const savings = { slug: 'savings', iban: VALID_IBAN }

    expect(accountReasons([{ before: main, after: { ...main, iban: '' } }], [{ ...savings }], checks)).toEqual([
      '"main" keeps its IBAN, since ledger rows name the account and the app files no statement whose IBAN the accounts tab does not name.',
    ])
    expect(accountReasons([{ before: main, after: { ...main, iban: 'XX23FAKE0000000097' } }], [], checks)).toEqual([])
  })
})

describe('the clients tab', () => {
  const checks: ClientChecks = { named: new Map([['acme', [{ kind: 'invoices', count: 2 }]]]), accountIbans: new Map([['XX23FAKE0000000097', 'main']]) }
  const acme = { slug: 'acme', ibans: [VALID_IBAN], lines: '' }

  it('takes a second IBAN on the client’s row, and checks only the IBANs a change adds', () => {
    expect(clientReasons([{ before: acme, after: { ...acme, ibans: [VALID_IBAN, OTHER_IBAN] } }], [], checks)).toEqual([])
    expect(clientReasons([{ before: { ...acme, ibans: ['XX00FAKE0000000001'] }, after: { ...acme, ibans: ['XX00FAKE0000000001', OTHER_IBAN] } }], [], checks)).toEqual([])
  })

  it('refuses each added IBAN that is on another client, on one of your own accounts, or not valid', () => {
    const globex = (...ibans: string[]) => [{ before: null, after: { slug: 'globex', ibans, lines: '' } }]

    expect(clientReasons(globex(OTHER_IBAN, VALID_IBAN), [acme], checks)).toEqual([`${VALID_IBAN} is already on the clients tab for acme.`])
    expect(clientReasons(globex('XX23FAKE0000000097'), [acme], checks)).toEqual([
      'XX23FAKE0000000097 is the IBAN of your main account, so a transfer between your own accounts would read as a payment from a client.',
    ])
    expect(clientReasons(globex('XX00FAKE0000000001', OTHER_IBAN), [acme], checks)).toEqual(['"XX00FAKE0000000001" is not a valid IBAN.'])
  })

  it('refuses a second row of a client', () => {
    const second = [{ before: null, after: { slug: 'acme', ibans: [OTHER_IBAN], lines: '' } }]

    expect(clientReasons(second, [acme], checks)).toEqual(['"acme" is already a client.'])
  })

  it('takes the IBAN of a row the same change deletes, as merging two rows of a client does', () => {
    const second = { slug: 'acme', ibans: [OTHER_IBAN], lines: '' }

    expect(
      clientReasons(
        [
          { before: acme, after: { ...acme, ibans: [VALID_IBAN, OTHER_IBAN] } },
          { before: second, after: null },
        ],
        [],
        checks,
      ),
    ).toEqual([])
  })

  it('refuses invoice lines a change gives that break a rule, and saves a client whose stored lines it leaves as they were', () => {
    const doubted = { ...acme, lines: 'Development\nMaintenance | Hosting' }

    expect(clientReasons([{ before: acme, after: { ...acme, lines: 'Development | Development\nMaintenance {week} | Development' } }], [], checks)).toEqual([
      'The invoice lines of acme cannot be saved. Line 2: {week} is not {month}, the only word in braces a line can name, line 2: Development is on an earlier line already.',
    ])
    expect(clientReasons([{ before: doubted, after: { ...doubted, ibans: [VALID_IBAN, OTHER_IBAN] } }], [], checks)).toEqual([])
    expect(clientReasons([{ before: acme, after: { ...acme, lines: 'Software services for {month}' } }], [], checks)).toEqual([])
  })

  it('names the field each refusal is about, so the client dialog shows it under that field', () => {
    expect(
      clientChangeRefusals([{ before: acme, after: { ...acme, slug: 'acme-ltd', ibans: ['XX23FAKE0000000097'], lines: 'Fees | A\nCosts | A' } }], [], checks).map((refusal) => refusal.field),
    ).toEqual(['client', 'iban', 'invoice_lines'])
  })

  it('keeps a client with invoices', () => {
    expect(clientReasons([{ before: acme, after: null }], [], checks)).toEqual(['"acme" cannot be deleted, since it is used by 2 invoices.'])
  })

  it('says each use of a client in the language of the refusal', () => {
    const named: ClientChecks['named'] = new Map([['acme', [{ kind: 'invoices', count: 1 }, { kind: 'billing-plan-rows', count: 3 }, { kind: 'billing-client' }]]])
    const [refusal] = clientChangeRefusals([{ before: acme, after: null }], [], { ...checks, named })

    expect(clientWriteWords.clientRefusal(refusal!)).toEqual('"acme" cannot be deleted, since it is used by 1 invoice, 3 billing plan rows and the billing_client setting.')
    expect(clientWriteHr.clientRefusal(refusal!)).toContain('(1 račun, 3 ')
    expect(clientWriteHr.clientRefusal(refusal!)).toContain(' postavka billing_client).')
  })
})

describe('the invoices tab', () => {
  it('uses each number once, whatever the client, and takes an amount above zero', () => {
    const untouched = [{ number: '1-1-26' }]

    expect(invoiceChangeRefusals([{ before: null, after: { number: '2-1-26', amount: 4200, lines: '' } }], untouched)).toEqual([])
    expect(invoiceChangeRefusals([{ before: null, after: { number: ' 1-1-26 ', amount: 4200, lines: '' } }], untouched)).toEqual([{ kind: 'number-taken', number: '1-1-26' }])
    expect(invoiceChangeRefusals([{ before: { number: '2-1-26', amount: 10, lines: '' }, after: { number: '2-1-26', amount: -10, lines: '' } }], untouched)).toEqual([
      { kind: 'not-above-zero', number: '2-1-26', amount: -10 },
    ])
    expect(receivablesEn.refusal({ kind: 'number-taken', number: '1-1-26' })).toBe('Invoice 1-1-26 is already on the invoices tab, and each number is used once.')
    expect(receivablesEn.refusal({ kind: 'not-above-zero', number: '2-1-26', amount: -10 })).toBe('Invoice 2-1-26 is for -10, and an invoice is for an amount above zero.')
    expect(invoiceChangeRefusals([{ before: { number: '1-1-26', amount: 10, lines: '' }, after: { number: '1-1-26', amount: 20, lines: '' } }], [])).toEqual([])
  })

  it('starts a new invoice due a month later, for the month it is issued in', () => {
    expect(newInvoiceDates(civil('2026-10-31'))).toEqual({ due: '2026-11-30', periodFrom: '2026-10-01', periodTo: '2026-10-31' })
    expect(newInvoiceDates(civil('2026-01-15'))).toEqual({ due: '2026-02-15', periodFrom: '2026-01-01', periodTo: '2026-01-31' })
  })
})

describe('an editor save', () => {
  interface Item {
    readonly name: string
  }
  const read = (name: string): ReadRecord<Item> => ({ record: { name }, id: null, label: [name], fields: {} })
  const refused = (label: string): RefusedRecord => ({ id: null, label: [label], fields: {}, reason: { kind: 'no-id' } })

  it('changes the records whose drafts differ, repairs a refused one, adds new drafts, and takes out what no draft holds', () => {
    const calls: string[] = []
    const items: Repository<Item> = {
      add: (record) => calls.push(`add ${record.name}`),
      change: (before, after) => calls.push(`change ${before.name} to ${after.name}`),
      remove: (record) => calls.push(`remove ${record.name}`),
      repair: (held, after) => calls.push(`repair ${held.label} as ${after.name}`),
      discard: (held) => calls.push(`discard ${held.label}`),
    }

    writeDrafts(
      items,
      [read('laptop'), read('desk'), read('lamp'), refused('chair'), refused('stool')],
      [
        { saved: 0, record: { name: 'laptop' } },
        { saved: 1, record: { name: 'standing desk' } },
        { saved: 3, record: { name: 'chair' } },
        { saved: null, record: { name: 'shelf' } },
      ],
    )

    expect(calls).toEqual(['change desk to standing desk', 'repair chair as chair', 'add shelf', 'remove lamp', 'discard stool'])
  })
})
