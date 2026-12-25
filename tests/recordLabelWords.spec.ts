import { afterEach, describe, expect, it, vi } from 'vitest'

import type { RecordFields } from '../src/shared/storage/domain/recordFields'
import type { RecordKind } from '../src/shared/storage/domain/recordKind'
import type { RecordLabel } from '../src/shared/storage/domain/recordLabel'
import { pinLanguage, unpinLanguage } from './support/pinnedLanguage'

/** The fields of a record of any kind, each filled so every part of a label shows. */
const FILLED: RecordFields = {
  date: '2026-03-14',
  from: '2026-01-01',
  due: '2026-02-01',
  paid: '2026-02-05',
  amount: '1200.5',
  balance: '-35',
  value: '250000',
  rate: '3.18',
  name: 'Example name',
  symbol: 'EXM',
  side: 'buy',
  quantity: '12.5',
  gross: '40',
  currency: 'USD',
  sold: '100',
  sold_currency: 'EUR',
  bought: '108.25',
  bought_currency: 'USD',
  new: '3',
  old: '1',
  price: '101.125',
  mix: 'sector',
  group: 'Technology',
  percent: '12.5',
  check: 'drift',
  recipe: 'Broker mail',
  share: '50',
  item: 'Monthly fee',
  client: 'example-client',
  category: 'software-subscriptions',
  key: 'EX-1',
  dismissed_on: '2026-04-01',
  counterparty: 'Example counterparty',
  description: 'Example description',
  number: '1-1-26',
  account: 'main',
  employee: 'example-employee',
  asset: 'Laptop',
  grant: 'example-grant',
  scenario: 'Base',
  component: 'salary',
  year: '2026',
  month: '3',
  statement: 'balance',
  line: '049',
  label: 'Statement March',
  mailed_on: '2026-04-02',
  payee: 'Bakery',
  names: 'Bakery\nPekara',
  issued_at: '2026-03-14',
  total: '12.4',
  merchant: 'Market',
  note: 'Bread',
  text: 'BREAD',
  printed: 'Kruh',
  payee_contains: 'bakery',
  bank: 'Example bank',
  change: 'rate-change',
  rule: 'rent-rule',
  kind: 'dividend',
  to: 'Zagreb',
}

/** The same fields with other choices: a kind each app words differently, an account's mix, and text no choice holds. */
const OTHER: RecordFields = { ...FILLED, kind: 'repaid-in-kind', side: 'short', mix: 'account', change: 'move', category: 'unknown', rate: 'about 3', percent: '' }

/** The same fields with a month for a day, blank fields a label skips, and choices of the kinds the others leave out. */
const MORE: RecordFields = {
  ...FILLED,
  kind: 'fee-refund',
  side: 'sell',
  mix: 'currency',
  category: 'ai-services',
  from: '2026-02',
  counterparty: '',
  currency: '',
  due: '',
  quantity: '',
  new: '',
  old: '',
}

/** The record kinds a module of kinds declares. */
function kindsIn(module: object): RecordKind<unknown, unknown>[] {
  return Object.values(module).filter((candidate): candidate is RecordKind<unknown, unknown> => typeof candidate === 'object' && candidate !== null && 'name' in candidate && 'noun' in candidate)
}

type CodecOf = (kind: RecordKind<unknown, unknown>) => { label(fields: never): RecordLabel }

