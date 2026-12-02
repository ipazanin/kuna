import Dexie from 'dexie'

import { MAIL_READ_DATABASE_PREFIX } from '../../mail/infrastructure/mailReadTimeCache'

/** The databases this browser keeps for each Company file beside its books, each named with its prefix and the file's id. */
const DATABASE_PREFIXES: readonly string[] = [MAIL_READ_DATABASE_PREFIX]

/**
 * Deletes what this browser keeps beside the books of every Company file it held: when its statement mail was last read. This browser shows one file
 * at a time, so what it keeps for any other is left over.
 */
export async function forgetKeptForEveryFile(): Promise<void> {
  const names = await Dexie.getDatabaseNames()
  await Promise.all(names.filter((name) => DATABASE_PREFIXES.some((prefix) => name.startsWith(prefix))).map((name) => Dexie.delete(name)))
}
