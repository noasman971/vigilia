/** Restauration d'une sauvegarde, tout ou rien (ADR 0012, section 7). Module pur, l'écriture en argument. */
import type { SetAll } from '../preferences/set-all.ts';
import { REMINDERS_KEY } from '../reminders/stored-reminders.ts';
import type { BackupContent } from './backup-file.ts';

/**
 * Clés remplacées. Celle des réglages est écrite aussi dans `stored-settings.ts`, celle des neuvaines le sera avec
 * elles : les tests relisent ce qui est restauré avec les vrais lecteurs.
 */
const RESTORED_KEYS = { settings: 'settings.v1', reminders: REMINDERS_KEY, novenas: 'novenas.v1' } as const;

/**
 * Remplace réglages, rappels et neuvaines par ceux de la sauvegarde. Rien n'est fusionné. Le reste (place de lecture)
 * n'est pas touché.
 * @throws Si l'écriture échoue : rien n'a changé.
 */
export function restoreBackup<Novena>(content: BackupContent<Novena>, setAll: SetAll): void {
  setAll([
    [RESTORED_KEYS.settings, JSON.stringify(content.settings)],
    [RESTORED_KEYS.reminders, JSON.stringify(content.reminders)],
    [RESTORED_KEYS.novenas, JSON.stringify(content.novenas)],
  ]);
}
