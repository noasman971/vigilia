// Contenu de sauvegarde pour les tests. Les neuvaines ne sont pas encore codées (lot D7) : une forme d'essai.
import type { BackupContent } from '../../src/backup/backup-file.ts';
import { DEFAULT_SETTINGS } from '../../src/preferences/settings.ts';
import { isRecord, isStoredId, readStoredList } from '../../src/preferences/stored-json.ts';

export type TestNovena = { readonly id: string; readonly firstDay: string };

export const readTestNovenas = (stored: unknown) =>
  readStoredList<TestNovena>(
    stored,
    (item) => {
      if (!isRecord(item)) return null;
      const { id, firstDay } = item;
      return isStoredId(id) && typeof firstDay === 'string' ? { id, firstDay } : null;
    },
    3,
  );

export const CONTENT: BackupContent<TestNovena> = {
  settings: {
    ...DEFAULT_SETTINGS,
    theme: 'church',
    prayerSize: 28,
    hand: 'left',
    showRubrics: false,
    popeName: { accusative: 'Leonem', ablative: 'Leone' },
  },
  reminders: {
    reminders: [
      { id: 'reminder-1', target: { kind: 'rosary' }, time: { hour: 20, minute: 30 }, isOn: true },
      {
        id: 'reminder-2',
        target: { kind: 'prayer', prayer: 'te-lucis' },
        time: { hour: 22, minute: 0 },
        isOn: false,
      },
    ],
    quietHours: { from: { hour: 23, minute: 0 }, to: { hour: 6, minute: 0 } },
    wording: 'named',
  },
  novenas: [{ id: 'novena-1', firstDay: '2026-11-29' }],
};
