// @vitest-environment jsdom
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { computed, nextTick, ref, shallowReactive } from 'vue'
import type { Ref } from 'vue'
import { describe, expect, it } from 'vitest'

import { useEditPageForm } from '../src/shared/ui/useEditPageForm'

const SOURCE = join(import.meta.dirname, '..', 'src')

function sourceFiles(folder: string): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name)
    if (entry.isDirectory()) return sourceFiles(path)
    return /\.(ts|vue)$/.test(entry.name) ? [path] : []
  })
}

interface Books {
  workbook: { entries: { id: string; payee: string }[] } | null
  status: string
}

interface EditPageOptions {
  readonly holding?: () => boolean
  readonly kept?: () => { form: { payee: string }; opened: { payee: string } } | null
}

function editPageOn(books: Books, named: Ref<string>, options: EditPageOptions = {}) {
  const state = shallowReactive(books)
  const entry = computed(() => state.workbook?.entries.find((candidate) => candidate.id === named.value) ?? null)
  const page = useEditPageForm({ books: state, address: [named], adding: () => false, named: () => entry.value, fill: (shown) => ({ payee: shown?.payee ?? '' }), ...options })
  return { state, page }
}

describe("an edit page's fields", () => {
  it('stay as typed when a sync brings the books back with the same record', async () => {
    const { state, page } = editPageOn({ workbook: { entries: [{ id: 'bakery', payee: 'Bakery' }] }, status: 'ready' }, ref('bakery'))

    page.form.value!.payee = 'Corner bakery'
    state.workbook = { entries: [{ id: 'bakery', payee: 'Bakery' }] }
    await nextTick()

    expect(page.form.value?.payee).toBe('Corner bakery')
    expect(page.changed.value).toBe(true)
  })

  it('fill again from the synced record when nothing was typed, so a save never writes the old fields back over it', async () => {
    const { state, page } = editPageOn({ workbook: { entries: [{ id: 'bakery', payee: 'Bakery' }] }, status: 'ready' }, ref('bakery'))

    state.workbook = { entries: [{ id: 'bakery', payee: 'Corner bakery' }] }
    await nextTick()

    expect(page.form.value?.payee).toBe('Corner bakery')
    expect(page.changed.value).toBe(false)
  })

  it('stay the same form when a sync changes only other records, so what the page has open stays open', async () => {
    const { state, page } = editPageOn({ workbook: { entries: [{ id: 'bakery', payee: 'Bakery' }] }, status: 'ready' }, ref('bakery'))
    const filled = page.form.value

    state.workbook = {
      entries: [
        { id: 'bakery', payee: 'Bakery' },
        { id: 'florist', payee: 'Florist' },
      ],
    }
    await nextTick()

    expect(page.form.value).toBe(filled)
  })

  it('count a blank row added and another blank one taken out as no change when the page compares the rows without their keys', () => {
    let keys = 0
    const blankRow = () => ({ key: (keys += 1), payee: '' })
    const page = useEditPageForm({
      books: shallowReactive<Books>({ workbook: { entries: [] }, status: 'ready' }),
      address: [],
      adding: () => true,
      named: () => null,
      fill: () => ({ rows: [blankRow()] }),
      compared: ({ rows }) => rows.map(({ key: _key, ...row }) => row),
    })
    const form = page.form.value!

    form.rows = [...form.rows, blankRow()]
    form.rows = form.rows.slice(1)

    expect(page.changed.value).toBe(false)
  })

  it('keep the record it filled from while a save or delete leaves, even when nothing was typed', async () => {
    const { state, page } = editPageOn({ workbook: { entries: [{ id: 'bakery', payee: 'Bakery' }] }, status: 'ready' }, ref('bakery'))

    page.leaving.value = true
    state.workbook = { entries: [{ id: 'bakery', payee: 'Corner bakery' }] }
    await nextTick()

    expect(page.form.value?.payee).toBe('Bakery')
  })

  it('fill once the books are read, and again for the record another address names', async () => {
    const named = ref('bakery')
    const { state, page } = editPageOn({ workbook: null, status: 'opening' }, named)
    expect(page.pageState.value).toBe('opening')

    state.workbook = {
      entries: [
        { id: 'bakery', payee: 'Bakery' },
        { id: 'florist', payee: 'Florist' },
      ],
    }
    await nextTick()
    expect(page.form.value?.payee).toBe('Bakery')
    expect(page.pageState.value).toBe('found')

    page.form.value!.payee = 'Corner bakery'
    named.value = 'florist'
    await nextTick()
    expect(page.form.value?.payee).toBe('Florist')
    expect(page.changed.value).toBe(false)
  })

  it('hold the page on its record while a save or delete leaves, and ask nothing on the way', async () => {
    const { state, page } = editPageOn({ workbook: { entries: [{ id: 'bakery', payee: 'Bakery' }] }, status: 'ready' }, ref('bakery'))
    page.form.value!.payee = 'Corner bakery'

    page.leaving.value = true
    state.workbook = { entries: [] }
    await nextTick()

    expect(page.pageState.value).toBe('found')
    expect(page.record.value?.payee).toBe('Bakery')
    expect(page.changed.value).toBe(false)
  })

  it('keep showing the record and fill nothing again while the page holds it, such as under an open question, even when a sync takes it out', async () => {
    const asking = ref(false)
    const { state, page } = editPageOn({ workbook: { entries: [{ id: 'bakery', payee: 'Bakery' }] }, status: 'ready' }, ref('bakery'), { holding: () => asking.value })

    asking.value = true
    state.workbook = { entries: [{ id: 'bakery', payee: 'Corner bakery' }] }
    await nextTick()
    expect(page.form.value?.payee).toBe('Bakery')

    state.workbook = { entries: [] }
    await nextTick()
    expect(page.record.value?.payee).toBe('Corner bakery')
    expect(page.pageState.value).toBe('found')

    asking.value = false
    expect(page.record.value).toBeNull()
    expect(page.pageState.value).toBe('missing')
  })

  it('start from the form it kept on the way out, still counting what was typed before as a change', () => {
    const kept = { form: { payee: 'Corner bakery' }, opened: { payee: 'Bakery' } }
    const { page } = editPageOn({ workbook: { entries: [{ id: 'bakery', payee: 'Bakery' }] }, status: 'ready' }, ref('bakery'), { kept: () => kept })

    expect(page.form.value?.payee).toBe('Corner bakery')
    expect(page.changed.value).toBe(true)
  })

  it('stay empty, with the page saying so, while the address names no record the books hold', () => {
    const { page } = editPageOn({ workbook: { entries: [] }, status: 'ready' }, ref('bakery'))

    expect(page.form.value).toBeNull()
    expect(page.pageState.value).toBe('missing')
  })
})

describe('a watch anywhere in the app', () => {
  it('never has one getter that returns a new array or object, which fires on every read of the books, but watches separate sources', () => {
    const newEachRun = sourceFiles(SOURCE).filter((path) => /\bwatch\(\s*\(\)\s*=>\s*(\[|\(\s*\{)/.test(readFileSync(path, 'utf8')))

    expect(newEachRun).toEqual([])
  })
})
