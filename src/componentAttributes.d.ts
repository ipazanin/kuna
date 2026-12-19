/**
 * The attributes a component or element takes without declaring them. Every other attribute on a component is a prop it
 * declares, which `checkUnknownProps` in tsconfig.app.json enforces.
 */
declare module 'vue' {
  interface ComponentCustomProps {
    [dataAttribute: `data-${string}` | `data${Capitalize<string>}`]: unknown
    [ariaAttribute: `aria-${string}`]: unknown
    id?: unknown
    role?: unknown
    title?: unknown
    /** Nuxt UI's inputs and buttons pass these to their inner element without declaring them. */
    inputmode?: unknown
    autocapitalize?: unknown
    spellcheck?: unknown
    enterkeyhint?: unknown
    capture?: unknown
    tabindex?: unknown
  }
}

declare module '@vue/runtime-dom' {
  interface HTMLAttributes {
    [dataAttribute: `data-${string}`]: unknown
  }
}

export {}
