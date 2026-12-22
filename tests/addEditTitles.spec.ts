import { describe, expect, it } from 'vitest'

const DICTIONARIES = Object.entries(import.meta.glob<Readonly<Record<string, unknown>>>(['../src/**/words.ts', '../src/**/*Words.ts'], { eager: true }))

const TITLE_KEY = /^(add|edit|change)([A-Z][A-Za-z]*)?Title$/
const VERBS = { en: ['Add ', 'Edit '], hr: ['Dodaj ', 'Uredi '] } as const

/** Add titles that name another action than adding, by file and key. */
const OTHER_ACTIONS: ReadonlyMap<string, string> = new Map([
  ['../src/apps/company/packs/hr-doo/presentation/forecast/words.ts planDialogs.purchase.addTitle', 'a purchase is planned for a year, not added'],
  ['../src/apps/company/packs/hr-doo/presentation/forecast/words.ts planDialogs.dividend.addTitle', 'a dividend is planned for a year, not added'],
  ['../src/apps/company/transactions/presentation/words.ts splitPage.addTitle', 'a payment already there is split'],
  ['../src/apps/loans/bankLoans/presentation/words.ts lateDialog.addTitle', 'an instalment already in the plan is marked late'],
])

/** The language of an exported dictionary by its name, such as en, hr or hrEqualPrincipal, or null for any other export. */
function languageOf(exported: string): keyof typeof VERBS | null {
  if (/^en([A-Z]|$)/.test(exported)) return 'en'
  if (/^hr([A-Z]|$)/.test(exported)) return 'hr'
  return null
}

/** Every add and edit title of a dictionary by its dotted key, a title that takes a year read for 2027. */
function titlesOf(dictionary: unknown, prefix = ''): ReadonlyArray<readonly [string, string]> {
  return Object.entries(dictionary as Record<string, unknown>).flatMap(([key, word]): ReadonlyArray<readonly [string, string]> => {
    const path = prefix === '' ? key : `${prefix}.${key}`
    if (typeof word === 'object' && word !== null) return titlesOf(word, path)
    if (!TITLE_KEY.test(key)) return []
    const title: unknown = typeof word === 'function' ? word(2027) : word
    return typeof title === 'string' ? [[path, title]] : []
  })
}

describe('add and edit titles', () => {
  it('finds the titles of every app', () => {
    const titled = DICTIONARIES.filter(([, dictionary]) => titlesOf(dictionary.en ?? {}).length > 0)

    expect(titled.length).toBeGreaterThan(20)
  })

  it.each(DICTIONARIES)('%s starts every add title with Add or Dodaj and every edit title with Edit or Uredi', (file, dictionary) => {
    const wrong: string[] = []
    for (const [exported, words] of Object.entries(dictionary)) {
      const language = languageOf(exported)
      if (language === null) continue
      for (const [path, title] of titlesOf(words)) {
        if (OTHER_ACTIONS.has(`${file} ${path}`)) continue
        const [add, edit] = VERBS[language]
        const verb = (path.split('.').at(-1) ?? '').startsWith('add') ? add : edit
        if (!title.startsWith(verb)) wrong.push(`${exported}.${path} reads "${title}", not ${verb.trim()} …`)
      }
    }

    expect(wrong).toEqual([])
  })

  it('names only add titles that still exist among those naming another action', () => {
    const found = new Set(DICTIONARIES.flatMap(([file, dictionary]) => titlesOf(dictionary.en ?? {}).map(([path]) => `${file} ${path}`)))

    expect([...OTHER_ACTIONS.keys()].filter((key) => !found.has(key))).toEqual([])
  })
})
