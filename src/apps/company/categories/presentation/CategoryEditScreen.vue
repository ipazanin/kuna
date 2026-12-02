<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from 'vue'
import { useRoute } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'
import UFormField from '@nuxt/ui/components/FormField.vue'
import UInput from '@nuxt/ui/components/Input.vue'
import USelect from '@nuxt/ui/components/Select.vue'

import { bucketTone } from '../../../../shared/charts/chartTokens'
import { recordsOf } from '../../../../shared/storage/domain/recordsRead'
import ColourSwatchPicker from '../../../../shared/ui/ColourSwatchPicker.vue'
import DrillLink from '../../../../shared/ui/DrillLink.vue'
import EditPage from '../../../../shared/ui/EditPage.vue'
import FormGrid from '../../../../shared/ui/FormGrid.vue'
import { detailsStateOf } from '../../../../shared/ui/detailsPage'
import { useTried } from '../../../../shared/ui/useTried'
import ShareFillDialog from '../../owner-share/presentation/ShareFillDialog.vue'
import { CATEGORIES_LINK, COMPANY_CATEGORY_EDIT_ROUTE, categoryLink } from '../../sorting/presentation/sortingLinks'
import { useWorkbook } from '../../workbook/application/workbookStore'
import { displayName } from '../../workbook/domain/displayName'
import { vatCell } from '../../workbook/domain/vatTreatment'
import { pickedColour } from '../domain/categoryDrafts'
import type { CategoryDraft } from '../domain/categoryDrafts'
import CategoryMoveDialog from './CategoryMoveDialog.vue'
import RolesSelect from './RolesSelect.vue'
import { useCategoryBooks } from './useCategoryBooks'
import { useCategoryDrafts } from './useCategoryDrafts'
import type { CategoryDraftField } from './useCategoryDrafts'
import { words } from './words'

/**
 * Adds a category, or edits the one `?category=` names by its short name: every field Sorting's table edits, checked against
 * the other categories as the table checks it. A save that sets a default owner share first asks whether the rows without a
 * share take it. Delete removes a category nothing names at once, and moves what names one in use to another in its dialog.
 */
const { state } = useWorkbook()
const route = useRoute()
const page = useTemplateRef('page')
const books = useCategoryBooks()
const { writes, filling, fillOpen } = books
const editing = useCategoryDrafts({
  records: () => books.records.value,
  uses: () => books.uses.value,
  roles: () => books.roles,
  classes: () => books.classes,
  classHelp: books.classHelp,
  shares: () => books.shares.value,
})
const { drafts, baseline, stored } = editing

const adding = computed(() => route.path !== COMPANY_CATEGORY_EDIT_ROUTE)
const slug = computed(() => (typeof route.query.category === 'string' ? route.query.category : ''))

const BLANK: CategoryDraft = { saved: null, savedName: '', category: '', label: '', family: '', bucket: 'operating', colour: '', roles: '', vat: '', ownerShare: '' }
/** A new category's draft as typed, which joins the stored ones again whenever the books change. */
let typedNew = BLANK
function joinNew(): void {
  if (adding.value) drafts.value = [...baseline.value, typedNew]
}
joinNew()
watch(baseline, joinNew)
watch(drafts, (now) => {
  if (adding.value) typedNew = now.at(-1) ?? BLANK
})

/** Where the draft the page edits stands among the drafts, or -1 when the books hold no category by the address's name. */
const index = computed(() => (adding.value ? drafts.value.length - 1 : drafts.value.findIndex((draft) => draft.saved !== null && editing.savedSlug(draft) === slug.value)))
const draft = computed(() => drafts.value[index.value] ?? null)
const record = computed(() => (adding.value ? null : (recordsOf(books.records.value).find((category) => category.slug === slug.value) ?? null)))
/** The page's draft is new or differs from what was stored. */
const changed = computed(() => {
  const shown = draft.value
  if (shown === null) return false
  if (shown.saved === null) return JSON.stringify(shown) !== JSON.stringify(BLANK)
  return JSON.stringify(shown) !== JSON.stringify(baseline.value[shown.saved])
})
const deleting = ref(false)
const pageState = computed(() => detailsStateOf(state, draft.value !== null || deleting.value))

