import type { MailReaderFault, MailReaderField } from '../domain/mailReaderTexts'
import { words as mailWords } from '../../../../shared/mail/domain/words'
import { language } from '../../../../shared/text/language'
import type { Translation } from '../../../../shared/text/translation'

// Mail is pošta and one mail poruka. IBKR's report is izvješće.

export const en = {
  card: {
    title: 'IBKR report by mail',
    on: 'Read the report from mail',
    senders: 'Sender',
    sendersHelp: 'The address IBKR mails from. Separate more than one with a comma.',
    subject: 'Subject contains',
    contents: 'Words in the mail',
  },
}

export const hr: Translation<typeof en> = {
  card: {
    title: 'Izvješće IBKR-a poštom',
    on: 'Čitaj izvješće iz pošte',
    senders: 'Pošiljatelj',
    sendersHelp: 'Adresa s koje IBKR šalje. Više adresa odvojite zarezom.',
    subject: 'Predmet sadrži',
    contents: 'Riječi u poruci',
  },
}

export const words = language === 'hr' ? hr : en

/** What each field of the mail card says it lacks: senders their help, and a phrase Gmail cannot search for the mail search's wording of its fault. */
export function mailReaderErrors(faults: Readonly<Record<MailReaderField, MailReaderFault | null>>): Readonly<Record<MailReaderField, string | null>> {
  const text = (field: MailReaderField): string | null => {
    const fault = faults[field]
    if (fault === null) return null
    return fault.kind === 'unsearchable' ? mailWords.searchFault(fault.search) : words.card.sendersHelp
  }
  return { senders: text('senders'), subject: text('subject'), contents: text('contents') }
}
