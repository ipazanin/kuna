import { words } from './words'

/** The words and icon of the Save of an edit page or a dialog that adds or changes one record: Add for a new record, Save for a changed one. */
export function saveButtonOf(adding: boolean): { readonly label: string; readonly icon: string } {
  return adding ? { label: words.saveButton.add, icon: 'i-lucide-plus' } : { label: words.saveButton.save, icon: 'i-lucide-save' }
}