/** The label of every kind an app's codecs keep, as rows of the kind's name and its label in the app's words for each set of fields. */
async function labelsOfEveryApp(): Promise<Record<string, readonly unknown[][]>> {
  const { storedFieldsOfValues } = await import('../src/shared/storage/domain/storedFields')
  const { installPack } = await import('../src/apps/company/packs/packContribution')
  const { hrDooPack } = await import('../src/apps/company/packs/hr-doo/hrDooPack')
  const { labelInWords } = await import('../src/shared/storage/application/words')
  installPack(hrDooPack)
  const apps: [string, CodecOf, object[], (label: RecordLabel) => string][] = [
    ['assets', (await import('../src/apps/assets/workbook/application/assetsCodecs')).codecOfAssetsKind, [await import('../src/apps/assets/workbook/domain/assetKinds')], labelInWords],
    [
      'company',
      (await import('../src/apps/company/workbook/application/recordCodecs')).codecOfKind,
      [await import('../src/apps/company/workbook/domain/coreKinds'), await import('../src/apps/company/packs/hr-doo/domain/hrDooKinds')],
      (await import('../src/apps/company/workbook/application/words')).companyLabelInWords,
    ],
    [
      'investments',
      (await import('../src/apps/investments/workbook/application/investmentsCodecs')).codecOfInvestmentsKind,
      [await import('../src/apps/investments/workbook/domain/investmentKinds')],
      (await import('../src/apps/investments/workbook/application/words')).investmentsLabelInWords,
    ],
    [
      'loans',
      (await import('../src/apps/loans/workbook/application/loansCodecs')).codecOfLoansKind,
      [await import('../src/apps/loans/workbook/domain/loanKinds')],
      (await import('../src/apps/loans/workbook/application/words')).loansLabelInWords,
    ],
    ['spending', (await import('../src/apps/spending/workbook/application/spendingCodecs')).codecOfSpendingKind, [await import('../src/apps/spending/workbook/domain/spendingKinds')], labelInWords],
  ]
  const sets = [FILLED, OTHER, MORE, {}].map(storedFieldsOfValues)
  return Object.fromEntries(
    apps.map(([app, codecOf, modules, inWords]) => [
      app,
      modules
        .flatMap(kindsIn)
        .flatMap((kind) => {
          try {
            return [[kind.name, codecOf(kind)] as const]
          } catch {
            return []
          }
        })
        .map(([name, codec]) => [name, ...sets.map((fields) => inWords(codec.label(fields as never)))]),
    ]),
  )
}

