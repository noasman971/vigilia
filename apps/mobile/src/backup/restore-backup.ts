/** Restauration d'une sauvegarde, tout ou rien (ADR 0012, section 7). Module pur, l'écriture en argument. */
import { NOVENAS_KEY } from '../devotions/stored-novenas.ts';
import { PERSONAL_KEY } from '../personal/personal.ts';
import type { SetAll } from '../preferences/set-all.ts';
import { SETTINGS_KEY } from '../preferences/stored-settings.ts';
import { REMINDERS_KEY } from '../reminders/stored-reminders.ts';
import { BIBLE_NOTES_KEY } from '../screens/bible/bible-notes.ts';
import type { BackupContent } from './backup-file.ts';

/**
 * Remplace réglages, rappels, neuvaines, « Moi » et marques de la Bible par ceux de la sauvegarde. Rien n'est fusionné.
 * Une partie que le fichier n'a pas (`null`) garde celle du téléphone. Les places dans la messe et le chapelet ne sont
 * pas touchées : la session des réglages les oublie s'il le faut (`reload`).
 * @throws Si l'écriture échoue : rien n'a changé.
 */
export function restoreBackup<Novena>(content: BackupContent<Novena>, setAll: SetAll): void {
  const { settings, reminders, novenas, personal, bibleNotes } = content;
  setAll([
    [SETTINGS_KEY, JSON.stringify(settings)],
    [REMINDERS_KEY, JSON.stringify(reminders)],
    [NOVENAS_KEY, JSON.stringify(novenas)],
    ...(personal === null ? [] : [[PERSONAL_KEY, JSON.stringify(personal)] as const]),
    ...(bibleNotes === null ? [] : [[BIBLE_NOTES_KEY, JSON.stringify(bibleNotes)] as const]),
  ]);
}
