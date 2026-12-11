// Couleur liturgique (lot P14 ; docs/calendrier.md, « Couleur liturgique ») : plages du temps, table des
// exceptions, commun → genre → couleur, temps de Noël, et l'étape notée. Sujets écrits à la main (gagnant,
// commun, règle, date) : ni base ni texte liturgique.
import { describe, expect, it } from 'vitest';
import {
  collectDayColors,
  computeColor,
  describeColorAssignment,
  formatVestmentColor,
  type ColorSubject,
} from '../../src/color/liturgical-color.ts';
import { COLOR_EXCEPTIONS, readCommuneGenre } from '../../src/color/color-exceptions.ts';
import { parseCivilDate } from '../../src/dates/civil-date.ts';
import { parseRuleLines } from '../../src/data/rule-lines.ts';
import { listAppliedDecisions, listRecordedSteps } from '../../src/explanation/explanation-step.ts';
import { getRuleCatalogueEntry } from '../../src/explanation/rule-catalogue.ts';
import { createDecisionContext } from '../support/calendar-data.ts';
import { computeTestColorDay, describeColors } from '../support/color.ts';
import { officeHeaders } from '../support/liturgical-day.ts';

/** Sujet de test : office par défaut, sans commun ni règle. */
function subject(file: string | null, date: string, overrides: Partial<ColorSubject> = {}): ColorSubject {
  return {
    massNumber: null,
    file,
    commune: null,
    rule: parseRuleLines(null),
    date: parseCivilDate(date),
    monthWeek: null,
    ...overrides,
  };
}

/** Couleur et règle sous la politique de fidélité. */
function colorOf(item: ColorSubject) {
  const assignment = computeColor(item, createDecisionContext());
  return assignment === null ? null : { color: assignment.color, ruleId: assignment.ruleId };
}

describe('plages du temps (gagnant du temporal)', () => {
  it.each([
    ['Tempora/Adv1-0', '2026-11-29', 'violet', 'color.advent'],
    ['Tempora/Nat1-0', '2026-12-27', 'white', 'color.christmas-season'],
    ['Tempora/Nat02', '2027-01-02', 'white', 'color.christmas-season'],
    ['Tempora/Nat2-0', '2026-01-04', 'white', 'color.christmas-season'],
    ['Tempora/Epi1-0', '2027-01-10', 'white', 'color.christmas-season'],
    ['Tempora/Epi1-5', '2027-01-13', 'white', 'color.christmas-season'],
    ['Tempora/Epi2-1', '2027-01-18', 'green', 'color.time-after-epiphany'],
    ['Tempora/Epi4-1', '2020-02-03', 'green', 'color.time-after-epiphany'],
    ['Tempora/Epi4-0', '2024-11-03', 'green', 'color.time-after-pentecost'],
    ['Tempora/Epi6-5', '2038-02-19', 'green', 'color.time-after-epiphany'],
    ['Tempora/Epi3-2', '2035-10-30', 'green', 'color.time-after-pentecost'],
    ['Tempora/PentEpi4-0', '2043-11-01', 'green', 'color.time-after-pentecost'],
    ['Tempora/Quadp1-0', '2026-02-01', 'violet', 'color.septuagesima-and-lent'],
    ['Tempora/Quad1-2', '2049-03-09', 'violet', 'color.septuagesima-and-lent'],
    ['Tempora/Quad6-0r', '2026-03-29', 'violet', 'color.septuagesima-and-lent'],
    ['Tempora/Quad6-6r', '2026-04-04', 'violet', 'color.septuagesima-and-lent'],
    ['Tempora/Pasc0-0', '2026-04-05', 'white', 'color.paschaltide'],
    ['Tempora/Pasc5-3', '2026-05-13', 'white', 'color.paschaltide'],
    ['Tempora/Pasc5-4', '2026-05-14', 'white', 'color.paschaltide'],
    ['Tempora/Pasc7-0', '2026-05-24', 'red', 'color.pentecost'],
    ['Tempora/Pasc7-6', '2026-05-30', 'red', 'color.pentecost'],
    ['Tempora/Pent01-1', '2026-06-01', 'green', 'color.time-after-pentecost'],
    ['Tempora/Pent16-3', '2026-09-23', 'green', 'color.time-after-pentecost'],
  ])('%s, %s : %s (%s)', (file, date, color, ruleId) => {
    expect(colorOf(subject(file, date))).toEqual({ color, ruleId });
  });

  it('Quatre-Temps de septembre : semaine du mois 093-3, 093-5, 093-6 versée sur le temporal (n. 128c)', () => {
    for (const monthWeek of ['093-3', '093-5', '093-6']) {
      expect(colorOf(subject('Tempora/Pent16-3', '2026-09-23', { monthWeek }))).toEqual({
        color: 'violet',
        ruleId: 'color.september-ember-days',
      });
    }
    expect(colorOf(subject('Tempora/Pent16-3', '2026-09-23', { monthWeek: '093-4' }))?.color).toBe('green');
  });

  it('messes de la Semaine sainte et de la Pentecôte : sans décision', () => {
    const mass = { massNumber: 1 };
    expect(colorOf(subject('Tempora/Quad6-4rm1', '2026-04-02', mass))).toEqual({
      color: 'white',
      ruleId: 'color.holy-thursday',
    });
    expect(colorOf(subject('Tempora/Pasc5-1r', '2026-05-11', mass))).toEqual({
      color: 'violet',
      ruleId: 'color.rogation-mass',
    });
    expect(colorOf(subject('Tempora/Pasc6-6r', '2026-05-23', mass))).toEqual({
      color: 'red',
      ruleId: 'color.pentecost',
    });
  });
});

