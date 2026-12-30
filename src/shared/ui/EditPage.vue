<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import type { RouteLocationNormalized, RouteLocationRaw } from 'vue-router'
import { onBeforeRouteLeave, useRouter } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'

import AppCard from './AppCard.vue'
import AppDialog from './AppDialog.vue'
import DetailsPage from './DetailsPage.vue'
import type { DetailsState } from './DetailsPage.vue'
import { leaveDetailsPage } from './detailsPage'
import { fieldControl } from './dialogFocus'
import { saveButtonOf } from './saveButton'
import { words } from './words'

/** What the page asks before an action: its title and line, the button that stays and the one that goes ahead. */
export interface PageQuestion {
  readonly title: string
  readonly description: string
  readonly keep: string
  readonly label: string
  /** True when going ahead deletes a record, which draws its button in the error colour with a bin. */
  readonly deletes?: true
}

/**
 * The page that adds or edits one record: a link back, the title, the record's fields in one card and its actions under them,
 * Delete at the start and Cancel then Save at the end. Cancel and the link back go to where the person came from. Leaving with
 * changes not saved asks first, since no Undo can bring typed changes back. A write of the caller's that leaves without saving
 * them asks whether to drop them, through `askBeforeDropping`. A caller asks its own question before an action through `askFirst`. The
 * caller calls `leave` once its save is written, and `leaveTo` with the list once a delete is.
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
    /** Whether the page adds a new record, which makes Save read Add. */
    adding: boolean
    /** A save that writes something other than adding or changing the record, such as deleting rows before a later start day, in error colour. */
    otherSave?: { readonly label: string; readonly icon: string; readonly color: 'primary' | 'error' } | null
    /** The save's write is running. */
    loading?: boolean
    /** The books take no write now, such as while another write runs. */
    disabled?: boolean
    /** The start of the test ids of its Save and Cancel. */
    testId: string
    /** The id of the field a Change about it on the record's page opens at, focused in the middle of the page once the record shows. Otherwise the page opens at the top. */
    focus?: string | undefined
    /** Whether a way off the page keeps what is typed itself, such as adding another record to pick in a field and coming back, so leaving by it asks nothing. */
    keepsTyped?: ((to: RouteLocationNormalized) => boolean) | undefined
  }>(),
  { description: '', otherSave: null, loading: false, disabled: false, focus: undefined, keepsTyped: undefined },
)

const saveButton = computed(() => props.otherSave ?? { ...saveButtonOf(props.adding), color: 'primary' as const })

const emit = defineEmits<{ save: [] }>()

/** Runs a frame after the shell focuses the page's title and the router scrolls to the top on arriving, so the field keeps focus and stays in view. */
watch(
  () => props.state === 'found',
  (found) => {
    const focus = props.focus
    if (!found || focus === undefined) return
    void nextTick(() =>
      requestAnimationFrame(() => {
        const control = fieldControl(focus)
        control?.focus({ preventScroll: true })
        control?.scrollIntoView({ block: 'center' })
      }),
    )
  },
  { immediate: true, flush: 'post' },
)

const router = useRouter()
const asking = ref(false)
/** The question that leaving with changes not saved asks, its second button reading `label`. */
const leaveQuestion = (label: string): PageQuestion => ({ title: words.editPage.leaveTitle, description: words.editPage.leaveDescription, keep: words.editPage.keepEditing, label })
/** The question that an action dropping what is typed asks, its second button reading the action's `label`. */
const dropQuestion = (label: string): PageQuestion => ({ title: words.editPage.dropTitle, description: words.editPage.dropDescription, keep: words.editPage.keepEditing, label })
/** What the page asks, and what its second button does once the person agrees. */
const asked = ref<{ readonly question: PageQuestion; readonly drop: () => void }>({ question: leaveQuestion(words.editPage.leave), drop: () => {} })
let leaving = false

onBeforeRouteLeave((to) => {
  if (leaving || !props.changed || props.keepsTyped?.(to) === true) return true
  askFirst(leaveQuestion(words.editPage.leave), () => {
    leaving = true
    void router.push(to.fullPath)
  })
  return false
})

/** Runs `drop` once the person agrees to the question, such as leaving without saving or a delete that reaches another app's record too. */
function askFirst(question: PageQuestion, drop: () => void): void {
  asked.value = { question, drop }
  asking.value = true
}

function warnOnUnload(event: BeforeUnloadEvent): void {
  event.preventDefault()
}

watch(
  () => props.changed,
  (changed) => (changed ? window.addEventListener('beforeunload', warnOnUnload) : window.removeEventListener('beforeunload', warnOnUnload)),
  { immediate: true },
)
onBeforeUnmount(() => window.removeEventListener('beforeunload', warnOnUnload))

function dropTyped(): void {
  asking.value = false
  asked.value.drop()
}

/** Runs `drop`, an action that leaves the page without saving what is typed, at once when nothing is typed, or once the person agrees to lose it. Its button in the ask reads `label`. */
function askBeforeDropping(label: string, drop: () => void): void {
  if (props.changed) askFirst(dropQuestion(label), drop)
  else drop()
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

defineExpose({ leave, leaveTo, askBeforeDropping, askFirst })
</script>

<template>
  <DetailsPage :back="back" :state="state" :title="title" :description="description" :missing="missing">
    <AppCard>
      <form :id="formId" class="px-4 pt-4 pb-5 sm:px-5" @submit.prevent="emit('save')">
        <slot />
      </form>
      <div class="flex flex-wrap items-center gap-2 border-t border-default px-4 py-3 sm:px-5">
        <slot name="start" />
        <div class="ms-auto flex gap-2">
          <UButton :label="words.editPage.cancel" color="neutral" variant="ghost" :data-testid="`${testId}-cancel`" @click="leaveDetailsPage(router, back.to)" />
          <UButton type="submit" :form="formId" :label="saveButton.label" :icon="saveButton.icon" :color="saveButton.color" :loading="loading" :disabled="disabled" :data-testid="`${testId}-save`" />
        </div>
      </div>
    </AppCard>
    <template #dialogs>
      <slot name="dialogs" />
      <AppDialog v-model:open="asking" :title="asked.question.title" :description="asked.question.description">
        <template #end>
          <UButton :label="asked.question.keep" color="neutral" variant="ghost" data-testid="edit-page-keep" @click="asking = false" />
          <UButton
            :label="asked.question.label"
            v-bind="asked.question.deletes === true ? { color: 'error', icon: 'i-lucide-trash-2' } : { color: 'neutral' }"
            data-testid="edit-page-leave"
            @click="dropTyped"
          />
        </template>
      </AppDialog>
    </template>
  </DetailsPage>
</template>
