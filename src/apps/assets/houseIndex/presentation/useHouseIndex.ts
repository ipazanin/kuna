import { shallowRef, watch } from 'vue'
import type { Ref } from 'vue'

import type { HouseIndex, HouseIndexState } from '../domain/houseIndex'
import { dzsHouseIndex } from '../infrastructure/dzsHouseIndex'
import { needsHouseIndex } from '../../values/domain/assetValue'
import { useAssetsBooks } from '../../workbook/application/assetsStore'

const store = useAssetsBooks()
const index = shallowRef<HouseIndexState>('loading')
let asked = false

async function fetchedIndex(): Promise<HouseIndex> {
  // Inline, not hoisted into a constant, so a production build folds it away with the fixture.
  if (import.meta.env.VITE_FAKE_WORKBOOK === 'true') {
    const { fakeHouseIndex } = await import('../infrastructure/fake/fakeHouseIndex')
    return fakeHouseIndex(new URLSearchParams(window.location.search).get('index'))
  }
  return dzsHouseIndex()
}

/** The page's one house price index, kept in memory only. */
export function useHouseIndex(): Readonly<Ref<HouseIndexState>> {
  return index
}

function askForIndex(): void {
  fetchedIndex().then(
    (fetched) => {
      index.value = fetched
    },
    () => {
      index.value = 'failed'
    },
  )
}

/** Asks for the index as soon as the Assets file on screen holds a home with a region, and asks again on each `online` event while the last try failed. Returns the function that stops waiting. */
export function startHouseIndex(): () => void {
  const stopWatching = watch(
    () => store.state.workbook !== null && needsHouseIndex(store.state.workbook),
    (needed) => {
      if (!needed || asked) return
      asked = true
      askForIndex()
    },
    { immediate: true },
  )
  const askAgainOnline = (): void => {
    if (index.value !== 'failed') return
    index.value = 'loading'
    askForIndex()
  }
  window.addEventListener('online', askAgainOnline)
  return () => {
    stopWatching()
    window.removeEventListener('online', askAgainOnline)
  }
}
