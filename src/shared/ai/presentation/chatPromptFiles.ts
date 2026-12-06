import { computed, markRaw, shallowReactive } from 'vue'

import { attachedFile } from '../application/chatFiles'
import { modelOf } from '../application/assistSettings'
import { documentSizeOf, nextAttachmentId } from '../domain/chatAttachments'
import type { AttachmentRefusal, ChatAttachment } from '../domain/chatAttachments'
import { costOfDocument } from '../domain/modelUsage'
import type { ProviderPreset } from '../domain/providerPresets'
import { plural } from '../../text/translation'
import { anonymisingNow, costWords, providerInUse } from './aiProvider'
import { imagePartOf } from './imagePartOf'
import { words } from './words'

/** Why a file on the prompt cannot go: Kuna's own check, or a provider that reads no PDFs. */
export type FileRefusal = AttachmentRefusal | { readonly reason: 'no-pdf'; readonly provider: string }

/** A file on the prompt: being read on this device, waiting to go with the next message, or refused, with why. */
export type PromptFile =
  | { readonly key: string; readonly name: string; readonly state: 'reading' }
  | { readonly key: string; readonly name: string; readonly state: 'ready'; readonly attachment: ChatAttachment }
  | { readonly key: string; readonly name: string; readonly state: 'refused'; readonly refusal: FileRefusal }

/** The files on the prompt as Kuna read them, in the order they were attached. */
const promptFiles = shallowReactive<PromptFile[]>([])
/** Every file sent in this chat, held in memory only, which the model reads by its id and which goes with the chat. */
const attached: ChatAttachment[] = []
/** How many attachment ids this page handed out. A new chat goes on counting, so a read still under way from the last one cannot take a new file's place. */
let idsHandedOut = 0

export const filesSentInChat: readonly ChatAttachment[] = attached

/** Reads each file on this device and puts it on the prompt, or puts it there refused with why, so a person sees what did not take. */
export async function attachFiles(files: readonly File[]): Promise<void> {
  await Promise.all(
    files.map(async (file) => {
      const waiting = promptFiles.filter((shown) => shown.state !== 'refused').length
      const id = nextAttachmentId(idsHandedOut)
      idsHandedOut += 1
      const key = `file-${id}`
      promptFiles.push({ key, name: file.name, state: 'reading' })
      const read = await attachedFile(file, id, waiting, imagePartOf)
      const at = promptFiles.findIndex((shown) => shown.key === key)
      if (at === -1) return
      promptFiles[at] = 'reason' in read ? { key, name: file.name, state: 'refused', refusal: read } : { key, name: file.name, state: 'ready', attachment: markRaw(read) }
    }),
  )
}

export function removePromptFile(key: string): void {
  const at = promptFiles.findIndex((shown) => shown.key === key)
  if (at === -1) return
  promptFiles.splice(at, 1)
}

/** Empties the prompt and forgets the files the chat held for the model's reads, as a new chat begins. */
export function forgetPromptFiles(): void {
  promptFiles.splice(0)
  attached.splice(0)
}

function noPdfBy(preset: ProviderPreset | null): FileRefusal | null {
  return preset === null || preset.readsPdf ? null : { reason: 'no-pdf', provider: preset.name }
}

/** The files on the prompt as their chips show them. A PDF waits refused while the provider in use reads none, and is ready again once it does. */
export const chatPromptFiles = computed<readonly PromptFile[]>(() => {
  const noPdf = noPdfBy(providerInUse())
  return promptFiles.map((file) => (noPdf !== null && file.state === 'ready' && file.attachment.kind === 'pdf' ? { key: file.key, name: file.name, state: 'refused', refusal: noPdf } : file))
})

/** Whether a PDF on the prompt waits for a provider that reads it, which holds the message back. */
export const promptPdfsRefused = computed(() => chatPromptFiles.value.some((file) => file.state === 'refused' && file.refusal.reason === 'no-pdf'))

/**
 * How the files on the prompt go and to which AI company, as the prompt and the card before the first send both say it:
 * one warning for the files of cells, with what Anonymise leaves as written, and one naming how many photos and PDFs go
 * whole. None shows while no AI company is set up, as nothing can go.
 */
export const promptFileNotes = computed<readonly string[]>(() => {
  const company = providerInUse()?.name
  if (company === undefined) return []
  const ready = chatPromptFiles.value.flatMap((file) => (file.state === 'ready' ? [file.attachment.reading.kind] : []))
  const whole = ready.filter((kind) => kind === 'whole').length
  return [
    ...(ready.includes('cells') ? [anonymisingNow() ? words.files.goesAsCells(company) : words.files.goesAsCellsPlain(company)] : []),
    ...(whole === 0 ? [] : [plural(words.files.goWhole(whole, company), whole)]),
  ]
})

/** The files that go with a message leave the prompt, with any refused, and the chat holds them for the model's reads. */
export function sentFiles(): readonly ChatAttachment[] {
  const going = promptFiles.flatMap((file) => (file.state === 'ready' ? [file.attachment] : []))
  for (const file of promptFiles.filter((shown) => shown.state !== 'reading')) removePromptFile(file.key)
  attached.push(...going)
  return going
}

/**
 * What the files waiting on the prompt add, to read and to each later message while they stay in the chat, or null when
 * none goes to the model. It informs only. Each file is counted alone, as the chat's own prompt is not known before it goes.
 */
export const promptFilesCost = computed(() => {
  const sizes = chatPromptFiles.value.flatMap((file) => {
    const size = file.state === 'ready' ? documentSizeOf(file.attachment) : null
    return size === null ? [] : [size]
  })
  const preset = providerInUse()
  if (sizes.length === 0 || preset === null) return null
  const price = modelOf(preset.id).price
  if (price === null) return words.files.costUnknown
  const costs = sizes.map((size) => costOfDocument(size, price, 0))
  return words.files.cost(costWords(costs.reduce((sum, cost) => sum + cost.toRead, 0)), costWords(costs.reduce((sum, cost) => sum + cost.eachLaterRequest, 0)))
})
