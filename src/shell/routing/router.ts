import { nextTick, readonly, ref } from 'vue'
import { createRouter, createWebHashHistory } from 'vue-router'
import type { RouteRecordRaw, Router } from 'vue-router'

import type { AppContribution } from '../../shared/app/appContribution'
import { nameScreen } from '../../shared/routing/browserTitle'
import { installedApps, ownsPath } from './appRegistry'
import { HOME_SCREEN, KUNA_SETTINGS_SCREEN, NET_WORTH_SCREEN } from './screens'

declare module 'vue-router' {
  interface RouteMeta {
    /** True for a screen drawn without the app's frame. */
    readonly bare: boolean
    readonly title?: string
    /** The screen's shorter name for the phone top bar, where it has one. */
    readonly topBarTitle?: string
    /** The name of the app that owns the screen. */
    readonly app?: string
    /** The route whose entry in the menu stays lit while this screen shows. */
    readonly under?: `/${string}`
  }
}

const loading = ref(false)

/** True while a screen's code is on its way. A short wait keeps a cached screen from flashing a placeholder. */
export const screenLoading = readonly(loading)

let showPlaceholder: ReturnType<typeof setTimeout> | undefined
const stopLoading = (): void => {
  clearTimeout(showPlaceholder)
  loading.value = false
}

/**
 * The app's router, made only once Google's answer to a redirect sign-in is out of the address,
 * since hash history reads the address as it is made. Hash history, because GitHub Pages serves
 * static files and cannot answer a deep path with index.html. A new screen opens at its top, so its
 * heading is never under the top bar. A filter or tab change keeps the place, and a link to a part of the screen, such as a month in a list, scrolls it to just
 * below the bars that stay at the top, through its `scroll-margin-top`. The first load is already at
 * the top, and a scroll there could land after a screen scrolled itself to a linked row.
 */
export function createAppRouter(): Router {
  const apps = installedApps()
  apps.forEach(refuseScreensOutside)
  const routes: RouteRecordRaw[] = [
    { path: HOME_SCREEN.path, component: HOME_SCREEN.component, meta: { bare: false } },
    ...apps.flatMap((app) =>
      app.screens.map((screen) => ({
        path: screen.path,
        component: screen.component,
        meta: { bare: screen.bare === true, title: screen.title, topBarTitle: screen.topBarTitle, app: app.name, under: screen.under },
      })),
    ),
    ...apps.flatMap((app) => (app.moved ?? []).filter((moved) => moved.tab === undefined).map((moved): RouteRecordRaw => ({ path: moved.path, redirect: (to) => moved.to(to.query) }))),
    ...[NET_WORTH_SCREEN, KUNA_SETTINGS_SCREEN].map((screen) => ({ path: screen.path, component: screen.component, meta: { bare: false, title: screen.title } })),
    // Written inline so the production build folds it to false and drops the gallery chunk entirely.
    // The fake build keeps it, because the visual check screenshots the gallery from that build.
    ...(import.meta.env.DEV || import.meta.env.VITE_FAKE_WORKBOOK === 'true'
      ? [{ path: '/gallery', component: () => import('../gallery/GalleryScreen.vue'), meta: { bare: false, title: 'Gallery' } }]
      : []),
    { path: '/:unknown(.*)*', redirect: '/' },
  ]

  const router = createRouter({
    history: createWebHashHistory(),
    routes,
    scrollBehavior: (to, from, savedPosition) => {
      if (savedPosition) {
        return savedPosition
      }
      if (to.hash !== '') {
        document.getElementById(decodeURIComponent(to.hash.slice(1)))?.scrollIntoView({ block: 'start' })
        return false
      }
      return to.path === from.path || from.matched.length === 0 ? false : { top: 0 }
    },
  })

  /**
   * Each screen names the browser tab, with its app's name after it. Moving to another screen puts
   * focus on its heading, so a screen reader announces where it landed. The first load and a filter
   * change keep focus where it is.
   */
  router.afterEach((to, from, failure) => {
    if (failure) {
      return
    }
    nameScreen(to.meta.bare || to.meta.title === undefined ? null : to.meta.title, to.meta.app ?? null)
    if (from.matched.length > 0 && to.path !== from.path) {
      void nextTick(() => document.querySelector<HTMLElement>('[data-testid="screen-title"]')?.focus({ preventScroll: true }))
    }
  })

  /** A moved tab of a screen that stays, such as an old Rules tab, opens where it went. A moved screen is a redirect record above. */
  const movedTabs = apps.flatMap((app) => (app.moved ?? []).filter((moved) => moved.tab !== undefined))
  router.beforeEach(
    (to) => movedTabs.find((moved) => moved.path === to.path && moved.tab === to.query.tab && (moved.carrying === undefined || to.query[moved.carrying] !== undefined))?.to(to.query) ?? true,
  )

  router.beforeEach((to, from) => {
    if (to.path !== from.path) {
      clearTimeout(showPlaceholder)
      showPlaceholder = setTimeout(() => {
        loading.value = true
      }, 120)
    }
  })
  router.afterEach(stopLoading)
  router.onError(stopLoading)
  return router
}

/** An app's routes stay under its id, so two apps never claim one address. */
function refuseScreensOutside(app: AppContribution): void {
  const outside = [...app.screens.map((screen) => screen.path), ...(app.moved ?? []).map((moved) => moved.path), app.startPath].find((path) => !ownsPath(app, path))
  if (outside !== undefined) {
    throw new Error(`The ${app.id} app's route ${outside} is not under /${app.id}.`)
  }
}
