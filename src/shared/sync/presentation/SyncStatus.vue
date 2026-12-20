<script setup lang="ts">
import { computed, onBeforeUnmount, ref, useTemplateRef, watch } from 'vue'
import { useRoute } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'
import UPopover from '@nuxt/ui/components/Popover.vue'
import USlideover from '@nuxt/ui/components/Slideover.vue'
import UTooltip from '@nuxt/ui/components/Tooltip.vue'

import { dateFormat, dayAndTime } from '../../calendar/dateFormat'
import { syncAge } from '../../calendar/syncAge'
import { usePhoneLayout } from '../../layout/viewport'
import { listInWords } from '../../text/listInWords'
import { SCOPE_WORDS } from '../application/syncRun'
import type { SyncControl, SyncRun } from '../application/syncRun'
import { textAround } from '../../text/textAround'
import { withFullStop } from '../../text/withFullStop'
import { listed, plural } from '../../text/translation'
import SyncStepList from './SyncStepList.vue'
import { words as appWords } from '../../app/words'
import { words } from './words'
import CutText from '../../ui/CutText.vue'
import { TONE_ICONS } from '../../ui/toneText'

/**
 * The sync control: what the sync is doing, Sign in to Google or Allow access while the page lacks
 * a permission with Google's own description of its refusal under the line, the problems of the last sync in red, the steps that wait for you in amber, or how long ago it ran. A tap does what it says: it
 * syncs, asks Google, or opens the steps, in a popover from 640 px and a bottom sheet on a phone.
 * A dot on the button says a file kept in this browser holds changes in no exported file.
 */
const props = withDefaults(
  defineProps<{
    control: SyncControl
    /** The last sync, whose steps the list shows. */
    run?: SyncRun | null
    /** The top bar's form: one button, with the full time, the step and Google's description in what a screen reader hears. */
    compact?: boolean
    /** The icon sidebar's form of the top bar's: the icon alone, with its name as a tooltip. */
    rail?: boolean
    /**
     * The top bar's form with the icon alone, where its words would leave the screen's name no room. A screen reader still hears them.
     * Sign in to Google and Allow access keep their words, since a tap opens Google's window and nothing else says so on a phone.
     */
    iconOnly?: boolean
    /** What a file kept in this browser has not exported yet, in a sentence, or null while every such file is exported in time. */
    exportReminder?: string | null
    /** True while a write to the books is under way, which the sync waits for. */
    saving?: boolean
  }>(),
  { run: null, compact: false, rail: false, iconOnly: false, exportReminder: null, saving: false },
)

const emit = defineEmits<{
  sync: []
  /** Asks Google for what the steps and the settings lack. */
  allow: []
}>()

const phone = usePhoneLayout()
const listOpen = ref(false)
const route = useRoute()
// A link in the steps, such as Import, opens its screen, which the sheet would cover.
watch(
  () => route.fullPath,
  () => {
    listOpen.value = false
  },
)
const root = useTemplateRef<HTMLElement>('root')

const timeOnly = dateFormat({ hour: '2-digit', minute: '2-digit' })
const fullStamp = dateFormat({ dateStyle: 'full', timeStyle: 'short' })

/** The clock the "5 min ago" wording reads, moved on every minute. */
const now = ref(new Date())
const ticking = setInterval(() => {
  now.value = new Date()
}, 60_000)
onBeforeUnmount(() => clearInterval(ticking))

const syncedAt = computed(() => (props.control.kind === 'ready' && props.control.syncedAt !== null ? new Date(props.control.syncedAt) : null))

const asOfText = computed(() => {
  const synced = syncedAt.value
  if (synced === null) return words.notSynced
  return synced.toDateString() === now.value.toDateString() ? words.asOfToday(timeOnly(synced)) : words.asOf(dayAndTime(synced))
})

/** What the button says after a sync that left something: its problems, or else what waits for you. */
const leftWords = computed(() => {
  const { control } = props
  if (control.kind === 'problems') return plural(words.problems(control.count), control.count)
  if (control.kind === 'waiting') return plural(words.waiting(control.count), control.count)
  return ''
})

