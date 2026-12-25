<script setup lang="ts">
import { onMounted, ref, useId, useTemplateRef, watch } from 'vue'
import { useRoute } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'

import { rememberCollapse, storedCollapse } from './cardCollapse'
import InfoPopover from './InfoPopover.vue'

/**
 * The raised card every screen is built from. With a title it has a header, and with a collapse id
 * the header gets a toggle that hides the body. A header slot alone, such as a list's filters, gets the header without a title.
 * Without either it is the bare surface, for tiles. The body starts one gap under the header, so what it holds adds no top padding of its own.
 * The header's actions sit beside the title from 640 px while the title keeps 12rem, and on a phone on a full row of their own under it, which a search field there fills.
 */
const props = withDefaults(
  defineProps<{
    title?: string | undefined
    subtitle?: string | undefined
    /** What the card's figure means, behind an info button in the header. */
    definition?: string | undefined
    as?: string
    heading?: 'h1' | 'h2' | 'h3'
    /** Makes the card collapsible and names it for this device's memory, as screen and card, such as "invoicing.months". */
    collapseId?: string
    /** The one line a collapsed card shows under its title, such as the row count or the total. */
    summary?: string | undefined
    startCollapsed?: boolean
    /** True while the address points into the card, such as a deep link to one of its rows. Each such visit opens it, and that is not remembered. */
    reveal?: boolean
  }>(),
  { as: 'section', heading: 'h2', startCollapsed: false, reveal: false },
)

const titleId = useId()
const bodyId = useId()

const collapsed = ref(props.collapseId !== undefined && !props.reveal && (storedCollapse(props.collapseId) ?? props.startCollapsed))

const route = useRoute()
watch([() => props.reveal, () => route.fullPath], ([revealed]) => {
  if (revealed) collapsed.value = false
})

/**
 * A card that first renders once its data has loaded comes after the router's scroll, so a deep link
 * into it scrolls to its target itself. Web fonts that swap in later move every card, so it scrolls
 * once they have loaded.
 */
const root = useTemplateRef<HTMLElement>('root')
onMounted(async () => {
  const target = props.reveal && route.hash !== '' ? document.getElementById(route.hash.slice(1)) : null
  if (target === null || root.value?.contains(target) !== true) return
  await document.fonts.ready
  target.scrollIntoView({ block: 'start' })
})

function toggle(): void {
  collapsed.value = !collapsed.value
  if (props.collapseId !== undefined) rememberCollapse(props.collapseId, collapsed.value)
}
</script>

<template>
  <component
    :is="as"
    ref="root"
    class="flex min-w-0 flex-col rounded-card border border-default bg-raised shadow-raised"
    :class="{ 'h-fit': collapsed }"
    :aria-labelledby="title === undefined ? undefined : titleId"
    data-app-card
    :data-card="collapseId"
    :data-collapsed="collapseId === undefined ? undefined : String(collapsed)"
  >
    <template v-if="title !== undefined || $slots.header">
      <header class="flex flex-col gap-3 px-4 pt-4 sm:px-5" :class="{ 'pb-4': collapsed || !$slots.default }">
        <div v-if="title !== undefined" class="flex items-start gap-3">
          <div class="flex min-w-0 flex-1 flex-wrap items-start justify-between gap-3">
            <div class="min-w-0 flex-1 basis-full sm:basis-48">
              <component :is="heading" :id="titleId" class="flex items-center gap-2 type-card-title">
                <slot name="title">{{ title }}</slot>
              </component>
              <p v-if="collapsed" class="mt-0.5 type-caption" data-testid="card-summary">{{ summary ?? subtitle }}</p>
              <p v-else-if="subtitle !== undefined || $slots.subtitle" class="mt-0.5 type-caption">
                <slot name="subtitle">{{ subtitle }}</slot>
              </p>
            </div>
            <div v-if="$slots.actions && !collapsed" class="flex shrink-0 flex-wrap items-center gap-2 max-sm:w-full" data-testid="card-actions">
              <slot name="actions" />
            </div>
          </div>
          <div v-if="definition !== undefined || collapseId !== undefined" class="-my-1 -me-1.5 flex shrink-0 items-center">
            <InfoPopover v-if="definition !== undefined" :subject="title" :definition="definition" />
            <UButton
              v-if="collapseId !== undefined"
              icon="i-lucide-chevron-down"
              color="neutral"
              variant="ghost"
              class="card-toggle text-muted"
              :class="{ turned: !collapsed }"
              :aria-label="title"
              :aria-expanded="!collapsed"
              :aria-controls="bodyId"
              data-testid="card-toggle"
              @click="toggle"
            />
          </div>
        </div>
        <div v-if="$slots.header && !collapsed">
          <slot name="header" />
        </div>
      </header>
      <div v-if="$slots.default" v-show="!collapsed" :id="bodyId" class="flex min-w-0 grow flex-col pt-3" data-card-body>
        <slot />
      </div>
    </template>
    <slot v-else />
  </component>
</template>

<style scoped>
/* A 44 px target that reaches into the header's padding, so the header keeps the height of its title. */
.card-toggle {
  width: 2.75rem;
  height: 2.75rem;
  margin: -0.625rem -0.25rem -0.625rem 0;
  justify-content: center;
}

.card-toggle :deep(svg) {
  transition: transform 160ms ease;
}

.card-toggle.turned :deep(svg) {
  transform: rotate(180deg);
}

@media (prefers-reduced-motion: reduce) {
  .card-toggle :deep(svg) {
    transition: none;
  }
}
</style>
