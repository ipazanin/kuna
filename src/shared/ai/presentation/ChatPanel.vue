<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, provide, ref, toRaw, useTemplateRef, watch } from 'vue'
import UButton from '@nuxt/ui/components/Button.vue'
import UChatMessages from '@nuxt/ui/components/ChatMessages.vue'
import UChatPrompt from '@nuxt/ui/components/ChatPrompt.vue'
import UChatPromptSubmit from '@nuxt/ui/components/ChatPromptSubmit.vue'
import UIcon from '@nuxt/ui/components/Icon.vue'

import type { AppContribution } from '../../app/appContribution'
import type { AssistantQuickAction } from '../../app/assistantOperations'
import { kunaStart } from '../../app/kunaStart'
import { appSetUpOf } from '../application/runChatTurn'
import type { AppSetUp } from '../application/runChatTurn'
import type { EarlierSession } from '../application/earlierSessions'
import { usePhoneLayout } from '../../layout/viewport'
import AppMark from '../../ui/AppMark.vue'
import RemovableChip from '../../ui/RemovableChip.vue'
import { today } from '../../calendar/civilDate'
import { allowAssist } from '../application/assistSettings'
import { ATTACHABLE } from '../domain/chatAttachments'
import { CHAT_APPS } from './chatApps'
import type { KunaChat } from './chatApps'
import GrantCard from './GrantCard.vue'
import ChatLineView from './ChatLineView.vue'
import EarlierChats from './EarlierChats.vue'
import PromptFiles from './PromptFiles.vue'
import { chatElement, chatRequest, closeChat, removeChatElement, takeChatRequest } from './chatDock'
import {
  allowThisChat,
  beginOpenedSession,
  chatAllowed,
  chatDraft,
  chatLines,
  chatSpent,
  chatStatus,
  continueEarlierChat,
  earlierChats,
  sendChatFrom,
  sendChatMessage,
  sendTask,
  startChatWith,
  stopChatMessage,
} from './chatSession'
import { loadCatalogue } from './chatKnowledge'
import type { MessageOrigin } from './chatLine'
import { attachFiles, chatPromptFiles, promptFileNotes, promptPdfsRefused } from './chatPromptFiles'
import { anonymisingNow, providerInUse } from './aiProvider'
import { useCaretInView } from './useCaretInView'
import { words } from './words'
import CutText from '../../ui/CutText.vue'

/**
 * The chat beside the page or in its place, labelled with the app on screen. It knows this version of Kuna, and it asks
 * once per chat before it sends, which also lets it read every app, unless the person said yes for good to the AI company.
 */
const props = defineProps<{
  /** The app on screen, or null on the home and Kuna's own screens. */
  app: AppContribution | null
  /** The screen's name, or null on the home. */
  screen: string | null
  /** The address, without its query. */
  path: string
  /** The query, read only to tell which declared tab is open. */
  query: Readonly<Record<string, unknown>>
  apps: readonly AppContribution[]
  /** Kuna itself, whose screens belong to no one app and whose settings of this device the chat may change. */
  kuna: KunaChat
}>()

const phone = usePhoneLayout()
const provider = computed(() => providerInUse())
/** A message waiting on the person's yes before it goes, with who it comes from. */
const asking = ref<{ readonly message: string; readonly origin: MessageOrigin } | null>(null)
/** Whether the chat can read the books on screen: the app's, which its lazy assistant says, or on Kuna's own screens every app's. */
const readsHere = ref(false)
const quickActions = ref<readonly AssistantQuickAction[]>([])
/** The chats this browser keeps besides the one on screen, and whether the panel shows them in place of the conversation. */
const earlier = ref<readonly EarlierSession[]>([])
const browsingEarlier = ref(false)

// Before the panel takes the task a button left, so the task goes in the session that opening began.
beginOpenedSession()
provide(CHAT_APPS, [...props.apps, props.kuna])
onMounted(() => {
  void showEarlier()
  void loadCatalogue(props.apps, props.kuna)
  sendChatFrom(send)
})
onUnmounted(() => sendChatFrom(null))
const panel = useTemplateRef<HTMLElement>('panel')

async function showEarlier(): Promise<void> {
  earlier.value = await earlierChats()
}

async function toggleEarlier(): Promise<void> {
  await showEarlier()
  browsingEarlier.value = !browsingEarlier.value && earlier.value.length > 0
}

async function carryOn(session: string): Promise<void> {
  browsingEarlier.value = false
  await continueEarlierChat(session)
  await showEarlier()
}

