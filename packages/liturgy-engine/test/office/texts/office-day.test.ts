// Jour d'une heure, tel que ses textes le lisent (phase 5, lot L4) : sujets des conditions, commun trouvé, semaine
// du mois du lendemain. Textes de remplissage, aucun texte liturgique.
import { describe, expect, it } from 'vitest';
import { evaluateCondition } from '../../../src/conditions.ts';
import { parseCivilDate } from '../../../src/dates/civil-date.ts';
import {
  computeNextDayMonthWeek,
  createOfficeConditionContext,
  describeOfficeTextDay,
  DIVINUM_OFFICIUM_HOURS,
  isEveningHour,
  resolveCommuneFile,
  type OfficeTextDay,
} from '../../../src/office/texts/office-day.ts';
import type { HourOffice, LittleOffice } from '../../../src/office/office-types.ts';
import { OFFICE_HOURS } from '../../../src/office/office-types.ts';
import { TEST_OFFICE_DAY } from '../../support/office-texts.ts';

/** Fichiers présents dans l'office. */
const withFiles = (...files: string[]) => ({
  hasFile: (domain: string, file: string) => domain === 'horas' && files.includes(file),
});

describe('createOfficeConditionContext', () => {
  const day: OfficeTextDay = {
    ...TEST_OFFICE_DAY,
    date: parseCivilDate('2026-04-11'),
    dayOfWeek: 6,
    week: 'Pasc1',
    hour: 'vespers',
    side: 1,
    commune: { type: 'vide', file: 'Commune/C2p' },
  };

  it('sujets : heure de DO, férie civile, fichier du commun, titre', () => {
    expect(createOfficeConditionContext(day).subjects).toEqual({
      tempore: 'post Octavam Paschæ',
      missa: '',
      die: '',
      feria: '7',
      commune: 'Commune/C2p',
      votiva: 'Hodie',
      officio: 'S. Ficti Confessoris Duplex',
      ad: 'Vespera',
      mense: '4',
      anno: 'communi',
      dioecesis: '',
    });
  });

  it.each([
    ['ad Vespera', true],
    ['ad Laudes', false],
    ['ad missam', false],
    ['feria 7', true],
    ['feria 1', false],
    ['tempore paschali', true],
    ['commune C2', true],
    ['votiva C12', false],
  ])('« (%s) » : %s le samedi soir', (condition, expected) => {
    expect(evaluateCondition(condition, createOfficeConditionContext(day))).toBe(expected);
  });

  it('la mémoire entre dans `die`, le Petit Office dans `votiva`, l’année bissextile dans `anno`', () => {
    const context = createOfficeConditionContext({
      ...TEST_OFFICE_DAY,
      date: parseCivilDate('2028-07-07'),
      commemorationTitle: 'Commemoratio ad Laudes tantum: S. Ficti Doctoris',
      votive: 'C12',
    });
    expect(context.subjects?.die).toBe('doctorum');
    expect(context.subjects?.votiva).toBe('C12');
    expect(context.subjects?.anno).toBe('bissextili');
  });

  it.each([
    ['gagnant', { file: 'Tempora/Quad6-4' }, 'Tridui Sacri in Cœna Domini'],
    ['office commémoré', { commemorated: { file: 'Sancti/10-DU', side: 2 } }, 'regis DNJC'],
    ['titre', { title: 'S. Ficti Doctoris Duplex' }, 'doctorum'],
    ['règle', { rule: '3 lectiones' }, '3 lectionum'],
    ['rien de tel', {}, ''],
  ] as const)('« die » lit %s', (_label, changes, expected) => {
    const context = createOfficeConditionContext({ ...TEST_OFFICE_DAY, ...changes });
    expect(context.subjects?.die).toBe(expected);
  });

  it('« tempore » et « die » changent dès Vêpres', () => {
    const eve = {
      ...TEST_OFFICE_DAY,
      date: parseCivilDate('2026-01-05'),
      dayOfWeek: 1,
      week: 'Nat5',
    } as const;
    const describeAt = (hour: 'none' | 'vespers' | 'compline') => {
      const { tempore, die } = createOfficeConditionContext({ ...eve, hour }).subjects ?? {};
      return [tempore, die];
    };
    expect(describeAt('none')).toEqual(['Nativitatis', '']);
    expect(describeAt('vespers')).toEqual(['Epiphaniæ', 'Epiphaniæ']);
    expect(describeAt('compline')).toEqual(['Epiphaniæ', 'Epiphaniæ']);
  });

  it('seules les Vêpres et Complies sont du soir', () => {
    expect(OFFICE_HOURS.filter(isEveningHour)).toEqual(['vespers', 'compline']);
    expect(OFFICE_HOURS.map((hour) => DIVINUM_OFFICIUM_HOURS[hour])).toEqual([
      'Matutinum',
      'Laudes',
      'Prima',
      'Tertia',
      'Sexta',
      'Nona',
      'Vespera',
      'Completorium',
    ]);
  });
});

