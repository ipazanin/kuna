<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from 'vue'
import { useRoute } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'
import UFormField from '@nuxt/ui/components/FormField.vue'
import UInput from '@nuxt/ui/components/Input.vue'
import USelect from '@nuxt/ui/components/Select.vue'
import USwitch from '@nuxt/ui/components/Switch.vue'

import { CATEGORY_WRITES, deleteInto, newCategory } from '../application/categoryWrites'
import { categoryTree } from '../domain/categoryTree'
import { categoryColours, groupSwatches } from './categoryColours'
import { lastOrder, siblingsUnder } from '../domain/categoryPlaces'
import { categoryLink, categoryNamed, SPENDING_CATEGORY_EDIT_ROUTE, SPENDING_SORTING_ROUTE } from '../../overview/presentation/spendingLinks'
import { words as screenWords } from '../../screenWords'
import { useSpendingBooks } from '../../workbook/application/spendingStore'
import { isSplit, rowItemsOf } from '../../workbook/domain/rowItems'
import { NEW_CATEGORY_DEFAULTS, isFixedKind } from '../../workbook/domain/category'
import type { Category } from '../../workbook/domain/category'
import { words as spendingWords } from '../../words'
import { words } from './words'
import { looksAlike, swatchOf } from '../../../../shared/charts/swatches'
import { listInWords } from '../../../../shared/text/listInWords'
import type { RecordId } from '../../../../shared/storage/domain/recordId'
import { recordsOf } from '../../../../shared/storage/domain/recordsRead'
import { useRecordWrites } from '../../../../shared/storage/presentation/useRecordWrites'
import { plural } from '../../../../shared/text/translation'
import AppDialog from '../../../../shared/ui/AppDialog.vue'
import ColourSwatchPicker from '../../../../shared/ui/ColourSwatchPicker.vue'
import EditPage from '../../../../shared/ui/EditPage.vue'
import FormGrid from '../../../../shared/ui/FormGrid.vue'
import { detailsStateOf } from '../../../../shared/ui/detailsPage'
import { useTried } from '../../../../shared/ui/useTried'

/**
 * Adds a group, or a category to the group `?group=` names, or edits the category `?category=` names: its name, group, colour and
 * whether it is hidden. A fixed category takes only a name. Delete asks where its entries go and leaves for Sorting, with Undo in
 * its toast. A group with categories in it, and a category with nowhere to move its entries, stay and say why.
 */
const store = useSpendingBooks()
const writes = useRecordWrites(store)
const route = useRoute()
const page = useTemplateRef('page')

const categories = computed(() => store.state.workbook?.categories ?? [])
const editing = computed(() => route.path === SPENDING_CATEGORY_EDIT_ROUTE)
/** The category to change, held while its delete runs so the page shows no not-found state before it leaves. */
const held = ref<Category | null>(null)
const deleting = ref(false)
const before = computed(() => {
  if (!editing.value) return null
  return categoryNamed(categories.value, route.query.category) ?? (deleting.value ? held.value : null)
})
/** The group a new category goes in, or null for a new group. */
const group = computed(() => (editing.value ? null : categoryNamed(categories.value, route.query.group)))
const fixed = computed(() => before.value !== null && isFixedKind(before.value.kind))
const pageState = computed(() => detailsStateOf(store.state, !editing.value || before.value !== null))

const back = computed(() => (before.value === null ? { to: SPENDING_SORTING_ROUTE, label: words.page.allCategories } : { to: categoryLink(before.value), label: before.value.name }))
const missing = { title: screenWords.category, line: words.page.missing, description: words.page.missingHelp, icon: 'i-lucide-folder-x' }

/** The category the page starts from: the one to change, or a new one with an id of its own. */
const start = ref<Category>(newCategory({ name: '', kind: 'spending', parent: null, order: 0, colour: '', ...NEW_CATEGORY_DEFAULTS }))
const name = ref('')
const parent = ref<RecordId | null>(null)
const colour = ref('')
const hidden = ref(NEW_CATEGORY_DEFAULTS.hidden)
const { tried, markTried, clearTried } = useTried()
/** The category picked to take the entries, or blank while none is, which shows the placeholder. */
const target = ref('')

/** Fills the fields once the books are read, and again for another category, never over what the person typed. */
watch(
  () => [store.state.workbook !== null, before.value?.id, group.value?.id] as const,
  ([read]) => {
    if (!read || deleting.value) return
    const shown = before.value
    start.value = shown ?? newCategory({ name: '', kind: group.value?.kind ?? 'spending', parent: group.value?.id ?? null, order: 0, colour: '', ...NEW_CATEGORY_DEFAULTS })
    name.value = start.value.name
    parent.value = start.value.parent
    colour.value = start.value.colour
    hidden.value = start.value.hidden
  },
  { immediate: true },
)

