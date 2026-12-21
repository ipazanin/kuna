<script setup lang="ts">
import type { DeepReadonly } from 'vue'
import UButton from '@nuxt/ui/components/Button.vue'
import UChatShimmer from '@nuxt/ui/components/ChatShimmer.vue'
import UIcon from '@nuxt/ui/components/Icon.vue'

import { KUNA_ISSUES_ADDRESS } from '../application/catalogue'
import ChatMessageText from './ChatMessageText.vue'
import ProposalCard from './ProposalCard.vue'
import NoteLine from '../../ui/NoteLine.vue'
import SentRow from './SentRow.vue'
import { sendOffer, shownOnScreen, shownRefs } from './chatSession'
import { waysListed } from './chatLine'
import type { ChatLine } from './chatLine'
import { words } from './words'

/** One line of a chat: what it read, a message, what is coming back for it, the ways it lists, what it searched the web for and the pages it cites, the cards and links under it, or why nothing came. An answer shows with aliases back as what they stand for. */
defineProps<{
  line: DeepReadonly<ChatLine>
  /** True while a message is under way, which an empty line then waits for. */
  streaming: boolean
}>()

const emit = defineEmits<{ retry: [message: string] }>()
</script>

<template>
  <div v-if="line.sent.length > 0" class="mb-1 flex flex-col gap-0.5">
    <SentRow v-for="(sent, at) in line.sent" :key="at" :sent="sent" />
  </div>
  <p v-if="line.note" class="type-caption" data-testid="chat-note">{{ line.text }}</p>
  <UChatShimmer v-else-if="line.text === '' && line.failure === null && !line.stopped && streaming" :text="words.chat.thinking" class="type-body" data-testid="chat-thinking" />
  <template v-else-if="line.role === 'user'">
    <NoteLine v-if="line.byKuna" icon="i-lucide-sparkles" class="mb-0.5" data-testid="chat-question-by-kuna">{{ words.chat.sentByKuna }}</NoteLine>
    <ChatMessageText v-if="line.text !== ''" :text="shownOnScreen(line.text)" data-testid="chat-question" />
    <ul v-if="line.attachments.length > 0" class="mt-1 flex flex-wrap gap-x-3 gap-y-0.5" :aria-label="words.files.sentWith" data-testid="chat-question-files">
      <li v-for="(name, at) in line.attachments" :key="at" class="flex min-w-0 items-center gap-1 type-caption">
        <UIcon name="i-lucide-paperclip" class="size-3.5 shrink-0" aria-hidden="true" />
        <span class="wrap-anywhere">{{ name }}</span>
      </li>
    </ul>
  </template>
  <ChatMessageText v-else-if="line.text !== ''" :text="shownOnScreen(line.text)" :refs="shownRefs" data-testid="chat-answer" />
  <ChatMessageText v-if="line.ways.length > 0" :text="shownOnScreen(waysListed(line.ways))" :refs="shownRefs" class="mt-2" data-testid="chat-ways" />
  <NoteLine v-if="line.web.queries.length > 0" tone="muted" icon="i-lucide-search" class="mt-1.5" data-testid="chat-web-queries">{{ words.answer.searchedFor(line.web.queries) }}</NoteLine>
  <ul v-if="line.web.sources.length > 0" class="mt-1 flex flex-col gap-0.5" :aria-label="words.answer.webSources" data-testid="chat-web-sources">
    <li v-for="source in line.web.sources" :key="source.url" class="flex min-w-0 items-center gap-1 type-caption">
      <UIcon name="i-lucide-globe" class="size-3.5 shrink-0" aria-hidden="true" />
      <a :href="source.url" target="_blank" rel="noopener noreferrer" class="quiet-link wrap-anywhere">{{ source.title }}</a>
    </li>
  </ul>
  <NoteLine
    v-if="line.stopped"
    tone="muted"
    icon="i-lucide-circle-stop"
    :class="{ 'mt-1.5': line.text !== '' || line.ways.length > 0 || line.web.queries.length + line.web.sources.length > 0 }"
    data-testid="chat-stopped"
  >
    {{ words.answer.stopped }}
  </NoteLine>
  <NoteLine v-if="line.strayFigure" tone="warning" class="mt-1.5" data-testid="chat-stray">{{ words.answer.strayFigure }}</NoteLine>
  <ProposalCard v-for="proposal in line.proposals" :key="proposal.id" :proposal="proposal" />
  <div v-if="line.chips.length > 0" class="mt-2 flex flex-wrap gap-1.5">
    <template v-for="(chip, at) in line.chips" :key="at">
      <UButton v-if="chip.kind === 'screen'" :to="chip.to" :label="chip.label" trailing-icon="i-lucide-arrow-right" color="neutral" variant="outline" size="sm" data-testid="chat-chip" />
      <UButton
        v-else
        :to="KUNA_ISSUES_ADDRESS"
        target="_blank"
        rel="noopener"
        :label="words.chat.report"
        trailing-icon="i-lucide-external-link"
        color="neutral"
        variant="outline"
        size="sm"
        data-testid="chat-issues"
      />
    </template>
  </div>
  <div v-if="line.offers.length > 0" role="group" :aria-label="words.chat.replies" class="mt-2 flex flex-wrap gap-1.5" data-testid="chat-offers">
    <UButton
      v-for="offer in line.offers"
      :key="offer.kind === 'goOn' ? offer.kind : offer.name"
      :label="offer.kind === 'goOn' ? words.chat.goOnButton : shownOnScreen(offer.name)"
      :trailing-icon="offer.kind === 'goOn' ? 'i-lucide-arrow-right' : undefined"
      color="neutral"
      variant="outline"
      size="sm"
      :ui="{ label: 'whitespace-normal text-start' }"
      :disabled="streaming"
      :data-testid="offer.kind === 'goOn' ? 'chat-go-on' : 'chat-choice'"
      @click="sendOffer(offer)"
    />
  </div>
  <div v-if="line.failure" class="flex flex-col items-start gap-1.5">
    <NoteLine size="body" tone="error" data-testid="chat-failure">{{ line.failure }}</NoteLine>
    <UButton v-if="line.retry" :label="words.answer.tryAgain" color="neutral" variant="outline" size="sm" :disabled="streaming" data-testid="chat-retry" @click="emit('retry', line.retry)" />
  </div>
</template>