describe('sanctoral : exceptions, commun, temps de Noël', () => {
  it.each([
    ['Sancti/08-06', null, '2026-08-06', 'white', 'color.lords-feast'],
    ['Sancti/10-DUr', null, '2026-10-25', 'white', 'color.lords-feast'],
    ['Sancti/09-14', 'Sancti/05-03', '2026-09-14', 'red', 'color.passion-feast'],
    ['Sancti/10-02', 'C4', '2026-10-02', 'white', 'color.angels'],
    ['Sancti/11-01', 'C3', '2026-11-01', 'white', 'color.all-saints'],
    ['Sancti/12-27', 'C1', '2026-12-27', 'white', 'color.named-white-feasts'],
    ['Sancti/12-24', null, '2026-12-24', 'violet', 'color.advent'],
    ['Sancti/08-14', null, '2026-08-14', 'violet', 'color.vigil'],
    ['Sancti/06-29', 'C1', '2026-06-29', 'red', 'color.apostles'],
    ['Sancti/02-23', 'C1v', '2026-02-23', 'violet', 'color.vigil'],
    ['Sancti/01-05cc', 'C2b-1', '2026-01-05', 'red', 'color.martyrs'],
    ['Sancti/01-14', 'C4a', '2026-01-14', 'white', 'color.saints-not-martyrs'],
    ['Sancti/01-21', 'C6', '2026-01-21', 'red', 'color.martyrs'],
    ['Sancti/03-06', 'C7a', '2026-03-06', 'white', 'color.saints-not-martyrs'],
    ['Sancti/11-02', 'C9', '2026-11-02', 'black', 'color.dead'],
    ['Sancti/08-15', 'C11', '2026-08-15', 'white', 'color.blessed-virgin'],
    ['Commune/C10b', null, '2026-01-03', 'white', 'color.blessed-virgin'],
    ['Sancti/01-01', 'Sancti/12-25', '2026-01-01', 'white', 'color.christmas-season'],
    ['Sancti/01-08', 'Sancti/01-06', '2026-01-08', 'white', 'color.christmas-season'],
    ['Sancti/12-25m2', null, '2026-12-25', 'white', 'color.christmas-season'],
    ['Sancti/01-06', null, '2026-01-06', 'white', 'color.christmas-season'],
    ['Sancti/01-13', 'Sancti/01-06', '2026-01-13', 'white', 'color.christmas-season'],
    ['Sancti/01-00', null, '2026-01-04', 'white', 'color.christmas-season'],
  ])('%s (commun %s), %s : %s (%s)', (file, commune, date, color, ruleId) => {
    expect(colorOf(subject(file, date, { commune }))).toEqual({ color, ruleId });
  });

  it('commun de la messe donné en fichier (Commune/C2b-1) ; aucune règle : null, rien de noté', () => {
    expect(
      colorOf(subject('Sancti/05-05', '2026-05-05', { commune: 'Commune/C2b-1', massNumber: 1 })),
    ).toEqual({
      color: 'red',
      ruleId: 'color.martyrs',
    });
    const context = createDecisionContext();
    expect(computeColor(subject('Sancti/05-05', '2026-05-05'), context)).toBeNull();
    expect(computeColor(subject(null, '2026-05-05'), context)).toBeNull();
    expect(listRecordedSteps(context.recorder)).toEqual([]);
  });

  it('genre des communs', () => {
    expect(readCommuneGenre('C10Pasc')).toEqual({ color: 'white', ruleId: 'color.blessed-virgin' });
    expect(readCommuneGenre('Commune/C1ap')).toEqual({ color: 'red', ruleId: 'color.apostles' });
    expect(readCommuneGenre('C8')).toBe('dedication');
    expect(readCommuneGenre('Sancti/01-06')).toBeNull();
    expect(readCommuneGenre('C13')).toBeNull();
    expect(readCommuneGenre(null)).toBeNull();
  });

  it('table des exceptions : 21 fichiers, chacun avec une règle du catalogue qui cite le Code', () => {
    expect(Object.keys(COLOR_EXCEPTIONS)).toHaveLength(21);
    // Fêtes du temps de Noël : temps de Noël (n. 119a), sans liste des fêtes du Seigneur.
    for (const file of ['Sancti/12-25', 'Sancti/01-00', 'Sancti/01-06', 'Sancti/01-13']) {
      expect(Object.hasOwn(COLOR_EXCEPTIONS, file), file).toBe(false);
    }
    for (const [file, exception] of Object.entries(COLOR_EXCEPTIONS)) {
      expect(file).toMatch(/^Sancti\/\d\d-[\dA-Z]{2}[a-z]*$/u);
      expect(getRuleCatalogueEntry(exception.ruleId).isDoOnly, file).toBe(false);
    }
  });
});