/** A chat that begins or is sent in gives the list its place back, and a New chat leaves the one it ended among the earlier ones. */
watch(
  () => chatLines.length,
  () => {
    browsingEarlier.value = false
    void showEarlier()
  },
)
useCaretInView(() => panel.value?.querySelector('textarea'), chatDraft)

/** The card's buttons leave with the card, so focus goes back to the prompt. A phone keeps its keyboard down. */
watch(asking, (message) => {
  if (message === null && !phone.value) void nextTick(() => panel.value?.querySelector('textarea')?.focus())
})

watch(
  () => props.app,
  async (app) => {
    const assistant = app === null ? null : await app.assistant()
    if (app !== props.app) return
    readsHere.value = assistant === null || assistant.reader !== null
    quickActions.value = assistant?.quickActions ?? []
  },
  { immediate: true },
)

/** The app on screen and the apps the person said they use, each while it is new. */
function setUpNow(): readonly AppSetUp[] {
  const inUse = new Set(kunaStart()?.apps ?? [])
  return props.apps.filter((app) => app.id === props.app?.id || inUse.has(app.id)).flatMap((app) => appSetUpOf(app) ?? [])
}

/** The apps the empty chat offers to set up: the app on screen while it is new, or on Kuna's own screens each app the person said they use while it is new. */
const appsToSetUp = computed(() => {
  if (props.app !== null) return appSetUpOf(props.app) === null ? [] : [props.app]
  const inUse = new Set(kunaStart()?.apps ?? [])
  return props.apps.filter((app) => inUse.has(app.id) && appSetUpOf(app) !== null)
})
/** A button for each of those apps, with its set-up guide's short label, that sends the task the guide is titled with, as its first-run step does. */
const setUpOpeners = ref<readonly AssistantQuickAction[]>([])

watch(
  appsToSetUp,
  async (apps) => {
    const assistants = await Promise.all(apps.map((app) => app.assistant()))
    if (apps !== appsToSetUp.value) return
    setUpOpeners.value = assistants.flatMap(({ guides }) => guides.flatMap((guide) => (guide.label === undefined ? [] : [{ label: guide.label, prompt: guide.title }])))
  },
  { immediate: true },
)

const aliasLine = computed(() => (anonymisingNow() ? words.chat.aliases : words.chat.noAliases(provider.value?.name ?? '')))
/** The card says what leaves, and what Anonymise does unless the note on files of cells under it says that already. */
const sendLines = computed(() => {
  const ready = chatPromptFiles.value.flatMap((file) => (file.state === 'ready' ? [file.attachment.reading.kind] : []))
  return [words.consent.sends(ready.length > 0 ? words.chat.sendsWithFiles : words.chat.sends), ...(ready.includes('cells') ? [] : [aliasLine.value])]
})
const held = computed(() => asking.value !== null)
const readingFiles = computed(() => chatPromptFiles.value.some((file) => file.state === 'reading'))
const placeholder = computed(() => {
  if (chatElement.value !== null) return words.chat.placeholderAbout(chatElement.value.label)
  return readsHere.value && setUpOpeners.value.length === 0 ? words.chat.placeholderReads : words.chat.placeholder
})

const messages = computed(() => chatLines.map((line) => ({ id: line.id, role: line.role, parts: [{ type: 'text' as const, text: line.text }], line })))
const lineOf = (id: string) => chatLines.find((line) => line.id === id)

function allowed(): boolean {
  return provider.value !== null && chatAllowed(provider.value.id)
}

/** What the empty chat says it can do here, and that it asks first unless the person already said yes. */
function emptyLine(): string {
  if (!readsHere.value) return words.chat.empty
  const can = setUpOpeners.value.length > 0 ? words.chat.emptySetUp : words.chat.emptyReads
  return allowed() ? can : `${can} ${words.chat.emptyAsks}`
}

/** A message waiting on the yes stays in the prompt, so a task a button named shows there as a typed one does. */
function send(message: string, origin: MessageOrigin = 'person'): void {
  if (allowed()) {
    run(message, origin)
    return
  }
  asking.value = { message, origin }
  if (origin === 'task') chatDraft.value = message
}

/** The tagged element goes as the object the screen gave, so the chat names it by the same ref with each message. */
function run(message: string, origin: MessageOrigin = 'person'): void {
  const tagged = chatElement.value
  void sendChatMessage(
    message,
    { app: props.app?.name ?? null, screen: props.screen, path: props.path, query: props.query, element: tagged === null ? null : toRaw(tagged.about), today: today(), setUp: setUpNow() },
    () => loadCatalogue(props.apps, props.kuna),
    origin,
  )
}

