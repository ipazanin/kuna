import { readFileSync } from 'node:fs'

import { afterEach, describe, expect, it, vi } from 'vitest'

import type { PortfolioCheck } from '../src/apps/investments/checks/domain/portfolioChecks'
import type { Instrument } from '../src/apps/investments/workbook/domain/instrument'
import { loanPlan } from '../src/apps/loans/bankLoans/domain/loanPlan'
import type { YearlyRate } from '../src/apps/loans/bankLoans/domain/yearlyRate'
import type { BankLoan } from '../src/apps/loans/workbook/domain/bankLoan'
import type { InformalLoan } from '../src/apps/loans/workbook/domain/informalLoan'
import type { Movement } from '../src/apps/loans/workbook/domain/movement'
import { BANK_LOAN_RECORDS, EXTRA_PAYMENT_RECORDS, LATE_INSTALMENT_RECORDS, MOVEMENT_RECORDS, RATE_PERIOD_RECORDS } from '../src/apps/loans/workbook/domain/loanKinds'
import { FUND_MIX_RECORDS } from '../src/apps/investments/workbook/domain/investmentKinds'
import { BILLING_RECORDS, ITEM_RECORDS, LEDGER_RECORDS, SPLIT_PART_RECORDS } from '../src/apps/company/workbook/domain/coreKinds'
import type { RecordFields } from '../src/shared/storage/domain/recordFields'
import { draftedAccount } from '../src/apps/spending/accounts/domain/accountDraft'
import { en as accountWords } from '../src/apps/spending/accounts/application/words'
import { civilDate } from '../src/shared/calendar/civilDate'
import { ZERO_ACCOUNT_MONEY } from '../src/shared/money/accountMoney'
import { currencyCodeOf } from '../src/shared/money/currencyCode'
import { STARTING_CATEGORIES } from '../src/apps/company/packs/hr-doo/preset/domain/startingCategories'
import { monthKey } from '../src/shared/calendar/monthKey'
import { decimalOfText } from '../src/shared/money/decimal'
import { percentFromBasisPoints, shareFromPercent } from '../src/shared/money/percent'
import type { RecordKind, RecordNoun } from '../src/shared/storage/domain/recordKind'
import { storedFieldsOfValues } from '../src/shared/storage/domain/storedFields'
import { civil, euros } from './fixtures/ledger'
import { bankLoan, informalLoan, movement, ratePeriod } from './fixtures/loans'
import { pinLanguage, unpinLanguage } from './support/pinnedLanguage'
import { DATE_PARAMETER } from '../scripts/support/dateParameters.mjs'
import { BY_HAND_SOURCES } from '../src/apps/company/workbook/domain/workbook'

/** The sentences Croatian builds from a record's noun, with the language on screen pinned to Croatian. */
async function croatian(): Promise<typeof import('../src/shared/storage/presentation/words')> {
  return inCroatian(() => import('../src/shared/storage/presentation/words'))
}

/** A module as it loads with the language on screen pinned to Croatian. */
async function inCroatian<Module>(load: () => Promise<Module>): Promise<Module> {
  await pinLanguage('hr')
  return load()
}

function labels(count: number): string[] {
  return Array.from({ length: count }, (_, index) => `${index + 1}`)
}

afterEach(() => {
  unpinLanguage()
})

describe('the change sentence in Croatian', () => {
  it('names a late instalment by its loan in the toast, and a rata where the loan is not told apart', async () => {
    const { words } = await croatian()
    const { wordsFor } = await inCroatian(() => import('../src/apps/loans/bankLoans/presentation/words'))
    const description = words.changes([{ verb: 'add', noun: LATE_INSTALMENT_RECORDS.noun, labels: ['dospijeće 1. 3. 2027.'] }], false)

    const toast = (repayment: 'annuity' | 'equal-principal') => Object.values((({ added, saved, deleted }) => ({ added, saved, deleted }))(wordsFor(repayment).lateDialog))
    expect(toast('annuity')).toEqual(['Zakašnjeli anuitet je dodan', 'Zakašnjeli anuitet je spremljen', 'Zakašnjeli anuitet je obrisan'])
    expect(toast('equal-principal')).toEqual(['Zakašnjela rata je dodana', 'Zakašnjela rata je spremljena', 'Zakašnjela rata je obrisana'])
    expect(description).toBe('Dodana je zakašnjela rata „dospijeće 1. 3. 2027.”')
  })

  it('agrees the participle with the noun of one named record', async () => {
    const { words } = await croatian()
    const added = (noun: RecordNoun) => words.changes([{ verb: 'add', noun, labels: ['Stambeni'] }], false)

    expect(added(BANK_LOAN_RECORDS.noun)).toBe('Dodan je kredit „Stambeni”')
    expect(added(EXTRA_PAYMENT_RECORDS.noun)).toBe('Dodana je prijevremena otplata „Stambeni”')
    expect(added(RATE_PERIOD_RECORDS.noun)).toBe('Dodano je razdoblje kamatne stope „Stambeni”')
  })

  it('counts records with the form 2, 5 and 21 take', async () => {
    const { words } = await croatian()
    const deleted = (count: number) => words.changes([{ verb: 'remove', noun: EXTRA_PAYMENT_RECORDS.noun, labels: labels(count) }], false)

    expect(deleted(2)).toBe('Obrisane su 2 prijevremene otplate')
    expect(deleted(5)).toBe('Obrisano je 5 prijevremenih otplata')
    expect(deleted(21)).toBe('Obrisana je 21 prijevremena otplata')
  })

  it('joins kinds with i and words an undo by the act', async () => {
    const { words } = await croatian()

    expect(
      words.changes(
        [
          { verb: 'add', noun: BANK_LOAN_RECORDS.noun, labels: ['Auto'] },
          { verb: 'add', noun: RATE_PERIOD_RECORDS.noun, labels: ['6,5 %'] },
        ],
        false,
      ),
    ).toBe('Dodan je kredit „Auto” i dodano je razdoblje kamatne stope „6,5 %”')
    expect(words.changes([{ verb: 'remove', noun: BANK_LOAN_RECORDS.noun, labels: ['Auto'] }], true)).toBe('Poništeno je brisanje kredita „Auto”')
    expect(words.changes([{ verb: 'change', noun: EXTRA_PAYMENT_RECORDS.noun, labels: labels(2) }], true)).toBe('Poništeno je mijenjanje 2 prijevremene otplate')
  })
})

describe('record labels in Croatian', () => {
  it('writes days, amounts, rates and movement kinds the Croatian way', async () => {
    const [{ codecOfLoansKind }, { loansLabelInWords }] = await inCroatian(() =>
      Promise.all([import('../src/apps/loans/workbook/application/loansCodecs'), import('../src/apps/loans/workbook/application/words')]),
    )
    const label = (kind: RecordKind<unknown, unknown>, values: RecordFields) => loansLabelInWords(codecOfLoansKind(kind).label(storedFieldsOfValues(values)))

    expect(label(MOVEMENT_RECORDS, { date: '2026-10-01', kind: 'repaid', amount: '250' })).toBe('1.\u00a010.\u00a02026., vraćeno, 250,00\u00a0€')
    expect(label(MOVEMENT_RECORDS, { date: '2026-10-01', kind: 'borrowed-in-kind', amount: '250' })).toBe('1.\u00a010.\u00a02026., posuđeno u naravi, 250,00\u00a0€')
    expect(label(RATE_PERIOD_RECORDS, { rate: '2.5', from: '2023-07-20' })).toBe('2,5\u00a0% od 20.\u00a07.\u00a02023.')
    expect(label(EXTRA_PAYMENT_RECORDS, { date: '2027-03-01', amount: '5000' })).toBe('1.\u00a03.\u00a02027., 5.000,00\u00a0€')
    expect(label(LATE_INSTALMENT_RECORDS, { due: '2024-12-20', paid: '2025-01-07' })).toBe('dospijeće 20.\u00a012.\u00a02024., plaćeno 7.\u00a01.\u00a02025.')
  })

  it('keeps text it cannot read as the file holds it, and names a blank record', async () => {
    const [{ codecOfLoansKind }, { loansLabelInWords }] = await inCroatian(() =>
      Promise.all([import('../src/apps/loans/workbook/application/loansCodecs'), import('../src/apps/loans/workbook/application/words')]),
    )
    const label = (kind: RecordKind<unknown, unknown>, values: RecordFields) => loansLabelInWords(codecOfLoansKind(kind).label(storedFieldsOfValues(values)))

    expect(label(MOVEMENT_RECORDS, { date: 'soon', kind: 'lent', amount: 'lots' })).toBe('soon, lent, lots')
    expect(label(RATE_PERIOD_RECORDS, { rate: '3.18%' })).toBe('3.18%')
    expect(label(EXTRA_PAYMENT_RECORDS, {})).toBe('bez naziva')
  })

  it('names a fund mix line or a target by its mix in Croatian, and an account target without its UUID', async () => {
    const [{ codecOfInvestmentsKind }, { investmentsLabelInWords }] = await inCroatian(() =>
      Promise.all([import('../src/apps/investments/workbook/application/investmentsCodecs'), import('../src/apps/investments/workbook/application/words')]),
    )
    const holdings = await import('../src/apps/investments/holdings/application/words')
    const label = (values: RecordFields) => investmentsLabelInWords(codecOfInvestmentsKind(FUND_MIX_RECORDS).label(storedFieldsOfValues(values)))

    expect(label({ mix: 'class', group: 'stocks', percent: '62.5' })).toBe('klasa, stocks, 62,5\u00a0%')
    expect(label({ mix: 'account', group: '00000000-0000-4000-8000-000000000001', percent: '25' })).toBe('račun, 25\u00a0%')
    expect(label({ mix: 'colour', group: 'red', percent: '100' })).toBe('colour, red, 100\u00a0%')
    expect(holdings.words.targetsOfTwoMixes(holdings.words.byMix.account, holdings.words.byMix.class)).toBe(
      'Ciljevi se postavljaju za jednu raspodjelu odjednom, pa ciljevi po računu ne mogu stajati uz ciljeve po klasi.',
    )
  })
})