/** What the steps that need access lack, in a sentence, such as "Statements need your Drive read access". */
const accessWords = computed(() => {
  const { control } = props
  if (control.kind !== 'allow-access') return ''
  const scopes = listInWords(control.scopes.map((scope) => SCOPE_WORDS[scope]))
  return listed(words.needs(control.labels.length, listInWords([...control.labels]), scopes), control.labels.length)
})

/** Why the last ask to Google gave no token, and that a tap asks again, or null. */
const failureWords = computed(() => {
  const { control } = props
  if ((control.kind !== 'allow-access' && control.kind !== 'sign-in') || control.failure === null) return null
  const why = /[.!?]$/.test(control.failure) ? control.failure : `${control.failure}.`
  return words.tapToRetry(why, control.kind === 'sign-in')
})

/** Google's own description of the refusal under the line, or null. It is in English whatever the page's language. */
const googleSays = computed(() => {
  const { control } = props
  return control.kind === 'allow-access' || control.kind === 'sign-in' ? control.googleSays : null
})
const googleSaysAround = textAround(words.googleSays)
/** Google's description in the compact form's name and title, since it has no room for the caption, or null. */
const googleSaysWords = computed(() => (props.compact && googleSays.value !== null ? words.googleSays(googleSays.value) : null))

const working = computed(() => props.control.kind === 'running' || props.saving)
const asksGoogle = computed(() => !props.saving && (props.control.kind === 'sign-in' || props.control.kind === 'allow-access'))

const label = computed(() => {
  const { control } = props
  if (props.saving && control.kind !== 'running') return appWords.saving
  switch (control.kind) {
    case 'running':
      return props.compact && !props.rail ? `${control.label} ${control.position}/${control.of}` : words.syncing
    case 'sign-in':
      return words.signIn
    case 'allow-access':
      return words.allowAccess
    case 'problems':
    case 'waiting':
      return leftWords.value
    case 'ready':
      return props.compact && !props.rail && syncedAt.value !== null ? syncAge(syncedAt.value, now.value) : words.sync
  }
})

/** What a screen reader hears for the button: its visible words first, then what they stand for, Google's description, and the export reminder last. */
const name = computed(() => sentences([controlName.value, googleSaysWords.value, props.exportReminder]))

/** What the compact button shows on hover: why the last ask failed and Google's description, or nothing. */
const title = computed(() => (props.compact ? sentences([failureWords.value, googleSaysWords.value]) || undefined : undefined))

function sentences(parts: readonly (string | null)[]): string {
  return parts.filter((part): part is string => part !== null).reduce((said, part) => (said === '' ? part : `${withFullStop(said)} ${part}`), '')
}

const controlName = computed(() => {
  const { control } = props
  switch (control.kind) {
    case 'running':
      return words.syncingStep(control.label, control.position, control.of, control.line)
    case 'sign-in':
      return failureWords.value === null ? words.signInFirst : words.signInAgain(failureWords.value)
    case 'allow-access':
      return words.allowAccessBecause(`${failureWords.value === null ? '' : `${failureWords.value} `}${accessWords.value}`)
    case 'problems':
    case 'waiting':
      return words.leftByLastSync(leftWords.value)
    case 'ready': {
      const synced = syncedAt.value
      return synced === null ? words.syncNotYet : words.syncedAgo(syncAge(synced, now.value), fullStamp(synced))
    }
  }
})

const ICONS: Readonly<Record<SyncControl['kind'], string>> = {
  running: 'i-lucide-refresh-cw',
  'sign-in': 'i-lucide-log-in',
  'allow-access': 'i-lucide-key-round',
  problems: TONE_ICONS.error,
  waiting: TONE_ICONS.warning,
  ready: 'i-lucide-refresh-cw',
}

const LINE_TONES: Readonly<Record<SyncControl['kind'], string>> = {
  running: 'type-caption',
  'sign-in': 'type-caption',
  'allow-access': 'type-caption',
  problems: 'type-label text-error',
  waiting: 'type-label text-warning',
  ready: 'type-caption',
}

