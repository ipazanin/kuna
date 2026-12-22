/**
 * The first lines of a text, cut to at most that many lines and characters, or null when the whole text fits. Space at its end
 * does not count, so Show all always shows more than the cut.
 */
export function firstLinesOf(text: string, lines: number, characters: number): string | null {
  const shown = text.trimEnd()
  const shownLines = shown.split('\n')
  const shownCharacters = Array.from(shown)
  if (shownLines.length <= lines && shownCharacters.length <= characters) return null
  return Array.from(shownLines.slice(0, lines).join('\n')).slice(0, characters).join('')
}
