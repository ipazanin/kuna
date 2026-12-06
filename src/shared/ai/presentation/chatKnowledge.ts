import type { AppContribution } from '../../app/appContribution'
import { catalogueOf, placeAt } from '../application/catalogue'
import type { Catalogue } from '../application/catalogue'
import type { ChatContext } from '../application/runChatTurn'
import type { ChatElementAbout } from '../domain/chatElement'
import type { KunaChat } from './chatApps'

let catalogue: Promise<Catalogue> | null = null

/**
 * What a chat knows, built once when the chat's panel mounts and kept for the visit. It reads what each app declares and
 * none of what a person's books decide, so it takes every screen but a first run. A screen that opens one record is
 * taken only when the app declares it as a place, whose parameters a link fills from a record's ref.
 */
export function loadCatalogue(apps: readonly AppContribution[], kuna: KunaChat): Promise<Catalogue> {
  catalogue ??= Promise.all([
    kuna.assistant(),
    Promise.all(
      apps.map(async (app) => {
        const assistant = await app.assistant()
        const linkable = new Set(assistant.places.map((place) => place.route.split('?')[0]))
        return {
          id: app.id,
          name: app.name,
          purpose: app.homeCard.purpose,
          screens: app.screens.filter((screen) => screen.bare !== true && (screen.needsRecord !== true || linkable.has(screen.path))).map(({ path, title }) => ({ path, title })),
          assistant,
        }
      }),
    ),
  ]).then(([kunaAssistant, catalogueApps]) => catalogueOf(catalogueApps, { id: kuna.id, name: kuna.name, purpose: kuna.purpose, screens: kuna.screens, assistant: kunaAssistant }))
  return catalogue
}

/** Where the person is, as the screen knows it, and what they tagged there. The query is read only for a place the catalogue declares. */
export interface ChatWhere extends Omit<ChatContext, 'place'> {
  readonly query: Readonly<Record<string, unknown>>
  /** The element the chat is about, the same object for as long as it stays tagged, or null. */
  readonly element: ChatElementAbout | null
}

/** A new app's other set-up lines tell facts about its books, so they go only while the chat may read them. */
export function contextAt(where: ChatWhere, known: Catalogue, mayRead: boolean): ChatContext {
  const place = placeAt(known, where.path, where.query)
  const setUp = mayRead ? where.setUp : where.setUp.map((app) => ({ ...app, others: [] }))
  return { app: where.app, screen: where.screen, place: place?.title ?? null, path: place?.address ?? where.path, today: where.today, setUp }
}
