// Répons des leçons de Matines (docs/office.md, 5.6 ; CR n. 226-236), sans base. « + » : « Glória Patri » au répons.
import { describe, expect, test } from 'vitest';
import { getRuleCatalogueEntry } from '../../../src/explanation/rule-catalogue.ts';
import { readResponsory } from '../../../src/office/matins/lesson-responsory.ts';
import { openFileBook, openOfficeBook, type LessonBook } from '../../../src/office/matins/lesson-book.ts';
import type { LessonSource } from '../../../src/office/matins/lesson-source.ts';
import {
  buildTestLessons,
  buildTestResponsory,
  createTestMatins,
  showLessons,
  showText,
  type TestMatins,
} from '../../support/matins.ts';
import { listRules } from '../../support/minor-hours.ts';
import { officeSections, TEST_OFFICE_FILE } from '../../support/office-texts.ts';

const NINE = '9 lectiones';
const FERIA = 'Tempora/Pent06-2';
const feria = { file: FERIA, title: 'Feria III ficta' } as const;
const RESPONSORY = buildTestResponsory('Fictum').split('\n');
const [, , , REPEAT] = RESPONSORY;

/**
 * Répons d'une leçon, ligne par ligne, et les règles notées.
 * @param lesson Rang de la leçon.
 * @param input Jour.
 * @param open Livre de la leçon ; celui de l'office par défaut.
 * @param ruleId Règle qui dit d'où vient la leçon.
 */
function read(
  lesson: number,
  input: TestMatins,
  open: (c: ReturnType<typeof createTestMatins>) => LessonBook = openOfficeBook,
  ruleId: LessonSource['ruleId'] = 'matins.lessons-of-office',
) {
  const context = createTestMatins(input);
  const book = open(context);
  const found = readResponsory(context, lesson, { lessons: book, rest: book, ruleId, commonFile: null });
  return { lines: showText(found).split('\n'), rules: listRules(context), found };
}
const written = (file: string, sections: Readonly<Record<string, string>>) => officeSections(file, sections);

describe('« Glória Patri » (n. 230)', () => {
  const headers = written(FERIA, {
    Responsory1: RESPONSORY.join('\n'),
    Responsory2: [...RESPONSORY, '&Gloria', REPEAT].join('\n'),
    Responsory3: `${RESPONSORY.join('\n')}\n_\n`,
  });

  test('au dernier répons du nocturne : ajouté avec la reprise, s’il n’y est pas', () => {
    expect(read(3, { day: feria, rank: 1, headers })).toMatchObject({
      lines: [...RESPONSORY, '&Gloria1', REPEAT],
      rules: expect.arrayContaining(['matins.responsory-gloria']) as string[],
    });
  });

  test('ôté aux autres, avec ce qui le suit', () => {
    const { lines, rules } = read(2, { day: feria, rank: 1, headers });
    expect(lines).toEqual(RESPONSORY);
    expect(rules).not.toContain('matins.responsory-gloria');
  });

  test('au 2e répons quand le *Te Deum* suit la 3e leçon ; celui qui est écrit reste', () => {
    const day = { ...feria, file: 'Tempora/Pasc2-2' };
    const paschal = headers.map((header) => ({ ...header, file: day.file }));
    expect(read(2, { day, rank: 1, headers: paschal }).lines).toEqual([...RESPONSORY, '&Gloria1', REPEAT]);
  });

  test('une reprise entière, écrite après « &Gloria » (temps de la Passion), reste telle quelle', () => {
    const passion = [...RESPONSORY, '&Gloria', RESPONSORY[0], RESPONSORY[1]].join('\n');
    const input = {
      day: { ...feria, week: 'Quad5' },
      headers: written(FERIA, { Responsory3: passion }),
    } as const;
    expect(read(3, input).lines).toEqual([...RESPONSORY, '&Gloria1', RESPONSORY[0], RESPONSORY[1]]);
  });

  test.each([
    ['Quad4', FERIA, true],
    ['Quad5', FERIA, false],
    ['Quad6', FERIA, false],
    ['Quad5', TEST_OFFICE_FILE, true],
  ] as const)(
    'semaine %s, office %s : l’explication le dit « à la fin du dernier répons » : %s',
    (week, file, isSaidAt) => {
      const input = {
        day: { ...feria, week, file },
        rank: 1,
        headers: written(file, { Responsory3: RESPONSORY.join('\n') }),
      };
      expect(read(3, input).rules.includes('matins.responsory-gloria')).toBe(isSaidAt);
    },
  );

  test.each(['Tempora/Adv1-0', 'Tempora/Pasc0-0'])(
    '%s : le premier répons reste comme il est écrit',
    (file) => {
      const long = [...RESPONSORY, '&Gloria', REPEAT].join('\n');
      // Le 3e répons suit la 2e leçon, réunie.
      const sections = { Responsory1: long, Responsory3: long };
      const readOf = (lesson: number, own: string) =>
        read(lesson, {
          day: { file: own, title: 'Dominica ficta Semiduplex', dayOfWeek: 0 },
          rank: 5,
          headers: written(own, sections),
        }).lines;
      expect(readOf(1, file)).toContain('&Gloria1');
      // Le 2e ne l'a que s'il est le dernier : à Pâques, où le *Te Deum* suit la 3e leçon.
      expect(readOf(2, file).includes('&Gloria1')).toBe(file.includes('Pasc'));
      expect(readOf(1, 'Tempora/Adv2-0')).toEqual(RESPONSORY);
    },
  );

  test('« Requiem gloria » : rien n’est ajouté ni ôté (défunts)', () => {
    const rule = 'Requiem gloria';
    const requiem = [...RESPONSORY, '$Requiem', REPEAT].join('\n');
    const input = {
      rule,
      headers: written(TEST_OFFICE_FILE, { Responsory1: requiem, Responsory3: RESPONSORY.join('\n') }),
    };
    expect(read(1, input).lines).toEqual([...RESPONSORY, '$Requiem', REPEAT]);
    expect(read(3, input).lines).toEqual(RESPONSORY);
  });
});