/** Each kind's label in English for the filled, the other and the further fields, and for none. */
const ENGLISH = {
  assets: [
    ['asset', 'Example name', 'Example name', 'Example name', 'unnamed'],
    ['valuation', '2026-03-14, 250000', '2026-03-14, 250000', '2026-03-14, 250000', 'unnamed'],
    ['asset-share', '2026-01-01, 50', '2026-01-01, 50', '2026-02, 50', 'unnamed'],
  ],
  company: [
    ['ledger-row', '2026-03-14, Example counterparty, 1200.5, balance -35', '2026-03-14, Example counterparty, 1200.5, balance -35', '2026-03-14, Example description, 1200.5, balance -35', 'unnamed'],
    ['category', 'software-subscriptions', 'unknown', 'ai-services', 'unnamed'],
    ['account', 'main', 'main', 'main', 'unnamed'],
    ['setting', 'ex-1', 'ex-1', 'ex-1', 'unnamed'],
    ['rule', 'rent-rule', 'rent-rule', 'rent-rule', 'unnamed'],
    ['invoice', '1-1-26', '1-1-26', '1-1-26', 'unnamed'],
    ['client', 'example-client', 'example-client', 'example-client', 'unnamed'],
    ['billing-item', 'Monthly fee, example-client, 2026-03-14, 1200.5', 'Monthly fee, example-client, 2026-03-14, 1200.5', 'Monthly fee, example-client, 2026-03-14, 1200.5', 'unnamed'],
    ['split-part', 'software-subscriptions, 1200.5, 2026-03-14', 'unknown, 1200.5, 2026-03-14', 'ai-services, 1200.5, 2026-03-14', 'unnamed'],
    ['item', 'Software subscriptions, 1200.5', 'Unknown, 1200.5', 'AI services, 1200.5', 'unnamed'],
    ['dismissal', 'EX-1, 2026-04-01', 'EX-1, 2026-04-01', 'EX-1, 2026-04-01', 'unnamed'],
    ['held-statement', 'Statement March, 2026-04-02', 'Statement March, 2026-04-02', 'Statement March, 2026-04-02', 'unnamed'],
    ['label', 'Example name', 'Example name', 'Example name', 'unnamed'],
    ['recipe', 'Example name', 'Example name', 'Example name', 'unnamed'],
    ['counterparty', 'Bakery', 'Bakery', 'Bakery', 'unnamed'],
    ['hr-doo.owner-advance', 'Example description, 1200.5, 2026-03-14', 'Example description, 1200.5, 2026-03-14', 'Example description, 1200.5, 2026-03-14', 'unnamed'],
    ['hr-doo.asset', 'Laptop', 'Laptop', 'Laptop', 'unnamed'],
    ['hr-doo.grant', 'example-grant', 'example-grant', 'example-grant', 'unnamed'],
    ['hr-doo.year-end-line', '2026 balance 049', '2026 balance 049', '2026 balance 049', 'unnamed'],
    ['hr-doo.plan-line', 'Monthly fee, 2026, month 3, 1200.5', 'Monthly fee, 2026, month 3, 1200.5', 'Monthly fee, 2026, month 3, 1200.5', 'unnamed'],
    ['hr-doo.scenario-component', 'Base, salary, from 2026-01-01', 'Base, salary, from 2026-01-01', 'Base, salary, from 2026-02', 'unnamed'],
    ['hr-doo.employee', 'example-employee', 'example-employee', 'example-employee', 'unnamed'],
    ['hr-doo.trip', '1-1-26', '1-1-26', '1-1-26', 'unnumbered travel order'],
    ['hr-doo.trip-leg', '2026-01-01 – Zagreb', '2026-01-01 – Zagreb', '2026-02 – Zagreb', 'leg'],
    ['hr-doo.trip-cost', 'Example description', 'Example description', 'Example description', 'cost'],
  ],
  investments: [
    ['investment-account', 'Example name', 'Example name', 'Example name', 'unnamed'],
    ['instrument', 'Example name, EXM', 'Example name, EXM', 'Example name, EXM', 'unnamed'],
    ['trade', '2026-03-14, buy, 12.5', '2026-03-14, short, 12.5', '2026-03-14, sell', 'unnamed'],
    ['income', '2026-03-14, dividend, 40 USD', '2026-03-14, repaid-in-kind, 40 USD', '2026-03-14, fee-refund, 40', 'unnamed'],
    ['cash-movement', '2026-03-14, dividend, 1200.5 USD', '2026-03-14, repaid-in-kind, 1200.5 USD', '2026-03-14, fee-refund, 1200.5', 'unnamed'],
    ['exchange', '2026-03-14, 100 EUR, into 108.25 USD', '2026-03-14, 100 EUR, into 108.25 USD', '2026-03-14, 100 EUR, into 108.25 USD', 'unnamed'],
    ['transfer', '2026-03-14, 12.5, 1200.5 USD', '2026-03-14, 12.5, 1200.5 USD', '2026-03-14, 1200.5', 'unnamed'],
    ['split', '2026-03-14, 3 for 1', '2026-03-14, 3 for 1', '2026-03-14', 'unnamed'],
    ['spin-off', '2026-03-14, 12.5', '2026-03-14, 12.5', '2026-03-14', 'unnamed'],
    ['price', '2026-03-14, 101.125', '2026-03-14, 101.125', '2026-03-14, 101.125', 'unnamed'],
    ['fund-mix', 'sector, Technology, 12.5%', 'account', 'currency, Technology, 12.5%', 'unnamed'],
    ['target', 'sector, Technology, 12.5%', 'account', 'currency, Technology, 12.5%', 'unnamed'],
    ['check', 'drift', 'drift', 'drift', 'unnamed'],
    ['mail-reader', 'Broker mail', 'Broker mail', 'Broker mail', 'unnamed'],
    ['setting', 'ex-1', 'ex-1', 'ex-1', 'unnamed'],
  ],
  loans: [
    ['bank-loan', 'Example name', 'Example name', 'Example name', 'unnamed'],
    ['rate-period', '3.18%, from 2026-01-01', 'about 3, from 2026-01-01', '3.18%, from 2026-02', 'unnamed'],
    ['extra-payment', '2026-03-14, 1200.5', '2026-03-14, 1200.5', '2026-03-14, 1200.5', 'unnamed'],
    ['late-instalment', 'due 2026-02-01, paid 2026-02-05', 'due 2026-02-01, paid 2026-02-05', 'paid 2026-02-05', 'unnamed'],
    ['informal-loan', 'Example name', 'Example name', 'Example name', 'unnamed'],
    ['movement', '2026-03-14, dividend, 1200.5', '2026-03-14, repaid-in-kind, 1200.5', '2026-03-14, fee-refund, 1200.5', 'unnamed'],
    ['loan-scenario', 'Example name', 'Example name', 'Example name', 'unnamed'],
    ['scenario-change', 'rate-change, 2026-03-14', 'move, 2026-03-14', 'rate-change, 2026-03-14', 'unnamed'],
    ['loan-share', '2026-01-01, 50', '2026-01-01, 50', '2026-02, 50', 'unnamed'],
  ],
  spending: [
    ['account', 'Example name', 'Example name', 'Example name', 'unnamed'],
    ['category', 'Example name', 'Example name', 'Example name', 'unnamed'],
    ['label', 'Example name', 'Example name', 'Example name', 'unnamed'],
    ['event', 'Example name, 2026-01-01', 'Example name, 2026-01-01', 'Example name, 2026-02', 'unnamed'],
    ['transaction', '14 Mar 2026, 1,200.50, Bakery', '14 Mar 2026, 1,200.50, Bakery', '14 Mar 2026, 1,200.50, Bakery', 'unnamed'],
    ['budget', '2026-01-01, 1200.5', '2026-01-01, 1200.5', '2026-02, 1200.5', 'unnamed'],
    ['rule', 'bakery', 'bakery', 'bakery', 'unnamed'],
    ['shortcut', 'Example name, Bakery', 'Example name, Bakery', 'Example name, Bakery', 'unnamed'],
    ['shortcut-part', 'Bread, 1,200.50', 'Bread, 1,200.50', 'Bread, 1,200.50', 'unnamed'],
    ['receipt', '2026-03-14, 12.4, Market', '2026-03-14, 12.4, Market', '2026-03-14, 12.4, Market', 'unnamed'],
    ['item', 'Bread, BREAD, Kruh, 1,200.50', 'Bread, BREAD, Kruh, 1,200.50', 'Bread, BREAD, Kruh, 1,200.50', 'unnamed'],
    ['line', 'Bread, BREAD, Kruh, 1,200.50', 'Bread, BREAD, Kruh, 1,200.50', 'Bread, BREAD, Kruh, 1,200.50', 'unnamed'],
    ['held-row', '14 Mar 2026, 1,200.50, Bakery', '14 Mar 2026, 1,200.50, Bakery', '14 Mar 2026, 1,200.50, Bakery', 'unnamed'],
    ['dropped-row', '14 Mar 2026, 1,200.50, Bakery', '14 Mar 2026, 1,200.50, Bakery', '14 Mar 2026, 1,200.50, Bakery', 'unnamed'],
    ['recipe', 'Example name', 'Example name', 'Example name', 'unnamed'],
    ['payee', 'Bakery', 'Bakery', 'Bakery', 'unnamed'],
    ['bank-link', 'Example bank', 'Example bank', 'Example bank', 'unnamed'],
    ['shared-cost', 'Bakery', 'Bakery', 'Bakery', 'unnamed'],
    ['setting', 'ex-1', 'ex-1', 'ex-1', 'unnamed'],
  ],
}

