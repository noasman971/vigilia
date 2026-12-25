/** Restauration d'une sauvegarde, tout ou rien (ADR 0012, section 7). Module pur, l'écriture en argument. */
import { NOVENAS_KEY } from '../devotions/stored-novenas.ts';
import type { SetAll } from '../preferences/set-all.ts';
import { SETTINGS_KEY } from '../preferences/stored-settings.ts';
import { REMINDERS_KEY } from '../reminders/stored-reminders.ts';
import type { BackupContent } from './backup-file.ts';

/**
 * Remplace réglages, rappels et neuvaines par ceux de la sauvegarde. Rien n'est fusionné. Les places dans la
 * messe et le chapelet ne sont pas touchées : la session des réglages les oublie s'il le faut (`reload`).
 * @throws Si l'écriture échoue : rien n'a changé.
 */
export function restoreBackup<Novena>(content: BackupContent<Novena>, setAll: SetAll): void {
  setAll([
    [SETTINGS_KEY, JSON.stringify(content.settings)],
    [REMINDERS_KEY, JSON.stringify(content.reminders)],
    [NOVENAS_KEY, JSON.stringify(content.novenas)],
  ]);
}