describe('« Allelúja » du temps pascal (n. 229)', () => {
  const day = { ...feria, week: 'Pasc3' } as const;
  const sources = (found: ReturnType<typeof read>['found']) =>
    'kind' in found ? [] : found.sources.map(({ section }) => section);

  test('à la fin du répons et de chaque reprise, jamais au verset ; la source du mot est dite', () => {
    const { lines, rules, found } = read(3, {
      day,
      rank: 1,
      headers: written(FERIA, { Responsory3: RESPONSORY.join('\n') }),
    });
    expect(lines).toEqual([
      ...['R. Fictum primum', '* Fictum finis, allelúja.', 'V. Fictum versus.', 'R. Fictum finis, allelúja.'],
      ...['&Gloria1', 'R. Fictum finis, allelúja.'],
    ]);
    expect(rules).toContain('matins.responsory-alleluia');
    expect(sources(found)).toEqual(['Responsory3', 'Alleluia']);
  });

  test('à chaque reprise, avant et après le « Glória Patri » qu’il écrit déjà', () => {
    const headers = written(FERIA, { Responsory3: [...RESPONSORY, '&Gloria', REPEAT].join('\n') });
    expect(read(3, { day, rank: 1, headers }).lines).toEqual([
      ...['R. Fictum primum', '* Fictum finis, allelúja.', 'V. Fictum versus.', 'R. Fictum finis, allelúja.'],
      ...['&Gloria1', 'R. Fictum finis, allelúja.'],
    ]);
  });

  test('rien si le répons les a déjà, ni hors du temps pascal, ni si la base n’a pas le mot', () => {
    const complete = RESPONSORY.join('\n').replaceAll('finis.', 'finis, allelúja.');
    const own = read(1, { day, rank: 1, headers: written(FERIA, { Responsory1: complete }) });
    expect(own.lines).toEqual(complete.split('\n'));
    expect(own.rules).not.toContain('matins.responsory-alleluia');
    expect(sources(own.found)).toEqual(['Responsory1']);
    const headers = written(FERIA, { Responsory1: RESPONSORY.join('\n') });
    expect(read(1, { day: feria, rank: 1, headers }).lines).toEqual(RESPONSORY);
    expect(read(1, { day, rank: 1, headers, hasAlleluiaWord: false }).lines).toEqual(RESPONSORY);
  });
});

