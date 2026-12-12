import { readFileSync } from 'node:fs'

import { afterEach, describe, expect, it, vi } from 'vitest'

import { englishIn } from '../scripts/support/englishLeft.mjs'
import { ACTS } from '../src/apps/company/packs/hr-doo/ruleset/acts'
import type { ActKind } from '../src/apps/company/packs/hr-doo/ruleset/acts'
import { CROATIAN_CITATIONS } from '../src/apps/company/packs/hr-doo/ruleset/presentation/citations'
import { CROATIAN_NOTES } from '../src/apps/company/packs/hr-doo/ruleset/presentation/croatianNotes'
import { OPEN_ITEMS, RULES } from '../src/apps/company/packs/hr-doo/ruleset/ruleset'
import { day } from '../src/apps/company/packs/hr-doo/ruleset/schema'
import type { GeneralRule } from '../src/apps/company/packs/hr-doo/ruleset/schema'

/** A module as it loads with the language on screen pinned to Croatian. */
async function inCroatian<Module>(load: () => Promise<Module>): Promise<Module> {
  vi.resetModules()
  vi.doMock('../src/shared/text/language', () => ({ language: 'hr', intlLocale: 'hr-HR' }))
  return load()
}

afterEach(() => {
  vi.doUnmock('../src/shared/text/language')
})

const rules: readonly GeneralRule[] = RULES

const NOTES: readonly string[] = [...rules.flatMap((rule) => rule.versions.flatMap((version) => (version.note === undefined ? [] : [version.note]))), ...OPEN_ITEMS.map((item) => item.note)]

const SOURCES = rules.flatMap((rule) => rule.versions.flatMap((version) => version.sources))

describe('the tax rule page in Croatian', () => {
  it('ends a period that leads a note with one full stop, whether or not its label ends in one', async () => {
    const { words } = await inCroatian(() => import('../src/apps/company/packs/hr-doo/ruleset/presentation/words'))
    expect(words.detail.notePeriod(words.periods.onward(words.periods.year(2027)))).toBe('od 2027.')
    expect(words.detail.notePeriod('1. 3. 2025. – 31. 12. 2026.')).toBe('1. 3. 2025. – 31. 12. 2026.')
    expect(words.detail.notePeriod('2027 onward')).toBe('2027 onward.')
    expect(readFileSync('src/apps/company/packs/hr-doo/ruleset/presentation/RuleDetail.vue', 'utf8')).toContain('{{ words.detail.notePeriod(note.period) }}')
  })

  it('words a text value the rule keeps as a key in the language on screen, and leaves a code as written', async () => {
    const { ruleView, termFormat } = await inCroatian(() => import('../src/apps/company/packs/hr-doo/ruleset/presentation/ruleWording'))
    const wordingOf = (id: string, key: string) =>
      ruleView(
        rules.find((rule) => rule.id === id)!,
        termFormat('hr-HR'),
        day('2026-06-01'),
      ).rows.find((row) => row.key === key)?.cells[0]?.wording

    expect(wordingOf('hr.pit.foreign-per-diem-rate', 'rateDay')).toBe('dan polaska na put')
    expect(wordingOf('hr.pit.trip-joppd', 'code')).toBe('17')
  })

  it('shows each version note in Croatian', async () => {
    const { ruleView, termFormat } = await inCroatian(() => import('../src/apps/company/packs/hr-doo/ruleset/presentation/ruleWording'))
    const { words } = await inCroatian(() => import('../src/apps/company/packs/hr-doo/ruleset/presentation/words'))
    const croatianNotes = new Set(Object.values(CROATIAN_NOTES))
    const shown = rules.flatMap((rule) => ruleView(rule, termFormat('hr-HR'), day('2026-06-01')).notes)
    expect(shown.length).toBeGreaterThan(0)
    expect(shown.filter((note) => !croatianNotes.has(note.note)).map((note) => note.note)).toEqual([])
    expect(shown.flatMap((note) => (note.period === null ? [] : [words.detail.notePeriod(note.period)])).filter((period) => period.endsWith('..'))).toEqual([])
  })

  it('gives every English note a Croatian text, so a changed note asks for its Croatian again', () => {
    const notes = new Set(NOTES)
    expect([...notes].filter((note) => CROATIAN_NOTES[note] === undefined)).toEqual([])
    expect(Object.keys(CROATIAN_NOTES).filter((note) => !notes.has(note))).toEqual([])
  })

  it('writes every Croatian note as a text of its own with no English left in it', () => {
    const pairs = Object.entries(CROATIAN_NOTES)
    expect(pairs.filter(([english, croatian]) => croatian.trim() === '' || croatian === english).map(([english]) => english)).toEqual([])
    expect(pairs.flatMap(([, croatian]) => (englishIn(croatian).length === 0 ? [] : [`${croatian} (${englishIn(croatian).join(', ')})`]))).toEqual([])
  })

  it('names every article cited in words in Croatian, with no English left in it', () => {
    const inWords = new Set(SOURCES.map((source) => source.article).filter((article) => /[a-z]{2,}/.test(article)))
    expect([...inWords].filter((article) => CROATIAN_CITATIONS[article] === undefined)).toEqual([])
    expect(Object.keys(CROATIAN_CITATIONS).filter((article) => !inWords.has(article))).toEqual([])
    expect(Object.values(CROATIAN_CITATIONS).filter((citation) => englishIn(citation).length > 0)).toEqual([])
  })

  it('names the amending act by the kind of the act it amends, in both languages', async () => {
    const { ruleView, termFormat } = await inCroatian(() => import('../src/apps/company/packs/hr-doo/ruleset/presentation/ruleWording'))
    const croatian = rules.flatMap((rule) => ruleView(rule, termFormat('hr-HR'), day('2026-06-01')).sources.map((source) => source.reference))
    expect(croatian).toContain('čl. 2 pravilnika o izmjenama u NN 16/25')
    expect(croatian).toContain('čl. 2 zakona o izmjenama u NN 152/24')
    vi.doUnmock('../src/shared/text/language')
    vi.resetModules()
    const english = await import('../src/apps/company/packs/hr-doo/ruleset/presentation/ruleWording')
    const references = rules.flatMap((rule) => english.ruleView(rule, english.termFormat('en-GB'), day('2026-06-01')).sources.map((source) => source.reference))
    expect(references).toContain('Art. 2 of the amending ordinance in NN 16/25')
    expect(references).toContain('Art. 2 of the amending act in NN 152/24')
  })

  it('gives every act the kind its Croatian title names', () => {
    const titleStarts: Readonly<Record<ActKind, RegExp>> = {
      act: /^(Zakon|Opći porezni zakon)\b/,
      ordinance: /^Pravilnik\b/,
      decree: /^Uredba\b/,
      order: /^Naredba\b/,
      instruction: /^Naputak\b/,
      decision: /^Odluk[ae]\b/,
      standards: /^Hrvatski standardi\b/,
    }
    expect(
      Object.values(ACTS)
        .filter((act) => !titleStarts[act.kind].test(act.title))
        .map((act) => act.id),
    ).toEqual([])
  })

  it('cites an article in words in Croatian on a Croatian page', async () => {
    const { ruleView, termFormat } = await inCroatian(() => import('../src/apps/company/packs/hr-doo/ruleset/presentation/ruleWording'))
    const references = rules.flatMap((rule) => ruleView(rule, termFormat('hr-HR'), day('2026-06-01')).sources.map((source) => source.reference))
    expect(references).toContain('čl. 84(1) do 84(3)')
    expect(references.filter((reference) => / to |\bitems?\b|\bannex\b|\bwhole\b/.test(reference))).toEqual([])
  })
})
