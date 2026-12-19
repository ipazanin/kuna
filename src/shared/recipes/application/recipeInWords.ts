import type { SavedRecipe } from '../domain/savedRecipe'
import { draftOfRecipe } from '../domain/tableRecipeDraft'
import type { DraftKind, TableRecipeDraft, TableRecipeFields } from '../domain/tableRecipeDraft'
import { dayExample } from '../domain/dayExample'
import { language } from '../../text/language'
import type { Translation } from '../../text/translation'

/** How a chat card and a recipe's page say a saved recipe, a line per field it reads and per kind of row. */
export const en = {
  marks: { comma: 'decimal comma', point: 'decimal point' },
  readsFrom: (field: string, column: string) => `${field} from ${column}`,
  dayFrom: (column: string, format: string) => `Day from ${column}, as ${format}`,
  everyRow: (kind: string) => `${kind}: every row`,
  whenFilled: (kind: string, column: string) => `${kind}: where ${column} is filled`,
  whenIs: (kind: string, column: string, values: string) => `${kind}: where ${column} is ${values}`,
  or: ' or ',
  notEditable: 'Read as Kuna keeps it',
}

export const hr: Translation<typeof en> = {
  marks: { comma: 'decimalni zarez', point: 'decimalna točka' },
  readsFrom: (field, column) => `${field} iz stupca ${column}`,
  dayFrom: (column, format) => `Dan iz stupca ${column}, kao ${format}`,
  everyRow: (kind) => `${kind}: svaki redak`,
  whenFilled: (kind, column) => `${kind}: gdje je ${column} popunjen`,
  whenIs: (kind, column, values) => `${kind}: gdje je ${column} ${values}`,
  or: ' ili ',
  notEditable: 'Čita se kako ga Kuna čuva',
}

const words = language === 'hr' ? hr : en

/** What an app calls the fields it reads from a recipe's rows and its kinds of row, by their keys. */
export interface RecipeNames {
  readonly fields: Readonly<Record<string, string>>
  readonly kinds: Readonly<Record<string, string>>
}

function kindLine({ kind, test }: DraftKind, names: RecipeNames): string {
  const name = names.kinds[kind] ?? kind
  if (test === null) return words.everyRow(name)
  return 'filled' in test ? words.whenFilled(name, test.column) : words.whenIs(name, test.column, test.is.join(words.or))
}

/** A draft in plain words, a line per field it reads and per kind of row, in the order they are tried. */
function draftLines(draft: TableRecipeDraft, fields: TableRecipeFields, names: RecipeNames): readonly string[] {
  const fieldName = (field: string): string => names.fields[field] ?? field
  const amount =
    'column' in draft.amount
      ? [words.readsFrom(fieldName(fields.amount), draft.amount.column)]
      : [words.readsFrom(fieldName(fields.debit), draft.amount.debit), words.readsFrom(fieldName(fields.credit), draft.amount.credit)]
  const optional = fields.optional.flatMap(({ field }) => {
    const column = draft.columns[field]
    return column === undefined ? [] : [words.readsFrom(fieldName(field), column)]
  })
  return [
    words.dayFrom(draft.date.column, dayExample(draft.date.format)),
    ...amount.map((line) => `${line}, ${words.marks[draft.mark]}`),
    ...optional,
    ...draft.kinds.map((kind) => kindLine(kind, names)),
  ]
}

/** A saved recipe in plain words, a line per field it reads and per kind of row, or the one note that it reads as Kuna keeps it where no draft holds it. */
export function recipeLines(saved: SavedRecipe, fields: TableRecipeFields, names: RecipeNames): readonly string[] {
  const draft = draftOfRecipe(saved.recipe, fields)
  return draft === null ? [words.notEditable] : draftLines(draft, fields, names)
}

/** A saved recipe in plain words on one line, as a chat card shows it. */
export function recipeInWords(saved: SavedRecipe, fields: TableRecipeFields, names: RecipeNames): string {
  return recipeLines(saved, fields, names).join(' · ')
}
