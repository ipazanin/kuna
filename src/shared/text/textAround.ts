/** The words of a sentence before and after one part of it, such as a name that shows as a link. */
export interface TextAround {
  readonly before: string
  readonly after: string
}

const MARK = '\u0000'

/** The words a sentence puts around the part it is given, so a screen can draw that part as a link between them in either language. */
export function textAround(sentence: (part: string) => string): TextAround {
  const said = sentence(MARK)
  const at = said.indexOf(MARK)
  return at < 0 ? { before: said, after: '' } : { before: said.slice(0, at), after: said.slice(at + MARK.length) }
}
