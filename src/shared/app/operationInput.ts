import type { ChatAttachment } from '../ai/domain/chatAttachments'
import type { StrictSchema } from '../ai/domain/strictSchema'
import { StepRefused } from './proposedWrites'
import { words } from './words'
import { parseCivilDate } from '../calendar/civilDate'
import type { CivilDate } from '../calendar/civilDate'

export const TEXT: StrictSchema = { type: 'string' }
export const TEXT_OR_NULL: StrictSchema = { type: ['string', 'null'] }
export const NUMBER: StrictSchema = { type: 'number' }
export const NUMBER_OR_NULL: StrictSchema = { type: ['number', 'null'] }
/** A split part's amount as every split operation takes it, so the rest reads the same in each. */
export const PART_AMOUNT: StrictSchema = { type: ['number', 'null'], description: 'Above zero, or null for the one part that takes the rest.' }
export const FLAG_OR_NULL: StrictSchema = { type: ['string', 'null'], enum: ['yes', 'no', null], description: '"yes", "no", or null to leave it.' }

/** The flag a step's yes or no sets, or the one kept on null. */
export function flagOf(text: string | null, kept: boolean): boolean {
  return text === null ? kept : text === 'yes'
}

/** An operation's input: an object with every field required, where null leaves a field as it is. */
export function inputOf(properties: Readonly<Record<string, StrictSchema>>): StrictSchema {
  return { type: 'object', properties, required: Object.keys(properties), additionalProperties: false }
}

export function dayOf(text: string): CivilDate {
  const day = parseCivilDate(text)
  if (day === null) throw new StepRefused(words.stepRefusals.notADay(text))
  return day
}

/** The choice a step names, or null to keep the field, refused when it is not one of the list. */
export function choiceOf<T extends string>(choices: readonly T[], text: string | null, what: string): T | null {
  if (text === null) return null
  const choice = choices.find((candidate) => candidate === text)
  if (choice === undefined) throw new StepRefused(words.stepRefusals.notOneOf(what, choices.join(', ')))
  return choice
}

/** The record by its id, as the proposal has left the books so far. The refusal names no kind, as the model knows the ref it sent. */
export function found<R extends { readonly id: string }>(records: readonly R[], id: string): R {
  const record = records.find((candidate) => candidate.id === id)
  if (record === undefined) throw new StepRefused(words.stepRefusals.recordGone)
  return record
}

/**
 * Why an import that names an attached file gives no rows of it: the AI reads the file and copies its rows, whatever its format.
 * It instructs the model, so it stays in English in either language.
 */
export const COPY_THE_FILE = 'Read the file with read_attachment and copy every row into rows as written, with file naming it.'

/** Whether a step's field holds a file attached to the chat, as an `attachment` ref resolves to. */
export function isAttachment(value: unknown): value is ChatAttachment {
  return typeof value === 'object' && value !== null && 'kind' in value && 'bytes' in value && 'original' in value
}
