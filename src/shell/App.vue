<script setup lang="ts">
import { computed, defineAsyncComponent, onBeforeUnmount, provide, ref, watch, watchEffect } from 'vue'
import { RouterView, useRoute, useRouter } from 'vue-router'
import UApp from '@nuxt/ui/components/App.vue'
import { en_gb, hr } from '@nuxt/ui/locale'

import { assistKeyKept } from '../shared/ai/presentation/aiProvider'
import { resumedBy } from '../shared/google/googleRedirect'
import type { RedirectReturn } from '../shared/google/googleRedirect'
import { DEFAULT_MONEY_FORMAT, setMoneyFormat } from '../shared/money/moneyFormat'
import { startRates } from '../shared/rates/application/pageRates'
import { words as storageWords } from '../shared/storage/presentation/words'
import NewerFileNotice from '../shared/storage/presentation/NewerFileNotice.vue'
import { language } from '../shared/text/language'
import { startPageSync } from '../shared/sync/presentation/pageSync'
import { appAt, firstRunAt, installedApps } from './routing/appRegistry'
import { screenLoading } from './routing/router'
import { useAppUpdate } from './pwa/appUpdate'
import { useBrowserExports } from './sync/browserExports'
import ExportsButton from './sync/ExportsButton.vue'
import { keepPageSynced } from './sync/keepPageSynced'
import TopBarSync from './sync/TopBarSync.vue'
import AppShell from './ui/AppShell.vue'
import { navigationOf } from './ui/navigation'
import QuickJump from './ui/QuickJump.vue'
import ScreenNavigation from './ui/ScreenNavigation.vue'
import { keepRoomForToasts } from './ui/toastRoom'
import { CHANGES_REFUSED } from '../shared/ui/changesRefused'
import ScreenSkeleton from '../shared/ui/ScreenSkeleton.vue'
import UpdatePrompt from './ui/UpdatePrompt.vue'
import { warnWhileSaving } from './ui/warnWhileSaving'
import { KUNA_CHAT } from './assistant/kunaChat'

const props = defineProps<{
  /** Google's answer to a redirect sign-in, taken from the address before the router started. */
  googleReturn: RedirectReturn | null
}>()

const router = useRouter()
const route = useRoute()

const appOnScreen = computed(() => appAt(installedApps(), route.path))

/**
 * The app whose pages show, which follows the address and is never stored, so a reload or a deep link is right by itself.
 * It starts from the address the router has yet to read, so a deep link opens its app without animating on load.
 */
const openApp = ref(appAt(installedApps(), router.resolve(router.options.history.location).path)?.id ?? null)
function followAddress(): void {
  openApp.value = appOnScreen.value?.id ?? null
}

watch(() => route.path, followAddress)

function togglePages(appId: string): void {
  openApp.value = openApp.value === appId ? null : appId
}

const navigation = computed(() => navigationOf(installedApps(), openApp.value, route.meta.under ?? null))
const quickJumpOpen = ref(false)

const { applyUpdate } = useAppUpdate()
const pageSync = startPageSync(installedApps())
const { files: exportedFiles, reminder: exportReminder } = useBrowserExports()
const exportsShown = computed(() => (exportedFiles.value.length === 0 ? null : { reminder: exportReminder.value }))
/** The sync or export control has nothing to show until some app has a file, so its place stays out of the shell too. */
const someFileChosen = computed(() => pageSync.groups.some((group) => group.store.state.choice !== null))
/** The app on screen has a file a newer Kuna saved, which this version reads and never writes. */
const newerFileOnScreen = computed(() => pageSync.groups.find((group) => group.app === appOnScreen.value?.id)?.store.savedByNewerApp() ?? false)
provide(
  CHANGES_REFUSED,
  computed(() =>
    newerFileOnScreen.value ? { title: storageWords.newerFile.title, description: storageWords.newerFile.description, reloadLabel: storageWords.newerFile.reload, reload: applyUpdate } : null,
  ),
)
// Each app resumes only the find or pick it asked Google for, and the page's sync resumes after them.
const stops = [
  ...installedApps().map((app) => app.start(router, resumedBy(props.googleReturn, app.id))),
  keepPageSynced(pageSync, props.googleReturn),
  warnWhileSaving(),
  keepRoomForToasts(),
  startRates(() => installedApps().map((app) => app.ratesDemand?.() ?? null)),
]
onBeforeUnmount(() => stops.forEach((stop) => stop()))

// The home formats each card in its own app's format, so outside the apps the page keeps the default.
watchEffect(() => setMoneyFormat(appOnScreen.value?.moneyFormat() ?? DEFAULT_MONEY_FORMAT))

const inFirstRun = computed(() => firstRunAt(installedApps(), route.path))
const bare = computed(() => route.meta.bare)
// Once the router has read the address, so a link into the first run keeps its step, and an address it redirects to the home leaves no app open.
void router.isReady().then(() => {
  followAddress()
  watch(
    [inFirstRun, () => route.path],
    ([app, path]) => {
      if (app !== null && path !== app.startPath) void router.replace(app.startPath)
    },
    { immediate: true },
  )
})

/** Toasts rise from the bottom, clear of the gesture bar in the installed app and of the docked chat, whose width the shell sets while it is docked. */
const toaster = { ui: { viewport: 'bottom-[max(1rem,env(safe-area-inset-bottom))] right-[calc(var(--chat-width,0px)+1rem)]' } }

/** The chat's code loads only once a person with a key opens it. */
const ChatPanel = defineAsyncComponent(() => import('../shared/ai/presentation/ChatPanel.vue'))
const screenName = computed(() => route.meta.title ?? null)

const uiLocale = language === 'hr' ? hr : en_gb
</script>

<template>
  <!-- A dialog locks the page without padding the body for its scrollbar, since the page keeps the scrollbar's gutter itself. -->
  <UApp :toaster="toaster" :locale="uiLocale" :scroll-body="false">
    <RouterView v-if="bare" />
    <AppShell
      v-else-if="inFirstRun === null"
      :app-on-screen="appOnScreen === null ? null : { icon: appOnScreen.homeCard.icon, colour: appOnScreen.colour }"
      :chat-available="assistKeyKept"
      :browser-exports="exportsShown"
      @drawer-closed="followAddress"
      @quick-jump="quickJumpOpen = true"
    >
      <NewerFileNotice v-if="newerFileOnScreen" class="mb-4" @reload="applyUpdate" />
      <RouterView v-slot="{ Component }">
        <ScreenSkeleton v-if="screenLoading || !Component" />
        <component :is="Component" v-else />
      </RouterView>
      <template #navigation="{ rail, chat, drawer }">
        <ScreenNavigation :navigation="navigation" :rail="rail" :chat="chat" :drawer="drawer" @toggle="togglePages" @open="openApp = $event" />
      </template>
      <template #chat>
        <ChatPanel :app="appOnScreen" :screen="screenName" :path="route.path" :query="route.query" :apps="installedApps()" :kuna="KUNA_CHAT" />
      </template>
      <template v-if="someFileChosen" #sync="{ compact, rail, exports }">
        <TopBarSync :compact="compact" :rail="rail" :exports="exports" />
      </template>
      <template #exports>
        <ExportsButton />
      </template>
    </AppShell>
    <QuickJump v-if="!bare && inFirstRun === null" v-model:open="quickJumpOpen" :navigation="navigation" :chat-available="assistKeyKept" />
    <UpdatePrompt />
  </UApp>
</template>