/** The category as the page would write it, last among its new siblings when it is new or changes group. */
const typed = computed((): Category => {
  const moved = before.value === null || parent.value !== before.value.parent
  const order = moved ? lastOrder(siblingsUnder(categories.value, parent.value, start.value.kind).filter((sibling) => sibling.id !== start.value.id)) : start.value.order
  return fixed.value ? { ...start.value, name: name.value.trim() } : { ...start.value, name: name.value.trim(), parent: parent.value, order, colour: colour.value, hidden: hidden.value }
})
const changed = computed(
  () => typed.value.name !== start.value.name || typed.value.parent !== start.value.parent || typed.value.colour !== start.value.colour || typed.value.hidden !== start.value.hidden,
)

const groupItems = computed(() => categoryTree(categories.value, [start.value.kind]).map((entry) => ({ label: entry.group.name, value: entry.group.id })))

/** How the blank colour paints: a child in its group's colour, a group in the next chart slot no group's swatch takes. */
const blankColour = computed(() => {
  const blank = { ...typed.value, colour: '' }
  const token = categoryColours([...categories.value.filter((category) => category.id !== blank.id), blank])(blank)
  return { name: blank.parent === null ? words.dialog.nextFreeColour : words.dialog.groupColour, token }
})

/** The other groups whose colour a chart's reader would take for the one picked, named so a repeat is a choice. Blank takes a free slot, which no group wears. */
const lookalikes = computed(() => {
  const own = swatchOf(colour.value)
  if (own === null) return undefined
  const worn = groupSwatches(categories.value)
  const others = categories.value.filter((other) => other.parent === null && other.id !== start.value.id && other.id !== typed.value.parent)
  const alike = others.filter((other) => {
    const swatch = worn.get(other.id)
    return swatch !== null && swatch !== undefined && looksAlike(swatch.hex, own.hex)
  })
  return alike.length === 0 ? undefined : words.dialog.looksLike(listInWords(alike.map((other) => other.name)))
})

const errors = computed(() => ({
  name: typed.value.name === '' ? words.dialog.nameError : null,
  target: target.value === '' ? words.dialog.targetError : null,
}))

/** The categories of its kind its entries and limits can move to, under their groups, hidden ones left out. */
const targetItems = computed(() => {
  const category = before.value
  if (category === null) return []
  const counts = (other: Category): boolean => other.id !== category.id && !other.hidden
  return categoryTree(categories.value, [category.kind]).flatMap((entry) => {
    const choices = [entry.group, ...entry.children].filter(counts).map((other) => ({ label: other.name, value: other.id }))
    return choices.length === 0 ? [] : [[{ type: 'label' as const, label: entry.group.name }, ...choices]]
  })
})

/** Why the category cannot be deleted, or null when it can. A fixed one says so in the page's description. */
const kept = computed(() => {
  const category = before.value
  if (category === null || fixed.value) return null
  if (categories.value.some((child) => child.parent === category.id)) return words.dialog.groupKept
  return targetItems.value.length === 0 ? words.dialog.noTarget : null
})

/** What the deletion moves and what ends with it, as the file holds it: entries not split, the parts of split ones and of waiting receipts, rules and limits. */
const moving = computed(() => {
  const category = before.value
  const records = store.state.records
  const book = store.state.workbook
  if (category === null || records === null || book === null) return words.dialog.nothingMoves
  const itemsOf = rowItemsOf(book)
  const wholes = new Set(book.transactions.filter((entry) => !isSplit(itemsOf(entry))).map((entry) => entry.id))
  const filed = book.items.filter((item) => item.category === category.id)
  const entries = filed.filter((item) => item.transaction !== null && wholes.has(item.transaction)).length
  const parts = filed.length - entries
  const limits = recordsOf(records.budgets).filter((budget) => budget.category === category.id).length
  const rules = recordsOf(records.rules).filter((rule) => rule.category === category.id).length
  const lines = [
    ...(entries > 0 ? [words.dialog.moving(plural(words.dialog.entries(entries), entries))] : []),
    ...(parts > 0 ? [plural(words.dialog.partsMove(parts), parts)] : []),
    ...(rules > 0 ? [plural(words.dialog.rulesMove(rules), rules)] : []),
    ...(limits > 0 ? [plural(words.dialog.limitsEnd(limits), limits)] : []),
  ]
  return lines.length === 0 ? words.dialog.nothingMoves : lines.join(' ')
})

