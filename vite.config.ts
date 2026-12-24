import { createRequire } from 'node:module'
import { dirname } from 'node:path'

import { defineConfig, searchForWorkspaceRoot } from 'vite'
import vue from '@vitejs/plugin-vue'
import ui from '@nuxt/ui/vite'
import { devContentSecurityPolicy } from './scripts/devContentSecurityPolicy.ts'
import { devRealBooks } from './scripts/devRealBooks.ts'
import { offlineApp } from './scripts/pwa.ts'

// The row of a list that Enter picks or a pointer is over, on the accented surface, so it shows on a card and in a popover in both themes.
const highlightedRow = 'data-highlighted:not-data-disabled:before:bg-accented'

// A menu option's label and description are the whole choice a person reads, so a long one wraps instead of being cut.
const wholeOption = 'text-clip whitespace-normal break-words'

// Nuxt's 75% leaves a disabled control close to an enabled one, most of all in the dark theme. Half keeps an ink label at 3:1 on a card in both themes.
// A loading control is disabled too, but its spinner already says it is busy, so it keeps its full colour.
const pressableFade = {
  slots: { base: 'disabled:opacity-50 aria-disabled:opacity-50' },
  compoundVariants: [{ loading: true, class: { base: 'disabled:opacity-100 aria-disabled:opacity-100' } }],
}

// The folder the packages come from. A worktree under .claude/worktrees has none of its own and reads the main checkout's,
// which the dev server refuses to serve, fonts included, unless it is allowed.
const packagesFolder = dirname(dirname(dirname(createRequire(import.meta.url).resolve('@fontsource/inter/package.json'))))

// Project site: https://ipazanin.github.io/kuna/
// The leading and trailing slashes are both required, or every asset 404s once deployed.
export default defineConfig(({ command, isPreview }) => ({
  base: '/kuna/',
  server: {
    fs: { allow: [searchForWorkspaceRoot(process.cwd()), packagesFolder] },
    // The DZS refuses a page on localhost by CORS, so the dev server asks it for the house price index in the page's place.
    // A preview serves a production build, which asks the DZS itself.
    proxy: command === 'serve' && isPreview !== true ? { '/dzs': { target: 'https://web.dzs.hr', changeOrigin: true, rewrite: (path) => path.replace(/^\/dzs/, '') } } : {},
  },
  plugins: [
    vue(),
    ui({
      // Explicit imports instead of generated declaration files. Vite mode already turns off
      // Nuxt UI's font fetching, and the fonts are self-hosted through @fontsource.
      components: false,
      autoImport: false,
      // The theme is resolved by src/shared/theme before mount, which also honours ?theme=.
      colorMode: false,
      // Every i-lucide-* name in src is bundled from @iconify-json/lucide. Iconify would otherwise
      // fetch a missing icon from api.iconify.design, which the Content Security Policy blocks.
      icon: { clientBundle: { scan: { globInclude: ['src/**/*.{vue,ts}'] } } },
      theme: { colors: ['primary', 'info', 'success', 'warning', 'error'] },
      ui: {
        // The colours themselves come from src/shared/styles/tokens.css, which overrides these.
        colors: {
          primary: 'amber',
          neutral: 'slate',
        },
        modal: {
          slots: {
            // Clear of the close button at every width, so the `sm:` one outweighs Nuxt's own `sm:px-6`. On a phone, where a dialog is full screen, the footer clears the gesture bar.
            header: 'pe-16 sm:pe-16',
            footer: 'pb-[max(1rem,env(safe-area-inset-bottom))]',
          },
        },
        // Two actions with Croatian labels are wider than a toast on a phone, so the second one moves to its own line.
        toast: { slots: { actions: 'flex-wrap' } },
        select: { ...pressableFade, slots: { ...pressableFade.slots, item: highlightedRow, itemLabel: wholeOption, itemDescription: wholeOption } },
        selectMenu: { ...pressableFade, slots: { ...pressableFade.slots, item: highlightedRow, itemLabel: wholeOption, itemDescription: wholeOption } },
        // Nuxt fades a single menu's field through its `multiple: false` variant, so the half goes there. Its arrow and its tags fade by half too.
        inputMenu: {
          slots: {
            item: highlightedRow,
            itemLabel: wholeOption,
            itemDescription: wholeOption,
            trailing: 'disabled:opacity-50',
            tagsItem: 'data-disabled:opacity-50',
            tagsInput: 'disabled:opacity-50',
          },
          variants: { multiple: { false: { base: 'disabled:opacity-50' } } },
        },
        commandPalette: { slots: { itemLabel: wholeOption, itemDescription: wholeOption }, variants: { active: { false: { item: highlightedRow } } } },
        dropdownMenu: {
          slots: { itemLabel: wholeOption, itemDescription: wholeOption },
          variants: { active: { false: { item: 'data-highlighted:before:bg-accented data-[state=open]:before:bg-accented' } } },
        },
        button: pressableFade,
        // A field takes no `loading` that disables it, so a disabled one always fades by half, as a disabled select beside it does.
        input: { slots: { base: 'disabled:opacity-50' } },
        textarea: { slots: { base: 'disabled:opacity-50' } },
        // The steppers' wrappers hold UButtons that already fade by half, so the wrappers keep their colour rather than fading them twice.
        inputNumber: { slots: { base: 'disabled:opacity-50' }, variants: { disabled: { true: { increment: 'opacity-100', decrement: 'opacity-100' } } } },
        inputTags: { slots: { item: 'data-disabled:opacity-50', input: 'disabled:opacity-50' } },
        // Nuxt fades a disabled day field with `disabled:`, which its root, a div, never matches. The root marks itself data-disabled instead.
        // The root fades the day and its calendar button together, so neither fades a second time inside it.
        inputDate: {
          slots: { base: 'data-disabled:cursor-not-allowed data-disabled:opacity-50', segment: 'data-disabled:opacity-100', trailing: '*:disabled:opacity-100' },
        },
        // An unchecked box or radio draws its edge in a colour that passes 3:1, where Nuxt's border-strong does not.
        checkbox: { slots: { base: 'ring-control-edge' } },
        radioGroup: { slots: { base: 'ring-control-edge' } },
        switch: {
          // Nuxt's off track and thumb nearly vanish on a dark card, so an off switch draws its edge and thumb in a colour that passes 3:1.
          // The root fades the track with its label, so the track, a native button, keeps its colour inside it rather than fading twice.
          slots: { base: 'data-[state=unchecked]:border-control-edge disabled:opacity-100', thumb: 'data-[state=unchecked]:bg-control-edge' },
          // Nuxt marks a loading switch disabled as well. Half fades a disabled one as it fades a button.
          variants: { disabled: { true: { root: 'opacity-50' } } },
          compoundVariants: [
            // Nuxt only dims an amber track, which still reads as on. The thumb keeps showing the value, and the spinner says it is busy, so it keeps its full colour.
            { loading: true, class: { root: 'opacity-100', base: 'data-[state=checked]:bg-accented', icon: 'group-data-[state=checked]:text-muted' } },
          ],
        },
        table: {
          slots: {
            th: 'px-3 py-2.5 text-xs font-medium text-muted',
            // Grouped tables render an empty row under each expanded row. Without padding it collapses.
            td: 'px-3 py-2 text-sm text-default empty:p-0',
            tbody: '[&>tr]:transition-colors [&>tr]:hover:bg-elevated/60',
          },
        },
      },
    }),
    devContentSecurityPolicy(),
    devRealBooks(),
    offlineApp(),
  ],
}))