describe('étape, description et valeur comparable', () => {
  it('une étape par couleur : cible et couleur en français, sans décision', () => {
    const context = createDecisionContext();
    computeColor(subject('Sancti/06-29', '2026-06-29', { commune: 'C1', massNumber: 2 }), context);
    expect(listRecordedSteps(context.recorder)).toEqual([
      { ruleId: 'color.apostles', parameters: { target: 'la messe 2', color: 'rouge' }, decision: null },
    ]);
    expect(listAppliedDecisions(context.recorder)).toEqual([]);
  });

  it('description : couleur permise et parties ; valeur comparable', () => {
    const parts = [{ part: 'liturgical-action', color: 'black', ruleId: 'color.good-friday' } as const];
    const withParts = { color: 'black', permittedColor: null, ruleId: 'color.good-friday', parts } as const;
    expect(describeColorAssignment(withParts)).toBe('noir (action liturgique : noir)');
    const rose = {
      color: 'violet',
      permittedColor: 'rose',
      ruleId: 'color.rose-sundays',
      parts: [],
    } as const;
    expect(describeColorAssignment(rose)).toBe('violet ou rose');
    expect(formatVestmentColor(rose)).toBe('violet-or-rose');
    expect(formatVestmentColor(withParts)).toBe('black');
    expect(formatVestmentColor(null)).toBeNull();
  });
});

describe('jour complet : office et messes', () => {
  /** 2049-03-09 : férie de Carême à l'office (3.9), fête à la messe (rangs de missa). */
  const INPUT = {
    headers: [
      ...officeHeaders('Tempora/Quad1-2', ';;Feria major;;3.9', undefined, ['horas']),
      ...officeHeaders('Tempora/Quad1-2', ';;Feria major;;2.1', undefined, ['missa']),
      ...officeHeaders('Sancti/03-09', 'Festum fictum;;Duplex;;3;;vide C7a'),
    ],
    fixedEntries: [{ monthDay: '03-09', file: 'Sancti/03-09' }],
  };

  it('2049-03-09 : office violet, messe blanche sous divinum-officium ; messe de la férie, violette, sous current', () => {
    expect(describeColors(computeTestColorDay('2049-03-09', INPUT))).toEqual(['violet', 'white']);
    expect(describeColors(computeTestColorDay('2049-03-09', INPUT, { policy: 'current' }))).toEqual([
      'violet',
      'violet',
    ]);
  });

  it('collectDayColors : office et chaque messe ; étape de la couleur au carnet de l’office et de la messe', () => {
    const day = computeTestColorDay('2049-03-09', INPUT);
    const colors = collectDayColors(day.office, day.mass.plan);
    expect(colors.office?.color).toBe('violet');
    expect(colors.masses.map((mass) => [mass.massNumber, mass.color?.color])).toEqual([[1, 'white']]);
    expect(day.office.explanation.steps.at(-1)?.ruleId).toBe('color.septuagesima-and-lent');
    expect(day.mass.plan.masses[0]?.explanation.steps.map((step) => step.ruleId)).toContain(
      'color.saints-not-martyrs',
    );
  });
});
