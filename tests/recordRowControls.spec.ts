import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

describe('the controls a record row leaves to themselves', () => {
  const root = join(import.meta.dirname, '..')
  const recordRow = readFileSync(join(root, 'src/shared/ui/recordRow.ts'), 'utf8')
  const pageReport = readFileSync(join(root, 'scripts/support/pageReport.mjs'), 'utf8')

  it('are the ones the visual check skips when it presses a cell', () => {
    const controls = /const CONTROLS =\s*'([^']+)'/.exec(recordRow)?.[1]
    expect(controls).toBeDefined()
    expect(/const recordRowControls =\s*'([^']+)'/.exec(pageReport)?.[1]).toBe(controls)
  })
})
