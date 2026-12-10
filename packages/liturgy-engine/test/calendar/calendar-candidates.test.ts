// Candidats du calendrier d'un jour (lot P09) : chaque règle qui joue est notée au carnet, avec la
// décision qu'elle consulte ; chaque étape renvoie au catalogue des règles.
import { describe, expect, it } from 'vitest';
import { getRuleCatalogueEntry } from '../../src/index.ts';
import { computeCalendarDay } from '../support/calendar-day.ts';
import { rankHeaders } from '../support/calendar-data.ts';

const stepsOf = (date: string, input = {}) =>
  computeCalendarDay(date, input).steps.map((step) => ({ ruleId: step.ruleId, ...step.parameters }));

describe('computeCalendarCandidates : étapes', () => {
  it('jour ordinaire sans fichier : aucune étape', () => {
    expect(stepsOf('2026-07-07')).toEqual([]);
  });

  it('remplacement du temporal, férie de l’Avent, semaine du mois', () => {
    const input = {
      temporalSubstitutions: [['Tempora/Pent06-2', 'Tempora/Pent06-2r']] as const,
      headers: [
        ...rankHeaders('Tempora/Adv3-4', 'Feria V Hebd III Adv;;Feria major;;2.1'),
        ...rankHeaders('Tempora/Pent15-2', 'Feria III;;Feria;;1;;'),
      ],
    };
    expect(stepsOf('2026-07-07', input)).toEqual([
      { ruleId: 'temporal.substitution', from: 'Tempora/Pent06-2', to: 'Tempora/Pent06-2r' },
    ]);
    expect(stepsOf('2026-12-17', input)).toEqual([
      { ruleId: 'officestring.advent-feria', file: 'Tempora/Adv3-4' },
    ]);
    expect(stepsOf('2026-09-08', input)).toEqual([
      { ruleId: 'officestring.month-week', file: 'Tempora/Pent15-2', monthWeek: '091-2' },
    ]);
  });

  it('fête transférée ailleurs, clé bissextile, garde de S. Matthias', () => {
    const input = {
      fixedEntries: [
        { monthDay: '03-25', file: 'Sancti/03-25' },
        { monthDay: '02-23', file: 'Sancti/02-23o' },
      ],
    };
    expect(stepsOf('2035-03-25', input)).toEqual([
      { ruleId: 'transfer.transferred-away', file: 'Sancti/03-25', destination: '04-02' },
    ]);
    expect(stepsOf('2024-02-23', input)).toEqual([{ ruleId: 'sanctoral.leap-year-matthias-guard' }]);
    expect(stepsOf('2024-02-26', input)).toEqual([
      { ruleId: 'calendar.leap-year-sanctoral-key', key: '02-25' },
    ]);
  });

  it('octave ôtée en Carême', () => {
    const input = {
      fixedEntries: [{ monthDay: '03-04', file: 'Sancti/03-04oct' }],
      headers: [
        ...rankHeaders('Tempora/Quad2-3', 'Feria IV;;Feria major;;2.2'),
        ...rankHeaders('Sancti/03-04oct', 'Die IV infra octavam;;Semiduplex;;2'),
      ],
    };
    expect(stepsOf('2026-03-04', input)).toEqual([
      { ruleId: 'sanctoral.lent-octave-removed', file: 'Sancti/03-04oct' },
    ]);
  });

  it('chaque étape notée est au catalogue, avec la décision qu’elle déclare', () => {
    const day = computeCalendarDay('2035-04-02', {
      fixedEntries: [{ monthDay: '04-02', file: 'Sancti/04-02' }],
    });
    for (const step of day.steps) {
      const entry = getRuleCatalogueEntry(step.ruleId);
      if (step.decision !== null) expect(entry.decisionIds).toContain(step.decision.decisionId);
    }
    expect(day.steps.map((step) => step.ruleId)).toEqual([
      'transfer.t11-annunciation-impeded',
      'transfer.arrival-day-commemorations',
    ]);
  });
});