/** A button that names a task sends it as Kuna's message for the person, through the same yes as a typed one. While a message runs it goes once that ends. */
watch(
  chatRequest,
  (task) => {
    if (task === null) return
    takeChatRequest()
    sendTask(task)
  },
  { immediate: true },
)

/** The question stays in the prompt until it goes, so Cancel on the card loses nothing. */
function submit(): void {
  const message = chatDraft.value.trim()
  if (message === '' || chatStatus.value !== 'ready' || readingFiles.value || promptPdfsRefused.value) return
  if (allowed()) chatDraft.value = ''
  send(message)
}

/**
 * Stop and Send are one button, which turns to Send as soon as the stopped answer ends, before the browser acts on the
 * press. Cancelling the press keeps it from then submitting the prompt.
 */
function stop(press: Event): void {
  press.preventDefault()
  stopChatMessage()
}

function allowInChat(): void {
  const waiting = asking.value
  asking.value = null
  if (provider.value !== null) allowThisChat(provider.value.id)
  if (waiting === null) return
  if (chatDraft.value.trim() === waiting.message) chatDraft.value = ''
  run(waiting.message, waiting.origin)
}

function allowAlways(): void {
  if (provider.value !== null) allowAssist(provider.value.id, true)
  allowInChat()
}

function startOver(): void {
  asking.value = null
  void startChatWith({}, 'new-chat')
}

const picker = useTemplateRef<HTMLInputElement>('picker')
const camera = useTemplateRef<HTMLInputElement>('camera')

/** Takes what a picker gave and empties it, so the same file can be picked again. */
function picked(event: Event): void {
  const input = event.target as HTMLInputElement
  void attachFiles([...(input.files ?? [])])
  input.value = ''
}

/** How deep a drag is inside the panel, as each child it crosses fires its own enter and leave. */
const dragDepth = ref(0)
const holdsFiles = (event: DragEvent): boolean => event.dataTransfer?.types.includes('Files') === true

function dragEntered(event: DragEvent): void {
  if (holdsFiles(event) && !held.value) dragDepth.value += 1
}

function dragLeft(): void {
  dragDepth.value = Math.max(0, dragDepth.value - 1)
}

/** Only a drag of files is taken, so text dragged into the prompt still lands there. */
function draggedOver(event: DragEvent): void {
  if (holdsFiles(event)) event.preventDefault()
}

function dropped(event: DragEvent): void {
  if (!holdsFiles(event)) return
  event.preventDefault()
  const wasOver = dragDepth.value > 0
  dragDepth.value = 0
  if (wasOver) void attachFiles([...(event.dataTransfer?.files ?? [])])
}
</script>

