import { computed, readonly, ref, shallowRef, toValue } from 'vue'
import type { ComputedRef, MaybeRefOrGetter } from 'vue'

import type { ChatElementAbout } from '../domain/chatElement'
import { deviceChoice } from '../../device/deviceChoice'

/** What a screen says about an element a person can ask the chat about, such as a figure, a row or a receipt. */
export interface AskedElement {
  /** Tells this element apart on the screen, so only it takes the highlight. */
  readonly key: string
  /**
   * Its short name, such as "Cash on hand" or "Gross II, Alex Example, Sep 2026", on the chip and, for a report's figure, in
   * the prompt. Never an amount or a payee. A build-up's label may name an employee, since it stays on this device and the model gets only a ref.
   */
  readonly label: string
  readonly about: ChatElementAbout
}

/** The chat's smallest docked width in px. With less room beside the page the chat takes the page's place. */
export const CHAT_MIN_WIDTH = 384
/** The width the chat opens at until a person drags it, and the one a reset gives back. */
export const CHAT_DEFAULT_WIDTH = CHAT_MIN_WIDTH
/** Where the chat's own column stops growing, so a wider chat would only add margins. */
export const CHAT_MAX_WIDTH = 704

function withinLimits(px: number): number {
  return Math.min(CHAT_MAX_WIDTH, Math.max(CHAT_MIN_WIDTH, Math.round(px)))
}

const keptWidth = deviceChoice('kuna.chat-width', CHAT_DEFAULT_WIDTH, {
  read: (stored) => (Number.isFinite(Number(stored)) ? withinLimits(Number(stored)) : null),
  write: (px) => String(px),
})

/** The query that opens the chat on the page it names, as the shell reads it. */
export const CHAT_QUERY = 'chat'

const open = ref(false)
const openings = ref(0)
const width = ref(keptWidth.read())
const element = shallowRef<AskedElement | null>(null)
const request = shallowRef<string | null>(null)
/** Whether the closed chat's conversation waits for the next opening, as one left by following a link from the chat does. */
let conversationWaits = false

/** Whether the panel shows. The shell's layout follows this, and the address in the pane. */
export const chatOpen = readonly(open)
/** How often a closed chat opened in this visit. Each opening is a new, empty session, which the chat begins once it shows. */
export const chatOpenings = readonly(openings)
/** The element the chat is about, or null. */
export const chatElement = readonly(element)

/** What a button that names a task asked the chat to do, which the panel sends once it shows. Null once taken. */
export const chatRequest = readonly(request)

/** Takes the request a button left, so it goes once. */
export function takeChatRequest(): string | null {
  const taken = request.value
  request.value = null
  return taken
}

/** The chat's width in px as a person last set it on this device. A window too narrow for it draws less and keeps this. */
export const chatWidth = readonly(width)

/** Sets the chat's width within its limits and keeps it on this device. The default forgets the choice. */
export function resizeChat(px: number): void {
  const asked = withinLimits(px)
  keptWidth.remember(asked)
  width.value = asked
}

/** The width the chat is drawn at when `room` px are left beside the page: the asked width, or less to fit. Null when not even the smallest fits. */
export function chatWidthIn(asked: number, room: number): number | null {
  return room < CHAT_MIN_WIDTH ? null : Math.min(asked, room)
}

/**
 * The one way the chat opens. A closed chat opens on a new, empty session, about `about` or about nothing. An open chat,
 * and one closed by following a link from it, keeps its conversation, and `about` takes the place of its element.
 */
function opened(about: AskedElement | null): void {
  if (open.value || conversationWaits) {
    if (about !== null) element.value = about
    conversationWaits = false
    open.value = true
    return
  }
  openings.value += 1
  element.value = about
  open.value = true
}

export function openChat(): void {
  opened(null)
}

/** Opens the chat about `about`, in place of any element before. */
export function openChatAbout(about: AskedElement): void {
  opened(about)
}

/** Opens the chat and leaves `task` for it to send by itself, as a button that names a task does. */
export function askChat(task: string): void {
  request.value = task
  opened(null)
}

/**
 * Shows the chat again as it was left, for the browser's Back and Forward, which return to a conversation rather than
 * open one. An address with the chat in it that a new load lands on finds no conversation in memory, so it shows an empty one.
 */
export function returnToChat(): void {
  open.value = true
}

/** Closes the chat, so the next opening begins a new session. */
export function closeChat(): void {
  conversationWaits = false
  open.value = false
}

/** Closes the chat for a link a person followed from it. The conversation waits, so the next opening returns to it. */
export function closeChatForLink(): void {
  conversationWaits = true
  open.value = false
}

export function removeChatElement(): void {
  element.value = null
}

/** How the highlight draws on the element: a card keeps its surface and turns its border accent, and a borderless row, such as a list or table row, takes a bar on its leading edge. */
export type ChatElementShape = 'card' | 'row'

/**
 * For an element a person can ask the chat about. `ask` opens the chat about it, in place of any element before. The
 * element binds `marked` with `v-bind`, so it takes the highlight while the open chat is about it. The looks are in `app.css`.
 * While `asked` is null, as for a row with nothing to ask about, `ask` does nothing and `marked` stays empty. A button that
 * names a task, such as Suggest categories, gives its `task`, which the chat sends by itself. Without one the chat waits for the person.
 */
export function useChatElement(
  asked: MaybeRefOrGetter<AskedElement | null>,
  shape: ChatElementShape,
  task: string | null = null,
): { readonly ask: () => void; readonly marked: ComputedRef<{ readonly 'data-chat-tagged'?: ChatElementShape }> } {
  return {
    ask: () => {
      const about = toValue(asked)
      if (about === null) return
      request.value = task
      opened(about)
    },
    marked: computed(() => {
      const about = toValue(asked)
      return open.value && about !== null && element.value?.key === about.key ? { 'data-chat-tagged': shape } : {}
    }),
  }
}
