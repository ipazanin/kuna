import { CROATIAN_RECORD_NOTES, ENGLISH_RECORD_NOTES } from '../domain/recordNotes'
import type { RecordNotes } from '../domain/recordNotes'
import { language } from '../../../../shared/text/language'

export const RECORD_NOTES: RecordNotes = language === 'hr' ? CROATIAN_RECORD_NOTES : ENGLISH_RECORD_NOTES
