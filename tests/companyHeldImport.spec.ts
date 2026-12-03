import { afterEach, describe, expect, it } from 'vitest'

import { useHeldCompanyImport } from '../src/apps/company/imports/presentation/heldImport'

const EXPORT = new File(['Datum,Opis,Iznos\n02.03.2026,Example supplier,"-42,00"\n'], 'export.csv')

afterEach(() => {
  const held = useHeldCompanyImport()
  held.holdFor('reset-a')
  held.holdFor('reset-b')
})

describe('the import held on Company', () => {
  it('keeps the file, the recipe picked and the answers when Import is left before importing, as on a trip to a recipe page', async () => {
    const leaving = useHeldCompanyImport()
    await leaving.take(EXPORT, [])
    leaving.recipeChoice.value = 'recipe-1'
    leaving.answers.typedOpenings.value = { erste: '100,00' }

    leaving.leave()
    const back = useHeldCompanyImport()

    expect(back.picked.value).toBe(EXPORT)
    expect(back.loaded.value?.fileName).toBe('export.csv')
    expect(back.recipeChoice.value).toBe('recipe-1')
    expect(back.answers.typedOpenings.value).toEqual({ erste: '100,00' })
  })

  it('drops an imported file once Import is left', async () => {
    const held = useHeldCompanyImport()
    await held.take(EXPORT, [])
    held.imported.value = new Set(['erste|ref-1'])

    held.leave()

    expect(held.loaded.value).toBeNull()
    expect(held.imported.value).toBeNull()
  })

  it('drops the file, the recipe picked and the answers when cleared', async () => {
    const held = useHeldCompanyImport()
    await held.take(EXPORT, [])
    held.recipeChoice.value = 'recipe-1'
    held.answers.typedOpenings.value = { erste: '100,00' }

    held.clear()

    expect(held.picked.value).toBeNull()
    expect(held.loaded.value).toBeNull()
    expect(held.recipeChoice.value).toBe('')
    expect(held.answers.typedOpenings.value).toEqual({})
  })

  it('drops the file when Import shows other books', async () => {
    const held = useHeldCompanyImport()
    held.holdFor('books-a')
    await held.take(EXPORT, [])

    held.holdFor('books-b')

    expect(held.loaded.value).toBeNull()
    expect(held.picked.value).toBeNull()
  })

  it('starts a new file on no recipe and with nothing said, when no saved recipe fits it', async () => {
    const held = useHeldCompanyImport()
    held.recipeChoice.value = 'recipe-1'
    held.answers.started.value = { erste: true }

    await held.take(EXPORT, [])

    expect(held.recipeChoice.value).toBe('')
    expect(held.answers.started.value).toEqual({})
  })
})
