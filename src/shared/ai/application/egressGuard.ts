import { KEY_SHAPE } from '../domain/keyShape'
import type { ModelPort, ModelRequest } from './modelPort'

/** A stored value shorter than this is no key, and matching it would refuse nearly every request. */
const SHORTEST_SECRET = 8

/** A request held a stored secret or something shaped like a key. It deliberately does not say which. */
export class SecretInRequest extends Error {
  constructor() {
    super('A request holds a key or a token, so Kuna did not send it.')
    this.name = 'SecretInRequest'
  }
}

/**
 * The model behind a check of every request before it can leave the page. It reads what this page sends and nothing a
 * provider does on its own side. A web search the provider runs is written by the model from what it already received,
 * which passed this check and the masking, so an alias stays an alias in a query too.
 */
export function guardedModel(model: ModelPort, secrets: () => readonly string[]): ModelPort {
  return {
    ...model,
    send: async (request) => {
      if (holdsSecret(model.model.name, request, secrets())) {
        throw new SecretInRequest()
      }
      return model.send(request)
    },
  }
}

/**
 * The parts of a secret the request is searched for: each of its lines, so a key kept over several lines, such as a bank's
 * private key, is found by any one of them, and its breaks, which the request's JSON writes as `\n`, do not hide it.
 */
function partsOf(secrets: readonly string[]): readonly string[] {
  return secrets.flatMap((secret) => secret.split(/\r?\n/).map((line) => line.trim())).filter((part) => part.length >= SHORTEST_SECRET)
}

function holdsSecret(modelName: string, request: ModelRequest, secrets: readonly string[]): boolean {
  const whole = JSON.stringify([modelName, request.system, request.turns, request.tools])
  return partsOf(secrets).some((part) => whole.includes(part)) || readableText(modelName, request).some((text) => KEY_SHAPE.test(text))
}

/**
 * The text a shape is looked for in. The base64 of a photo or PDF, in a person's turn or a tool's result, a thinking signature and encrypted reasoning are left out,
 * as long opaque strings match these shapes by chance and would then refuse every later request of a run.
 */
function readableText(modelName: string, request: ModelRequest): readonly string[] {
  return [
    modelName,
    ...request.system.map((part) => part.text),
    JSON.stringify(request.tools),
    ...request.turns.flatMap((turn) => {
      switch (turn.role) {
        case 'user':
          return turn.parts.flatMap((part) => (part.kind === 'text' ? [part.text] : []))
        case 'tool-results':
          return turn.results.map((result) => result.text)
        case 'earlier-answer':
          return [turn.text]
        case 'assistant':
          return []
      }
    }),
  ]
}
