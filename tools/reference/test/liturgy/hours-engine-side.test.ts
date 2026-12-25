// Côté Vigilia des heures (lot L6) : clés rendues, noms et formes de l'oracle, décisions du jour. Instantané en
// mémoire, titres de remplissage : ni base, ni texte liturgique.
import { describe, expect, it } from 'vitest';
import { createMemoryCalendarData } from '@vigilia/content-reader';
import { createEngineHoursSide } from '../../src/liturgy/hours-engine-side.ts';
import type { VigiliaSettings } from '../../src/liturgy/vigilia-side.ts';

const DIVINUM_OFFICIUM: VigiliaSettings = { policy: 'divinum-officium', overrides: {} };

const rank = (file: string, text: string) => ({ domain: 'horas', file, section: 'Rank', text }) as const;
const entry = (file: string, monthDay: string) => ({
  monthDay,
  position: 0,
  file,
  title: 'Titulus',
  rank: '3',
  sourceId: 'test',
});

// Mercredi 8 et jeudi 9 juillet 2026 ; mercredi 15 et jeudi 16 avril 2026 (temps pascal).
const SIDE = createEngineHoursSide(
  createMemoryCalendarData({
    fixedEntries: [
      entry('Sancti/07-09', '07-09'),
      entry('Sancti/04-15', '04-15'),
      entry('Sancti/04-16', '04-16'),
    ],
    texts: [
      rank('Tempora/Pent06-3', 'Feria;;Feria;;1'),
      rank('Tempora/Pent06-4', 'Feria;;Feria;;1'),
      rank('Sancti/07-09', 'S. Ficti;;Duplex I classis;;6;;vide C4'),
      rank('Commune/C4', 'Commune;;Duplex;;3'),
      rank('Sancti/04-15', 'S. Ficti;;Duplex;;3;;ex C2'),
      rank('Sancti/04-16', 'S. Alterius;;Duplex;;3;;ex C4'),
      rank('Commune/C2', 'Commune;;Duplex;;3'),
      rank('Commune/C2p', 'Commune;;Duplex;;3'),
    ],
  }),
);

describe('createEngineHoursSide', () => {
  it('lot L6 : six clés, dans la forme de l’oracle', () => {
    expect(SIDE.computeHour('2026-07-08', 'terce', DIVINUM_OFFICIUM)).toEqual({
      winner: 'Tempora/Pent06-3',
      rank: 1,
      side: 2,
      commune: null,
      dayOfWeek: 3,
      laudsScheme: 1,
    });
  });

  it('Vêpres et Complies : l’office du lendemain, la férie du jour civil', () => {
    for (const hour of ['vespers', 'compline'] as const) {
      expect(SIDE.computeHour('2026-07-08', hour, DIVINUM_OFFICIUM)).toMatchObject({
        winner: 'Sancti/07-09',
        rank: 6,
        side: 1,
        commune: 'Commune/C4',
        dayOfWeek: 3,
      });
    }
  });

  it('commun : sa forme pascale au temps pascal, si elle existe', () => {
    expect(SIDE.computeHour('2026-04-15', 'lauds', DIVINUM_OFFICIUM).commune).toBe('Commune/C2p');
    expect(SIDE.computeHour('2026-04-16', 'lauds', DIVINUM_OFFICIUM).commune).toBe('Commune/C4');
  });

  it('décisions d’un jour : celles de Laudes, sous les réglages demandés', () => {
    expect(SIDE.listDayDecisions('2026-07-08', DIVINUM_OFFICIUM)).toEqual([]);
    // Samedi 10 janvier 2026 : une décision du calendrier.
    const [decision] = SIDE.listDayDecisions('2026-01-10', DIVINUM_OFFICIUM);
    expect(decision).toMatchObject({ decisionId: 'saturdayOfOurLadyInChristmastide', option: 'do' });
    expect(Object.keys(decision ?? {}).sort()).toEqual([
      'decisionId',
      'option',
      'optionsDisagree',
      'outcomes',
    ]);
  });
});