const title = computed(() => (editing.value ? words.dialog.editTitle : group.value === null ? words.dialog.addGroupTitle : words.dialog.addChildTitle))
const description = computed(() => {
  const shown = before.value
  if (shown !== null) return isFixedKind(shown.kind) ? words.dialog.fixedNote(words.fixedKinds[shown.kind]) : shown.name
  return group.value === null ? '' : group.value.name
})

async function save(): Promise<void> {
  markTried()
  if (errors.value.name !== null) return
  const category = typed.value
  const changing = before.value
  const done =
    changing === null
      ? await writes.write(words.added, (unit) => unit.of(CATEGORY_WRITES).add(category), { failedTitle: spendingWords.form.notAdded })
      : await writes.write(words.saved, (unit) => unit.of(CATEGORY_WRITES).change(changing, category), { failedTitle: spendingWords.form.notSaved })
  if (done) page.value?.leave(changing === null ? SPENDING_SORTING_ROUTE : categoryLink(changing))
}

const deleteOpen = ref(false)

function startDeleting(): void {
  clearTried()
  target.value = categories.value.find((other) => other.id === start.value.parent && !other.hidden)?.id ?? ''
  deleteOpen.value = true
}

async function remove(): Promise<void> {
  markTried()
  const category = before.value
  const records = store.state.records
  const into = categories.value.find((other) => other.id === target.value)
  if (category === null || records === null || into === undefined) return
  held.value = category
  deleting.value = true
  const done = await writes.write(words.deleted, (unit) => deleteInto(unit, records, category, into), { key: 'delete', failedTitle: spendingWords.form.notDeleted })
  if (!done) {
    deleting.value = false
    return
  }
  deleteOpen.value = false
  page.value?.leaveTo(SPENDING_SORTING_ROUTE)
}
</script>

<template>
  <EditPage
    ref="page"
    :back="back"
    :state="pageState"
    :title="title"
    :description="description"
    :missing="missing"
    form-id="spending-category"
    :changed="changed && !deleting"
    :save-label="before === null ? words.dialog.add : words.dialog.save"
    :save-icon="before === null ? 'i-lucide-plus' : 'i-lucide-save'"
    :loading="writes.saving('save')"
    :disabled="writes.busy.value || writes.refused.value"
    test-id="spending-category"
    class="max-w-measure"
    data-testid="spending-category-edit-page"
    @save="save"
  >
    <FormGrid>
      <UFormField :label="words.dialog.name" :error="(tried && errors.name) || false">
        <UInput v-model="name" class="w-full" data-testid="spending-category-name" />
      </UFormField>
      <template v-if="!fixed">
        <UFormField v-if="parent !== null" :label="words.dialog.group">
          <USelect v-model="parent" :items="groupItems" class="w-full" data-testid="spending-category-group" />
        </UFormField>
        <UFormField :label="words.dialog.colour">
          <ColourSwatchPicker v-model="colour" :title="words.dialog.colourOf(typed.name)" :blank="blankColour" :warning="lookalikes" />
        </UFormField>
        <USwitch v-model="hidden" :label="words.dialog.hide" :description="words.dialog.hideHelp" data-testid="spending-category-hidden" />
        <p v-if="kept !== null" class="max-w-prose type-aside" data-testid="spending-category-kept">{{ kept }}</p>
      </template>
    </FormGrid>
    <template #start>
      <UButton
        v-if="before !== null && !fixed && kept === null"
        :label="words.dialog.delete"
        icon="i-lucide-trash-2"
        color="error"
        variant="ghost"
        data-testid="spending-category-delete-into"
        @click="startDeleting"
      />
    </template>
    <template #dialogs>
      <AppDialog v-model:open="deleteOpen" changes :title="words.dialog.deleteTitle(before?.name ?? '')">
        <form id="spending-category-delete" class="flex flex-col gap-3" data-testid="spending-category-delete-dialog" @submit.prevent="remove">
          <UFormField :label="words.dialog.deleteInto" :help="moving" :error="(tried && errors.target) || false">
            <USelect v-model="target" :items="targetItems" :placeholder="words.dialog.pickTarget" class="w-full" data-testid="spending-category-target" />
          </UFormField>
        </form>
        <template #end>
          <UButton :label="spendingWords.form.cancel" color="neutral" variant="ghost" @click="deleteOpen = false" />
          <UButton
            type="submit"
            form="spending-category-delete"
            :label="words.dialog.deleteAndMove"
            icon="i-lucide-trash-2"
            color="error"
            :loading="writes.saving('delete')"
            :disabled="writes.busy.value || writes.refused.value"
            data-testid="spending-category-delete"
          />
        </template>
      </AppDialog>
    </template>
  </EditPage>
</template>
