import './shared/styles/app.css'

import { createApp } from 'vue'
import ui from '@nuxt/ui/vue-plugin'

import App from './shell/App.vue'
import { holdProviderInUse } from './shared/ai/presentation/aiProvider'
import { askSilentlyOnOpen, takeGoogleRedirect } from './shared/google/googleAuth'
import { moveBrowserSecrets } from './shared/secrets/infrastructure/browserSecrets'
import { autoSyncOn } from './shared/sync/infrastructure/autoSyncSwitch'
import { forgetChatWithGoogle } from './shell/assistant/forgetChatWithGoogle'
import { fakeWaitingUpdate, startServiceWorker } from './shell/pwa/appUpdate'
import { installApp, installedApps } from './shell/routing/appRegistry'
import { createAppRouter } from './shell/routing/router'
import { applyLanguage } from './shared/text/language'
import { applyInitialTheme } from './shared/theme/theme'

applyInitialTheme()
applyLanguage()
moveBrowserSecrets()
forgetChatWithGoogle()

async function start(): Promise<void> {
  // Each app loads apart from the entry chunk, and is installed before the router lists its screens.
  const [{ companyApp }, { loansApp }, { investmentsApp }, { assetsApp }, { spendingApp }] = await Promise.all([
    import('./apps/company/app'),
    import('./apps/loans/app'),
    import('./apps/investments/app'),
    import('./apps/assets/app'),
    import('./apps/spending/app'),
  ])
  await installApp(companyApp)
  await installApp(loansApp)
  await installApp(investmentsApp)
  await installApp(assetsApp)
  await installApp(spendingApp)
  // Inline, not hoisted into a constant, so a production build folds it away with the fake chat.
  if (import.meta.env.VITE_FAKE_WORKBOOK === 'true') {
    const { registerFakeKunaChat } = await import('./shell/assistant/infrastructure/fake/fakeKunaChat')
    registerFakeKunaChat()
  }
  holdProviderInUse()
  const googleReturn = takeGoogleRedirect()
  // A device that syncs as it opens fetches the page's one token first, so the sync on open needs no tap.
  const kept = installedApps().flatMap((app) => app.booksKeptIn() ?? [])
  if (googleReturn === null && navigator.onLine && autoSyncOn.value && kept.length > 0 && askSilentlyOnOpen(kept.includes('drive'))) {
    return
  }
  createApp(App, { googleReturn }).use(createAppRouter()).use(ui).mount('#app')
  // Inline, not hoisted into a constant, so a production build folds it away. Development and the fake build never cache the app.
  if (import.meta.env.PROD && import.meta.env.VITE_FAKE_WORKBOOK !== 'true') {
    startServiceWorker()
  } else {
    fakeWaitingUpdate()
  }
}

void start()