describe('the portfolio checks in Croatian', () => {
  it('says a holding’s share with its threshold, and a gap in points in the case the number asks for', async () => {
    const { checkLines, thresholdText } = await inCroatian(() => import('../src/apps/investments/checks/presentation/checkLines'))
    const tech = { id: 'instrument:tech', name: 'Example Tech' } as unknown as Instrument
    const over: PortfolioCheck = { check: 'holding', subject: { kind: 'holding', instrument: tech }, measured: shareFromPercent(34.2), threshold: decimalOfText('20')!, over: true }

    expect(checkLines([over], { accounts: [] }).map((line) => [line.label, line.sentence])).toEqual([['Najveća pozicija', 'Example Tech čini 34,2\u00a0% vrijednosti, iznad 20\u00a0%']])
    expect(['1', '2', '5', '2.5'].map((points) => thresholdText('target-gap', decimalOfText(points)!))).toEqual(['1 postotnog boda', '2 postotna boda', '5 postotnih bodova', '2,5 postotnih bodova'])
  })
})

describe('full stops in Croatian', () => {
  it('ends a sentence on a date with the date’s own full stop', async () => {
    const balances = await inCroatian(() => import('../src/apps/loans/balances/presentation/words'))
    const months = await import('../src/shared/calendar/monthLabel')
    const writes = await import('../src/shared/storage/application/words')
    const sentences = [
      balances.words.description(months.monthRangeLabel(monthKey(2023, 3), monthKey(2048, 3)), months.monthLabel(monthKey(2026, 10)), '154.274,21 €') +
        balances.words.planDescription('0,00 €', months.monthLabel(monthKey(2048, 3))),
      writes.words.refusals.problem(EXTRA_PAYMENT_RECORDS.noun, '1. 3. 2027., 5.000,00 €', 'datum 1. 3. 2027. je prije isplate kredita „Auto” 1. 5. 2027.'),
      writes.words.refusals.leftOut(EXTRA_PAYMENT_RECORDS.noun, '1. 3. 2027., 5.000,00 €', 'polje amount je prazno'),
    ]

    expect(sentences.filter((sentence) => sentence.includes('..'))).toEqual([])
    expect(sentences[0]).toContain('ožujak\u00a02048. Na kraju listopada\u00a02026. dug iznosi')
    expect(sentences[1]).toMatch(/1\. 5\. 2027\.$/)
    expect(sentences[2]).toMatch(/prazno\.$/)
  })

  it('ends a scenario sentence on a date with the date’s own full stop', async () => {
    const view = await inCroatian(() => import('../src/apps/loans/scenarios/presentation/scenariosView'))
    const comparison = await import('../src/apps/loans/scenarios/presentation/scenarioComparison')
    const scenarios = await import('../src/apps/loans/scenarios/presentation/words')
    const bank = await import('../src/apps/loans/bankLoans/presentation/words')
    const { dayLabel } = await import('../src/shared/calendar/dayLabel')
    const { monthLabel } = await import('../src/shared/calendar/monthLabel')
    const move = {
      kind: 'move',
      on: civil('2027-01-20'),
      lender: 'Jadranska banka',
      rate: 29_000 as YearlyRate,
      rateType: 'fixed',
      instalments: 240,
      costs: { upfront: euros(1500), monthly: euros(0), yearly: euros(0) },
    } as const
    const sentences = [
      view.changeSummary(move, bank.words.extraDialog.effects, { month: monthKey(2030, 1), months: 36 }),
      comparison.refusalText({ refused: 'rate-shares-day', date: civil('2027-01-20') }),
      comparison.refusalText({ refused: 'no-first-rate', firstInstalment: civil('2023-04-20') }),
      scenarios.words.charts.owedEntry('B', '5.000,00 € iduće proljeće', monthLabel(monthKey(2048, 3))),
      scenarios.words.table.subsidy(dayLabel(civil('2029-03-20')), '1.200,00 €'),
      view.changeSummary({ kind: 'term-change', from: civil('2028-04-20'), instalments: 180 }, bank.words.extraDialog.effects),
      comparison.refusalText({ refused: 'term-shares-day', date: civil('2028-04-20') }),
    ]

    expect(sentences.filter((sentence) => sentence.includes('..'))).toEqual([])
    expect(sentences[0]).toMatch(/Troškovi se vrate do 31\. 1\. 2030\.$/)
    expect(sentences[4]).toContain('do 20. 3. 2029. Do prijevremene otplate')
    expect(sentences[5]).toMatch(/^Od 20\.\s4\.\s2028\.\sjoš\s15\sg\.$/)
  })
})

