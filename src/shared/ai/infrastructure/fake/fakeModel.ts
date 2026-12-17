import { ModelRequestFailed } from '../../application/modelPort'
import type { ModelPort, ModelReply } from '../../application/modelPort'
import type { KeyTest, ModelChoice, ProviderPreset } from '../../domain/providerPresets'
import { fakeChatReply } from './fakeChatReply'

/**
 * How the fake model answers, as `?ai=` names it: `ok` with a good answer, `refused` with a refusal, `cut-off` at the
 * length limit, `invented-figure` with an answer that holds an amount Kuna did not send, `key-refused` turning away
 * every key on a Test, `out-of-credit` failing every send as an empty balance does, and `slow` with a good answer after a
 * minute, so a person can stop it. Without it, `ok`.
 */
export type FakeAiVariant = 'ok' | 'refused' | 'cut-off' | 'invented-figure' | 'key-refused' | 'out-of-credit' | 'slow'

const VARIANTS: readonly FakeAiVariant[] = ['refused', 'cut-off', 'invented-figure', 'key-refused', 'out-of-credit', 'slow']

export function fakeAiVariant(): FakeAiVariant {
  const named = new URLSearchParams(window.location.search).get('ai')
  return VARIANTS.find((variant) => variant === named) ?? 'ok'
}

const TOKENS = { input: 812, cacheRead: 3400, cacheWrite: 600, output: 1190 }

/** Waits as a request to a provider does, and fails at once when the request is stopped, as an aborted fetch does. */
function pause(milliseconds: number, signal: AbortSignal | undefined): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, milliseconds)
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(timer)
        reject(signal.reason)
      },
      { once: true },
    )
  })
}

/** The fake build's model for the chat, which never leaves the page. It answers after a short pause, as a real one would. */
export function fakeModelPort(model: ModelChoice): ModelPort {
  return {
    model,
    readsPdf: true,
    async send(request): Promise<ModelReply> {
      const variant = fakeAiVariant()
      await pause(variant === 'slow' ? 60_000 : 300, request.signal)
      if (variant === 'refused') {
        return { kind: 'refused', reason: 'The request looks like it asks for something the model does not do.', tokens: TOKENS }
      }
      if (variant === 'cut-off') {
        return { kind: 'cut-off', tokens: TOKENS }
      }
      if (variant === 'out-of-credit') {
        throw new ModelRequestFailed(400, 'Your credit balance is too low to access the Anthropic API.', undefined, 'out-of-credit')
      }
      return fakeChatReply(request, TOKENS, variant === 'invented-figure')
    },
  }
}

/** The fake build's Test of a key, which takes any key unless told otherwise and, as Anthropic's does, turns away a model no preset lists. */
export async function fakeKeyTest(preset: ProviderPreset, model: ModelChoice): Promise<KeyTest> {
  if (fakeAiVariant() === 'key-refused') return { kind: 'refused' }
  return preset.models.some((listed) => listed.id === model.id) ? { kind: 'works' } : { kind: 'failed', reason: `model: ${model.id}` }
}
