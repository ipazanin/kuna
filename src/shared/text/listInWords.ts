import { INTL_LOCALES, intlLocale, type Language } from './language'

const LISTS = new Map<string, Intl.ListFormat>()

/**
 * "a, b and c", or "a, b i c" in Croatian, and with `or` "a, b or c", or "a, b ili c". It joins in the language on screen,
 * unless it is given the one language a text is always in, such as the English instructions to the model.
 */
export function listInWords(parts: readonly string[], joined: 'and' | 'or' = 'and', inLanguage?: Language): string {
  const locale = inLanguage === undefined ? intlLocale : INTL_LOCALES[inLanguage]
  const key = `${locale} ${joined}`
  const list = LISTS.get(key) ?? new Intl.ListFormat(locale, { type: joined === 'and' ? 'conjunction' : 'disjunction' })
  LISTS.set(key, list)
  return list.format(parts)
}
