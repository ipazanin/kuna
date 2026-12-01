import { reactive } from 'vue'

import { PROVIDER_PRESETS, modelChoice, presetOf } from '../domain/providerPresets'
import type { ModelChoice, ProviderId } from '../domain/providerPresets'
import { deviceText, keptKeys, onChoiceKeptElsewhere } from '../../device/deviceChoice'

/**
 * This device's choices for the assistant, each under its own key: the yes for each AI company to read and send in every app
 * without asking, the provider in use, the model of each provider, the one AI company Anonymise was switched off for, and
 * each AI company web search was switched off for.
 * Every screen reads these choices here and keeps no copy, and a change in another tab arrives here. Absent or denied
 * storage means off and the defaults, and a choice made while storage is denied holds for the visit.
 */
const ALLOWED_PREFIX = 'kuna.assist-allowed.'
/** Where each app kept its own yes, which the one yes per AI company replaced. */
const RETIRED_APP_PREFIX = 'kuna.assist.'
/** Where each task kept its own employee switch, which the one Anonymise switch replaced. */
const RETIRED_TASK_PREFIX = 'kuna.assist-task.'
const PROVIDER_KEY = 'kuna.assist-provider'
const MODEL_PREFIX = 'kuna.assist-model.'
const ANONYMISE_KEY = 'kuna.assist-anonymise'
const WEB_SEARCH_PREFIX = 'kuna.assist-web.'
const ASSIST_KEYS = /^kuna\.assist[.-]/

/** What this visit read or chose, by storage key, so a switch shows its new state at once. */
const choices = reactive<Record<string, string | null>>({})

onChoiceKeptElsewhere((key, kept) => {
  if (key === null) {
    for (const known of Object.keys(choices)) delete choices[known]
  } else if (ASSIST_KEYS.test(key)) {
    choices[key] = kept
  }
})

function choice(key: string): string | null {
  if (!Object.hasOwn(choices, key)) {
    choices[key] = deviceText(key).read()
  }
  return choices[key] ?? null
}

/** Where storage is denied the choice still holds for this visit. */
function choose(key: string, value: string | null): void {
  deviceText(key).remember(value)
  choices[key] = value
}

/** Whether the chat reads and sends to the AI company in every app without asking. Off until switched on, and while off Kuna asks once a chat. */
export function assistAllowed(provider: ProviderId): boolean {
  return choice(`${ALLOWED_PREFIX}${provider}`) === 'on'
}

/** Carries any app's own yes from before over to the AI company in use as the yes for that company, and forgets every app's own switch, so nobody is asked again. */
export function carryOverAppYes(provider: ProviderId): void {
  const retired = keptKeys(RETIRED_APP_PREFIX)
  if (retired.some((key) => deviceText(key).read() === 'on')) choose(`${ALLOWED_PREFIX}${provider}`, 'on')
  retired.forEach((key) => choose(key, null))
}

/** Switches the yes for the AI company on or off, and off forgets the choice. */
export function allowAssist(provider: ProviderId, on: boolean): void {
  choose(`${ALLOWED_PREFIX}${provider}`, on ? 'on' : null)
}

/**
 * Whether Anonymise is on for the AI company: rows about employees and their pay stay on this device, and known people
 * go under an alias. On for every company but the one it was switched off for, whatever storage does.
 */
export function anonymiseOn(provider: ProviderId): boolean {
  return choice(ANONYMISE_KEY) !== provider
}

/** Switches Anonymise for the AI company. Off names the company it holds for, and on forgets the choice. */
export function switchAnonymise(provider: ProviderId, on: boolean): void {
  choose(ANONYMISE_KEY, on ? null : provider)
}

/** Whether the chat may search the web through the AI company. On until switched off for that company. */
export function webSearchOn(provider: ProviderId): boolean {
  return choice(`${WEB_SEARCH_PREFIX}${provider}`) !== 'off'
}

/** Switches web search for the AI company, and on forgets the choice. */
export function switchWebSearch(provider: ProviderId, on: boolean): void {
  choose(`${WEB_SEARCH_PREFIX}${provider}`, on ? null : 'off')
}

/** The provider picked on this device, or null while none was picked. */
export function pickedProvider(): ProviderId | null {
  const picked = choice(PROVIDER_KEY)
  return PROVIDER_PRESETS.find((preset) => preset.id === picked)?.id ?? null
}

/** Stores the provider already in use as the pick, which moves nothing and takes no yes back. A pick already stored stays, also one another tab has only just made. */
export function pinProvider(id: ProviderId): void {
  if (pickedProvider() === null && deviceText(PROVIDER_KEY).read() === null) choose(PROVIDER_KEY, id)
}

/**
 * Picks the provider. Anonymise was switched off for one company, so a real change turns it back on. Says whether it did.
 * Each company keeps its own yes.
 */
export function pickProvider(id: ProviderId): boolean {
  const changed = pickedProvider() !== id
  choose(PROVIDER_KEY, id)
  const wasOff = choice(ANONYMISE_KEY) !== null
  if (changed && wasOff) choose(ANONYMISE_KEY, null)
  return changed && wasOff
}

/** The model this device runs on the provider, its default unless another was picked or typed. */
export function modelOf(id: ProviderId): ModelChoice {
  return modelChoice(presetOf(id), choice(`${MODEL_PREFIX}${id}`))
}

/** Picks a model of the provider by its id, listed or typed by hand. Its default and an empty field forget the choice. */
export function pickModel(id: ProviderId, model: string): void {
  const typed = model.trim()
  choose(`${MODEL_PREFIX}${id}`, typed === '' || typed === presetOf(id).defaultModel ? null : typed)
}

/** Forgets every choice of the assistant on this device, as one that never made any. */
export function forgetAssistChoices(): void {
  knownNames()
    .filter((key) => ASSIST_KEYS.test(key))
    .forEach((key) => choose(key, null))
}

function knownNames(): readonly string[] {
  return [...new Set([...keptKeys('kuna.assist'), ...Object.keys(choices)])]
}

/** Clears the employee switch each task once kept, which nothing reads any more. */
function forgetRetiredTaskSwitches(): void {
  keptKeys(RETIRED_TASK_PREFIX).forEach((key) => choose(key, null))
}

forgetRetiredTaskSwitches()
