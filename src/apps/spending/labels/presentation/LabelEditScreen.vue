<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from 'vue'
import { useRoute } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'
import UFormField from '@nuxt/ui/components/FormField.vue'
import UInput from '@nuxt/ui/components/Input.vue'

import { words } from './words'
import { addLabel, deleteLabel, renameLabel } from '../application/labelWrites'
import { newLabel } from '../domain/labels'
import { labelLink, labelNamed, SPENDING_LABEL_EDIT_ROUTE, SPENDING_LABELS_LINK } from '../../overview/presentation/spendingLinks'
import { words as screenWords } from '../../screenWords'
import { useSpendingBooks } from '../../workbook/application/spendingStore'
import { words as spendingWords } from '../../words'
import { labelNameProblem } from '../../../../shared/categorising/domain/labels'
import { useRecordWrites } from '../../../../shared/storage/presentation/useRecordWrites'
import { plural } from '../../../../shared/text/translation'
import EditPage from '../../../../shared/ui/EditPage.vue'
import FormGrid from '../../../../shared/ui/FormGrid.vue'
import { detailsStateOf, useHeldRecord } from '../../../../shared/ui/detailsPage'
import { useTried } from '../../../../shared/ui/useTried'
import { words as sharedWords } from '../../../../shared/ui/words'

/** Adds a label, or edits the name of the one `?label=` names, with Delete, which takes it off every entry in the same write. */
const store = useSpendingBooks()
const { state } = store
const writes = useRecordWrites(store)
const route = useRoute()
const page = useTemplateRef('page')

const adding = computed(() => route.path !== SPENDING_LABEL_EDIT_ROUTE)
const deleting = ref(false)
const { record: label } = useHeldRecord(
  () => (adding.value || state.workbook === null ? null : labelNamed(state.workbook.labels, route.query.label)),
  () => deleting.value,
)
const pageState = computed(() => detailsStateOf(state, adding.value || label.value !== null))

const back = computed(() => (adding.value || label.value === null ? { to: SPENDING_LABELS_LINK, label: words.page.allLabels } : { to: labelLink(label.value), label: label.value.name }))
const missing = { title: screenWords.label, line: words.page.missing, description: words.page.missingHelp, icon: 'i-lucide-tag' }

const name = ref('')
watch(
  () => label.value?.id,
  () => (name.value = label.value?.name ?? ''),
  { immediate: true },
)
const changed = computed(() => name.value !== (label.value?.name ?? ''))

const { tried, markTried } = useTried()
const error = computed(() => {
  const problem = labelNameProblem(name.value, state.workbook?.labels ?? [], label.value?.id ?? null)
  return problem === null ? null : sharedWords.labelName[problem]
})

/** How many entries carry the label, which Delete takes it off. */
const carrying = computed(() => {
  const shown = label.value
  const book = state.workbook
  if (shown === null || book === null) return 0
  return new Set(book.items.flatMap((item) => (item.transaction !== null && item.labels.includes(shown.id) ? [item.transaction] : []))).size
})

async function save(): Promise<void> {
  markTried()
  if (error.value !== null) return
  const changing = label.value
  const done =
    changing === null
      ? await writes.write(words.added, (unit) => addLabel(unit, newLabel(name.value)), { failedTitle: spendingWords.form.notAdded })
      : await writes.write(words.saved, (unit) => renameLabel(unit, changing, name.value), { failedTitle: spendingWords.form.notSaved })
  if (done) page.value?.leave(changing === null ? SPENDING_LABELS_LINK : labelLink(changing))
}

async function remove(): Promise<void> {
  const shown = label.value
  const records = state.records
  if (shown === null || records === null) return
  deleting.value = true
  if (await writes.write(words.deleted, (unit) => deleteLabel(unit, records, shown), { key: 'delete', failedTitle: spendingWords.form.notDeleted })) page.value?.leaveTo(SPENDING_LABELS_LINK)
  else deleting.value = false
}
</script>

<template>
  <EditPage
    ref="page"
    :back="back"
    :state="pageState"
    :title="adding ? words.page.addTitle : words.page.editTitle"
    :description="adding ? '' : (label?.name ?? '')"
    :missing="missing"
    form-id="spending-label"
    :changed="changed && !deleting"
    :save-label="adding ? words.page.add : words.page.save"
    :save-icon="adding ? 'i-lucide-plus' : 'i-lucide-save'"
    :loading="writes.saving('save')"
    :disabled="writes.busy.value || writes.refused.value"
    test-id="label"
    class="max-w-measure"
    data-testid="spending-label-edit-page"
    @save="save"
  >
    <FormGrid>
      <UFormField :label="words.page.name" :error="(tried && error) || false" :help="!adding && carrying > 0 ? words.deleteHelp(plural(words.entries(carrying), carrying)) : ''" class="sm:col-span-2">
        <UInput v-model="name" class="w-full" data-testid="label-name" />
      </UFormField>
    </FormGrid>
    <template #start>
      <UButton
        v-if="!adding && label !== null"
        :label="words.page.delete"
        icon="i-lucide-trash-2"
        color="error"
        variant="ghost"
        :loading="writes.saving('delete')"
        :disabled="writes.busy.value || writes.refused.value"
        data-testid="label-delete"
        @click="remove"
      />
    </template>
  </EditPage>
</template>
