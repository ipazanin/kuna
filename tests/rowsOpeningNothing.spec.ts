import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

import { ROWS_OPENING_NOTHING } from '../scripts/support/rowsOpeningNothing.mjs'

const root = join(import.meta.dirname, '..')
const templates = readdirSync(join(root, 'src'), { recursive: true, encoding: 'utf8' })
  .filter((file) => file.endsWith('.vue') && !file.startsWith('shell/gallery/'))
  .map((file) => readFileSync(join(root, 'src', file), 'utf8'))
  .join('\n')

describe('the rows the visual check lets open nothing', () => {
  it.each(ROWS_OPENING_NOTHING.map((entry) => [entry.selector, entry]))('name only rows a screen still draws: %s', (_selector, entry) => {
    const marks = [...entry.selector.matchAll(/\[(data-[\w-]+)="([^"]+)"\]/g)].map(([, attribute, name]) => `${attribute}="${name}"`)
    expect(marks.length).toBeGreaterThan(0)
    expect(marks.filter((mark) => !templates.includes(mark) && !templates.includes(`'${mark.split('"')[1]}'`))).toEqual([])
  })

  it('give each row a reason', () => {
    expect(ROWS_OPENING_NOTHING.filter((entry) => entry.reason.trim() === '')).toEqual([])
  })
})