const back = computed(() =>
  adding.value || record.value === null ? { to: CATEGORIES_LINK, label: words.page.allCategories } : { to: categoryLink(slug.value), label: displayName(slug.value, record.value.label) },
)
const missing = { title: words.page.category, line: words.page.missing, description: words.page.missingHelp, icon: 'i-lucide-folder-x' }
const title = computed(() => (adding.value ? words.page.addTitle : words.page.editTitle))
const description = computed(() => (draft.value === null || adding.value ? '' : editing.shownName(draft.value)))

const { tried, markTried } = useTried()
const fieldErrors = computed(() => editing.errors.value.get(index.value) ?? {})
const fieldHints = computed(() => editing.hints.value.get(index.value) ?? {})
const taxClass = computed(() => (draft.value === null ? null : editing.taxClassOf(draft.value)))
const help = computed(() => (taxClass.value === null ? null : books.classHelp(taxClass.value.role)))
const locked = computed(() => draft.value !== null && editing.locked(draft.value))
/** A field's problem, its own or what its tax class says of it, once Save was pressed. */
function errorOf(field: keyof typeof fieldErrors.value): string | false {
  return (tried.value && fieldErrors.value[field]) || false
}

function update(field: CategoryDraftField, text: string): void {
  editing.update(index.value, field, text)
}

async function save(): Promise<void> {
  markTried()
  if (Object.keys(fieldErrors.value).length > 0) return
  const made = editing.made()
  if (made === null) return
  const written = await books.save(made)
  if (!written) return
  const saved = draft.value?.category.trim().toLowerCase() ?? slug.value
  page.value?.leave(adding.value ? CATEGORIES_LINK : categoryLink(saved))
}

const moveOpen = ref(false)

/** A category nothing names goes at once with Undo in its toast. One in use asks where what names it goes. */
async function remove(): Promise<void> {
  if (draft.value === null) return
  if (locked.value) {
    moveOpen.value = true
    return
  }
  deleting.value = true
  const before = drafts.value
  drafts.value = before.filter((_, position) => position !== index.value)
  const rest = editing.made()
  if (rest === null || !(await books.save(rest))) {
    deleting.value = false
    drafts.value = before
    return
  }
  page.value?.leaveTo(CATEGORIES_LINK)
}

