import { BOOKING_DAYS_APART } from '../../money/lookAlikeBookings'
import type { TwinAnswer } from '../../money/lookAlikeBookings'
import { language } from '../../text/language'

const en = {
  likeCopied: (row: string) => `Looks like a row the AI copied: ${row}`,
  likeSynced: (row: string) => `Looks like a row the bank sync brought: ${row}`,
  likeFiled: (row: string) => `Looks like a row a file brought: ${row}`,
  likeKept: (row: string) => `Looks like a row Kuna has: ${row}`,
  twins: {
    title: 'Rows that look like ones Kuna has',
    intro: (days: number) =>
      `Each looks like a row Kuna has from another source, with the same amount and at most ${days} days apart. Until you pick Keep both or another choice, the file's row is not imported.`,
    syncIntro: (days: number) =>
      `Each looks like a row Kuna has from another source, with the same amount and at most ${days} days apart. Until you pick Keep both or another choice, the bank's row is not imported.`,
    choice: 'Which to keep',
    later: 'Decide later',
    both: 'Keep both',
    file: "Replace with the file's row",
    kept: 'Keep the row Kuna has',
    gone: 'The row it looked like is gone',
    keepIt: 'Keep it',
    leaveOut: 'Leave it out',
  },
}

const hr = {
  likeCopied: (row: string) => `Nalikuje retku koji je AI prepisao: ${row}`,
  likeSynced: (row: string) => `Nalikuje retku koji je donijela sinkronizacija s bankom: ${row}`,
  likeFiled: (row: string) => `Nalikuje retku koji je donijela datoteka: ${row}`,
  likeKept: (row: string) => `Nalikuje retku koji Kuna ima: ${row}`,
  twins: {
    title: 'Retci nalik onima koje Kuna ima',
    intro: (days: number) =>
      `Svaki nalikuje retku koji Kuna ima iz drugog izvora, s istim iznosom i najviše ${days} dana razlike. Dok ne odaberete Zadrži oba ili drugi izbor, redak iz datoteke se ne uvozi.`,
    syncIntro: (days: number) =>
      `Svaki nalikuje retku koji Kuna ima iz drugog izvora, s istim iznosom i najviše ${days} dana razlike. Dok ne odaberete Zadrži oba ili drugi izbor, redak iz banke se ne uvozi.`,
    choice: 'Što zadržati',
    later: 'Odluči poslije',
    both: 'Zadrži oba',
    file: 'Zamijeni retkom iz datoteke',
    kept: 'Zadrži redak koji Kuna ima',
    gone: 'Redak kojem je nalikovao više ne postoji',
    keepIt: 'Zadrži ga',
    leaveOut: 'Izostavi ga',
  },
}

const words = language === 'hr' ? hr : en

/** The caption under a row that names the row it looks like, given as its parts in the app's own format, by where that row came from, or `kept` where Kuna does not keep that. */
export function likeCaption(source: 'copied' | 'sync' | 'file' | 'kept', booked: readonly string[]): string {
  const row = booked.join(', ')
  switch (source) {
    case 'copied':
      return words.likeCopied(row)
    case 'sync':
      return words.likeSynced(row)
    case 'file':
      return words.likeFiled(row)
    case 'kept':
      return words.likeKept(row)
  }
}

/** What Kuna asks of rows that look like rows it has from another source, on Import, on the bank sync's card and on To review. */
export const twinWords = {
  title: words.twins.title,
  intro: { file: words.twins.intro(BOOKING_DAYS_APART), sync: words.twins.syncIntro(BOOKING_DAYS_APART) },
  choice: words.twins.choice,
  gone: words.twins.gone,
}

/** An answer, `later` while the person has not given one. */
export type TwinChoice = 'later' | TwinAnswer['keep']

/**
 * The choices for a row of a file: keep both, let the file's row take the other's place, or keep the row Kuna has. For a row of
 * the bank sync: keep both or keep the row Kuna has. For a row whose look-alike is gone: keep it, which books it, or leave it out.
 */
export const TWIN_CHOICES: Readonly<Record<'file' | 'sync' | 'gone', readonly { readonly value: TwinChoice; readonly label: string }[]>> = {
  file: [
    { value: 'later', label: words.twins.later },
    { value: 'both', label: words.twins.both },
    { value: 'file', label: words.twins.file },
    { value: 'kept', label: words.twins.kept },
  ],
  sync: [
    { value: 'later', label: words.twins.later },
    { value: 'both', label: words.twins.both },
    { value: 'kept', label: words.twins.kept },
  ],
  gone: [
    { value: 'later', label: words.twins.later },
    { value: 'both', label: words.twins.keepIt },
    { value: 'kept', label: words.twins.leaveOut },
  ],
}
