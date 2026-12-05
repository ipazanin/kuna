<script setup lang="ts">
import UIcon from '@nuxt/ui/components/Icon.vue'

import DrillLink from '../../../../../shared/ui/DrillLink.vue'
import { CATEGORIES_LINK } from '../../../sorting/presentation/sortingLinks'
import { words } from './words'

/** Names the category roles no category carries, and what the screen leaves out because of it. */
defineProps<{
  missing: readonly { readonly role: string; readonly leftOut: string }[]
}>()
</script>

<template>
  <div v-if="missing.length > 0" class="flex items-start gap-2 type-body leading-5" data-testid="missing-roles">
    <UIcon name="i-lucide-tag" class="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
    <div class="flex flex-col gap-1">
      <p v-for="entry in missing" :key="entry.role">
        {{ words.missingRoles.before }}<span class="identifier">{{ entry.role }}</span
        >{{ words.missingRoles.after(entry.leftOut) }}
      </p>
      <DrillLink kind="record" :to="CATEGORIES_LINK" class="self-start text-highlighted">{{ words.missingRoles.addRoles }}</DrillLink>
    </div>
  </div>
</template>
