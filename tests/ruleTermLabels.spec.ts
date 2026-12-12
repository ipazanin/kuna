import { describe, expect, it } from 'vitest'

import { RULES } from '../src/apps/company/packs/hr-doo/ruleset/ruleset'
import { CROATIAN_TERM_LABELS } from '../src/apps/company/packs/hr-doo/ruleset/presentation/termLabels'
import { en, hr } from '../src/apps/company/packs/hr-doo/ruleset/presentation/words'
import type { Term } from '../src/apps/company/packs/hr-doo/ruleset/schema'

function keysOf([key, term]: [string, Term]): string[] {
  return [key, ...(term.kind === 'table' ? term.rows.flatMap((row) => Object.keys(row)) : [])]
}

describe('the Croatian labels of the rules’ terms', () => {
  it('names every term and table column a rule holds, and nothing no rule holds', () => {
    const keys = new Set(RULES.flatMap((rule) => rule.versions.flatMap((version) => Object.entries<Term>(version.value).flatMap(keysOf))))

    expect([...keys].filter((key) => CROATIAN_TERM_LABELS[key] === undefined)).toEqual([])
    expect(Object.keys(CROATIAN_TERM_LABELS).filter((key) => !keys.has(key))).toEqual([])
  })
})

function textsOf(term: Term): string[] {
  if (term.kind === 'text') return [term.text]
  return term.kind === 'table' ? term.rows.flatMap((row) => Object.values(row).flatMap(textsOf)) : []
}

describe('the words of the rules’ text values', () => {
  it('words every value written as a key in both languages, and nothing no rule holds', () => {
    const texts = new Set(RULES.flatMap((rule) => rule.versions.flatMap((version) => Object.values<Term>(version.value).flatMap(textsOf))))
    const keys = [...texts].filter((text) => /^[a-z0-9-]+$/.test(text) && /[a-z]/.test(text))

    for (const terms of [en.textTerms, hr.textTerms]) {
      const worded: Readonly<Record<string, string>> = terms
      expect(keys.filter((key) => worded[key] === undefined)).toEqual([])
      expect(Object.keys(worded).filter((key) => !texts.has(key))).toEqual([])
    }
  })
})
