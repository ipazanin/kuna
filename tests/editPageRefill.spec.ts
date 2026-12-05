// @vitest-environment jsdom
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { computed, nextTick, ref, shallowReactive, watch } from 'vue'
import { describe, expect, it } from 'vitest'

const SOURCE = join(import.meta.dirname, '..', 'src')

function editScreens(folder: string): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name)
    if (entry.isDirectory()) return editScreens(path)
    return entry.name.endsWith('EditScreen.vue') ? [path] : []
  })
}

describe("an edit page's fields", () => {
  it('stay as typed when a sync brings the books back with the same record', async () => {
    const state = shallowReactive({ workbook: { entries: [{ id: 'bakery', payee: 'Bakery' }] } as { entries: { id: string; payee: string }[] } | null })
    const entry = computed(() => state.workbook?.entries.find((candidate) => candidate.id === 'bakery') ?? null)
    const payee = ref('')
    watch(
      [() => state.workbook !== null, () => entry.value?.id ?? null],
      ([read]) => {
        if (read) payee.value = entry.value?.payee ?? ''
      },
      { immediate: true },
    )

    payee.value = 'Corner bakery'
    state.workbook = { entries: [{ id: 'bakery', payee: 'Bakery' }] }
    await nextTick()

    expect(payee.value).toBe('Corner bakery')
  })

  it('are never filled by a watch whose one getter returns a new array, which fires on every read of the books', () => {
    const refilling = editScreens(SOURCE).filter((path) => /watch\(\s*\(\)\s*=>\s*\[/.test(readFileSync(path, 'utf8')))

    expect(refilling).toEqual([])
  })
})
