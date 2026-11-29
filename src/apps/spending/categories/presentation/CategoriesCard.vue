<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import UBadge from '@nuxt/ui/components/Badge.vue'
import UButton from '@nuxt/ui/components/Button.vue'

import { CATEGORY_WRITES } from '../application/categoryWrites'
import { categoryTree, fixedCategories } from '../domain/categoryTree'
import { categoryColours } from './categoryColours'
import CategoryDialog from './CategoryDialog.vue'
import CategoryGroupHeading from './CategoryGroupHeading.vue'
import type { CategoryEditing } from './CategoryDialog.vue'
import { swappedPlaces } from '../domain/categoryPlaces'
import { rulesIntoCategoryLink } from '../../overview/presentation/spendingLinks'
import { ruleCounts } from '../../../../shared/categorising/domain/rulesFiling'
import { rulesCountLink } from '../../statements/presentation/rulesCountLink'
import { useSpendingBooks } from '../../workbook/application/spendingStore'
import { isFixedKind } from '../../workbook/domain/category'
import type { Category } from '../../workbook/domain/category'
import { words as spendingWords } from '../../words'
import { words } from './words'
import { useRecordWrites } from '../../../../shared/storage/presentation/useRecordWrites'
import AppCard from '../../../../shared/ui/AppCard.vue'
import { rememberCollapse, storedCollapse } from '../../../../shared/ui/cardCollapse'
import CountLink from '../../../../shared/ui/CountLink.vue'
import MoveButtons from '../../../../shared/ui/MoveButtons.vue'
import RecordRow from '../../../../shared/ui/RecordRow.vue'
import type { RecordId } from '../../../../shared/storage/domain/recordId'

/** The spending groups with their children, then Income, then the fixed categories apart, each to edit, move, hide or delete, with a link to the rules that file under it. */
const store = useSpendingBooks()
const writes = useRecordWrites(store)

const categories = computed(() => store.state.workbook?.categories ?? [])
const colourOf = computed(() => categoryColours(categories.value))

/** Each group with the groups of its kind beside it, the spending groups first, then Income. */
const sections = computed(() =>
  (['spending', 'income'] as const).flatMap((kind) => {
    const tree = categoryTree(categories.value, [kind])
    const groups = tree.map((entry) => entry.group)
    return tree.map((entry, place) => ({ ...entry, place, groups }))
  }),
)
const fixed = computed(() => fixedCategories(categories.value).flatMap((category) => (isFixedKind(category.kind) ? [{ category, kind: category.kind }] : [])))
const rulesInto = computed(() => ruleCounts(store.state.workbook?.rules ?? [], (rule) => rule))

/** The fixed categories fold under this key, beside each group's id. */
const FIXED_FOLD = 'fixed'
const foldsId = useId()

/**
 * Each group folds on its own, remembered on this device like a card. Every group starts open, so a category is found by
 * reading down the list or with the browser's search, and a fold is the person's choice for the groups they rarely change.
 */
const folds = ref<ReadonlyMap<string, boolean>>(new Map())
const foldId = (key: string): string => `spending-sorting.categories.${key}`

function folded(key: string): boolean {
  return folds.value.get(key) ?? storedCollapse(foldId(key)) ?? false
}

function toggleFold(key: string): void {
  const next = !folded(key)
  folds.value = new Map(folds.value).set(key, next)
  rememberCollapse(foldId(key), next)
}

/** The move of the category whose write runs, which its button shows. */
function movingOf(id: RecordId): 'up' | 'down' | null {
  return writes.saving(`up-${id}`) ? 'up' : writes.saving(`down-${id}`) ? 'down' : null
}

const editing = ref<CategoryEditing>({ mode: 'add-group' })
const dialogOpen = ref(false)

function openDialog(next: CategoryEditing): void {
  editing.value = next
  dialogOpen.value = true
}

async function move(siblings: readonly Category[], place: number, step: -1 | 1): Promise<void> {
  const changes = swappedPlaces(siblings, place, step)
  const moving = siblings[place]
  if (moving === undefined || changes.length === 0) return
  await writes.write(words.moved, (unit) => changes.forEach(([before, after]) => unit.of(CATEGORY_WRITES).change(before, after)), {
    key: `${step === -1 ? 'up' : 'down'}-${moving.id}`,
    failedTitle: spendingWords.form.notSaved,
    shownAtOnce: true,
  })
}
</script>