describe('every words file in Croatian', () => {
  async function dateSamples(): Promise<DateSamples> {
    const { dayLabel } = await import('../src/shared/calendar/dayLabel')
    const { monthLabel } = await import('../src/shared/calendar/monthLabel')
    return {
      typed: [civil('2026-10-01'), monthKey(2026, 10), 2026, { from: civil('2026-10-01'), to: civil('2027-03-31') }],
      worded: [dayLabel(civil('2026-10-01')), monthLabel(monthKey(2026, 10))],
    }
  }

  /** Every Croatian sentence of every object typed as a translation, by its file. */
  async function croatianSentences(): Promise<readonly (readonly [string, string])[]> {
    const loaders = import.meta.glob<Readonly<Record<string, unknown>>>(['../src/**/*.ts', '!../src/**/*.d.ts'])
    const translations = Object.keys(loaders).flatMap((path) => translationsIn(path).map(({ name }) => [path, name] as const))
    const dictionaries = await inCroatian(() => Promise.all(translations.map(async ([path, name]) => [path, (await loaders[path]!())[name]] as const)))
    const samples = await dateSamples()
    return dictionaries.flatMap(([path, croatian]) => sentencesOf(croatian, samples).map((sentence) => [path, sentence] as const))
  }

  it('exports every object typed as a translation, so these checks read it', () => {
    const hidden = Object.keys(import.meta.glob(['../src/**/*.ts', '!../src/**/*.d.ts'])).flatMap((path) =>
      translationsIn(path)
        .filter(({ exported }) => !exported)
        .map(({ name }) => `${path}: ${name}`),
    )

    expect(hidden).toEqual([])
  })

  it('counts 21 with the words it counts 1 with, since Croatian writes 21, 31 and so on in the one form', async () => {
    const loaders = import.meta.glob<Readonly<Record<string, unknown>>>(['../src/**/*.ts', '!../src/**/*.d.ts'])
    const translations = Object.keys(loaders).flatMap((path) => translationsIn(path).map(({ name }) => [path, name] as const))
    const dictionaries = await inCroatian(() => Promise.all(translations.map(async ([path, name]) => [path, (await loaders[path]!())[name]] as const)))
    const misread = dictionaries.flatMap(([path, croatian]) =>
      oneFormsOf(croatian).flatMap(({ key, atOne, atTwentyOne }) => (atTwentyOne.includes('21') ? [] : [`${path}: ${key}: „${atOne}” at 1 and „${atTwentyOne}” at 21`])),
    )

    expect(misread).toEqual([])
  })

  it('ends a sentence on a date with the date’s own full stop', async () => {
    const doubled = (await croatianSentences()).filter(([, sentence]) => /(?<!\.)\.\.(?!\.)/.test(sentence)).map(([path, sentence]) => `${path}: ${sentence}`)

    expect([...new Set(doubled)]).toEqual([])
  })

  it('joins with i, never with the English and', async () => {
    const english = (await croatianSentences()).filter(([, sentence]) => / and /.test(sentence)).map(([path, sentence]) => `${path}: ${sentence}`)

    expect([...new Set(english)]).toEqual([])
  })

  it('joins a list through listInWords, never by hand with and, i, or or ili', () => {
    const handJoin = /\.join\((['"`]) (and|i|or|ili) \1\)|\.slice\(0, -1\)\.join\((['"`]), \3\)\}\s*(and|i|or|ili) /
    const joined = Object.keys(import.meta.glob(['../src/**/*.ts', '!../src/**/*.d.ts']))
      .filter((path) => translationsIn(path).length > 0)
      .flatMap((path) =>
        readFileSync(new URL(path, import.meta.url), 'utf8')
          .split('\n')
          .flatMap((line, index) => (handJoin.test(line) ? [`${path}:${index + 1}`] : [])),
      )

    expect(joined).toEqual([])
  })

  it('puts a place on screen after a preposition in a form its name takes', async () => {
    const slips = (await croatianSentences()).flatMap(([path, sentence]) => placeSlipsIn(sentence).map((slip) => `${path}: ${slip}`))

    expect([...new Set(slips)]).toEqual([])
  })

  it('words a button, title, placeholder or field message in the short imperative, and a sentence with vi', async () => {
    const formal = (await croatianSentences()).flatMap(([path, sentence]) => formalImperativesIn(sentence).map((verb) => `${path}: ${verb} in „${sentence}”`))

    expect([...new Set(formal)]).toEqual([])
  })

  it('says Pretraži on every search field and button, and Pronađi only for finding a file', async () => {
    const searches = (await croatianSentences()).filter(([, sentence]) => /^((Po)?Traži|Pronađi(?! (svoju )?datoteku))(?!\p{L})/u.test(sentence)).map(([path, sentence]) => `${path}: ${sentence}`)

    expect([...new Set(searches)]).toEqual([])
  })

  it('names each kind of loan payment with its own word: anuitet or rata on a bank loan, obrok on an informal loan, otplata for an extra one and never uplata', async () => {
    const loans = (await croatianSentences()).filter(([path]) => path.startsWith('../src/apps/loans/'))
    const rataForm = /(?<!\p{L})rat(a|e|i|u|om|ama)(?!\p{L})/iu
    const uplataForm = /(?<!\p{L})uplat(?!ite)/iu
    const sentencesIn = (file: string) => loans.filter(([path]) => path.endsWith(file)).map(([, sentence]) => sentence)

    expect([...sentencesIn('/informalLoans/presentation/words.ts'), ...sentencesIn('/informalLoans/application/words.ts')].filter((sentence) => rataForm.test(sentence))).toEqual([])
    const { wordsFor } = await inCroatian(() => import('../src/apps/loans/bankLoans/presentation/words'))
    const { wordsFor: sharedWordsFor } = await inCroatian(() => import('../src/apps/loans/bankLoans/application/words'))
    const { words: overview } = await inCroatian(() => import('../src/apps/loans/overview/presentation/words'))
    const samples = await dateSamples()
    const rataOrObrok = /(?<!\p{L})(rat(a|e|i|u|om|ama)|obro(k|ka|ku|kom|ci|cima))(?!\p{L})/iu
    const anuitetOrObrok = /(?<!\p{L})(anuitet\p{L}*|obro(k|ka|ku|kom|ci|cima))(?!\p{L})/iu
    const jednakeRate = /^Jednake rate glavnice/
    const repaymentChoice = /^(Anuitet, isti svaki mjesec|Piše u ugovoru ili otplatnom planu)/
    const annuityLoan = [...sentencesOf(wordsFor('annuity'), samples), ...sentencesOf(sharedWordsFor('annuity'), samples)]
    const equalPrincipalLoan = [...sentencesOf(wordsFor('equal-principal'), samples), ...sentencesOf(sharedWordsFor('equal-principal'), samples)]
    const overviewCard = (repayment: 'annuity' | 'equal-principal') => [overview.card.noPlan[repayment]]

    expect(annuityLoan.filter((sentence) => rataOrObrok.test(sentence) && !jednakeRate.test(sentence))).toEqual([])
    expect(equalPrincipalLoan.filter((sentence) => anuitetOrObrok.test(sentence) && !repaymentChoice.test(sentence))).toEqual([])
    expect(overviewCard('annuity').filter((sentence) => rataOrObrok.test(sentence))).toEqual([])
    expect(overviewCard('equal-principal').filter((sentence) => anuitetOrObrok.test(sentence))).toEqual([])
    expect([wordsFor('annuity').tiles.nextPayment, wordsFor('equal-principal').tiles.nextPayment, overview.tiles.nextPayment.informal]).toEqual([
      'Sljedeći anuitet',
      'Sljedeća rata',
      'Vaš sljedeći obrok',
    ])
    expect(loans.filter(([, sentence]) => uplataForm.test(sentence)).map(([path, sentence]) => `${path}: ${sentence}`)).toEqual([])
  })
})

describe('a subsidy of one instalment', () => {
  it('names that one instalment rather than a range from it to itself, in both languages', async () => {
    vi.resetModules()
    const english = await import('../src/apps/loans/bankLoans/presentation/words')
    const englishChat = await import('../src/apps/loans/assistant/words')
    const { wordsFor } = await inCroatian(() => import('../src/apps/loans/bankLoans/presentation/words'))
    const { words: croatianChat } = await inCroatian(() => import('../src/apps/loans/assistant/words'))

    expect(english.wordsFor('annuity').changes.subsidyDetail('APN pays', 3, 3, '1 Mar 2027')).toBe('APN pays instalment 3, due 1 Mar 2027')
    expect(englishChat.words.proposals.subsidy('€100.00', 3, 3, 'APN')).toBe('€100.00 a month, instalment 3, APN')
    expect(wordsFor('annuity').changes.subsidyDetail('Plaća APN', 3, 3, '1. 3. 2027.')).toBe('Plaća APN 3. anuitet, koji dospijeva 1. 3. 2027.')
    expect(wordsFor('equal-principal').changes.subsidyDetail('Plaća APN', 3, 3, '1. 3. 2027.')).toBe('Plaća APN 3. ratu, koja dospijeva 1. 3. 2027.')
    expect(croatianChat.proposals.subsidy('100,00 €', 3, 3, 'APN')).toBe('100,00 € mjesečno, rata 3, APN')
    expect(wordsFor('annuity').changes.subsidyDetail('Plaća APN', 3, 14, '1. 2. 2028.')).toBe('Plaća APN anuitete od 3. do 14., posljednji dospijeva 1. 2. 2028.')
  })
})

describe('the next payment of Loans in Croatian', () => {
  const day = civil('2026-11-02')
  const fromDora = informalLoan({
    name: 'From Dora',
    counterparty: 'Dora',
    direction: 'you-owe',
    openingBalance: euros(3000),
    start: civil('2026-06-01'),
    expected: { monthly: euros(500), from: civil('2026-06-01'), day: 1 },
  })
  const doraBehind = { loan: fromDora, movements: [] }
  const doraOnTime = { loan: fromDora, movements: [movement(fromDora, '2026-10-01', 'repaid', 2500)] }

  async function nextPaymentOf(bankLoans: readonly BankLoan[], informalLoans: readonly { loan: InformalLoan; movements: readonly Movement[] }[]) {
    const { loansHubFigures } = await inCroatian(() => import('../src/apps/loans/home/presentation/loansHubFigures'))
    const { nextPaymentCaption } = await import('../src/apps/loans/overview/presentation/loansOverview')
    const { plannedLoans, upcomingPayments } = await import('../src/apps/loans/overview/domain/loansTogether')
    const books = bankLoans.map((loan) => {
      const periods = [ratePeriod(loan, loan.firstInstalment, '12')]
      return { loan, ratePeriods: periods, extraPayments: [], shares: [], lateInstalments: [], plan: loanPlan(loan, periods, []) }
    })
    const [next] = upcomingPayments(plannedLoans(books), informalLoans, day, 1)
    const owes = loansHubFigures({ bankLoans: books, informalLoans }, day).parts.find((part) => part.side === 'owes')
    return { line: owes?.caption ?? null, caption: nextPaymentCaption(next!) }
  }

  it('names the payment by the loan kind, with its amount and day under the loan it is on', async () => {
    const annuity = await nextPaymentOf([bankLoan({ name: 'Home loan' })], [])
    const equalPrincipal = await nextPaymentOf([bankLoan({ name: 'Home loan', repayment: 'equal-principal' })], [])

    expect(annuity.line).toMatch(/^Sljedeći\sanuitet\s[\d.,]+\s€,\s\d+\.\s\d+\.$/)
    expect(equalPrincipal.line).toMatch(/^Sljedeća\srata\s[\d.,]+\s€,\s\d+\.\s\d+\.$/)
    expect(annuity.caption).toMatch(/^Dana\s\d+\.\s\d+\.,\sHome\sloan$/)
  })

  it('says whom an informal loan you owe repays, and that you are behind when you are', async () => {
    const onTime = await nextPaymentOf([], [doraOnTime])
    const behind = await nextPaymentOf([], [doraBehind])

    expect(onTime.line).toMatch(/^Sljedeći\sobrok\s[\d.,]+\s€,\s\d+\.\s\d+\.,\svraćate:\sDora$/)
    expect(onTime.caption).toMatch(/^Dana\s\d+\.\s\d+\.,\svraćate:\sDora$/)
    expect(behind.line).toMatch(/^Kasnite\ss\sobrokom\s[\d.,]+\s€:\sDora$/)
    expect(behind.caption).toBe('Kasnite s otplatom: Dora')
  })
})

describe('Company names Kuna seeds, in Croatian', () => {
  it('names every category and family new books start with', async () => {
    const { displayName } = await inCroatian(() => import('../src/apps/company/workbook/domain/displayName'))
    const { slugInWords } = await import('../src/apps/company/workbook/domain/slugInWords')
    const seeded = STARTING_CATEGORIES.flatMap((category) => [category.slug, category.family])

    expect([...new Set(seeded)].filter((slug) => displayName(slug) === slugInWords(slug))).toEqual(['marketing'])
    expect(displayName('office-rent')).toBe('Najam ureda')
    expect(displayName('operating')).toBe('Poslovni rashodi')
  })

  it('keeps a label the file gives and the words of a slug Kuna never seeded', async () => {
    const { displayName, displayNamesOf } = await inCroatian(() => import('../src/apps/company/workbook/domain/displayName'))
    const names = displayNamesOf({ categories: [], accounts: [{ slug: 'travel', label: '', iban: '', currency: '', bank: '', sources: BY_HAND_SOURCES }] })

    expect(displayName('office-rent', 'Ured u Splitu')).toBe('Ured u Splitu')
    expect(displayName('ai-services')).toBe('AI services')
    expect(names.account('travel')).toBe('Travel')
  })
})

describe('Company record labels and sentences in Croatian', () => {
  it('writes a ledger row and a split part with Croatian days and amounts', async () => {
    const [{ codecOfKind }, { companyLabelInWords }] = await inCroatian(() =>
      Promise.all([import('../src/apps/company/workbook/application/recordCodecs'), import('../src/apps/company/workbook/application/words')]),
    )
    const label = (kind: RecordKind<unknown, unknown>, values: RecordFields) => companyLabelInWords(codecOfKind(kind).label(storedFieldsOfValues(values)))

    expect(label(LEDGER_RECORDS, { date: '2026-10-01', counterparty: 'BISTRO', amount: '-12.5', balance: '100' })).toBe('1. 10. 2026., BISTRO, −12,50 €, saldo 100,00 €')
    expect(label(SPLIT_PART_RECORDS, { category: 'travel', amount: '-40', date: '2026-10-01' })).toBe('travel, −40,00 €, 1. 10. 2026.')
  })

  it('names an item by its category in Croatian, not by its slug', async () => {
    const [{ codecOfKind }, { companyLabelInWords }] = await inCroatian(() =>
      Promise.all([import('../src/apps/company/workbook/application/recordCodecs'), import('../src/apps/company/workbook/application/words')]),
    )
    const label = (values: RecordFields) => companyLabelInWords(codecOfKind(ITEM_RECORDS).label(storedFieldsOfValues(values)))

    expect(label({ category: 'equipment', amount: '-30' })).toBe('Oprema, −30,00 €')
    expect(label({ category: 'printer-ink', amount: '-8.9' })).toBe('Printer ink, −8,90 €')
  })

  it('counts the owner advances a filter leaves out, with the verb of one filter or two', async () => {
    const { words } = await inCroatian(() => import('../src/apps/company/transactions/presentation/words'))

    expect(words.advancesLeftOut(1, ['counterparty'])).toMatch(/^1 predujam vlasnika u ovom razdoblju nije na popisu jer ga filtar partnera izostavlja\./)
    expect(words.advancesLeftOut(2, ['account', 'review'])).toMatch(/^2 predujma vlasnika u ovom razdoblju nisu na popisu jer ih filtri računa u banci i provjere izostavljaju\./)
    expect(words.advancesLeftOut(5, ['review'])).toMatch(/^5 predujmova vlasnika u ovom razdoblju nije na popisu jer ih filtar provjere izostavlja\./)
  })

  it('says what a rules change did, renumbering included', async () => {
    const { rulesChangeInWords } = await inCroatian(() => import('../src/apps/company/rules/domain/ruleSummary'))
    const added = { rule: 'merchant-bistro', order: '150' }
    const renumbered = (id: string, from: string, to: string) => ({ id, expected: { rule: id, order: from }, fields: { rule: id, order: to } })

    expect(rulesChangeInWords({ appended: added, edited: [renumbered('a', '100', '200')], removed: null })).toBe('Dodano: merchant-bistro, i prenumerirano je 1 pravilo')
    expect(rulesChangeInWords({ appended: added, edited: [renumbered('a', '100', '200'), renumbered('b', '200', '300')], removed: null })).toBe('Dodano: merchant-bistro, i prenumerirana su 2 pravila')
    expect(rulesChangeInWords({ appended: null, edited: [], removed: added })).toBe('Obrisano: merchant-bistro')
    expect(rulesChangeInWords({ appended: null, edited: [{ id: 'merchant-bistro', expected: added, fields: { ...added, label_ids: 'label-0001' } }], removed: null })).toBe(
      'Uređeno: merchant-bistro („Oznake”)',
    )
  })

  it('writes two years of the ruleset each with its own full stop', async () => {
    const { words } = await inCroatian(() => import('../src/apps/company/packs/hr-doo/ruleset/presentation/words'))
    expect(words.periods.twoYears(2025, 2026)).toBe('2025. i 2026.')
  })
})

describe('imports, sync and mail in Croatian', () => {
  it('names the review reasons the import stores, and shows any other as stored', async () => {
    const { reviewReasonLabel } = await inCroatian(() => import('../src/apps/company/imports/domain/camtStatement'))

    expect(['no bank reference', 'reversal', 'value date used', 'batched entry', 'typed by hand'].map(reviewReasonLabel)).toEqual([
      'nema bankovne reference',
      'storno',
      'korišten datum valute',
      'skupna stavka',
      'typed by hand',
    ])
  })

  it('counts what an import and a sync wrote with the form 1, 2, 5 and 21 take', async () => {
    const { words } = await inCroatian(() => import('../src/apps/company/imports/application/words'))

    expect(words.imported([], 1)).toBe('Uvezena je 1 stavka')
    expect(words.imported([], 4)).toBe('Uvezene su 4 stavke')
    expect(words.imported(['main'], 5)).toBe('Dodan je račun „main” i uvezeno je 5 stavki')
    expect(words.imported(['main', 'second'], 21)).toBe('Dodani su računi „main” i „second” i uvezena je 21 stavka')
    expect(words.sync.filed(['028'], 4)).toBe('Upisan je izvod 028, 4 stavke')
    expect(words.sync.filed(['028', '029'], 5)).toBe('Upisani su izvodi 028 i 029, 5 stavki')
    expect(words.sync.filed(['1', '2', '3'], 21)).toBe('Upisana su 3 izvoda, 21 stavka')
  })

  it('counts the rows a Spending account keeps on days it gives another source with the form 1, 2, 5 and 21 take', async () => {
    const { hr } = await inCroatian(() => import('../src/apps/spending/workbook/application/words'))
    const held = (count: number) => hr.refusals.rowsOfAnotherSource('Tekući', count).split(' na danima')[0]

    expect([1, 2, 5, 21].map(held)).toEqual(['„Tekući” ima 1 redak', '„Tekući” ima 2 retka', '„Tekući” ima 5 redaka', '„Tekući” ima 21 redak'])
  })

  it('writes a statement’s refusals with Croatian amounts and dates', async () => {
    const { words } = await inCroatian(() => import('../src/apps/company/imports/domain/words'))
    const { words: dryRunWords } = await inCroatian(() => import('../src/apps/company/imports/application/dryRunWords'))

    expect(dryRunWords.dryRun.beforeNewest(civilDate(2026, 9, 1), civilDate(2026, 9, 15), 'main').replaceAll('\u00a0', ' ')).toBe(
      'Prva nova stavka ima datum 1. 9. 2026., prije 15. 9. 2026., datuma najnovije stavke računa „main”. Stavke se dodaju samo nakon najnovije.',
    )
    expect(dryRunWords.dryRun.noReference(1)).toMatch(/^Jedna stavka nema bankovnu referencu, pa je /)
    expect(dryRunWords.dryRun.noReference(3)).toMatch(/^3 stavke nemaju bankovnu referencu, pa ih /)
    expect(dryRunWords.dryRun.sequenceGap(30, 27, 'main', 2)).toContain('pa u evidenciji nedostaju 2 izvoda.')
    expect(dryRunWords.dryRun.partlyHeld(1, 2)).toBe('Stavke izvoda već u evidenciji: 1. Nove stavke koje dolaze nakon njih: 2.')
    expect(words.camt.summaryCount('TtlDbtNtries', 3, 2, 'debit')).toBe('TtlDbtNtries navodi 3 stavke, a aplikacija je pročitala 2 stavke proknjiženih terećenja.')
  })
})

describe('the accounts a statement file needs, in Croatian', () => {
  it('names the bank once after u banci, so a name of any gender, starting with a vowel or ending in banka, stays as its accounts write it', async () => {
    const { addMissingAccounts } = await inCroatian(() => import('../src/apps/spending/statements/presentation/readingLines'))
    const drafted = (bank: string, kind: 'bank' | 'savings', currency: string) => ({
      account: draftedAccount({ kind, bank, currency: currencyCodeOf(currency)!, iban: '', opening: ZERO_ACCOUNT_MONEY, openedOn: civil('2026-10-01') }, [], 'provider-file', accountWords.draftName),
      evidence: { rows: [], stated: null },
    })

    expect(addMissingAccounts([drafted('Example bank', 'bank', 'GBP')], 'file')).toBe('Dodaj bankovni račun u valuti GBP u banci Example bank za uvoz ove datoteke')
    expect(addMissingAccounts([drafted('Primjer banka', 'bank', 'GBP'), drafted('Primjer banka', 'bank', 'CHF'), drafted('Primjer banka', 'savings', 'GBP')], 'file')).toBe(
      'Dodaj bankovne račune u valutama GBP i CHF i štedni račun u valuti GBP u banci Primjer banka za uvoz ove datoteke',
    )
    expect(addMissingAccounts([drafted('Orbit', 'savings', 'EUR')], 'savings')).toBe('Dodaj štedni račun u valuti EUR u banci Orbit za uvoz izostavljenih redaka štednje')
  })
})

describe('invoicing and billing in Croatian', () => {
  it('lists what the invoice terms lack with i, and quotes the client a sentence names', async () => {
    const { invoiceProblems } = await import('../src/apps/company/invoicing/domain/invoiceDocument')
    const { words } = await inCroatian(() => import('../src/apps/company/invoicing/presentation/words'))
    const { DEFAULT_SETTINGS } = await import('../src/apps/company/settings/domain/settings')
    const { NO_CLIENT_INVOICING } = await import('../src/apps/company/workbook/domain/workbook')
    const issuer = { ...DEFAULT_SETTINGS.invoicing, name: 'Example Studio', address: 'Street 1', iban: 'HR6212345670000000001', signatory: 'Ana' }
    const client = { slug: 'north', name: 'North Ltd', ibans: [], invoicing: { ...NO_CLIENT_INVOICING, address: '1 Road', reverseCharge: false } }

    expect(invoiceProblems(issuer, client).map(words.run.problem)).toEqual([
      'U uvjetima računa pod Računi, Klijenti nedostaje: vaš OIB i mjesto izdavanja.',
      'Aplikacija izrađuje račune bez PDV-a samo za klijente s prijenosom porezne obveze. Ako PDV obračunava klijent „North Ltd”, označite mu prijenos porezne obveze pod Računi, Klijenti, ili ovaj račun izradite drugdje.',
    ])
  })

  it('names a plan row with its Croatian day and amount', async () => {
    const [{ codecOfKind }, { companyLabelInWords }] = await inCroatian(() =>
      Promise.all([import('../src/apps/company/workbook/application/recordCodecs'), import('../src/apps/company/workbook/application/words')]),
    )
    const label = companyLabelInWords(codecOfKind(BILLING_RECORDS).label(storedFieldsOfValues({ item: 'Monthly fee', client: 'north', date: '2026-10-31', amount: '7200' })))

    expect(label).toBe('Monthly fee, north, 31. 10. 2026., 7.200,00 €')
  })

  it('names a tab editor’s rows in the nominative, with the adjective of the noun’s gender', async () => {
    const { words } = await inCroatian(() => import('../src/apps/company/workbook/presentation/words'))
    const { CLIENT_RECORDS } = await import('../src/apps/company/workbook/domain/coreKinds')
    const { ASSET_RECORDS, GRANT_RECORDS } = await import('../src/apps/company/packs/hr-doo/domain/hrDooKinds')

    expect([CLIENT_RECORDS, ASSET_RECORDS, GRANT_RECORDS].map((kind) => words.factTab.add(kind.noun))).toEqual(['Novi klijent', 'Novo sredstvo', 'Nova potpora'])
    expect([1, 2, 5, 21].map((count) => words.factTab.count(CLIENT_RECORDS.noun, count))).toEqual(['1 klijent', '2 klijenta', '5 klijenata', '21 klijent'])
    expect(words.factTab.none(CLIENT_RECORDS.noun)).toBe('Još nema klijenata.')
  })

  it('counts days, plan rows and filled rows with the form 1, 2, 5 and 21 take', async () => {
    const receivables = await inCroatian(() => import('../src/apps/company/receivables/presentation/words'))
    const billing = await import('../src/apps/company/billingPlan/presentation/words')
    const { plural } = await import('../src/shared/text/translation')
    const counted = (forms: (count: number) => Parameters<typeof plural>[0]) => [1, 2, 5, 21].map((count) => plural(forms(count), count))

    expect([1, 2, 1.5, 21].map(receivables.words.days)).toEqual(['1 dan', '2 dana', '1,5 dana', '21 dan'])
    expect(counted(billing.words.fill.added)).toEqual(['Dodana je 1 stavka plana', 'Dodane su 2 stavke plana', 'Dodano je 5 stavki plana', 'Dodana je 21 stavka plana'])
    expect(counted(billing.words.fill.addCount)).toEqual(['Dodaj 1 stavku', 'Dodaj 2 stavke', 'Dodaj 5 stavki', 'Dodaj 21 stavku'])
  })

  it('ends a sentence on a period that ends in a word with one full stop', async () => {
    const { words } = await inCroatian(() => import('../src/apps/company/receivables/presentation/words'))
    expect(words.panel.daysSubtitle('studeni 2025. – listopad 2026., listopad do danas')).toMatch(/^studeni 2025\. – listopad 2026\., listopad do danas\. Svaka točka/)
  })
})

describe('settings and onboarding in Croatian', () => {
  it('shows the bucket labels Kuna wrote in Croatian and writes them back as stored', async () => {
    const { DEFAULT_SETTINGS, parseSettings, settingsTabEntries, bucketLabel } = await inCroatian(async () => ({
      ...(await import('../src/apps/company/settings/domain/settings')),
      ...(await import('../src/apps/company/workbook/application/bucketWords')),
    }))
    const read = parseSettings([
      { key: 'label_operating', value: 'Operating cost' },
      { key: 'label_income', value: 'Sales' },
    ]).settings
    const written = new Map(settingsTabEntries(read, null).map((entry) => [entry.key, entry.value]))

    expect(bucketLabel(DEFAULT_SETTINGS, 'operating')).toBe('Poslovni rashodi')
    expect(read.bucketLabels.operating).toBeNull()
    expect(bucketLabel(read, 'operating')).toBe('Poslovni rashodi')
    expect(bucketLabel(read, 'income')).toBe('Sales')
    expect(written.get('label_operating')).toBe('Operating cost')
    expect(written.get('label_income')).toBe('Sales')
    expect(written.get('label_taxes')).toBe('Taxes')
  })

  it('refuses a bucket label that names a derived line in Croatian', async () => {
    const { DEFAULT_SETTINGS, settingsErrorsInWords } = await inCroatian(async () => ({
      ...(await import('../src/apps/company/settings/domain/settings')),
      ...(await import('../src/apps/company/settings/application/words')),
    }))

    expect(settingsErrorsInWords({ ...DEFAULT_SETTINGS, bucketLabels: { ...DEFAULT_SETTINGS.bucketLabels, neutral: 'Neto' } }).neutral).toBe('„Neto” već je naziv drugog retka')
  })

  it('lists the costs with the Croatian conjunction', async () => {
    const { costLabelsInSentence } = await inCroatian(() => import('../src/apps/company/settings/presentation/profitAndLossWords'))
    const { DEFAULT_SETTINGS } = await import('../src/apps/company/settings/domain/settings')

    expect(costLabelsInSentence({ ...DEFAULT_SETTINGS, ownerPayModule: true })).toBe('poslovni rashodi, porezi i isplate vlasniku')
  })

  it('counts what new books hold and what a move to Drive took, with the form 1, 2, 5 and 21 take', async () => {
    const onboarding = await inCroatian(() => import('../src/apps/company/onboarding/presentation/words'))
    const storage = await import('../src/shared/storage/presentation/words')
    const { plural } = await import('../src/shared/text/translation')

    expect(onboarding.words.made.holds(1, 21)).toBe('Sadrži 1 transakciju i ukupno 21 zapis.')
    expect(onboarding.words.made.holds(5, 2)).toBe('Sadrži 5 transakcija i ukupno 2 zapisa.')
    expect([1, 2, 5, 21].map((count) => plural(storage.words.firstRun.folder.moved(count), count))).toEqual([
      'Premješten je 1 zapis',
      'Premještena su 2 zapisa',
      'Premješteno je 5 zapisa',
      'Premješten je 21 zapis',
    ])
  })

  it('sums up the company facts with a Croatian day, rate and one full stop', async () => {
    const { words } = await inCroatian(() => import('../src/apps/company/packs/hr-doo/presentation/words'))

    expect(words.facts.summary(civilDate(2025, 5, 12), percentFromBasisPoints(250))).toBe('Registrirana 12.\u00a05.\u00a02025. Pozajmice vlasniku nose 2,5\u00a0%.')
    expect(words.facts.summary(null, percentFromBasisPoints(0))).toBe('Dan registracije nije postavljen. Pozajmice vlasniku nose 0\u00a0%.')
  })
})

describe('overview and analysis in Croatian', () => {
  it('says how long the cash lasts in months, then in years', async () => {
    const { runwayInWords } = await inCroatian(() => import('../src/apps/company/overview/domain/headline'))

    expect([0.4, 1.2, 2.4, 7.6, 24.6].map(runwayInWords)).toEqual(['manje od mjesec dana', 'oko mjesec dana', 'oko 2 mjeseca', 'oko 8 mjeseci', 'oko 2 godine'])
  })

  it('counts what waits for you with the form 1, 2, 5 and 21 take', async () => {
    const overview = await inCroatian(() => import('../src/apps/company/overview/presentation/words'))
    const pack = await import('../src/apps/company/packs/hr-doo/presentation/words')
    const { plural } = await import('../src/shared/text/translation')
    const counted = (forms: (count: number) => Parameters<typeof plural>[0]) => [1, 2, 5, 21].map((count) => plural(forms(count), count))

    expect(counted(overview.words.waiting.toReview)).toEqual([
      '1 stavka čeka provjeru kategorije',
      '2 stavke čekaju provjeru kategorije',
      '5 stavki čeka provjeru kategorije',
      '21 stavka čeka provjeru kategorije',
    ])
    expect(counted(overview.words.waiting.notFiled)).toEqual(['1 izvod nije upisan', '2 izvoda nisu upisana', '5 izvoda nije upisano', '21 izvod nije upisan'])
    expect(counted((count) => pack.words.waiting.taxOverdue(count, '100,00 €'))).toEqual([
      '1 uplata poreza na dobit kasni, a duguje se još 100,00 €',
      '2 uplate poreza na dobit kasne, a duguje se još 100,00 €',
      '5 uplata poreza na dobit kasni, a duguje se još 100,00 €',
      '21 uplata poreza na dobit kasni, a duguje se još 100,00 €',
    ])
  })

  it('writes the runway with the form a decimal takes', async () => {
    const { words } = await inCroatian(() => import('../src/apps/company/overview/presentation/words'))
    const { plural } = await import('../src/shared/text/translation')

    expect([7.4, 7, 12.5].map((months) => plural(words.tiles.months(String(months).replace('.', ',')), months))).toEqual(['7,4 mjeseca', '7 mjeseci', '12,5 mjeseci'])
  })

  it('ends a sentence on a month or a period with one full stop', async () => {
    const trends = await inCroatian(() => import('../src/apps/company/trends/presentation/words'))
    const compare = await import('../src/apps/company/period-review/presentation/words')
    const sentences = [
      compare.words.coverage.sameMonths('2026. broji samo siječanj – rujan 2026.', '2025.'),
      compare.words.coverage.noChange('Evidencija nema nijedan cijeli mjesec razdoblja Q3 2025.'),
    ]

    expect(sentences.filter((sentence) => sentence.includes('..'))).toEqual([])
    expect(trends.words.profitAndLoss.running('listopad 2026.')).toBe('Listopad 2026. još traje i ne ulazi ni u jedan prosjek.')
    expect(compare.words.period.quarter(3, 2026)).toBe('Q3 2026.')
  })
})

describe('the hr-doo screens in Croatian', () => {
  it('writes a rate the Croatian way, with its decimal comma and a space before the sign', async () => {
    const { percentFromBasisPoints, percentText } = await inCroatian(() => import('../src/shared/money/percent'))

    expect([2150, 1000, 250].map((rate) => percentText(percentFromBasisPoints(rate)))).toEqual(['21,5 %', '10 %', '2,5 %'])
  })

  it('lowers a label inside a sentence but keeps a first word in capitals', async () => {
    const { uncapitalised } = await import('../src/shared/text/capitalised')

    expect(['Bruto plaća', 'II. mirovinski stup', 'I. stup', 'PDV po stopi', 'Pension, pillar II'].map(uncapitalised)).toEqual([
      'bruto plaća',
      'II. mirovinski stup',
      'I. stup',
      'PDV po stopi',
      'pension, pillar II',
    ])
  })

  it('quotes a typed name inside a sentence and puts a month after a preposition in its case', async () => {
    const forecast = await inCroatian(() => import('../src/apps/company/packs/hr-doo/application/forecastWords'))
    const ownerShare = await import('../src/apps/company/owner-share/domain/words')
    const taxes = await import('../src/apps/company/packs/hr-doo/presentation/taxes/words')
    const overview = await import('../src/apps/company/overview/presentation/words')

    expect(forecast.words.figures.salaryFrom('Floor salary all year')).toBe('Plaća iz scenarija „Floor salary all year”')
    expect(ownerShare.words.origin('30 %', 'Oprema')).toBe('30\u00a0% vlasniku, iz kategorije „Oprema”')
    expect(taxes.words.cadence.since('Doprinosi', 'lipanj 2025.')).toBe('Doprinosi, od lipnja 2025.')
    expect(overview.words.waiting.monthNotMade('veljača 2027.', 'Northwind')).toBe('Račun za veljaču 2027. klijentu „Northwind” još nije izdan')
  })

  it("names a cost's owner share Owner share and Udio vlasnika on its field and its dialog", async () => {
    const { en, hr } = await import('../src/apps/company/owner-share/presentation/words')

    expect([en, hr].map((language) => [language.shareField.share, language.shareDialog.title])).toEqual([
      ['Owner share', 'Owner share'],
      ['Udio vlasnika', 'Udio vlasnika'],
    ])
  })

  it('quotes every tax class in its caption after pod, so the name keeps the form the editor offers', async () => {
    const { categoryClassHelp } = await inCroatian(() => import('../src/apps/company/packs/hr-doo/preset/presentation/categoryClassHelp'))
    const { CATEGORY_CLASSES } = await import('../src/apps/company/packs/hr-doo/preset/domain/taxClassOf')
    const { PACK_ROLES } = await import('../src/apps/company/packs/hr-doo/domain/packRoles')
    const day = civil('2026-11-13')
    const helps = CATEGORY_CLASSES.map((taxClass) => categoryClassHelp(taxClass.role, day)!)

    expect(helps.filter((help) => help.sentence !== `Kuna ovo broji pod „${help.name}”.`)).toEqual([])
    expect([PACK_ROLES.otherIncome, PACK_ROLES.grant].map((role) => categoryClassHelp(role, day)?.sentence)).toEqual([
      'Kuna ovo broji pod „Ostali prihodi”.',
      'Kuna ovo broji pod „Potpora, u prihod kako se koristi”.',
    ])
  })

  it('words a payment after a name so that no gender is needed', async () => {
    const forecast = await inCroatian(() => import('../src/apps/company/packs/hr-doo/application/forecastWords'))
    const pack = await import('../src/apps/company/packs/hr-doo/presentation/words')

    expect(pack.words.citObligations.paidRows('Payroll contributions')).toBe('Payroll contributions, uplate, otvori stavke')
    expect(forecast.words.planActual.planned('Najam')).toBe('Najam, prema planu')
    expect(forecast.words.cash.cost('Najam', 'listopad 2026.', true)).toBe('Najam, listopad 2026., plaća se sljedeći mjesec')
  })

  it('names the corporate tax payments, the switched scenario and the starting scenarios in Croatian', async () => {
    const cit = await inCroatian(() => import('../src/apps/company/packs/hr-doo/domain/cit/words'))
    const scenarios = await import('../src/apps/company/packs/hr-doo/domain/scenarios/words')
    const pay = await import('../src/apps/company/packs/hr-doo/presentation/payScenarios/words')
    const accrual = await import('../src/apps/company/packs/hr-doo/domain/accrual/words')
    const advance = cit.words.schedule.advanceFor('veljača 2027.')

    expect(cit.words.schedule.due(advance)).toBe('Predujam za veljaču 2027., dospijeva')
    expect(cit.words.schedule.paid(advance)).toBe('Predujam za veljaču 2027., uplata')
    expect(accrual.words.rowOn('Porezna uprava')).toBe('Porezna uprava,')
    expect(scenarios.words.switched('Najniža plaća', 'Samo član uprave')).toBe('Najniža plaća, a zatim Samo član uprave')
    expect([2, 4].map((count) => pay.words.startingDialog.addedDescription(count, 2027))).toEqual(['2 scenarija za 2027.', '4 scenarija za 2027.'])
  })

  it('shows a starting scenario Kuna wrote by its Croatian name and keeps a typed label', async () => {
    const { scenarioName } = await inCroatian(() => import('../src/apps/company/packs/hr-doo/domain/scenarios/startingScenarios'))

    expect(scenarioName({ slug: 'floor-salary-2027', label: 'Floor salary all year' })).toBe('Najniža plaća cijelu godinu')
    expect(scenarioName({ slug: 'floor-extras', label: 'Floor salary, tax-free items and rent' })).toBe('Najniža plaća, neoporezivi primici i najam')
    expect(scenarioName({ slug: 'early-exit', label: 'Salary stops in June' })).toBe('Salary stops in June')
    expect(scenarioName({ slug: 'early-exit', label: '' })).toBe('early-exit')
  })

  it('counts working days and months with the form 1, 2 and 5 take', async () => {
    const payroll = await inCroatian(() => import('../src/apps/company/packs/hr-doo/domain/payroll/words'))
    const taxes = await import('../src/apps/company/packs/hr-doo/presentation/taxes/words')
    const cit = await import('../src/apps/company/packs/hr-doo/domain/cit/words')

    expect([21, 22, 20].map((workingDays) => payroll.words.month.grossFor(10, workingDays))).toEqual([
      'Bruto plaća za 10 od 21 radnog dana',
      'Bruto plaća za 10 od 22 radna dana',
      'Bruto plaća za 10 od 20 radnih dana',
    ])
    expect([21, 22, 25].map((elapsed) => taxes.words.cadenceOf(null, 20, elapsed, 0))).toEqual(['uplate za 20 od 21 mjeseca', 'uplate za 20 od 22 mjeseca', 'uplate za 20 od 25 mjeseci'])
    expect([1, 3, 12].map((months) => cit.words.liability.monthlyAdvance(months))).toEqual([
      'Redak 59 obrasca PD, obveza podijeljena na 1 mjesec razdoblja',
      'Redak 59 obrasca PD, obveza podijeljena na 3 mjeseca razdoblja',
      'Redak 59 obrasca PD, obveza podijeljena na 12 mjeseci razdoblja',
    ])
  })

  it('counts the years of the members decision with the form 1, 2 and 5 take', async () => {
    const { words } = await inCroatian(() => import('../src/apps/company/packs/hr-doo/domain/yearEnd/words'))

    expect([1, 2, 5].map((years) => words.openItems.decision('20 %', years))).toEqual([
      'Odluka članova za nabave iznad 20 % temeljnog kapitala u prvoj godini',
      'Odluka članova za nabave iznad 20 % temeljnog kapitala u prve 2 godine',
      'Odluka članova za nabave iznad 20 % temeljnog kapitala u prvih 5 godina',
    ])
  })
})

describe('the dots and the plan line in Croatian', () => {
  it('names a lone trade as the only one and counts the rest with the form 1, 2 and 5 take', async () => {
    const holdings = await inCroatian(() => import('../src/apps/investments/holdings/presentation/words'))
    const { plural } = await import('../src/shared/text/translation')

    expect([1, 21, 2, 5].map((count) => plural(holdings.words.chart.trades(count, holdings.words.chart.periods.month), count))).toEqual([
      ' Točka označava jedinu trgovinu, po njezinoj cijeni.',
      ' Točke prikazuju 21 trgovinu: kupnje jednog mjeseca kao jednu točku, a prodaje kao drugu, po prosječnoj cijeni tih trgovina.',
      ' Točke prikazuju 2 trgovine: kupnje jednog mjeseca kao jednu točku, a prodaje kao drugu, po prosječnoj cijeni tih trgovina.',
      ' Točke prikazuju 5 trgovina: kupnje jednog mjeseca kao jednu točku, a prodaje kao drugu, po prosječnoj cijeni tih trgovina.',
    ])
  })

  it("says what the expected plan's line owes this month in a sentence of its own after the month's full stop", async () => {
    const balances = await inCroatian(() => import('../src/apps/loans/balances/presentation/words'))
    const months = await import('../src/shared/calendar/monthLabel')

    expect(balances.words.expectedDescription('1.000,00 €', months.monthLabel(monthKey(2026, 11)))).toBe(
      ' Isprekidana linija prikazuje koliko bi se dugovalo na kraju svakog mjeseca da je plaćena svaka rata očekivanog plana. Na kraju studenoga 2026. to je 1.000,00 €.',
    )
  })
})

describe('a row that looks like one Kuna has, in Croatian', () => {
  it('nalikuje in every app, the shared note with each app’s phrase included', async () => {
    const imports = await inCroatian(() => import('../src/apps/investments/imports/presentation/words'))
    const investments = await inCroatian(() => import('../src/apps/investments/assistant/words'))
    const shared = await inCroatian(() => import('../src/shared/ai/application/copiedRowsWords'))
    const twins = await inCroatian(() => import('../src/shared/ai/presentation/copiedRowsWords'))
    const pair = { row: ['Redak 1'], like: ['Uplata'] }

    expect(imports.words.dryRun.looksLike('Uplata')).toBe('Nalikuje zapisu koji Kuna ima: Uplata')
    expect(imports.words.waits['looks-in-kuna']).toBe('Nalikuje zapisu koji Kuna ima, s istim računom, danom i iznosima')
    expect(twins.twinWords.title).toBe('Retci nalik onima koje Kuna ima')
    expect(shared.lookAlikesNote([pair], investments.words.proposals.lookAlike).text).toBe(
      'Nalikuje zapisu koji Kuna ima iz druge datoteke, s istim računom, danom i iznosima. Recite u razgovoru je li to isti zapis ili drugi.',
    )
    expect(shared.lookAlikesNote([pair, pair], shared.BOOKING_LOOK_ALIKE).text).toBe(
      'Nalikuju retcima koje Kuna ima iz drugog izvora, svaki s istim iznosom i najviše 3 dana razlike. Recite u razgovoru je li svaki od njih drugo plaćanje.',
    )
  })
})

/**
 * The Croatian names of places on screen, each with the forms a preposition may put it in. A name that does not decline,
 * such as a tab named by a phrase, has none and follows pod. Any place takes u, never na.
 */
const PLACES: Readonly<Record<string, readonly string[]>> = {
  'Za pregled': [],
  'Za provjeru': [],
  Pregled: ['Pregled', 'Pregleda', 'Pregledu', 'Pregledom'],
  Transakcije: ['Transakcije', 'Transakcija', 'Transakcijama'],
  Postavke: ['Postavke', 'Postavki', 'Postavkama'],
  Plaće: ['Plaće', 'Plaća', 'Plaćama'],
  Tvrtka: ['Tvrtku', 'Tvrtke', 'Tvrtki', 'Tvrtkom'],
  Krediti: ['Kredite', 'Kredita', 'Kreditima'],
  Ulaganja: ['Ulaganja', 'Ulaganjima'],
  Imovina: ['Imovinu', 'Imovine', 'Imovini', 'Imovinom'],
  Potrošnja: ['Potrošnju', 'Potrošnje', 'Potrošnji', 'Potrošnjom'],
}
const PREPOSITIONS = ['u', 'na', 'iz', 'do', 'od', 's', 'sa', 'o', 'po', 'prema', 'kroz', 'pod']

/** The places a sentence puts after a preposition in a form their name does not take, or na a screen. */
function placeSlipsIn(sentence: string): string[] {
  const names = Object.entries(PLACES).flatMap(([name, forms]) => [name, ...forms])
  const prepositions = PREPOSITIONS.flatMap((preposition) => [preposition, `${preposition[0]!.toUpperCase()}${preposition.slice(1)}`])
  const pattern = new RegExp(`(?<!\\p{L})(${prepositions.join('|')}) (${[...new Set(names)].sort((one, other) => other.length - one.length).join('|')})(?!\\p{L})`, 'gu')
  const declined = new Set(Object.values(PLACES).flat())
  return [...sentence.matchAll(pattern)].flatMap(([phrase, preposition, form]) => {
    const after = preposition!.toLowerCase()
    return after !== 'pod' && (after === 'na' || !declined.has(form!)) ? [phrase] : []
  })
}

/** The objects a source file, named from this folder, declares as a translation of its English, and whether it exports each. */
function translationsIn(path: string): readonly { readonly name: string; readonly exported: boolean }[] {
  const source = readFileSync(new URL(path, import.meta.url), 'utf8')
  return [...source.matchAll(/^(export )?const (\w+): Translation</gm)].map(([, exported, name]) => ({ name: name!, exported: exported !== undefined }))
}

/**
 * The vi imperatives of a phrase that starts with a capital or with ili and has no closing full stop, question mark or
 * exclamation mark, where a verb opens it or follows ili or i. A sentence keeps vi, and another lowercase piece belongs
 * to one, so neither is read. Kasnite is the present tense, spelled like the imperative.
 */
function formalImperativesIn(sentence: string): string[] {
  if (!/^(\p{Lu}|ili\s)/u.test(sentence) || /[.?!]["”)]?$/u.test(sentence.trim())) {
    return []
  }
  return [...sentence.matchAll(/(?:^|(?<=\s(?:ili|i)\s))(\p{L}+(?:ite|jte))(?!\p{L})/gu)].map(([verb]) => verb).filter((verb) => verb !== 'Kasnite')
}

/** Dates as a builder takes them: typed values it words itself, and dates already worded for a parameter named for one. */
interface DateSamples {
  readonly typed: readonly unknown[]
  readonly worded: readonly string[]
}

/**
 * Every string a words module gives, with each builder called with each sample date in each place it fits and a filler
 * in the others. A builder that refuses its arguments is skipped, since the filler is not always of the type it takes.
 */
function sentencesOf(words: unknown, samples: DateSamples, depth = 0): string[] {
  if (typeof words === 'string') {
    return [words]
  }
  if (depth > 6 || words === null || (typeof words !== 'object' && typeof words !== 'function')) {
    return []
  }
  if (typeof words !== 'function') {
    return Object.values(words).flatMap((part) => sentencesOf(part, samples, depth + 1))
  }
  const builder = words as (...args: unknown[]) => unknown
  const names = parameterNames(builder)
  const calls = names.flatMap((name, place) => [...samples.typed, ...(DATE_PARAMETER.test(name) ? samples.worded : [])].map((sample) => names.map((_, other) => (other === place ? sample : 2))))
  return calls.flatMap((args) => {
    try {
      return sentencesOf(builder(...args), samples, depth + 1)
    } catch {
      return []
    }
  })
}

/** A function's parameter names as its source spells them, or one unnamed place when it takes none or they are destructured. */
function parameterNames(builder: (...args: unknown[]) => unknown): string[] {
  const source = builder.toString()
  const list = /^(?:async\s*)?(?:function\s*\w*\s*)?\(([^)]*)\)/.exec(source)?.[1] ?? /^(?:async\s+)?(\w+)\s*=>/.exec(source)?.[1] ?? ''
  const names = list
    .split(',')
    .map((parameter) => parameter.trim().split(/[\s=]/)[0] ?? '')
    .filter((name) => name !== '')
  return names.length === 0 ? [''] : names
}

/** The one form of each counted phrase of a words module at 1 and at 21, with the count in every place, since some take it worded as well. */
function oneFormsOf(words: unknown, key = '', depth = 0): { readonly key: string; readonly atOne: string; readonly atTwentyOne: string }[] {
  if (depth > 6 || words === null || (typeof words !== 'object' && typeof words !== 'function')) {
    return []
  }
  if (typeof words !== 'function') {
    return Object.entries(words).flatMap(([name, part]) => oneFormsOf(part, key === '' ? name : `${key}.${name}`, depth + 1))
  }
  const builder = words as (...args: unknown[]) => unknown
  const places = parameterNames(builder)
  try {
    const [atOne, atTwentyOne] = [1, 21].map((count) => builder(...places.map(() => count)))
    return isCroatianForms(atOne) && isCroatianForms(atTwentyOne) ? [{ key, atOne: atOne.one, atTwentyOne: atTwentyOne.one }] : []
  } catch {
    return []
  }
}

function isCroatianForms(words: unknown): words is { readonly one: string; readonly few: string; readonly other: string } {
  return typeof words === 'object' && words !== null && ['one', 'few', 'other'].every((form) => typeof (words as Record<string, unknown>)[form] === 'string')
}

/** The sentences a builder gives, every plural form of them, with each argument named for a day as a day label and every count 2. */
function builtSentences(builder: (...args: never[]) => unknown, day: string): string[] {
  const names = /^\(?([^)=]*)\)?\s*(?::[^=]*)?=>/.exec(builder.toString())?.[1]?.split(',') ?? []
  const args = names.map((name) => {
    const plain = name.trim().replace(/:.*$/, '')
    return /count/i.test(plain) ? 2 : /^(day|from|to)$/.test(plain) ? day : 'X'
  })
  const built = (builder as (...given: unknown[]) => unknown)(...args)
  return typeof built === 'string' ? [built] : Object.values(built as Record<string, string>)
}

describe('the closing full stop of a note in Croatian', () => {
  it.each([
    ['the statement notes', () => import('../src/apps/spending/statements/application/words')],
    ['what a reader left out or noticed', () => import('../src/apps/spending/statements/presentation/readingWords')],
    ['the bank sync', () => import('../src/apps/spending/bankSync/domain/words')],
    ['the bank sync card', () => import('../src/apps/spending/bankSync/presentation/words')],
    ['the shared bank sync script', () => import('../src/shared/bank-sync/infrastructure/words')],
    ['the shared bank sync page', () => import('../src/shared/bank-sync/application/words')],
    ['the shared bank sync cards', () => import('../src/shared/bank-sync/presentation/words')],
  ] as const)('ends %s as English ends them, a day label in Croatian closing the sentence with its own stop', async (_name, load) => {
    const { dayLabel: englishDay } = await import('../src/shared/calendar/dayLabel')
    const { dayLabel: croatianDay } = await inCroatian(() => import('../src/shared/calendar/dayLabel'))
    const { en, hr } = (await load()) as unknown as { en: Record<string, unknown>; hr: Record<string, unknown> }
    const builders = (words: Record<string, unknown>, path = ''): [string, (...args: never[]) => unknown][] =>
      Object.entries(words).flatMap(([key, value]): [string, (...args: never[]) => unknown][] =>
        typeof value === 'function'
          ? [[`${path}${key}`, value as (...args: never[]) => unknown]]
          : typeof value === 'object' && value !== null
            ? builders(value as Record<string, unknown>, `${path}${key}.`)
            : [],
      )
    const croatianOf = new Map(builders(hr))
    const day = civilDate(2026, 10, 3)
    const differing = builders(en).flatMap(([key, builder]) => {
      const english = builtSentences(builder, englishDay(day)).every((sentence) => sentence.endsWith('.'))
      const croatian = builtSentences(croatianOf.get(key)!, croatianDay(day)).every((sentence) => sentence.endsWith('.') && !sentence.endsWith('..'))
      return english === croatian ? [] : [key]
    })

    expect(differing).toEqual([])
  })

  it('ends a question after a list of days without a second stop', async () => {
    const { ANSWERS } = await inCroatian(() => import('../src/apps/spending/assistant/infrastructure/fake/fakeReceiptsChat'))
    const { dayLabel } = await inCroatian(() => import('../src/shared/calendar/dayLabel'))
    const asked = ANSWERS.hr.pickWhich(ANSWERS.hr.paymentOn('23,49 €', dayLabel(civilDate(2026, 11, 18))))

    expect(asked).not.toContain('..')
  })
})

describe('what a chat card holds back or asks to check, in Croatian', () => {
  it('counts the rows and lines it tells the model of with the form 1, 2, 5 and 21 take', async () => {
    const spending = await inCroatian(() => import('../src/apps/spending/assistant/words'))
    const company = await import('../src/apps/company/assistant/operations/words')
    const loans = await import('../src/apps/loans/assistant/words')
    const investments = await import('../src/apps/investments/assistant/words')
    const { plural } = await import('../src/shared/text/translation')
    const counted = (forms: (count: number) => Parameters<typeof plural>[0]) => [1, 2, 5, 21].map((count) => plural(forms(count), count))

    expect(counted(spending.words.proposals.rowsLeftOutForTheModel).map((sentence) => sentence.split(' jer ')[0])).toEqual([
      'Izostavljen je 1 redak izvoda',
      'Izostavljena su 2 retka izvoda',
      'Izostavljeno je 5 redaka izvoda',
      'Izostavljen je 21 redak izvoda',
    ])
    expect(counted(company.words.onLedgerForTheModel)).toEqual([
      '1 stavka izvoda već je u evidenciji i preskočena je.',
      '2 stavke izvoda već su u evidenciji i preskočene su.',
      '5 stavki izvoda već je u evidenciji i preskočeno je.',
      '21 stavka izvoda već je u evidenciji i preskočena je.',
    ])
    expect(counted(loans.words.proposals.instalmentsToCheck).map((sentence) => sentence.split('. ')[0])).toEqual([
      'Kunina rata nije ona ispisana na 1 retku kartice',
      'Kunina rata nije ona ispisana na 2 retka kartice',
      'Kunina rata nije ona ispisana na 5 redaka kartice',
      'Kunina rata nije ona ispisana na 21 retku kartice',
    ])
    expect(counted(investments.words.proposals.forTheModel.inKuna)).toEqual([
      '1 redak već je u Kuni i preskočen je.',
      '2 retka već su u Kuni i preskočena su.',
      '5 redaka već je u Kuni i preskočeno je.',
      '21 redak već je u Kuni i preskočen je.',
    ])
  })

  it('names the copied rows that wait by their numbers', async () => {
    const { lookAlikesForTheModel } = await inCroatian(() => import('../src/shared/ai/application/copiedRowsWords'))
    const investments = await import('../src/apps/investments/assistant/words')

    expect(lookAlikesForTheModel([1, 3], false)).toMatch(/^Retci 1, 3 nalikuju retcima koje Kuna ima iz drugog izvora, s istim iznosom i najviše \d+ dana razlike, i čekaju\. Pitajte osobu/)
    expect(investments.words.proposals.forTheModel.lookAlikesWait([2], true)).toMatch(/^Redak 2 nalikuje zapisu koji Kuna ima iz druge datoteke, a ništa drugo nije novo\. Pitajte osobu/)
    expect(investments.words.proposals.forTheModel.copiedRowsWait([1, 3], 'Prodaje više jedinica')).toBe('Retci 1, 3 čekaju i nisu uvezeni: Prodaje više jedinica.')
  })
})

describe('the field messages of an entry', () => {
  /** The messages that one instruction words under a field of an entry, its parts or a form that adds it to another app, side by side on one page. */
  async function instructions(language: 'en' | 'hr'): Promise<readonly string[]> {
    const load = () => Promise.all([import('../src/apps/spending/entries/presentation/words'), import('../src/apps/spending/links/presentation/words'), import('../src/shared/ui/words')])
    vi.resetModules()
    const [{ words: entry }, { words: links }, { words: shared }] = language === 'hr' ? await inCroatian(load) : await load()
    return [
      entry.edit.anAmount,
      entry.edit.pickAccount,
      entry.edit.otherAccount,
      entry.edit.pickCategory,
      entry.split.refusals['unknown-category'],
      entry.split.refusals['group-with-children'],
      shared.split.anAmount,
      links.add.anAmount,
      links.add.pickLoan,
      links.company.add.anAmount,
      links.company.add.pickCategory,
    ]
  }

  it.each(['en', 'hr'] as const)('words one instruction without a full stop in %s, so the amount’s and the category’s read alike beside each other', async (language) => {
    expect((await instructions(language)).filter((message) => message.endsWith('.'))).toEqual([])
  })
})
