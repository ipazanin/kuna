import Dexie from 'dexie'
import type { EntityTable } from 'dexie'

import type { SavedChat, SavedSession } from '../application/savedChat'

type ChatDatabase = Dexie & { chat: EntityTable<SavedChat & { readonly key: string }, 'key'> }

let database: ChatDatabase | null = null

/** Each session is a row under its own key. A chat an older Kuna kept sits under `last`, as one of them. */
function chatDatabase(): ChatDatabase {
  if (database === null) {
    database = new Dexie('kuna-chat') as ChatDatabase
    database.version(1).stores({ chat: 'key' })
  }
  return database
}

export async function storedChats(): Promise<readonly SavedSession[]> {
  return (await chatDatabase().chat.toArray()).map(({ key, ...chat }) => ({ session: key, chat }))
}

/** Stores a plain copy, as IndexedDB cannot clone what Vue made reactive. */
export async function storeChat(session: string, chat: SavedChat): Promise<void> {
  await chatDatabase().chat.put({ key: session, ...(JSON.parse(JSON.stringify(chat)) as SavedChat) })
}

export async function deleteStoredChat(session: string): Promise<void> {
  await chatDatabase().chat.delete(session)
}

export async function deleteStoredChats(): Promise<void> {
  await chatDatabase().chat.clear()
}
