// Contenu de sauvegarde pour les tests : chaque partie diffère de celle d'un téléphone neuf.
import type { BackupContent } from '../../src/backup/backup-file.ts';
import type { Novena } from '../../src/devotions/novena.ts';
import { DEFAULT_SETTINGS } from '../../src/preferences/settings.ts';

export const CONTENT: BackupContent<Novena> = {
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
  novenas: [
    {
      id: 'novena-1',
      feast: { file: 'Sancti/12-08', date: '2026-12-08' },
      firstDay: '2026-11-29',
      prayers: ['salve-regina'],
      reminder: { hour: 21, minute: 0 },
    },
    { id: 'novena-2', feast: null, firstDay: '2027-01-02', prayers: [], reminder: null },
  ],
};
