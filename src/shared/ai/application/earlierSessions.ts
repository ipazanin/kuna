import type { SavedSession } from './savedChat'

/** The most characters of a first question the list shows. */
const MOST_CHARACTERS = 80

/** A chat session of this browser as the list of earlier chats shows it. */
export interface EarlierSession {
  readonly session: string
  /** What the person asked first, cut short when it is long. */
  readonly firstQuestion: string
  /** When the last line was written, in milliseconds, which the list groups by day. */
  readonly lastLine: number
}

function cutShort(question: string): string {
  const oneLine = question.replace(/\s+/g, ' ').trim()
  return oneLine.length <= MOST_CHARACTERS ? oneLine : `${oneLine.slice(0, MOST_CHARACTERS - 1).trimEnd()}…`
}

/** The kept sessions but the one on screen, newest first. A session where nobody asked anything has no question to show and stays out. */
export function earlierSessionsOf(sessions: readonly SavedSession[], onScreen: string): readonly EarlierSession[] {
  return sessions
    .filter(({ session }) => session !== onScreen)
    .flatMap(({ session, chat }) => {
      const firstQuestion = chat.lines.find((line) => line.role === 'user')
      if (firstQuestion === undefined) return []
      return [{ session, firstQuestion: cutShort(firstQuestion.text), lastLine: Math.max(...chat.lines.map((line) => line.at)) }]
    })
    .sort((earlier, later) => later.lastLine - earlier.lastLine)
}
