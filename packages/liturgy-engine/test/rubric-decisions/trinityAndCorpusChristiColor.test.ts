// Point de décision trinityAndCorpusChristiColor (lecture non explicite : réglage `do`, question ouverte ;
// CR n. 120a), ajouté à la relecture de P14 : Sainte Trinité et Fête-Dieu gagnantes. Option do : la marque
// « Festum Domini » de la [Rule] (aucune au calendrier de 1960), sinon la couleur du titre de DO ;
// lords-feast : fêtes du Seigneur (n. 120a). Blanc sous les deux options ; seule la règle citée change.
// 62 jours en 2020-2050.
import { describe, expect, it } from 'vitest';
import type { EngineSettingsInput } from '../../src/settings.ts';
import { computeTestColorDay, describeColorDecision, describeColors } from '../support/color.ts';
import { officeHeaders } from '../support/liturgical-day.ts';

const OTHER_FEAST = { do: 'autre fête', 'lords-feast': 'fête du Seigneur' };

/** Fête du temporal, seule gagnante, avec sa [Rule]. */
function feast(file: string, date: string, settings: EngineSettingsInput = {}, rule?: string) {
  return computeTestColorDay(
    date,
    { headers: officeHeaders(file, ';;Duplex I classis;;6.5', rule) },
    settings,
  );
}

describe('trinityAndCorpusChristiColor', () => {
  it.each([
    ['Tempora/Pent01-0r', '2026-05-31'],
    ['Tempora/Pent01-4', '2026-06-04'],
  ])('%s (%s) : option do, autre fête, blanc par la règle propre à DO', (file, date) => {
    const day = feast(file, date);
    expect(describeColors(day)).toEqual(['white', 'white']);
    expect(day.office.color?.ruleId).toBe('color.divinum-officium-title');
    expect(describeColorDecision(day, 'trinityAndCorpusChristiColor')).toEqual({
      office: [{ option: 'do', outcomes: OTHER_FEAST, optionsDisagree: true }],
      mass: [{ option: 'do', outcomes: OTHER_FEAST, optionsDisagree: true }],
    });
  });

  it('réglage courant (do, question ouverte) : le même ; option lords-feast : fête du Seigneur (n. 120a)', () => {
    const current = feast('Tempora/Pent01-0r', '2026-05-31', { policy: 'current' });
    expect(current.office.color?.ruleId).toBe('color.divinum-officium-title');
    const lordsFeast = feast('Tempora/Pent01-4', '2026-06-04', {
      overrides: { trinityAndCorpusChristiColor: 'lords-feast' },
    });
    expect(describeColors(lordsFeast)).toEqual(['white', 'white']);
    expect(lordsFeast.office.color?.ruleId).toBe('color.lords-feast');
    expect(lordsFeast.mass.plan.masses[0]?.color?.ruleId).toBe('color.lords-feast');
  });

  it('fête marquée « Festum Domini » : fête du Seigneur sous les deux options', () => {
    const day = feast('Tempora/Pent01-4', '2026-06-04', {}, 'Festum Domini');
    expect(describeColorDecision(day, 'trinityAndCorpusChristiColor').office).toEqual([
      {
        option: 'do',
        outcomes: { do: 'fête du Seigneur', 'lords-feast': 'fête du Seigneur' },
        optionsDisagree: false,
      },
    ]);
    expect(day.office.color?.ruleId).toBe('color.lords-feast');
  });

  it('Sacré-Cœur et dimanches après la Pentecôte : non consultée', () => {
    for (const [file, date] of [
      ['Tempora/Pent02-5', '2026-06-12'],
      ['Tempora/Pent02-0', '2026-06-07'],
    ] as const) {
      expect(describeColorDecision(feast(file, date), 'trinityAndCorpusChristiColor'), file).toEqual({
        office: [],
        mass: [],
      });
    }
  });
});
