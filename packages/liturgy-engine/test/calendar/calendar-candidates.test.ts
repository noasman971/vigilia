// Candidats du calendrier d'un jour (lot P09) : chaque règle qui joue est notée au carnet, avec la
// décision qu'elle consulte ; chaque étape renvoie au catalogue des règles.
import { describe, expect, it } from 'vitest';
import { getRuleCatalogueEntry, type ExplanationStep } from '../../src/index.ts';
import { computeCalendarDay, type CalendarDaySettings } from '../support/calendar-day.ts';
import { rankHeaders, type TestCalendarInput } from '../support/calendar-data.ts';

const stepsOf = (date: string, input = {}) =>
  computeCalendarDay(date, input).steps.map((step) => ({ ruleId: step.ruleId, ...step.parameters }));

/** Phrase d'une étape, comme la CLI la rendra (lot P16) : paramètres mis dans le modèle du catalogue. */
function renderStep(step: ExplanationStep): string {
  let text = getRuleCatalogueEntry(step.ruleId).summary;
  for (const [name, value] of Object.entries(step.parameters)) {
    text = text.replaceAll(`{${name}}`, String(value));
  }
  return text;
}

const phrasesOf = (date: string, input: TestCalendarInput = {}, settings: CalendarDaySettings = {}) =>
  computeCalendarDay(date, input, settings).steps.map(renderStep);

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

  it('vigile de la fête transférée (T14, T15) : sa propre règle, au jour de la vigile', () => {
    expect(stepsOf('2022-06-23')).toEqual([
      { ruleId: 'transfer.transferred-feast-vigil-omitted', key: '06-23', value: 'X/X' },
    ]);
    expect(stepsOf('2022-06-25')).toEqual([
      { ruleId: 'transfer.t14-john-baptist-impeded', key: '06-25', value: '06-24' },
    ]);
    // Pâques le 22 avril (2057, table 422.txt) : Ss. Pierre et Paul le 30 juin, vigile du 28 omise.
    expect(stepsOf('2057-06-28')).toEqual([
      { ruleId: 'transfer.transferred-feast-vigil-omitted', key: '06-28', value: 'X/X' },
    ]);
    expect(stepsOf('2057-06-30')).toEqual([
      { ruleId: 'transfer.t15-peter-paul-impeded', key: '06-30', value: '06-29' },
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

describe('computeCalendarCandidates : phrases de l’explication (relecture de P09)', () => {
  it('vigile omise : la phrase ne donne pas son jour pour celui où la fête arrive', () => {
    expect(phrasesOf('2022-06-23')).toEqual([
      'Vigile omise (06-23) : la fête qu’elle précède est empêchée et transférée.',
    ]);
    expect(phrasesOf('2057-06-28')).toEqual([
      'Vigile omise (06-28) : la fête qu’elle précède est empêchée et transférée.',
    ]);
    expect(phrasesOf('2022-06-25')).toEqual([
      'Nativité de S. Jean-Baptiste empêchée : transférée au 06-25, vigile omise.',
    ]);
  });

  it('Annonciation : le jour d’arrivée seulement, qu’il soit avant Pâques ou un mardi (joseph-first)', () => {
    // 2057 : le 25 mars est le IIIe dimanche du Carême ; la fête va au lundi 26, avant Pâques (n. 96).
    expect(phrasesOf('2057-03-26')).toEqual(['Annonciation empêchée : transférée au 03-26.']);
    const josephFirst = { overrides: { annunciationAndJosephAfterEaster: 'joseph-first' } } as const;
    expect(phrasesOf('2035-04-03', {}, josephFirst)).toEqual([
      'Annonciation empêchée : transférée au 04-03.',
    ]);
    expect(phrasesOf('2035-04-02', {}, josephFirst)).toEqual(['S. Joseph empêché : transféré au 04-02.']);
  });

  it('férie de l’Avent : du 17 au 23 (CR n. 24a), le 24 par une règle propre à DO', () => {
    const input = {
      headers: [
        ...rankHeaders('Tempora/Adv4-3', 'Feria IV Hebd IV Adv;;Feria major;;2.1'),
        ...rankHeaders('Tempora/Adv4-4', 'Feria V Hebd IV Adv;;Feria major;;2.1'),
      ],
    };
    expect(stepsOf('2026-12-23', input)).toEqual([
      { ruleId: 'officestring.advent-feria', file: 'Tempora/Adv4-3' },
    ]);
    expect(stepsOf('2026-12-24', input)).toEqual([
      { ruleId: 'officestring.advent-feria-christmas-eve', file: 'Tempora/Adv4-4' },
    ]);
    expect(phrasesOf('2026-12-24', input)).toEqual([
      'Férie de l’Avent le 24 décembre : rang 2.1 porté à 4.9, comme du 17 au 23 (règle de DO ; ce jour est la vigile de Noël).',
    ]);
    expect(getRuleCatalogueEntry('officestring.advent-feria').citations).toEqual([
      { source: 'CR', number: '24a' },
    ]);
    expect(getRuleCatalogueEntry('officestring.advent-feria-christmas-eve')).toMatchObject({
      citations: [],
      isDoOnly: true,
    });
  });
});