describe('resolveCommuneFile (extract_common)', () => {
  const texts = withFiles('Commune/C2', 'Commune/C2p', 'Commune/C10');

  it('commun : dossier ajouté, forme pascale si elle existe', () => {
    const reference = { type: 'vide', name: 'C2' };
    expect(resolveCommuneFile(reference, false, texts)).toEqual({ type: 'vide', file: 'Commune/C2' });
    expect(resolveCommuneFile(reference, true, texts)).toEqual({ type: 'vide', file: 'Commune/C2p' });
    expect(resolveCommuneFile({ type: 'ex', name: 'C10' }, true, texts).file).toBe('Commune/C10');
    expect(resolveCommuneFile({ type: 'ex', name: 'Commune/C2' }, true, texts).file).toBe('Commune/C2p');
  });

  it('autre office pris pour commun : lu tel quel, même au temps pascal', () => {
    const reference = { type: 'ex', name: 'Sancti/01-06' };
    expect(resolveCommuneFile(reference, true, withFiles('Sancti/01-06p')).file).toBe('Sancti/01-06');
  });
});

describe('computeNextDayMonthWeek', () => {
  it.each([
    ['samedi avant le Ier dimanche d’octobre 2026', '2026-10-03', '101-0'],
    ['dimanche', '2026-10-04', '101-1'],
    ['samedi avant l’Avent', '2026-11-28', null],
    ['31 décembre', '2026-12-31', null],
    ['juin', '2026-06-06', null],
  ])('%s : %s → %s', (_label, date, expected) => {
    expect(computeNextDayMonthWeek(parseCivilDate(date))).toBe(expected);
  });
});

describe('describeOfficeTextDay', () => {
  const base = {
    date: parseCivilDate('2026-10-07'),
    dayOfWeek: 3,
    hour: 'lauds',
    side: 2,
    file: 'Sancti/10-07',
    commune: { type: 'ex', name: 'C11' },
    week: 'Pent19',
    ruleLines: { office: { text: 'ex C11;' } },
  };
  const details = { title: 'Titulus Duplex II classis', commemorated: null, commemorationTitle: '' };

  it("office du jour : semaine du mois et Écriture de l'heure, règle de l'office", () => {
    const office = { ...base, kind: 'day', monthWeek: '101-3', scriptureFile: 'Tempora/Pent19-3' };
    const day = describeOfficeTextDay(office as unknown as HourOffice, details, withFiles());
    expect(day).toMatchObject({
      rule: 'ex C11;',
      monthWeek: '101-3',
      scriptureFile: 'Tempora/Pent19-3',
      commune: { type: 'ex', file: 'Commune/C11' },
      votive: 'Hodie',
      title: 'Titulus Duplex II classis',
    });
  });

  it("l'office pour ses propres détails : titre et mémoire seulement, jamais son commun ni ses règles brutes", () => {
    const memory = {
      title: 'Titulus Duplex II classis',
      commemorated: { file: 'Tempora/Pent19-3', side: 2 },
      commemorationTitle: 'Commemoratio ficta',
    };
    const office = { ...base, kind: 'day', monthWeek: null, scriptureFile: null, ...memory };
    const day = describeOfficeTextDay(
      office as unknown as HourOffice,
      office as unknown as HourOffice,
      withFiles(),
    );
    const { date, dayOfWeek, side, week, file } = base;
    expect(day).toEqual({
      ...{ date, dayOfWeek, hour: 'lauds', side, week, file, monthWeek: null, votive: 'Hodie' },
      ...{ rule: 'ex C11;', commune: { type: 'ex', file: 'Commune/C11' }, scriptureFile: null },
      ...memory,
    });
  });

  it('commun : sa forme pascale au temps pascal seulement', () => {
    const describeCommon = (week: string) => {
      const office = { ...base, week, kind: 'day', commune: { type: 'ex', name: 'C2' } };
      const files = withFiles('Commune/C2', 'Commune/C2p');
      return describeOfficeTextDay(office as unknown as HourOffice, details, files).commune;
    };
    expect(describeCommon('Pasc2')).toEqual({ type: 'ex', file: 'Commune/C2p' });
    expect(describeCommon('Pent19')).toEqual({ type: 'ex', file: 'Commune/C2' });
  });

  it('Petit Office : votif C12, sans Écriture courante ; semaine du mois du jour civil', () => {
    const office = { ...base, kind: 'little-office', commune: null };
    const day = describeOfficeTextDay(office as unknown as LittleOffice, details, withFiles());
    expect(day).toMatchObject({ votive: 'C12', scriptureFile: null, commune: null, monthWeek: '101-3' });
  });
});