<template>
  <AppCard v-if="store.state.workbook !== null" :title="words.title" :subtitle="words.subtitle" data-testid="spending-categories">
    <template #actions>
      <UButton :label="words.addGroup" icon="i-lucide-plus" color="neutral" variant="outline" size="sm" data-testid="spending-add-group" @click="openDialog({ mode: 'add-group' })" />
    </template>
    <div class="flex flex-col pt-3 pb-2">
      <section v-for="section in sections" :key="section.group.id">
        <div class="group-row flex items-center gap-2 ps-2 pe-4 sm:ps-3 sm:pe-5" data-testid="spending-category-row">
          <div class="flex min-w-0 flex-1 flex-col items-start">
            <CategoryGroupHeading
              :name="section.group.name"
              :folded="folded(section.group.id)"
              :controls="`${foldsId}-${section.group.id}`"
              :count="section.children.length"
              :colour="colourOf(section.group)"
              :muted="section.group.hidden"
              class="w-full"
              @toggle="toggleFold(section.group.id)"
            />
            <CountLink v-bind="rulesCountLink(rulesInto.get(section.group.id) ?? 0, section.group.name)" :to="rulesIntoCategoryLink(section.group)" class="-mt-1.5 mb-2 ms-10" />
          </div>
          <UBadge v-if="section.group.hidden" :label="words.hidden" icon="i-lucide-eye-off" color="neutral" variant="subtle" size="sm" />
          <div class="flex shrink-0 items-center">
            <MoveButtons
              :up-label="words.moveUp(section.group.name)"
              :down-label="words.moveDown(section.group.name)"
              :first="section.place === 0"
              :last="section.place === section.groups.length - 1"
              :saving="movingOf(section.group.id)"
              test-id="spending-category"
              @up="move(section.groups, section.place, -1)"
              @down="move(section.groups, section.place, 1)"
            />
            <UButton
              icon="i-lucide-pencil"
              color="neutral"
              variant="ghost"
              class="size-11 justify-center"
              :aria-label="words.edit(section.group.name)"
              data-testid="spending-category-edit"
              @click="openDialog({ mode: 'edit', category: section.group })"
            />
          </div>
        </div>
        <div v-show="!folded(section.group.id)" :id="`${foldsId}-${section.group.id}`">
          <ul class="flex flex-col">
            <RecordRow
              v-for="(child, place) in section.children"
              :key="child.id"
              as="li"
              :open="() => openDialog({ mode: 'edit', category: child })"
              class="flex items-center gap-2 border-b border-default ps-8 pe-4 sm:ps-9 sm:pe-5"
              data-testid="spending-category-row"
            >
              <span class="size-2 shrink-0 rounded-[2px]" :style="{ background: `var(${colourOf(child)})` }" aria-hidden="true" />
              <span class="flex min-w-0 flex-1 flex-col items-start py-2">
                <span class="break-words" :class="child.hidden ? 'type-aside' : 'type-row-title'">{{ child.name }}</span>
                <CountLink v-bind="rulesCountLink(rulesInto.get(child.id) ?? 0, child.name)" :to="rulesIntoCategoryLink(child)" />
              </span>
              <UBadge v-if="child.hidden" :label="words.hidden" icon="i-lucide-eye-off" color="neutral" variant="subtle" size="sm" />
              <div class="flex shrink-0 items-center">
                <MoveButtons
                  :up-label="words.moveUp(child.name)"
                  :down-label="words.moveDown(child.name)"
                  :first="place === 0"
                  :last="place === section.children.length - 1"
                  :saving="movingOf(child.id)"
                  test-id="spending-category"
                  @up="move(section.children, place, -1)"
                  @down="move(section.children, place, 1)"
                />
                <UButton
                  icon="i-lucide-pencil"
                  color="neutral"
                  variant="ghost"
                  class="size-11 justify-center"
                  :aria-label="words.edit(child.name)"
                  data-testid="spending-category-edit"
                  @click="openDialog({ mode: 'edit', category: child })"
                />
              </div>
            </RecordRow>
          </ul>
          <div class="ps-6 pe-4 pt-1 pb-3 sm:ps-7 sm:pe-5">
            <UButton
              :label="words.addChild"
              :aria-label="words.addChildTo(section.group.name)"
              icon="i-lucide-plus"
              color="neutral"
              variant="ghost"
              size="sm"
              data-testid="spending-add-child"
              @click="openDialog({ mode: 'add-child', group: section.group })"
            />
          </div>
        </div>
      </section>
      <section v-if="fixed.length > 0" data-testid="spending-fixed-categories">
        <div class="group-row ps-2 pe-4 sm:ps-3 sm:pe-5">
          <CategoryGroupHeading :name="words.fixedHeading" :folded="folded(FIXED_FOLD)" :controls="`${foldsId}-${FIXED_FOLD}`" :count="fixed.length" @toggle="toggleFold(FIXED_FOLD)" />
        </div>
        <ul v-show="!folded(FIXED_FOLD)" :id="`${foldsId}-${FIXED_FOLD}`" class="flex flex-col">
          <RecordRow
            v-for="{ category, kind } in fixed"
            :key="category.id"
            as="li"
            :open="() => openDialog({ mode: 'edit', category })"
            class="flex items-center gap-2 border-b border-default px-4 last:border-b-0 sm:px-5"
            data-testid="spending-category-row"
          >
            <span class="size-2 shrink-0 rounded-[2px]" :style="{ background: `var(${colourOf(category)})` }" aria-hidden="true" />
            <div class="flex min-w-0 flex-1 flex-col items-start py-2">
              <span class="break-words type-row-title">{{ category.name }}</span>
              <span class="type-caption">{{ words.fixedCounts[kind] }}</span>
              <CountLink v-bind="rulesCountLink(rulesInto.get(category.id) ?? 0, category.name)" :to="rulesIntoCategoryLink(category)" />
            </div>
            <UButton
              icon="i-lucide-pencil"
              color="neutral"
              variant="ghost"
              class="size-11 shrink-0 justify-center"
              :aria-label="words.edit(category.name)"
              data-testid="spending-category-edit"
              @click="openDialog({ mode: 'edit', category })"
            />
          </RecordRow>
        </ul>
      </section>
    </div>
    <CategoryDialog v-model:open="dialogOpen" :editing="editing" />
  </AppCard>
</template>