describe('rang et livre', () => {
  const headers = [
    ...buildTestLessons(FERIA, 'Feria', [1, 2, 3]),
    ...buildTestLessons('Commune/C4', 'Communis', [1, 2, 3]),
  ];
  const day = { commune: { type: 'vide', file: 'Commune/C4' }, scriptureFile: FERIA } as const;

  test('dimanche de l’Avent, de la Septuagésime ou du Carême : le 9e après la 3e leçon (n. 233c)', () => {
    const readThird = (week: string, dayOfWeek: 0 | 1 = 0) => {
      const file = `Tempora/${week}-${dayOfWeek}`;
      const own = buildTestLessons(file, 'Tempus', [], [3, 9]);
      const { lines, rules } = read(3, {
        day: { file, week, title: 'ficta Semiduplex', dayOfWeek },
        rank: 6,
        headers: own,
      });
      return [lines[0], rules.includes('matins.ninth-responsory')];
    };
    expect(['Adv2', 'Quadp1', 'Quad3'].map((week) => readThird(week))).toEqual(
      Array(3).fill(['R. Tempus 9 primum', true]),
    );
    expect(readThird('Pent06')).toEqual(['R. Tempus 3 primum', false]);
    expect(readThird('Quad3', 1)).toEqual(['R. Tempus 3 primum', false]);
  });

  test('après la 2e leçon, réunie : l’ancien 3e, et l’explication le dit (n. 234b)', () => {
    const { lines, rules } = read(2, { day, headers }, (context) => openFileBook(context, FERIA));
    expect(lines[0]).toBe('R. Feria 3 primum');
    expect(rules).toContain('matins.third-responsory');
    // Une férie garde ses trois leçons : le 2e répons après la 2e.
    const own = read(2, { day: feria, rank: 1, headers });
    expect(own.lines[0]).toBe('R. Feria 2 primum');
    expect(own.rules).not.toContain('matins.third-responsory');
  });

  test('répons absent : l’absence nomme la section cherchée, à son rang de l’ancien ordre', () => {
    expect(read(2, {}).lines).toEqual(['<Responsory3>']);
    const sunday = { file: 'Tempora/Adv2-0', week: 'Adv2', title: 'ficta Semiduplex', dayOfWeek: 0 } as const;
    expect(read(3, { day: sunday, rank: 6 }).lines).toEqual(['<Responsory9>']);
  });

  test('le 9e après la 3e seulement, et jamais à une fête', () => {
    const penitential = { week: 'Adv2', dayOfWeek: 0 } as const;
    const sunday = { ...penitential, file: 'Tempora/Adv2-0', title: 'ficta Semiduplex' };
    const own = buildTestLessons(sunday.file, 'Tempus', [], [1, 9]);
    expect(read(1, { day: sunday, rank: 6, headers: own }).lines[0]).toBe('R. Tempus 1 primum');
    const feast = buildTestLessons(TEST_OFFICE_FILE, 'Propria', [], [3, 9]);
    expect(read(3, { day: penitential, rank: 7, rule: NINE, headers: feast }).lines[0]).toBe(
      'R. Propria 3 primum',
    );
  });

  test('un saint sans répons : ceux de l’Écriture, avec ses leçons (n. 234)', () => {
    const input = { day, headers };
    expect(showLessons(createTestMatins(input)).slice(0, 2)).toEqual([
      'Feria lectio 1. / Feria 1',
      'Feria lectio 2. & Feria lectio 3. / Feria 3+',
    ]);
  });

  test('un répons propre passe avant celui de l’Écriture (n. 232, 235)', () => {
    const own = buildTestLessons(TEST_OFFICE_FILE, 'Propria', [], [1]);
    const context = createTestMatins({ day, headers: [...headers, ...own] });
    expect(showLessons(context)[0]).toBe('Feria lectio 1. / Propria 1');
    expect(listRules(context)).toContain('matins.responsories-of-office');
  });

  test('« Responsory Feria » : les répons du jour, même contre un répons propre ; sinon ceux de l’office', () => {
    const own = buildTestLessons(TEST_OFFICE_FILE, 'Propria', [1, 2, 3]);
    const rule = 'Responsory Feria';
    expect(read(1, { day, rule, headers: [...headers, ...own] }).lines[0]).toBe('R. Feria 1 primum');
    const alone = { day: { ...day, scriptureFile: null }, rule, headers: [...headers, ...own] };
    expect(read(1, alone).lines[0]).toBe('R. Propria 1 primum');
    const reformed = written(FERIA, { 'Responsory1 1960': buildTestResponsory('Novum') });
    expect(read(1, { day, rule, headers: [...own, ...reformed] }).lines[0]).toBe('R. Novum primum');
    // Ni répons du jour, ni répons propre : celui du commun.
    const common = buildTestLessons('Commune/C4', 'Communis', [], [1]);
    expect(read(1, { day, rule, headers: common }).lines[0]).toBe('R. Communis 1 primum');
  });

  test('« Responsory Feria » : une vigile (23 juin, 14 août) a les répons de la férie, que veut le n. 236', () => {
    const { rules } = read(1, { day, rule: 'Responsory Feria', headers });
    expect(rules).toEqual(['matins.responsories-of-weekday']);
    const { citations } = getRuleCatalogueEntry('matins.responsories-of-weekday');
    expect(citations.map(({ number }) => number)).toEqual(['234', '236']);
  });

  test('un répons de 1960 passe avant l’ancien, dans le livre de la leçon', () => {
    const reformed = written(FERIA, { 'Responsory1 1960': buildTestResponsory('Novum') });
    const own = buildTestLessons(TEST_OFFICE_FILE, 'Propria', [], [1]);
    const input = { day, headers: [...headers, ...reformed, ...own] };
    const ofWeekday = read(
      1,
      input,
      (context) => openFileBook(context, FERIA),
      'matins.lessons-of-scripture',
    );
    expect(ofWeekday.lines[0]).toBe('R. Novum primum');
    expect(ofWeekday.rules).toEqual(['matins.responsories-with-lessons']);
    expect(read(1, input).lines[0]).toBe('R. Propria 1 primum');
  });

  test('un office du temps : son livre, puis son commun', () => {
    const temporal = { file: 'Tempora/Pasc6-1', title: 'Feria ficta', week: 'Pent06' } as const;
    const { lines, rules } = read(1, { day: { ...day, ...temporal }, headers });
    expect(lines[0]).toBe('R. Communis 1 primum');
    expect(rules).toEqual(['matins.responsories-of-office']);
  });

  test('leçons de l’office, répons du commun : ils ne sont pas « pris avec les leçons »', () => {
    const own = buildTestLessons(TEST_OFFICE_FILE, 'Propria', [1], []);
    const context = createTestMatins({ day, headers: [...headers, ...own] });
    expect(showLessons(context)[0]).toBe('Propria lectio 1. / Communis 1');
    expect(listRules(context)).toContain('matins.responsories-of-office');
  });

  test('férie : ses répons sont ceux de ses leçons (n. 236)', () => {
    const { lines, rules } = read(1, { day: feria, rank: 1, headers });
    expect(lines[0]).toBe('R. Feria 1 primum');
    expect(rules).toEqual(['matins.responsories-with-lessons']);
  });

  test('un répons vidé par ses conditions n’est pas dit : le suivant l’est ; sans aucun, l’absence se voit', () => {
    const emptied = written(TEST_OFFICE_FILE, { Responsory1: '(rubrica tridentina)\nR. Vetus.' });
    expect(read(1, { headers: emptied }).lines).toEqual(['<Responsory1>']);
  });
});

test('trois nocturnes : « Glória Patri » au 3e, au 6e et au 8e, ou au 9e sans *Te Deum*', () => {
  const headers = buildTestLessons(TEST_OFFICE_FILE, 'Propria', [1, 2, 3, 4, 5, 6, 7, 8, 9]);
  const marks = (rule: string) =>
    showLessons(createTestMatins({ rank: 5, rule: `${NINE}\n${rule}`, headers }), 9).flatMap((line, index) =>
      line.endsWith('+') ? [index + 1] : [],
    );
  expect(marks('')).toEqual([3, 6, 8]);
  expect(marks('no Te Deum')).toEqual([3, 6, 9]);
});
