import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

const root = join(import.meta.dirname, '..')

/** How often a file of words spells each word as a whole string. */
function wholeStrings(text: string, word: string): number {
  return text.split(`'${word}'`).length - 1
}

describe('the Croatian word for Details', () => {
  it('is Pojedinosti beside every Details in a file of words', () => {
    const files = readdirSync(join(root, 'src'), { recursive: true, encoding: 'utf8' }).filter((path) => path.endsWith('.ts'))
    const unpaired = files.flatMap((path) => {
      const text = readFileSync(join(root, 'src', path), 'utf8')
      const [english, croatian] = [wholeStrings(text, 'Details'), wholeStrings(text, 'Pojedinosti')]
      return english === croatian ? [] : [`${path}: ${english} Details, ${croatian} Pojedinosti`]
    })

    expect(unpaired).toEqual([])
  })
})
