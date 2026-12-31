/** Ce qu'une sauvegarde prend sur le téléphone. Module pur, le stockage en argument. */
import { omitSecrets, type DiarySecrets } from '../companion/diary-secrets.ts';
import { DIARY_KEY, parseDiary } from '../companion/diary.ts';
import type { Novena } from '../devotions/novena.ts';
import { NOVENAS_KEY, readNovenas } from '../devotions/stored-novenas.ts';
import { parsePersonal, PERSONAL_KEY } from '../personal/personal.ts';
import { isPortrait } from '../personal/personal-session.ts';
import type { AppSettings } from '../preferences/settings.ts';
import type { PreferencesStore } from '../preferences/store.ts';
import { parseReminderSettings, REMINDERS_KEY } from '../reminders/stored-reminders.ts';
import { BIBLE_NOTES_KEY, parseBibleNotes } from '../screens/bible/bible-notes.ts';
import { BOOK_NOTES_KEY, parseBookNotes } from '../screens/books/book-notes.ts';
import type { BackupContent } from './backup-file.ts';

/**
 * Valeur gardée ; `null` si elle manque ou si elle est abîmée.
 * @throws Si le stockage ne répond pas.
 */
export function readStored(store: Pick<PreferencesStore, 'get'>, key: string): unknown {
  const text = store.get(key);
  if (text === null) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/**
 * Réglages, rappels, neuvaines, « Moi », Bible, livres et lectio, tels que l'app les montre : un enregistrement abîmé vaut vide
 * ici aussi. Les marques posées quand l'app n'avait que le psautier (`bible-notes.v1`) se reprennent avant
 * (`takeFormerNotes`).
 * @param settings Réglages vivants : le téléphone a pu refuser d'écrire le dernier changement.
 * @param confession Examen, cahier et date, lus dans le coffre, si la personne les veut dans le fichier ; sinon `null`.
 * @throws Si le stockage ne répond pas : mieux vaut aucun fichier qu'un fichier incomplet qui ne le dit pas.
 */
export function collectBackup(
  store: PreferencesStore,
  settings: AppSettings,
  confession: DiarySecrets | null,
): BackupContent<Novena> {
  return {
    settings,
    reminders: parseReminderSettings(readStored(store, REMINDERS_KEY)).settings,
    novenas: readNovenas(readStored(store, NOVENAS_KEY)).kept,
    personal: parsePersonal(readStored(store, PERSONAL_KEY), isPortrait),
    bibleNotes: parseBibleNotes(readStored(store, BIBLE_NOTES_KEY)),
    bookNotes: parseBookNotes(readStored(store, BOOK_NOTES_KEY)),
    diary: omitSecrets(parseDiary(readStored(store, DIARY_KEY))),
    confession,
  };
}
