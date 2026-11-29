import type { DraftColumn, FieldReader } from '../domain/recordDrafts'

export interface ChoiceItem {
  readonly value: string
  readonly label: string
}

/** One column of a tab editor: how its cell is typed, and how the field looks. */
export interface EditorColumn extends DraftColumn {
  readonly label: string
  /** A Tailwind width class for the field. */
  readonly width: string
  readonly choices?: readonly ChoiceItem[]
  /** Choices that follow the rest of the row. Null gives a free text field. */
  readonly choicesOf?: (fieldOf: FieldReader) => readonly ChoiceItem[] | null
  /** When set, the choice may stay blank, and this is what the blank choice says. */
  readonly blankLabel?: string
  readonly placeholderOf?: (fieldOf: FieldReader) => string
}
