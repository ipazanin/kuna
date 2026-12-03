import { computed, ref } from 'vue'
import type { ComputedRef, Ref } from 'vue'

import type { TwinChoice } from '../../../../shared/ai/presentation/copiedRowsWords'
import type { TwinAnswer } from '../../../../shared/money/lookAlikeBookings'
import { negateMoney } from '../../../../shared/money/money'
import type { Money } from '../../../../shared/money/money'
import { typedAmount } from '../../../../shared/money/typedAmount'
import { useWorkbook } from '../../workbook/application/workbookStore'
import { dryRunFor, newAccountNameProblem } from '../application/importStatements'
import { companyBooksOf } from '../../workbook/domain/readWorkbook'
import type { CopiedTwinQuestion } from '../domain/copiedTwins'
import type { ImportDryRun } from '../domain/importDryRun'
import type { StatementReading } from '../domain/importedStatement'
import type { DryRunInputs } from '../domain/importDryRun'

export interface DryRunWithStarts {
  /** Null without a workbook or without statements. */
  readonly dryRun: ComputedRef<ImportDryRun | null>
  /** The accounts the person agreed to start at a statement's opening. */
  readonly started: Readonly<Ref<Readonly<Record<string, boolean>>>>
  /** The openings typed for accounts a file without balances starts. */
  readonly typedOpenings: Readonly<Ref<Readonly<Record<string, string>>>>
  /** The name each new account takes, by its IBAN: as typed, or the one the app suggests. */
  readonly accountNames: ComputedRef<Readonly<Record<string, string>>>
  /** Why a new account's name cannot be used, by its IBAN. */
  readonly accountNameProblems: ComputedRef<Readonly<Record<string, string>>>
  start(account: string, started: boolean): void
  typeOpening(account: string, text: string): void
  nameAccount(iban: string, name: string): void
  answerTwin(question: CopiedTwinQuestion, choice: TwinChoice): void
  /** Forgets the starts, openings, names and answers, as a newly loaded file does. */
  reset(): void
}

/** What the person said in a dry run, which a page may hold beyond the panel that shows it. */
export interface DryRunAnswers {
  readonly started: Ref<Record<string, boolean>>
  readonly typedOpenings: Ref<Record<string, string>>
  readonly typedNames: Ref<Record<string, string>>
  readonly twinAnswers: Ref<Readonly<Record<string, TwinAnswer>>>
}

/** A dry run with nothing said yet. */
export function noAnswers(): DryRunAnswers {
  return { started: ref({}), typedOpenings: ref({}), typedNames: ref({}), twinAnswers: ref({}) }
}

/** Forgets the starts, openings, names and answers, as a newly loaded file does. */
export function forgetAnswers(answers: DryRunAnswers): void {
  answers.started.value = {}
  answers.typedOpenings.value = {}
  answers.typedNames.value = {}
  answers.twinAnswers.value = {}
}

/** The name the app suggests for the first new account of a workbook with none named so. */
const SUGGESTED_ACCOUNT = 'main'

/** An opening as typed, a leading minus for an overdrawn account. */
function openingOf(text: string): Money | null {
  const trimmed = text.trim()
  const amount = typedAmount(trimmed.replace(/^-/, ''))
  return amount === null ? null : trimmed.startsWith('-') ? negateMoney(amount) : amount
}

/**
 * The dry run of the statements against the workbook on screen, with each account the person started at its opening, each new
 * account by the name it takes, and what the person said of each entry that looks like a row the AI copied, kept in `answers`.
 */
export function useDryRun(readings: Readonly<Ref<readonly StatementReading[]>>, camtOrigin: DryRunInputs['camtOrigin'] = 'provider-file', answers: DryRunAnswers = noAnswers()): DryRunWithStarts {
  const store = useWorkbook()
  const { started, typedOpenings, typedNames, twinAnswers } = answers

  /** The IBANs of the new accounts the statements offer, in the order the file gives them. */
  const offered = computed(() => [...new Set(readings.value.flatMap((reading) => ('newAccount' in reading ? [reading.newAccount.iban] : [])))])

  const accountNames = computed(() => {
    const taken = new Set(store.state.workbook?.accounts.map((account) => account.slug) ?? [])
    const names: Record<string, string> = {}
    offered.value.forEach((iban, index) => {
      names[iban] = typedNames.value[iban] ?? (index === 0 && !taken.has(SUGGESTED_ACCOUNT) ? SUGGESTED_ACCOUNT : '')
    })
    return names
  })

  const accountNameProblems = computed(() => {
    const taken = new Set(store.state.workbook?.accounts.map((account) => account.slug) ?? [])
    const problems: Record<string, string> = {}
    for (const [iban, name] of Object.entries(accountNames.value)) {
      const problem = newAccountNameProblem(name, taken)
      if (problem !== null) problems[iban] = problem
      taken.add(name)
    }
    return problems
  })

  const dryRun = computed(() => {
    const books = companyBooksOf(store.state)
    if (books === null || readings.value.length === 0) return null
    const names = new Map(Object.entries(accountNames.value))
    const answers = new Map(Object.entries(twinAnswers.value))
    const waiting = dryRunFor(readings.value, books, new Map(), names, answers, true, camtOrigin)
    const starts = new Map<string, Money>()
    for (const statement of waiting.statements) {
      const start = statement.start
      if (start === null || statement.newAccount !== null) continue
      const opening = start.opening === null ? openingOf(typedOpenings.value[start.account] ?? '') : started.value[start.account] ? start.opening : null
      if (opening !== null) starts.set(start.account, opening)
    }
    return starts.size === 0 ? waiting : dryRunFor(readings.value, books, starts, names, answers, true, camtOrigin)
  })

  return {
    dryRun,
    started,
    typedOpenings,
    accountNames,
    accountNameProblems,
    start(account, agreed) {
      started.value = { ...started.value, [account]: agreed }
    },
    typeOpening(account, text) {
      typedOpenings.value = { ...typedOpenings.value, [account]: text }
    },
    nameAccount(iban, name) {
      typedNames.value = { ...typedNames.value, [iban]: name.trim().toLowerCase() }
    },
    answerTwin(question, choice) {
      const { [question.key]: _answered, ...others } = twinAnswers.value
      twinAnswers.value = choice === 'later' ? others : { ...others, [question.key]: { booked: question.copied.id, keep: choice } }
    },
    reset() {
      forgetAnswers(answers)
    },
  }
}