/** The same in Croatian, which writes days, money and decimals its own way and words the choices. */
const CROATIAN = {
  assets: [
    ['asset', 'Example name', 'Example name', 'Example name', 'bez naziva'],
    ['valuation', '14. 3. 2026., 250.000,00 €', '14. 3. 2026., 250.000,00 €', '14. 3. 2026., 250.000,00 €', 'bez naziva'],
    ['asset-share', '2026-01-01, 50', '2026-01-01, 50', '2026-02, 50', 'bez naziva'],
  ],
  company: [
    [
      'ledger-row',
      '14. 3. 2026., Example counterparty, 1.200,50 €, saldo −35,00 €',
      '14. 3. 2026., Example counterparty, 1.200,50 €, saldo −35,00 €',
      '14. 3. 2026., Example description, 1.200,50 €, saldo −35,00 €',
      'bez naziva',
    ],
    ['category', 'software-subscriptions', 'unknown', 'ai-services', 'bez naziva'],
    ['account', 'main', 'main', 'main', 'bez naziva'],
    ['setting', 'ex-1', 'ex-1', 'ex-1', 'bez naziva'],
    ['rule', 'rent-rule', 'rent-rule', 'rent-rule', 'bez naziva'],
    ['invoice', '1-1-26', '1-1-26', '1-1-26', 'bez naziva'],
    ['client', 'example-client', 'example-client', 'example-client', 'bez naziva'],
    [
      'billing-item',
      'Monthly fee, example-client, 14. 3. 2026., 1.200,50 €',
      'Monthly fee, example-client, 14. 3. 2026., 1.200,50 €',
      'Monthly fee, example-client, 14. 3. 2026., 1.200,50 €',
      'bez naziva',
    ],
    ['split-part', 'software-subscriptions, 1.200,50 €, 14. 3. 2026.', 'unknown, 1.200,50 €, 14. 3. 2026.', 'ai-services, 1.200,50 €, 14. 3. 2026.', 'bez naziva'],
    ['item', 'Pretplate na softver, 1.200,50 €', 'Nepoznato, 1.200,50 €', 'AI services, 1.200,50 €', 'bez naziva'],
    ['dismissal', 'EX-1, 1. 4. 2026.', 'EX-1, 1. 4. 2026.', 'EX-1, 1. 4. 2026.', 'bez naziva'],
    ['held-statement', 'Statement March, 2026-04-02', 'Statement March, 2026-04-02', 'Statement March, 2026-04-02', 'bez naziva'],
    ['label', 'Example name', 'Example name', 'Example name', 'bez naziva'],
    ['recipe', 'Example name', 'Example name', 'Example name', 'bez naziva'],
    ['counterparty', 'Bakery', 'Bakery', 'Bakery', 'bez naziva'],
    ['hr-doo.owner-advance', 'Example description, 1.200,50 €, 14. 3. 2026.', 'Example description, 1.200,50 €, 14. 3. 2026.', 'Example description, 1.200,50 €, 14. 3. 2026.', 'bez naziva'],
    ['hr-doo.asset', 'Laptop', 'Laptop', 'Laptop', 'bez naziva'],
    ['hr-doo.grant', 'example-grant', 'example-grant', 'example-grant', 'bez naziva'],
    ['hr-doo.year-end-line', '2026 balance 049', '2026 balance 049', '2026 balance 049', 'bez naziva'],
    ['hr-doo.plan-line', 'Monthly fee, 2026, mjesec 3, 1.200,50 €', 'Monthly fee, 2026, mjesec 3, 1.200,50 €', 'Monthly fee, 2026, mjesec 3, 1.200,50 €', 'bez naziva'],
    ['hr-doo.scenario-component', 'Base, salary, od 1. 1. 2026.', 'Base, salary, od 1. 1. 2026.', 'Base, salary, od 2026-02', 'bez naziva'],
    ['hr-doo.employee', 'example-employee', 'example-employee', 'example-employee', 'bez naziva'],
    ['hr-doo.trip', '1-1-26', '1-1-26', '1-1-26', 'putni nalog bez broja'],
    ['hr-doo.trip-leg', '2026-01-01 – Zagreb', '2026-01-01 – Zagreb', '2026-02 – Zagreb', 'dionica'],
    ['hr-doo.trip-cost', 'Example description', 'Example description', 'Example description', 'trošak'],
  ],
  investments: [
    ['investment-account', 'Example name', 'Example name', 'Example name', 'bez naziva'],
    ['instrument', 'Example name, EXM', 'Example name, EXM', 'Example name, EXM', 'bez naziva'],
    ['trade', '14. 3. 2026., kupnja, 12,5', '14. 3. 2026., short, 12,5', '14. 3. 2026., prodaja', 'bez naziva'],
    ['income', '14. 3. 2026., dividenda, 40 USD', '14. 3. 2026., repaid-in-kind, 40 USD', '14. 3. 2026., fee-refund, 40', 'bez naziva'],
    ['cash-movement', '14. 3. 2026., dividend, 1.200,5 USD', '14. 3. 2026., repaid-in-kind, 1.200,5 USD', '14. 3. 2026., povrat naknade, 1.200,5', 'bez naziva'],
    ['exchange', '14. 3. 2026., 100 EUR, u 108,25 USD', '14. 3. 2026., 100 EUR, u 108,25 USD', '14. 3. 2026., 100 EUR, u 108,25 USD', 'bez naziva'],
    ['transfer', '14. 3. 2026., 12,5, 1.200,5 USD', '14. 3. 2026., 12,5, 1.200,5 USD', '14. 3. 2026., 1.200,5', 'bez naziva'],
    ['split', '14. 3. 2026., 3 za 1', '14. 3. 2026., 3 za 1', '14. 3. 2026.', 'bez naziva'],
    ['spin-off', '14. 3. 2026., 12,5', '14. 3. 2026., 12,5', '14. 3. 2026.', 'bez naziva'],
    ['price', '14. 3. 2026., 101,125', '14. 3. 2026., 101,125', '14. 3. 2026., 101,125', 'bez naziva'],
    ['fund-mix', 'sektor, Technology, 12,5 %', 'račun', 'valuta, Technology, 12,5 %', 'bez naziva'],
    ['target', 'sektor, Technology, 12,5 %', 'račun', 'valuta, Technology, 12,5 %', 'bez naziva'],
    ['check', 'drift', 'drift', 'drift', 'bez naziva'],
    ['mail-reader', 'Broker mail', 'Broker mail', 'Broker mail', 'bez naziva'],
    ['setting', 'ex-1', 'ex-1', 'ex-1', 'bez naziva'],
  ],
  loans: [
    ['bank-loan', 'Example name', 'Example name', 'Example name', 'bez naziva'],
    ['rate-period', '3,18 % od 1. 1. 2026.', 'about 3 od 1. 1. 2026.', '3,18 % od 2026-02', 'bez naziva'],
    ['extra-payment', '14. 3. 2026., 1.200,50 €', '14. 3. 2026., 1.200,50 €', '14. 3. 2026., 1.200,50 €', 'bez naziva'],
    ['late-instalment', 'dospijeće 1. 2. 2026., plaćeno 5. 2. 2026.', 'dospijeće 1. 2. 2026., plaćeno 5. 2. 2026.', 'plaćeno 5. 2. 2026.', 'bez naziva'],
    ['informal-loan', 'Example name', 'Example name', 'Example name', 'bez naziva'],
    ['movement', '14. 3. 2026., dividend, 1.200,50 €', '14. 3. 2026., vraćeno u naravi, 1.200,50 €', '14. 3. 2026., fee-refund, 1.200,50 €', 'bez naziva'],
    ['loan-scenario', 'Example name', 'Example name', 'Example name', 'bez naziva'],
    ['scenario-change', 'promjena kamatne stope, 14. 3. 2026.', 'prelazak u drugu banku, 14. 3. 2026.', 'promjena kamatne stope, 14. 3. 2026.', 'bez naziva'],
    ['loan-share', '2026-01-01, 50', '2026-01-01, 50', '2026-02, 50', 'bez naziva'],
  ],
  spending: [
    ['account', 'Example name', 'Example name', 'Example name', 'bez naziva'],
    ['category', 'Example name', 'Example name', 'Example name', 'bez naziva'],
    ['label', 'Example name', 'Example name', 'Example name', 'bez naziva'],
    ['event', 'Example name, 2026-01-01', 'Example name, 2026-01-01', 'Example name, 2026-02', 'bez naziva'],
    ['transaction', '14. 3. 2026., 1.200,50, Bakery', '14. 3. 2026., 1.200,50, Bakery', '14. 3. 2026., 1.200,50, Bakery', 'bez naziva'],
    ['budget', '2026-01-01, 1.200,50 €', '2026-01-01, 1.200,50 €', 'veljača 2026., 1.200,50 €', 'bez naziva'],
    ['rule', 'bakery', 'bakery', 'bakery', 'bez naziva'],
    ['shortcut', 'Example name, Bakery', 'Example name, Bakery', 'Example name, Bakery', 'bez naziva'],
    ['shortcut-part', 'Bread, 1.200,50', 'Bread, 1.200,50', 'Bread, 1.200,50', 'bez naziva'],
    ['receipt', '2026-03-14, 12,40 €, Market', '2026-03-14, 12,40 €, Market', '2026-03-14, 12,40 €, Market', 'bez naziva'],
    ['item', 'Bread, BREAD, Kruh, 1.200,50', 'Bread, BREAD, Kruh, 1.200,50', 'Bread, BREAD, Kruh, 1.200,50', 'bez naziva'],
    ['line', 'Bread, BREAD, Kruh, 1.200,50', 'Bread, BREAD, Kruh, 1.200,50', 'Bread, BREAD, Kruh, 1.200,50', 'bez naziva'],
    ['held-row', '14. 3. 2026., 1.200,50, Bakery', '14. 3. 2026., 1.200,50, Bakery', '14. 3. 2026., 1.200,50, Bakery', 'bez naziva'],
    ['dropped-row', '14. 3. 2026., 1.200,50, Bakery', '14. 3. 2026., 1.200,50, Bakery', '14. 3. 2026., 1.200,50, Bakery', 'bez naziva'],
    ['recipe', 'Example name', 'Example name', 'Example name', 'bez naziva'],
    ['payee', 'Bakery', 'Bakery', 'Bakery', 'bez naziva'],
    ['bank-link', 'Example bank', 'Example bank', 'Example bank', 'bez naziva'],
    ['shared-cost', 'Bakery', 'Bakery', 'Bakery', 'bez naziva'],
    ['setting', 'ex-1', 'ex-1', 'ex-1', 'bez naziva'],
  ],
}

afterEach(() => {
  unpinLanguage()
})

describe('the words that name a record in a write message or a problem', () => {
  it('names each kind by the parts of its fields that say which record it is, in English', async () => {
    vi.resetModules()
    expect(await labelsOfEveryApp()).toEqual(ENGLISH)
  })

  it('names each kind in Croatian, with days, money, decimals and choices as Croatian writes them', async () => {
    await pinLanguage('hr')
    expect(await labelsOfEveryApp()).toEqual(CROATIAN)
  })
})
