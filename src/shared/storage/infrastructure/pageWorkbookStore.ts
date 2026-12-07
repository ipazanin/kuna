import { currentToken, forgetGoogleSignInUnlessNeeded, prepareGoogleIdentity } from '../../google/googleAuth'
import { createWorkbookStore } from '../application/createWorkbookStore'
import type { BooksRead, WorkbookStore } from '../application/createWorkbookStore'
import type { RecordLabel } from '../domain/recordLabel'
import type { WorkbookDocument } from './documentFormat'
import type { DocumentCopy } from './documentRecordStorage'
import { documentStorePorts } from './documentStorePorts'
import type { AppDocument, DriveAccess } from './documentStorePorts'
import { googleDriveAccess } from './googleDriveAccess'
import { loadWorkbookChoice, onChoiceChangedElsewhere, saveWorkbookChoice } from './workbookChoice'

const now = (): string => new Date().toISOString()

/**
 * An app's store over its document in a Drive file or in this browser, through the page's one Google
 * sign-in. `pickFileTitle` heads the Picker that opens the app's file, `problemInWords` words a
 * problem the app's readers find, `refusalInWords` a refusal its write checks give, and `labelInWords` what names a record.
 */
export function pageWorkbookStore<Books extends BooksRead, P, F>(
  app: string,
  document: AppDocument<Books>,
  pickFileTitle: string,
  problemInWords: (problem: P) => string,
  refusalInWords: (refusal: F) => string,
  labelInWords: (label: RecordLabel) => string,
): WorkbookStore<Books, DocumentCopy, WorkbookDocument> {
  const google = googleDriveAccess(pickFileTitle)

  async function driveAccess(): Promise<DriveAccess> {
    // Inline, not hoisted into a constant, so a production build folds it away with the fixture.
    if (import.meta.env.VITE_FAKE_WORKBOOK === 'true') {
      const { fakeDriveAccess } = await import('./fake/fakeDriveSession')
      return fakeDriveAccess(app)
    }
    return google
  }

  const store = createWorkbookStore(
    {
      ...documentStorePorts(app, document, driveAccess, now),
      loadChoice: () => loadWorkbookChoice(app),
      saveChoice: (choice) => saveWorkbookChoice(app, choice),
      prepareSync() {
        if (import.meta.env.VITE_FAKE_WORKBOOK !== 'true') {
          prepareGoogleIdentity().catch(() => {
            // The click loads it again and reports the failure then.
          })
        }
      },
      hasLiveAccessToken: () => currentToken('drive.file') !== null,
      // The page's Google sign-in serves every app, so it goes only when no sync group needs it.
      keptInBrowser: forgetGoogleSignInUnlessNeeded,
      newLocalId: () => `local-${crypto.randomUUID()}`,
      now,
      pause: (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds)),
      requestPersistentStorage() {
        navigator.storage?.persist?.().catch(() => {
          // Refused or unsupported: the data stays, but the browser may evict it under pressure.
        })
      },
    },
    problemInWords,
    refusalInWords,
    labelInWords,
  )
  onChoiceChangedElsewhere(app, { forgotten: () => void store.forgottenElsewhere(), chosen: () => void store.chosenElsewhere() })
  return store
}
