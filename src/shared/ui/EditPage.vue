<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
import { onBeforeRouteLeave, useRouter } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'

import AppCard from './AppCard.vue'
import AppDialog from './AppDialog.vue'
import DetailsPage from './DetailsPage.vue'
import type { DetailsState } from './DetailsPage.vue'
import { leaveDetailsPage } from './detailsPage'
import { words } from './words'

/**
 * The page that adds or edits one record: a link back, the title, the record's fields in one card and its actions under them,
 * Delete at the start and Cancel then Save at the end. Cancel and the link back go to where the person came from. Leaving with
 * changes not saved asks first, since no Undo can bring typed changes back. The caller calls `leave` once its save is written,
 * and `leaveTo` with the list once a delete is.
 */
const props = withDefaults(
  defineProps<{
    back: { readonly to: RouteLocationRaw; readonly label: string }
    state: DetailsState
    title: string
    description?: string
    missing: { readonly title: string; readonly line: string; readonly description?: string; readonly icon: string }
    /** The id of the page's form, which Save submits. */
    formId: string
    /** Whether a field holds a change not saved yet. */
    changed: boolean
    saveLabel: string
    saveIcon?: string
    /** The save's write is running. */
    loading?: boolean
    /** The books take no write now, such as while another write runs. */
    disabled?: boolean
    /** The start of the test ids of its Save and Cancel. */
    testId: string
  }>(),
  { description: '', saveIcon: 'i-lucide-save', loading: false, disabled: false },
)

const emit = defineEmits<{ save: [] }>()

const router = useRouter()
const asking = ref(false)
let pending: string | null = null
let leaving = false

onBeforeRouteLeave((to) => {
  if (leaving || !props.changed) return true
  pending = to.fullPath
  asking.value = true
  return false
})

function warnOnUnload(event: BeforeUnloadEvent): void {
  event.preventDefault()
}

watch(
  () => props.changed,
  (changed) => (changed ? window.addEventListener('beforeunload', warnOnUnload) : window.removeEventListener('beforeunload', warnOnUnload)),
  { immediate: true },
)
onBeforeUnmount(() => window.removeEventListener('beforeunload', warnOnUnload))

function leaveAnyway(): void {
  asking.value = false
  leaving = true
  if (pending !== null) void router.push(pending)
}

/** Goes back to where the person came from, or to `fallback` when the page was opened from outside, asking nothing. */
function leave(fallback: RouteLocationRaw): void {
  leaving = true
  leaveDetailsPage(router, fallback)
}

/** Goes to `list` in place of this page, asking nothing, as after a delete, when the record's own page is gone too. */
function leaveTo(list: RouteLocationRaw): void {
  leaving = true
  void router.replace(list)
}

defineExpose({ leave, leaveTo })
</script>

<template>
  <DetailsPage :back="back" :state="state" :title="title" :description="description" :missing="missing">
    <AppCard>
      <form :id="formId" class="px-4 pt-4 pb-5 sm:px-5" @submit.prevent="emit('save')">
        <slot />
      </form>
      <div class="flex flex-wrap items-center gap-2 border-t border-default px-4 py-3 sm:px-5">
        <slot name="start" />
        <span class="flex-1" />
        <UButton :label="words.editPage.cancel" color="neutral" variant="ghost" :data-testid="`${testId}-cancel`" @click="leaveDetailsPage(router, back.to)" />
        <UButton type="submit" :form="formId" :label="saveLabel" :icon="saveIcon" :loading="loading" :disabled="disabled" :data-testid="`${testId}-save`" />
      </div>
    </AppCard>
    <template #dialogs>
      <slot name="dialogs" />
      <AppDialog v-model:open="asking" :title="words.editPage.leaveTitle" :description="words.editPage.leaveDescription">
        <template #end>
          <UButton :label="words.editPage.keepEditing" color="neutral" variant="ghost" data-testid="edit-page-keep" @click="asking = false" />
          <UButton :label="words.editPage.leave" color="neutral" data-testid="edit-page-leave" @click="leaveAnyway" />
        </template>
      </AppDialog>
    </template>
  </DetailsPage>
</template>
