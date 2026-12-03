import { language } from '../../../../shared/text/language'
import type { Translation } from '../../../../shared/text/translation'
import type { ShortcutPartProblem } from '../domain/shortcuts'
import { en as entryEnglish, hr as entryCroatian } from '../../entries/presentation/words'

// Croatian addresses the reader as vi, written lowercase inside a sentence. Buttons take the short imperative: Spremi, Poništi, Obriši.
// A quick add is brzi unos, masculine, and Quick add the card, Brzi unos.

export const en = {
  title: 'Quick add',
  change: 'Change',
  more: (count: number) => `${count} more`,
  /** What a button says to a screen reader: what it adds and how much. */
  addThis: (name: string, amount: string) => `Add ${name}, ${amount}, for today`,
  added: (name: string) => `${name} added`,
  make: 'Make a Quick add',
  made: 'Quick add made',
  /** What the card says in place of its buttons, when there is no quick add yet or none can write today. */
  none: 'No quick adds yet. Make a button for something you pay again and again.',
  noneShown: 'None of your quick adds can write today. Change shows why.',
  list: {
    title: 'Quick adds',
    description: 'Each one is a button on Overview and Entries that adds the same entry for today in one tap. A move up or down saves right away.',
    back: 'Entries',
    empty: 'No quick adds yet',
    emptyDescription: 'Make one for something you pay again and again, such as the morning coffee in cash. Kuna also offers one when you add the same entry for the third time in a month.',
    add: 'Add a quick add',
    up: (name: string) => `Move ${name} up`,
    down: (name: string) => `Move ${name} down`,
    moved: 'Quick add moved',
    hidden: 'Its account is closed or the bank fills it, so it shows no button.',
  },
  page: {
    allQuickAdds: 'All quick adds',
    missing: 'No quick add here',
    missingHelp: 'This address names no quick add in your books. It may have been deleted.',
    edit: 'Edit',
    adds: 'One tap adds',
    details: 'Details',
    account: 'Account',
    payee: 'Payee',
    button: 'Button',
    parts: 'What it adds',
    partsLabel: (name: string) => `What ${name} adds`,
    category: 'Category',
    note: 'Note',
    labels: 'Labels',
    amount: 'Amount',
  },
  dialog: {
    addTitle: 'Add a quick add',
    changeTitle: 'Change the quick add',
    description: 'One tap on Overview or Entries adds this entry for today, on its account and to its payee. Parts split the entry, such as a coffee and its tip.',
    name: 'Button',
    nameHelp: 'Leave it blank to show the payee.',
    total: 'One tap writes',
    refusals: {
      zero: entryEnglish.split.refusals['zero-part'],
      'mixed-ways': 'Every part goes the same way, in or out.',
      'unknown-category': entryEnglish.split.refusals['unknown-category'],
      'between-accounts': entryEnglish.split.refusals['between-accounts'],
      'shared-cost': 'A quick add never writes In a shared cost. A row joins a shared cost once it is in.',
      'unknown-label': 'A label on this part is no longer in the file. Take it off.',
    } satisfies Record<ShortcutPartProblem, string>,
    saved: 'Quick add saved',
    deleted: 'Quick add deleted',
  },
}

export const hr: Translation<typeof en> = {
  title: 'Brzi unos',
  change: 'Promijeni',
  more: (count) => `Još ${count}`,
  addThis: (name, amount) => `Dodaj ${name}, ${amount}, za danas`,
  added: (name) => `Dodano: ${name}`,
  make: 'Napravi brzi unos',
  made: 'Brzi unos je napravljen',
  none: 'Još nema brzih unosa. Napravite gumb za ono što plaćate iznova.',
  noneShown: 'Nijedan brzi unos danas ne može upisati unos. Promijeni pokazuje zašto.',
  list: {
    title: 'Brzi unosi',
    description: 'Svaki je gumb u Pregledu i Unosima koji jednim dodirom dodaje isti unos za danas. Pomak gore ili dolje odmah se sprema.',
    back: 'Unosi',
    empty: 'Još nema brzih unosa',
    emptyDescription: 'Napravite ga za ono što plaćate iznova, poput jutarnje kave u gotovini. Kuna ga nudi i kad isti unos dodate treći put u mjesecu.',
    add: 'Dodaj brzi unos',
    up: (name) => `Pomakni ${name} gore`,
    down: (name) => `Pomakni ${name} dolje`,
    moved: 'Brzi unos je pomaknut',
    hidden: 'Račun mu je zatvoren ili ga puni banka, pa nema gumb.',
  },
  page: {
    allQuickAdds: 'Svi brzi unosi',
    missing: 'Ovdje nema brzog unosa',
    missingHelp: 'Ova adresa ne navodi brzi unos iz vaših knjiga. Možda je obrisan.',
    edit: 'Uredi',
    adds: 'Jedan dodir dodaje',
    details: 'Pojedinosti',
    account: 'Račun',
    payee: 'Primatelj',
    button: 'Gumb',
    parts: 'Što dodaje',
    partsLabel: (name) => `Što dodaje ${name}`,
    category: 'Kategorija',
    note: 'Bilješka',
    labels: 'Oznake',
    amount: 'Iznos',
  },
  dialog: {
    addTitle: 'Dodaj brzi unos',
    changeTitle: 'Promijeni brzi unos',
    description: 'Jedan dodir u Pregledu ili Unosima dodaje ovaj unos za danas, na njegov račun i njegovom primatelju. Dijelovi dijele unos, poput kave i napojnice.',
    name: 'Gumb',
    nameHelp: 'Ostavite prazno da se vidi primatelj.',
    total: 'Jedan dodir upisuje',
    refusals: {
      zero: entryCroatian.split.refusals['zero-part'],
      'mixed-ways': 'Svi dijelovi idu na istu stranu, kao isplata ili kao uplata.',
      'unknown-category': entryCroatian.split.refusals['unknown-category'],
      'between-accounts': entryCroatian.split.refusals['between-accounts'],
      'shared-cost': 'Brzi unos nikad ne upisuje U zajedničkom trošku. Unos se zajedničkom trošku pridružuje kad je upisan.',
      'unknown-label': 'Jedne oznake ovog dijela više nema u datoteci. Maknite je.',
    },
    saved: 'Brzi unos je spremljen',
    deleted: 'Brzi unos je obrisan',
  },
}

export const words = language === 'hr' ? hr : en