function moved(): void {
  deleting.value = true
  page.value?.leaveTo(CATEGORIES_LINK)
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
    form-id="company-category"
    :changed="changed && !deleting"
    :save-label="adding ? words.page.add : words.page.save"
    :save-icon="adding ? 'i-lucide-plus' : 'i-lucide-save'"
    :loading="writes.saving('save')"
    :disabled="writes.busy.value || writes.refused.value"
    test-id="company-category"
    class="max-w-measure"
    data-testid="company-category-edit-page"
    @save="save"
  >
    <FormGrid v-if="draft !== null">
      <UFormField :label="words.categories.columns.category" :help="locked ? editing.inUse(draft) : words.page.slugHelp" :error="errorOf('category')">
        <UInput :model-value="draft.category" :disabled="locked" class="w-full" data-testid="company-category-slug" @update:model-value="update('category', String($event))" />
      </UFormField>
      <UFormField :label="words.categories.columns.label">
        <UInput :model-value="draft.label" :placeholder="displayName(draft.category)" class="w-full" data-testid="company-category-label" @update:model-value="update('label', String($event))" />
      </UFormField>
      <UFormField :label="words.categories.columns.family" :error="errorOf('family')">
        <UInput :model-value="draft.family" class="w-full" data-testid="company-category-family" @update:model-value="update('family', String($event))" />
      </UFormField>
      <UFormField :label="words.categories.columns.bucket" :help="fieldHints.bucket ?? ''" :error="errorOf('bucket')">
        <USelect
          :model-value="draft.bucket"
          :items="editing.bucketItems(draft)"
          :placeholder="draft.bucket || words.categories.choose"
          class="w-full"
          data-testid="company-category-bucket"
          @update:model-value="update('bucket', String($event))"
        />
      </UFormField>
      <UFormField :label="words.categories.columns.colour" :help="editing.colourNote(index) ?? ''">
        <ColourSwatchPicker
          :model-value="draft.colour"
          :title="words.categories.colourOf(editing.shownName(draft))"
          :blank="{ name: words.categories.bucketColour, token: `--bucket-${bucketTone(draft.bucket)}` }"
          :warning="editing.colourWarning(index)"
          @update:model-value="update('colour', pickedColour(draft, $event, stored))"
        />
      </UFormField>
      <UFormField v-if="books.classes.length > 0" :label="words.categories.columns.taxClass" :help="fieldHints.class ?? help?.sentence ?? ''" :error="errorOf('class')">
        <USelect
          :model-value="taxClass?.role ?? ''"
          :items="editing.classItems(draft)"
          :placeholder="words.categories.pickClass"
          class="w-full"
          :ui="{ value: 'text-clip whitespace-normal text-start' }"
          data-testid="company-category-class"
          @update:model-value="editing.pickClass(index, String($event))"
        />
        <template v-if="help !== null && fieldHints.class === undefined && !(tried && fieldErrors.class)" #hint>
          <DrillLink :to="help.link.to">{{ help.link.label }}</DrillLink>
        </template>
      </UFormField>
      <UFormField :label="words.categories.columns.roles" :error="errorOf('roles')">
        <RolesSelect
          class="w-full"
          :model-value="editing.modifiersOf(draft)"
          :known="editing.modifiers.value"
          :error="tried ? fieldErrors.roles : undefined"
          @update:model-value="editing.updateModifiers(index, $event)"
        />
      </UFormField>
      <UFormField :label="words.categories.columns.vat" :help="fieldHints.vat ?? (taxClass?.vat.length === 1 ? words.categories.vatSet : '')" :error="errorOf('vat')">
        <USelect
          :model-value="draft.vat || 'none'"
          :items="editing.vatItems(draft)"
          :disabled="taxClass?.vat.length === 1 && !fieldErrors.vat && !fieldHints.vat"
          class="w-full"
          data-testid="company-category-vat"
          @update:model-value="update('vat', vatCell(String($event)))"
        />
      </UFormField>
      <UFormField
        v-if="books.shares.value"
        :label="words.categories.columns.ownerShare"
        :help="draft.bucket === 'operating' || draft.ownerShare.trim() !== '' ? '' : words.fields.onlyOperating"
        :error="errorOf('ownerShare')"
      >
        <UInput
          :model-value="draft.ownerShare"
          :disabled="draft.bucket !== 'operating' && draft.ownerShare.trim() === ''"
          inputmode="numeric"
          class="w-full"
          data-testid="company-category-owner-share"
          @update:model-value="update('ownerShare', String($event))"
        >
          <template #trailing><span class="text-muted">%</span></template>
        </UInput>
      </UFormField>
    </FormGrid>
    <template #start>
      <UButton
        v-if="!adding && draft !== null"
        :label="words.page.delete"
        icon="i-lucide-trash-2"
        color="error"
        variant="ghost"
        :disabled="changed"
        :title="changed ? words.saveBeforeDelete : undefined"
        data-testid="company-category-delete"
        @click="remove"
      />
    </template>
    <template #dialogs>
      <CategoryMoveDialog v-model:open="moveOpen" :category="record" :uses="books.uses.value" :kept="books.keptAfterMove.value" @deleted="moved" />
      <ShareFillDialog v-if="filling" v-model:open="fillOpen" :fills="filling.fills" @answer="books.answerFill" />
    </template>
  </EditPage>
</template>