<template>
  <section
    ref="panel"
    class="relative flex h-full min-h-0 flex-col"
    :aria-label="words.chat.panel"
    data-testid="chat-panel"
    @dragenter="dragEntered"
    @dragover="draggedOver"
    @dragleave="dragLeft"
    @drop="dropped"
  >
    <div
      v-if="dragDepth > 0"
      class="pointer-events-none absolute inset-2 z-control flex flex-col items-center justify-center gap-1 rounded-card border-2 border-dashed border-accented bg-default p-4 text-center"
      data-testid="chat-drop"
    >
      <UIcon name="i-lucide-paperclip" class="size-6 text-muted" aria-hidden="true" />
      <p class="type-label">{{ words.files.drop }}</p>
      <p class="type-caption">{{ words.files.dropKinds }}</p>
    </div>
    <header class="flex min-h-14 items-center gap-2 border-b border-default px-3 py-1.5">
      <AppMark v-if="app && !phone" :icon="app.homeCard.icon" :colour="app.colour" />
      <CutText as="p" class="min-w-0 flex-1 type-label" data-testid="chat-label">{{ app ? words.chat.inApp(app.name) : words.chat.inKuna }}</CutText>
      <UButton
        v-if="earlier.length > 0"
        icon="i-lucide-history"
        color="neutral"
        :variant="browsingEarlier ? 'soft' : 'ghost'"
        size="sm"
        :aria-label="words.chat.earlier"
        :title="words.chat.earlier"
        :aria-expanded="browsingEarlier"
        data-testid="chat-earlier-open"
        @click="toggleEarlier"
      />
      <UButton
        v-if="chatLines.length > 0"
        icon="i-lucide-square-pen"
        color="neutral"
        variant="ghost"
        size="sm"
        :aria-label="words.chat.newChat"
        :title="words.chat.newChat"
        data-testid="chat-new"
        @click="startOver"
      />
      <UButton icon="i-lucide-x" color="neutral" variant="ghost" size="sm" :aria-label="words.chat.close" :title="words.chat.close" data-testid="chat-close" @click="closeChat" />
    </header>

    <div class="min-h-0 flex-1 overflow-y-auto px-3 py-3" data-testid="chat-messages">
      <div class="mx-auto w-full max-w-2xl">
        <EarlierChats v-if="browsingEarlier" :sessions="earlier" :chat-now-kept="chatLines.length > 0" @pick="carryOn" />
        <div v-else-if="chatLines.length === 0" class="flex flex-col items-start gap-3">
          <p class="type-aside" data-testid="chat-empty">{{ emptyLine() }}</p>
          <div v-if="setUpOpeners.length > 0" class="flex flex-wrap gap-1.5">
            <UButton
              v-for="opener in setUpOpeners"
              :key="opener.label"
              :label="opener.label"
              color="neutral"
              variant="outline"
              size="sm"
              data-testid="chat-set-up"
              @click="send(opener.prompt, 'task')"
            />
          </div>
          <div v-else-if="quickActions.length > 0" class="flex flex-wrap gap-1.5">
            <UButton
              v-for="action in quickActions"
              :key="action.label"
              :label="action.label"
              color="neutral"
              variant="outline"
              size="sm"
              data-testid="chat-quick-action"
              @click="send(action.prompt)"
            />
          </div>
        </div>
        <UChatMessages
          v-else
          :messages="messages"
          :status="chatStatus"
          should-auto-scroll
          :user="{ side: 'right', variant: 'soft' }"
          :assistant="{ side: 'left', variant: 'naked' }"
          :spacing-offset="0"
          compact
        >
          <template #content="{ message }">
            <ChatLineView v-if="lineOf(message.id)" :line="lineOf(message.id)!" :streaming="chatStatus === 'streaming'" @retry="send" />
          </template>
        </UChatMessages>
      </div>
    </div>

    <!-- Above a keyboard or a toast, a question to send and the prompt scroll within the panel instead of running past its end. -->
    <div class="min-h-0 overflow-y-auto border-t border-default px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
      <div class="mx-auto flex w-full max-w-2xl flex-col gap-1.5">
        <GrantCard
          v-if="asking !== null && provider"
          :provider="provider"
          :title="words.consent.title(provider.name)"
          :lines="sendLines"
          :cautions="promptFileNotes"
          @allow="allowInChat"
          @always="allowAlways"
          @cancel="asking = null"
        />
        <div v-if="chatElement" class="flex min-w-0 items-center gap-1" data-testid="chat-tag">
          <RemovableChip icon="i-lucide-sparkles" :label="chatElement.label" :remove-label="words.chat.removeTag(chatElement.label)" data-testid="chat-tag-remove" @remove="removeChatElement" />
        </div>
        <UChatPrompt v-model="chatDraft" :placeholder="placeholder" :autofocus="!phone" :disabled="held" variant="subtle" :maxrows="6" class="chat-prompt" data-testid="chat-prompt" @submit="submit">
          <template #header>
            <PromptFiles :says-how-files-go="asking === null" />
          </template>
          <template #footer>
            <div class="flex items-center gap-1">
              <UButton
                icon="i-lucide-paperclip"
                color="neutral"
                variant="ghost"
                size="sm"
                :disabled="held"
                :aria-label="words.files.attach"
                :title="words.files.attach"
                data-testid="chat-attach"
                @click="picker?.click()"
              />
              <UButton
                v-if="phone"
                icon="i-lucide-camera"
                color="neutral"
                variant="ghost"
                size="sm"
                :disabled="held"
                :aria-label="words.files.takePhoto"
                :title="words.files.takePhoto"
                data-testid="chat-camera"
                @click="camera?.click()"
              />
              <input ref="picker" type="file" multiple :accept="ATTACHABLE" class="hidden" data-testid="chat-attach-input" @change="picked" />
              <input v-if="phone" ref="camera" type="file" accept="image/*" capture="environment" class="hidden" data-testid="chat-camera-input" @change="picked" />
            </div>
            <UChatPromptSubmit
              :status="chatStatus"
              :disabled="(chatDraft.trim() === '' && chatStatus === 'ready') || asking !== null || readingFiles"
              color="neutral"
              data-testid="chat-send"
              @stop="stop"
            />
          </template>
        </UChatPrompt>
        <p v-if="chatSpent" class="type-caption" data-testid="chat-spent">{{ words.chat.spent(chatSpent) }}</p>
      </div>
    </div>
  </section>
</template>