/** The line beside the sidebar's button, which a screen reader hears as it changes. */
const statusLine = computed(() => {
  const { control } = props
  if (props.saving && control.kind !== 'running') return appWords.saving
  switch (control.kind) {
    case 'running':
      return `${control.label} ${control.position}/${control.of}: ${control.line}`
    case 'sign-in':
      return failureWords.value ?? words.googleAsks
    case 'allow-access':
      return failureWords.value ?? accessWords.value
    case 'problems':
    case 'waiting':
      return listed(words.lookAt(control.labels.length, listInWords([...control.labels])), control.labels.length)
    case 'ready':
      return asOfText.value
  }
})

function tap(): void {
  switch (props.control.kind) {
    case 'sign-in':
    case 'allow-access':
      emit('allow')
      return
    case 'problems':
    case 'waiting':
      listOpen.value = true
      return
    case 'ready':
      emit('sync')
      return
    case 'running':
  }
}

/** The popover has no trigger of its own, so focus goes back to the control's button once it closes. */
function focusButton(event: Event): void {
  event.preventDefault()
  root.value?.querySelector<HTMLButtonElement>('[data-testid="sync-button"]')?.focus()
}

function syncAgain(): void {
  listOpen.value = false
  emit('sync')
}
</script>

<template>
  <div
    ref="root"
    class="flex min-w-0 items-center gap-2"
    :class="rail ? 'justify-center' : compact ? 'justify-end' : 'flex-wrap justify-between'"
    data-testid="sync-status"
    :data-control="control.kind"
  >
    <p v-if="compact" class="sr-only" role="status">
      {{ saving ? appWords.saving : control.kind === 'ready' ? '' : name }}
    </p>
    <p v-else class="w-full min-w-0" :class="LINE_TONES[control.kind]" role="status" data-testid="sync-line">
      <CutText v-if="control.kind === 'ready' || control.kind === 'running' || saving" class="block">
        <time v-if="control.kind === 'ready' && syncedAt && !saving" :datetime="control.syncedAt ?? undefined" class="figure">{{ statusLine }}</time>
        <template v-else>{{ statusLine }}</template>
      </CutText>
      <template v-else>{{ statusLine }}</template>
    </p>
    <CutText v-if="!compact && !saving && googleSays !== null" as="p" :lines="2" class="w-full min-w-0 type-caption wrap-anywhere" data-testid="sync-google-says"
      >{{ googleSaysAround.before }}<span lang="en">{{ googleSays }}</span
      >{{ googleSaysAround.after }}</CutText
    >
    <UTooltip :text="label" :disabled="!rail" :content="{ side: 'right' }">
      <UButton
        :icon="ICONS[control.kind]"
        loading-icon="i-lucide-refresh-cw"
        :label="rail || (iconOnly && !asksGoogle) ? '' : label"
        :aria-label="name"
        :title="title"
        :loading="working"
        :disabled="working"
        color="neutral"
        variant="outline"
        size="sm"
        :class="{
          'top-bar-action': compact && !rail,
          'has-reminder': exportReminder !== null,
          'text-error': control.kind === 'problems',
          'text-warning': control.kind === 'allow-access' || control.kind === 'sign-in' || control.kind === 'waiting',
        }"
        data-testid="sync-button"
        @click="tap"
      />
    </UTooltip>
    <UButton
      v-if="!compact && run !== null && control.kind !== 'running' && control.kind !== 'problems' && control.kind !== 'waiting'"
      icon="i-lucide-list-checks"
      :aria-label="words.lastSyncSteps"
      color="neutral"
      variant="ghost"
      size="sm"
      data-testid="sync-steps-open"
      @click="listOpen = true"
    />
  </div>
  <USlideover v-if="phone" v-model:open="listOpen" side="bottom" :title="words.title" :ui="{ content: 'phone-sheet' }">
    <template #body>
      <SyncStepList :run="run" @sync="syncAgain" />
    </template>
  </USlideover>
  <UPopover v-else v-model:open="listOpen" :reference="root ?? undefined" :content="{ side: compact && !rail ? 'bottom' : 'right', align: 'end', collisionPadding: 12, onCloseAutoFocus: focusButton }">
    <template #content>
      <SyncStepList :run="run" class="w-80 max-w-[calc(100vw-2rem)] p-4" @sync="syncAgain" />
    </template>
  </UPopover>
</template>
