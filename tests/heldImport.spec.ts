import { afterEach, describe, expect, it } from 'vitest'

import { useHeldImport } from '../src/apps/spending/statements/presentation/heldImport'

const STATEMENT = new File(['Date,Description,Amount\n2026-03-02,Corner shop,-4.20\n'], 'statement.csv')
const OTHER_STATEMENT = new File(['Date,Description,Amount\n2026-03-05,Book shop,-12.00\n'], 'other.csv')

afterEach(() => {
  useHeldImport().clear()
})

describe('the import held on Spending', () => {
  it('reads a dropped file into its name and cells', async () => {
    const held = useHeldImport()

    await held.take(STATEMENT)

    expect(held.loaded.value?.name).toBe('statement.csv')
    expect(held.loaded.value?.cells.texts[1]).toEqual(['2026-03-02', 'Corner shop', '-4.20'])
    expect(held.loading.value).toBe(false)
  })

  it('keeps the read file, the file itself included, when the drop place lets go of it, as when the file picker is cancelled', async () => {
    const held = useHeldImport()
    await held.take(STATEMENT)

    await held.take(null)

    expect(held.picked.value).toBeNull()
    expect(held.loaded.value?.file).toBe(STATEMENT)
  })

  it('keeps the file and the answers when Import is left before importing, as on a trip to an edit page', async () => {
    const leaving = useHeldImport()
    await leaving.take(STATEMENT)
    leaving.twinAnswers.value = { 'row-1': { booked: 'entry-1', keep: 'file' } }
    leaving.giving.value = new Set(['account-1'])

    leaving.leave()
    const back = useHeldImport()

    expect(back.picked.value).toBe(STATEMENT)
    expect(back.loaded.value?.name).toBe('statement.csv')
    expect(back.twinAnswers.value).toEqual({ 'row-1': { booked: 'entry-1', keep: 'file' } })
    expect([...back.giving.value]).toEqual(['account-1'])
  })

  it('keeps the file for the same books and drops it when Import shows other books', async () => {
    const held = useHeldImport()
    held.holdFor('books-a')
    await held.take(STATEMENT)

    held.holdFor('books-a')
    expect(held.loaded.value?.name).toBe('statement.csv')

    held.holdFor('books-b')
    expect(held.loaded.value).toBeNull()
    expect(held.picked.value).toBeNull()
  })

  it('keeps an imported file while Import shows, and drops it once Import is left', async () => {
    const held = useHeldImport()
    await held.take(STATEMENT)

    held.imported()

    expect(held.loaded.value?.name).toBe('statement.csv')
    held.leave()
    expect(held.picked.value).toBeNull()
    expect(held.loaded.value).toBeNull()
  })

  it('drops the file and the answers when cleared', async () => {
    const held = useHeldImport()
    await held.take(STATEMENT)
    held.twinAnswers.value = { 'row-1': { booked: 'entry-1', keep: 'both' } }
    held.giving.value = new Set(['account-1'])

    held.clear()

    expect(held.picked.value).toBeNull()
    expect(held.loaded.value).toBeNull()
    expect(held.twinAnswers.value).toEqual({})
    expect(held.giving.value.size).toBe(0)
  })

  it('starts a new file with no answers, and holds it past a leave though the one before was imported', async () => {
    const held = useHeldImport()
    await held.take(STATEMENT)
    held.twinAnswers.value = { 'row-1': { booked: 'entry-1', keep: 'kept' } }
    held.giving.value = new Set(['account-1'])
    held.imported()

    await held.take(OTHER_STATEMENT)
    held.leave()

    expect(held.loaded.value?.name).toBe('other.csv')
    expect(held.twinAnswers.value).toEqual({})
    expect(held.giving.value.size).toBe(0)
  })

  it('keeps the read file when the drop place empties as it opens to choose again', async () => {
    const held = useHeldImport()
    await held.take(STATEMENT)

    await held.take(null)

    expect(held.picked.value).toBeNull()
    expect(held.loaded.value?.name).toBe('statement.csv')
  })
})
