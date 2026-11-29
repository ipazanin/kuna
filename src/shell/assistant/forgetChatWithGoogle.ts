import { forgetWithGoogleSignIn } from '../../shared/google/googleAuth'

/**
 * Forgets every chat, the one on screen with the ones this browser keeps, whenever Kuna forgets the Google sign-in, so the
 * next person at this browser finds no chat, alias list or saved copy of one. The chat loads only then, so it stays out of the first load.
 */
export function forgetChatWithGoogle(): void {
  forgetWithGoogleSignIn(() => {
    void import('../../shared/ai/presentation/chatSession').then(({ clearChat }) => clearChat())
  })
}
