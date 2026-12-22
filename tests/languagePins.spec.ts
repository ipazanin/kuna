import { globSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = join(import.meta.dirname, '..')
/** A mock of the language module written in a spec rather than through `pinLanguage`. */
const LANGUAGE_MOCK = /\bvi\.(?:doMock|mock|doUnmock|unmock)\(\s*(?:import\()?['"][^'"]*\/shared\/text\/language['"]/

describe('the language a spec reads', () => {
  it('is pinned through pinLanguage, whose mock returns at once, so modules loading side by side all read the pinned language', () => {
    const files = globSync('tests/**/*.ts', { cwd: ROOT })
    const mocking = files.filter((file) => LANGUAGE_MOCK.test(readFileSync(join(ROOT, file), 'utf8')))

    expect(files.length).toBeGreaterThan(100)
    expect(mocking).toEqual([])
  })
})
