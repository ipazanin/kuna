import { vi } from 'vitest'

import type { Language } from '../../src/shared/text/language'

const LANGUAGE_MODULE = '../../src/shared/text/language'

/**
 * Pins the language on screen, with the tag dates, numbers and lists are written in, for every module loaded from here until
 * `unpinLanguage`. The mock returns at once, because a mock that awaits the real module lets modules loading beside it read English.
 */
export async function pinLanguage(language: Language): Promise<void> {
  vi.resetModules()
  const actual = await vi.importActual<typeof import('../../src/shared/text/language')>(LANGUAGE_MODULE)
  vi.doMock(LANGUAGE_MODULE, () => ({ ...actual, language, intlLocale: actual.INTL_LOCALES[language] }))
}

/** Modules loaded from here read the language on screen again. */
export function unpinLanguage(): void {
  vi.doUnmock(LANGUAGE_MODULE)
}
