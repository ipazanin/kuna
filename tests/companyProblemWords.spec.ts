import { describe, expect, it } from 'vitest'

import { en as bookProblemsEn, hr as bookProblemsHr } from '../src/apps/company/workbook/application/words'
import { en } from '../src/apps/company/workbook/application/recordWords'
import type { SlugProblem, SlugRefusal } from '../src/apps/company/workbook/domain/slug'
import { moneyFromCents } from '../src/shared/money/money'

/** What each argument of a sentence takes, by its name: a day for `date`, money for an amount, a count, invoice numbers, a refused name, and else a word. */
function argumentOf(name: string): unknown {
  if (name === 'date') return '2026-03-09'
  if (['amount', 'balance', 'total', 'row'].includes(name)) return moneyFromCents(-6000)
  if (['count', 'rows'].includes(name)) return 2
  if (name === 'invoices') return ['1-3-26']
  if (name === 'problems') return []
  if (name === 'deleted') return false
  if (name === 'problem') return { kind: 'not-a-slug', slug: 'word', noun: 'category' } satisfies SlugProblem
  if (name === 'refusal') return { kind: 'in-use', slug: 'word', deleted: false, uses: ['2 ledger rows'] } satisfies SlugRefusal
  return 'word'
}

/** The names of a function's parameters, as its source spells them. */
function parameterNames(sentence: (...args: never[]) => unknown): string[] {
  const head = /^\(?([^)=]*)\)?\s*=>/.exec(sentence.toString())?.[1] ?? ''
  return head
    .split(',')
    .map((name) => name.trim())
    .filter((name) => name !== '')
}

/**
 * Every sentence of the words each rendered with made-up arguments, by its path. It leaves out the record labels, which quote the file's cells,
 * and `draftField`, which only picks one of the `fields` read here.
 */
function sentences(words: object, path = ''): [string, string][] {
  return Object.entries(words).flatMap(([key, value]): [string, string][] => {
    const at = path === '' ? key : `${path}.${key}`
    if (at === 'labels' || at === 'draftField') return []
    if (typeof value === 'string') return [[at, value]]
    if (typeof value === 'function') {
      const said: unknown = value(...parameterNames(value as (...args: never[]) => unknown).map(argumentOf))
      return typeof said === 'string' ? [[at, said]] : sentences(said as object, at)
    }
    return typeof value === 'object' && value !== null ? sentences(value, at) : []
  })
}

describe("Company's English problem reasons", () => {
  it('show a day and an amount as people read them, never an ISO day or a bare amount', () => {
    const said = sentences({ ...en, invoices: bookProblemsEn.problems.invoices, clients: bookProblemsEn.problems.clients })

    expect(said.length).toBeGreaterThan(30)
    expect(said.filter(([, sentence]) => /\d{4}-\d{2}-\d{2}/.test(sentence) || /(?<![€\d.,])-?\d+\.\d{2}\b/.test(sentence))).toEqual([])
  })
})

describe("Company's Croatian problem reasons", () => {
  it('never point at the English function or text of the same problem', () => {
    const english: Record<string, unknown> = bookProblemsEn.problems
    const shared = Object.entries(bookProblemsHr.problems)
      .filter(([problem, croatian]) => typeof croatian !== 'object' && croatian === english[problem])
      .map(([problem]) => problem)

    expect(shared).toEqual([])
  })
})
