import { typedAmount } from '../money/typedAmount'
import { fold } from './fold'

/** What a search box holds, read once: its words folded for comparison, and the amount they read as, if any. */
export interface SearchQuery {
  readonly words: string
  /** The amount in cents the text reads as without its sign, as a money field would read it, or null. */
  readonly cents: number | null
}

const SIGN = /^[-−+]\s*/

/** The query a search box's text makes, or null while it is blank, so a list shows every row. */
export function searchQuery(text: string): SearchQuery | null {
  const words = fold(text)
  if (words === '') return null
  return { words, cents: typedAmount(text.trim().replace(SIGN, '')) }
}

/**
 * Whether a record is found by a query: one of its words holds the text, or one of its amounts is the amount typed, whatever its
 * sign or currency. So 12,50 and 12.50 both find an entry of −12.50 in English and in Croatian, as a money field reads them.
 */
export function foundBy(query: SearchQuery | null, words: readonly string[], amounts: readonly number[]): boolean {
  if (query === null) return true
  const { cents } = query
  return (cents !== null && amounts.some((amount) => Math.abs(amount) === cents)) || fold(words.join(' ')).includes(query.words)
}
