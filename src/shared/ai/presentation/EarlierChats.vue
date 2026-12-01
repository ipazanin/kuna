<script setup lang="ts">
/** The chats this browser keeps besides the one on screen, newest first under the day each was last written, each led by its first question. */
import { computed } from 'vue'

import { localDayAt, today } from '../../calendar/civilDate'
import { recentDayLabel } from '../../calendar/dayLabel'
import AppCard from '../../ui/AppCard.vue'
import ListRow from '../../ui/ListRow.vue'
import type { EarlierSession } from '../application/earlierSessions'
import { words } from './words'

const props = defineProps<{
  sessions: readonly EarlierSession[]
  /** Whether the chat behind the list has lines, which the browser keeps beside these. */
  chatNowKept: boolean
}>()
const emit = defineEmits<{ pick: [session: string] }>()

const days = computed(() => {
  const now = today()
  const groups: { readonly label: string; readonly sessions: EarlierSession[] }[] = []
  for (const earlier of props.sessions) {
    const label = recentDayLabel(localDayAt(earlier.lastLine), now)
    const group = groups.at(-1)
    if (group?.label === label) group.sessions.push(earlier)
    else groups.push({ label, sessions: [earlier] })
  }
  return groups
})
</script>

<template>
  <div class="flex flex-col gap-3" data-testid="chat-earlier">
    <div class="flex flex-col gap-1">
      <h2 class="type-label">{{ words.chat.earlier }}</h2>
      <p class="type-aside">{{ words.chat.earlierNote(chatNowKept) }}</p>
    </div>
    <section v-for="day in days" :key="day.label" class="flex flex-col gap-1">
      <h3 class="type-caption">{{ day.label }}</h3>
      <AppCard as="ul" class="row-list divide-y divide-default overflow-hidden">
        <li v-for="earlier in day.sessions" :key="earlier.session">
          <ListRow as="button" :title="earlier.firstQuestion" data-testid="chat-earlier-pick" @click="emit('pick', earlier.session)" />
        </li>
      </AppCard>
    </section>
  </div>
</template>
