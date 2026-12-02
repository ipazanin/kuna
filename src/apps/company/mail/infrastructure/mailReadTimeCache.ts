import Dexie from 'dexie'
import type { EntityTable } from 'dexie'

const READ_KEY = 'read'

/** Each Company file's last read of the statement mail has a database of its own, named with this and the file's id. */
export const MAIL_READ_DATABASE_PREFIX = 'kuna-company-mail-'

interface StoredRead {
  readonly key: typeof READ_KEY
  /** ISO timestamp of the sync that read the mail. */
  readonly readAt: string
}

type MailReadDatabase = Dexie & {
  read: EntityTable<StoredRead, 'key'>
}

function openDatabase(companyFileId: string): MailReadDatabase {
  const database = new Dexie(`${MAIL_READ_DATABASE_PREFIX}${companyFileId}`) as MailReadDatabase
  database.version(1).stores({ read: 'key' })
  return database
}

/** When the statement mail of one Company file was last read, as this browser kept it, or null before a read. */
export async function keptMailReadAt(companyFileId: string): Promise<string | null> {
  const database = openDatabase(companyFileId)
  try {
    return (await database.read.get(READ_KEY))?.readAt ?? null
  } finally {
    database.close()
  }
}

/** Keeps when the statement mail of one Company file was read. */
export async function keepMailReadAt(companyFileId: string, readAt: string): Promise<void> {
  const database = openDatabase(companyFileId)
  try {
    await database.read.put({ key: READ_KEY, readAt })
  } finally {
    database.close()
  }
}
