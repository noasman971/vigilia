/** Restauration d'une sauvegarde, tout ou rien (ADR 0012, section 7). Module pur, l'écriture en argument. */
import { DIARY_KEY } from '../companion/diary.ts';
import { NOVENAS_KEY } from '../devotions/stored-novenas.ts';
import { PERSONAL_KEY } from '../personal/personal.ts';
import type { PreferencesStore } from '../preferences/store.ts';
import { isRecord } from '../preferences/stored-json.ts';
import { SETTINGS_KEY } from '../preferences/stored-settings.ts';
import { REMINDERS_KEY } from '../reminders/stored-reminders.ts';
import { BIBLE_NOTES_KEY } from '../screens/bible/bible-notes.ts';
import { BOOK_NOTES_KEY } from '../screens/books/book-notes.ts';
import type { BackupContent, DiaryRest } from './backup-file.ts';
import { readStored } from './collect-backup.ts';

type RestoringStore = Pick<PreferencesStore, 'get' | 'setAll'>;

/**
 * Lectio et ses choix, à la place de ceux du téléphone. Le même enregistrement peut encore avoir une ancienne copie de
 * l'examen et du cahier, que le coffre n'a pas reprise : elle y reste.
 */
function writeDiary(store: RestoringStore, diary: DiaryRest): string {
  const kept = readStored(store, DIARY_KEY);
  return JSON.stringify({ ...(isRecord(kept) ? kept : {}), ...diary });
}

/**
 * Remplace réglages, rappels, neuvaines, « Moi », marques de la Bible et des livres, et lectio par ceux de la sauvegarde. Rien n'est
 * fusionné. Une partie que le fichier n'a pas (`null`) garde celle du téléphone. Les places dans la messe et le chapelet
 * ne sont pas touchées : la session des réglages les oublie s'il le faut (`reload`).
 *
 * L'examen, le cahier et la date de confession ne s'écrivent pas ici : ils iraient en clair dans les préférences. L'écran
 * les remet ensuite dans le coffre, par `changeDiary`.
 * @throws Si l'écriture échoue : rien n'a changé.
 */
export function restoreBackup<Novena>(content: BackupContent<Novena>, store: RestoringStore): void {
  const { settings, reminders, novenas, personal, bibleNotes, bookNotes, diary } = content;
  store.setAll([
    [SETTINGS_KEY, JSON.stringify(settings)],
    [REMINDERS_KEY, JSON.stringify(reminders)],
    [NOVENAS_KEY, JSON.stringify(novenas)],
    ...(personal === null ? [] : [[PERSONAL_KEY, JSON.stringify(personal)] as const]),
    ...(bibleNotes === null ? [] : [[BIBLE_NOTES_KEY, JSON.stringify(bibleNotes)] as const]),
    ...(bookNotes === null ? [] : [[BOOK_NOTES_KEY, JSON.stringify(bookNotes)] as const]),
    ...(diary === null ? [] : [[DIARY_KEY, writeDiary(store, diary)] as const]),
  ]);
}
